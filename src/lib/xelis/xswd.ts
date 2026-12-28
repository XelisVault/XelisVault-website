// XSWD Client — XELIS Secure WebSocket Daemon
//
// Connects to a local XELIS wallet (Genesix / xelis_wallet) on ws://127.0.0.1:44325/xswd.
// Validated against the wallet source (xelis-blockchain/xelis_wallet/src/api):
//
//  1. Open WebSocket to ws://127.0.0.1:44325/xswd
//  2. Send ApplicationData as FIRST message (plain JSON, no JSON-RPC wrapper):
//     { id: <64 hex>, name ≤32, description ≤255, url, permissions: [<wallet methods>] }
//     ⚠ id MUST be 64 hex chars and MUST be regenerated for each connection attempt
//       (an already-used id → ApplicationIdAlreadyUsed + socket close)
//  3. Wallet shows an approval popup. Response after approval:
//     { id: "<app id>", jsonrpc: "2.0", result: { message: "Application has been registered", success: true } }
//     On refusal: JSON-RPC error, then the wallet CLOSES the socket.
//  4. Subsequent messages are JSON-RPC 2.0:
//     { jsonrpc: "2.0", id: N, method: "wallet.<method>" | "node.<method>" | "xswd.<method>", params? }
//     - wallet.* requires permissions; node.* proxies to the daemon (no permission)
//  5. Events: subscribe via { method: "subscribe", params: { notify: "balance_changed" } }
//     ⚠ "subscribe"/"unsubscribe" are RPC methods on the same handler → they MUST be
//       part of the app permissions, otherwise PermissionUnknown is returned.
//
// Permissions list MUST contain only valid wallet RPC method names
// (unknown names → UnknownMethodInPermissionsList + socket close).
// We call xswd.prefetch_permissions right after registration so the user approves
// everything in ONE grouped popup instead of one popup per method.

export type XSWDState = 'disconnected' | 'connecting' | 'awaiting-approval' | 'connected' | 'error'

/**
 * The socket surface XSWDClient needs. The native browser WebSocket
 * implements it, and so does the RELAY tunnel (xswd-relay.ts) — which
 * lets the same client run unchanged over a local wallet (Genesix
 * desktop) or a relayed one (Genesix web / mobile, QR + AES).
 */
export interface XSWDSocket {
  readonly readyState: number
  readonly OPEN: number
  onopen: ((e: Event) => any) | null
  onmessage: ((e: MessageEvent) => any) | null
  onclose: ((e: CloseEvent) => any) | null
  onerror: ((e: Event) => any) | null
  send(data: string | ArrayBuffer | Blob): void
  close(code?: number, reason?: string): void
}

export interface XSWDAppData {
  id: string
  name: string
  description: string
  url: string | null
  permissions: string[]
}

type Notification = { method?: string; params?: any; result?: any }

type PendingRequest = {
  resolve: (value: any) => void
  reject: (error: Error) => void
  timer: ReturnType<typeof setTimeout> | null
}

const XSWD_LOCAL_URLS = [
  'ws://127.0.0.1:44325/xswd',
  'ws://localhost:44325/xswd',
] as const

// Valid wallet RPC methods we use (all verified against xelis_wallet/src/api/rpc.rs).
// 'subscribe' / 'unsubscribe' are required for balance_changed notifications.
export const XSWD_PERMISSIONS = [
  'get_address',
  'get_balance',
  'get_assets',
  'get_tracked_assets',
  'track_asset',
  'get_nonce',
  'get_topoheight',
  'estimate_fees',
  'build_transaction',
  'get_transaction',
  'list_transactions',
  'get_pending_transactions',
  'sign_data',
  'subscribe',
  'unsubscribe',
]

// Phase 1 — reaching the wallet daemon (WebSocket open only).
// Fast per-endpoint timeout so fallback from 127.0.0.1 → localhost finishes swiftly.
const OPEN_TIMEOUT_MS = 4_500

// Phase 2 — the user reads the approval popup in the wallet and clicks Accept.
// This is a HUMAN action: it must NOT be time-boxed like a network timeout.
// 5 minutes, and if the wallet is closed/refused the socket close event fires anyway.
const APPROVAL_TIMEOUT_MS = 300_000

// XSWD requests wait for user approval — no aggressive timeout.
// 120s allows the user to open Genesix and click Approve.
const REQUEST_TIMEOUT_MS = 120_000

function randomAppId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

// JSON.stringify with BigInt support: big integers are emitted as RAW
// JSON numbers (unquoted). The wallet (Rust, serde_json) parses numeric
// literals into u64/u128 without ANY precision loss — the 2^53 limit is
// a JavaScript Number problem, not a JSON one. Raw literals sidestep it.
//
// Why this matters: bare u64 fields (deposits[].amount, transfers[].amount,
// max_gas…) MUST arrive as JSON numbers — serde rejects strings there with
// 'invalid type: string "…", expected u64'. ValueCell parameters are the
// OPPOSITE (u64/u128 as strings, see types.ts) — both rules are enforced
// by scripts/mock-xswd-wallet.mjs to match the real wallet.
function rpcStringify(payload: unknown): string {
  return JSON.stringify(payload, (_k, v) => {
    if (typeof v === 'bigint') return { __raw_bigint: v.toString() }
    return v
  }).replace(/\{"__raw_bigint":"(-?\d+)"\}/g, '$1')
}

export class XSWDClient {
  private ws: XSWDSocket | null = null
  private appId = ''
  private reqId = 0
  private pending = new Map<number, PendingRequest>()
  private _state: XSWDState = 'disconnected'
  private stateListeners = new Set<(s: XSWDState, msg?: string) => void>()
  private notificationListeners = new Set<(n: Notification) => void>()
  private manualClose = false

  get state(): XSWDState { return this._state }

  onStateChange(listener: (s: XSWDState, msg?: string) => void): () => void {
    this.stateListeners.add(listener)
    return () => this.stateListeners.delete(listener)
  }

  onNotification(listener: (n: Notification) => void): () => void {
    this.notificationListeners.add(listener)
    return () => this.notificationListeners.delete(listener)
  }

  private setState(s: XSWDState, msg?: string) {
    this._state = s
    this.stateListeners.forEach((l) => l(s, msg))
  }

  /** Open the WebSocket and complete the XSWD registration.
   *
   *  LOCAL path (`externalSocket` absent): connect to the wallet on
   *  ws://127.0.0.1:44325/xswd and send the ApplicationData as the first
   *  message — the wallet shows its approval popup and replies with the
   *  registration response.
   *
   *  RELAY path (`externalSocket` = the relay tunnel): the socket is
   *  ALREADY open and the registration has ALREADY happened — the
   *  wallet received our identity in the QR (app_data) and only joins
   *  the channel AFTER the user approves its popup. Its FIRST frame on
   *  the tunnel is the registration response, so we must NOT send the
   *  ApplicationData here: after registration the wallet only accepts
   *  JSON-RPC requests (any other frame is rejected with
   *  'Invalid body in request' — parse_request_from_bytes in
   *  xelis_wallet/src/api/xswd). `pendingRegistration` is that first
   *  frame as captured by the relay layer (it was delivered before this
   *  client attached its handler); when absent we wait for it on the
   *  socket. */
  async connect(appData?: Partial<XSWDAppData>, externalSocket?: XSWDSocket, pendingRegistration?: string | null): Promise<void> {
    if (this.state === 'connected' || this.state === 'connecting' || this.state === 'awaiting-approval') {
      return
    }
    this.manualClose = false
    this.setState('connecting')

    // Regenerate app id on every attempt (a reused id is rejected) —
    // unless the caller carries one (relay pairing: the QR's identity)
    const providedId = typeof appData?.id === 'string' ? appData.id : ''
    this.appId = /^[0-9a-fA-F]{64}$/.test(providedId) ? providedId : randomAppId()

    const data: XSWDAppData = {
      id: this.appId,
      name: 'XELIS Vault',
      description: 'Confidential-first DeFi on XELIS: vaults, xUSD, swaps, mining and governance.',
      url: typeof window !== 'undefined' ? window.location.origin : null,
      permissions: XSWD_PERMISSIONS,
      ...appData,
    }

    await new Promise<void>((resolve, reject) => {
      let settled = false
      let localUrlIdx = 0
      let openTimer: ReturnType<typeof setTimeout> | null = null
      let approvalTimer: ReturnType<typeof setTimeout> | null = null
      let activeWs: XSWDSocket | null = null

      const clearTimers = () => {
        if (openTimer) { clearTimeout(openTimer); openTimer = null }
        if (approvalTimer) { clearTimeout(approvalTimer); approvalTimer = null }
      }

      // Registration / handshake response evaluation — shared by the
      // LOCAL path (the wallet's reply to our ApplicationData) and the
      // RELAY path (the wallet's first frame). Returns true when the
      // message settles the connection attempt.
      const consumeRegistrationMessage = (msg: any): boolean => {
        // Registration response: { id: <app id>, jsonrpc: "2.0", result: { message, success } }
        if (msg.id === this.appId && msg.result && typeof msg.result === 'object' && 'success' in msg.result) {
          if (msg.result.success === true) {
            settled = true
            clearTimers()
            this.setState('connected')
            resolve()
          } else {
            settled = true
            clearTimers()
            this.cleanupSocket()
            this.setState('error', 'Connection refused by wallet')
            reject(new Error(msg.result.message || 'Wallet refused the connection'))
          }
          return true
        }
        // Legacy handshake shape (older wallets): { id: null, result: true }
        if (msg.result === true) {
          settled = true
          clearTimers()
          this.setState('connected')
          resolve()
          return true
        }
        // JSON-RPC error during handshake (bad application data, unknown
        // permission, invalid body…)
        if (msg.error) {
          settled = true
          clearTimers()
          this.cleanupSocket()
          this.setState('error', msg.error.message)
          reject(new Error(msg.error.message || 'Wallet rejected the application'))
          return true
        }
        return false
      }

      const startHandshake = (ws: XSWDSocket) => {
        if (openTimer) { clearTimeout(openTimer); openTimer = null }
        this.setState('awaiting-approval', externalSocket ? 'Confirming the connection…' : 'Waiting for wallet approval…')
        if (!externalSocket) {
          // LOCAL path: identify ourselves — the wallet shows the approval
          // popup and replies with the registration response.
          ws.send(JSON.stringify(data))
        }
        approvalTimer = setTimeout(() => {
          if (!settled) {
            settled = true
            clearTimers()
            this.cleanupSocket()
            this.setState('error', 'Approval timed out')
            reject(new Error(
              'The approval was not confirmed in the wallet within 5 minutes. The popup may have been closed — click Retry and accept the request in Genesix.'
            ))
          }
        }, APPROVAL_TIMEOUT_MS)
        if (externalSocket && pendingRegistration) {
          try {
            consumeRegistrationMessage(JSON.parse(pendingRegistration))
          } catch { /* not JSON — wait for the socket to deliver it */ }
        }
      }

      const detachAndClose = (ws: XSWDSocket | null) => {
        if (!ws) return
        try { ws.onopen = null; ws.onmessage = null; ws.onclose = null; ws.onerror = null } catch {}
        try { ws.close() } catch {}
      }

      const failOpen = () => {
        if (settled) return
        // Automatic fallback from ws://127.0.0.1:44325/xswd → ws://localhost:44325/xswd
        if (!externalSocket && localUrlIdx + 1 < XSWD_LOCAL_URLS.length) {
          detachAndClose(activeWs)
          if (openTimer) { clearTimeout(openTimer); openTimer = null }
          localUrlIdx += 1
          attachAttempt()
          return
        }
        settled = true
        clearTimers()
        this.cleanupSocket()
        this.setState('error', 'Wallet not detected')
        reject(new Error(
          externalSocket
            ? 'The relay connection failed. Try again or use the desktop wallet.'
            : 'Cannot reach the wallet on ws://127.0.0.1:44325 or ws://localhost:44325. Is Genesix (or xelis_wallet) running with XSWD enabled?'
        ))
      }

      const attachAttempt = () => {
        const ws = externalSocket ?? new WebSocket(XSWD_LOCAL_URLS[localUrlIdx])
        activeWs = ws
        this.ws = ws
        let opened = Boolean(externalSocket)

        if (!externalSocket) {
          openTimer = setTimeout(() => {
            if (!opened) failOpen()
          }, OPEN_TIMEOUT_MS)
          ws.onopen = () => {
            opened = true
            startHandshake(ws)
          }
        } else {
          startHandshake(ws)
        }

        ws.onerror = () => {
          if (!opened) {
            failOpen()
          } else if (!settled) {
            settled = true
            clearTimers()
            this.cleanupSocket()
            this.setState('error', 'Wallet not detected')
            reject(new Error(
              externalSocket
                ? 'The relay connection failed. Try again or use the desktop wallet.'
                : 'Cannot reach the wallet on ws://127.0.0.1:44325 or ws://localhost:44325. Is Genesix (or xelis_wallet) running with XSWD enabled?'
            ))
          }
        }

        ws.onclose = () => {
          if (!opened) {
            failOpen()
            return
          }
          clearTimers()
          if (!settled) {
            settled = true
            this.setState('disconnected')
            reject(new Error('Wallet refused the connection. If a popup is still open, accept it and click Retry.'))
          } else {
            this.handleDisconnect()
          }
        }

        ws.onmessage = (ev) => {
          let msg: any
          try { msg = JSON.parse(String(ev.data)) } catch { return }
          if (!settled && consumeRegistrationMessage(msg)) return
          this.handleMessage(msg)
        }
      }

      attachAttempt()
    })
  }

  private handleMessage(msg: any) {
    if (msg && typeof msg.id === 'number' && (msg.result !== undefined || msg.error !== undefined)) {
      const p = this.pending.get(msg.id)
      if (p) {
        this.pending.delete(msg.id)
        if (p.timer) clearTimeout(p.timer)
        if (msg.error) p.reject(new Error(msg.error.message || 'XSWD error'))
        else p.resolve(msg.result)
        return
      }
    }
    // Notifications (events): { method: "...", params: {...} } or { result: {...} }
    this.notificationListeners.forEach((l) => l(msg))
  }

  private handleDisconnect() {
    // Reject all pending
    for (const [id, p] of this.pending) {
      if (p.timer) clearTimeout(p.timer)
      p.reject(new Error('XSWD connection closed'))
      this.pending.delete(id)
    }
    if (!this.manualClose) this.setState('disconnected', 'Wallet connection lost')
    else this.setState('disconnected')
  }

  private cleanupSocket() {
    if (this.ws) {
      try { this.ws.onclose = null; this.ws.onerror = null; this.ws.onmessage = null; this.ws.onopen = null } catch {}
      try { this.ws.close() } catch {}
      this.ws = null
    }
  }

  disconnect() {
    this.manualClose = true
    this.cleanupSocket()
    for (const [id, p] of this.pending) {
      if (p.timer) clearTimeout(p.timer)
      p.reject(new Error('Disconnected'))
      this.pending.delete(id)
    }
    this.setState('disconnected')
  }

  /**
   * Ask the wallet to pre-approve ALL our permissions in ONE grouped popup
   * (xswd.prefetch_permissions). Call this right after connect() and BEFORE
   * any wallet.* request — otherwise the wallet prompts once per method,
   * which looks like a connection that "never finishes".
   * Returns false when the wallet doesn't support it or the user dismissed
   * the popup — in that case each method will ask individually.
   */
  async prefetchPermissions(permissions: string[] = XSWD_PERMISSIONS): Promise<boolean> {
    if (this.state !== 'connected') return false
    try {
      await this.call('xswd.prefetch_permissions', {
        reason: 'XELIS Vault needs these permissions to display your balances and build transactions.',
        permissions,
      })
      return true
    } catch {
      // Not critical — the wallet will prompt per method
      return false
    }
  }

  /** Generic JSON-RPC call through XSWD (wallet.* / node.* / xswd.*). */
  call(method: string, params?: Record<string, any> | any[]): Promise<any> {
    if (this.state !== 'connected' || !this.ws || this.ws.readyState !== this.ws.OPEN) {
      return Promise.reject(new Error('XSWD not connected'))
    }
    const id = ++this.reqId
    const payload: Record<string, any> = { jsonrpc: '2.0', id, method }
    if (params !== undefined) payload.params = params
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`${method}: timeout (${REQUEST_TIMEOUT_MS / 1000}s — was the wallet popup answered?)`))
      }, REQUEST_TIMEOUT_MS)
      this.pending.set(id, { resolve, reject, timer })
      this.ws!.send(rpcStringify(payload))
    })
  }

  // ---- Wallet helpers (typed) ----

  async getAddress(): Promise<string> {
    const res = await this.call('wallet.get_address')
    return typeof res === 'string' ? res : res?.address ?? res
  }

  async getBalance(asset: string): Promise<bigint> {
    const res = await this.call('wallet.get_balance', { asset })
    return BigInt(res ?? 0)
  }

  async getTrackedAssets(): Promise<string[] | null> {
    try {
      const res = await this.call('wallet.get_tracked_assets')
      if (Array.isArray(res)) {
        return res
          .filter((a): a is string => typeof a === 'string' && a.length > 0)
          .map((a) => a.toLowerCase())
      }
      if (res && typeof res === 'object') {
        const list = (res as { assets?: unknown }).assets
        if (Array.isArray(list)) {
          return list
            .filter((a): a is string => typeof a === 'string' && a.length > 0)
            .map((a) => a.toLowerCase())
        }
        return Object.keys(res)
          .filter((k) => /^[0-9a-fA-F]{64}$/.test(k))
          .map((k) => k.toLowerCase())
      }
      return []
    } catch {
      return null
    }
  }

  async trackAsset(asset: string): Promise<void> {
    try { await this.call('wallet.track_asset', { asset }) } catch { /* already tracked or prompt refused */ }
  }

  async getTopoheight(): Promise<number> {
    return this.call('wallet.get_topoheight')
  }

  async estimateFees(txType: string, payload: Record<string, any>): Promise<any> {
    return this.call('wallet.estimate_fees', { tx_type: txType, ...payload })
  }

  /** Build & broadcast an invoke_contract transaction. Returns the tx hash. */
  async invokeContract(args: {
    contract: string
    entryId: number
    parameters: any[]
    deposits?: Record<string, { amount: bigint | number; private?: boolean }>
    maxGas?: number
    fee?: number
    permission?: 'none' | 'all'
  }): Promise<string> {
    const deposits: Record<string, { amount: bigint; private: boolean }> = {}
    for (const [asset, d] of Object.entries(args.deposits ?? {})) {
      deposits[asset] = {
        // ⚠ bare u64 — MUST be a JSON NUMBER (ContractDepositBuilder
        // in xelis_common has no string serde). Kept as bigint and
        // emitted as a raw literal by rpcStringify (no 2^53 loss).
        amount: BigInt(d.amount),
        private: d.private ?? false,
      }
    }
    const params: Record<string, any> = {
      invoke_contract: {
        contract: args.contract,
        entry_id: args.entryId,
        parameters: args.parameters,
        max_gas: args.maxGas ?? 5_000_000,
        permission: args.permission ?? 'all',
        ...(Object.keys(deposits).length ? { deposits } : {}),
      },
      broadcast: true,
      tx_as_hex: false,
    }
    if (args.fee != null) params.fee = { fixed: args.fee }
    const res = await this.call('wallet.build_transaction', params)
    return res?.hash ?? res?.data?.hash ?? 'submitted'
  }

  /** Build & broadcast a simple transfer. Returns the tx hash. */
  async transfer(args: {
    destination: string
    amount: bigint | number
    asset?: string
    fee?: number
  }): Promise<string> {
    const params: Record<string, any> = {
      transfers: [{
        destination: args.destination,
        // ⚠ bare u64 — MUST be a JSON NUMBER (TransferBuilder). bigint +
        // rpcStringify keeps full precision.
        amount: BigInt(args.amount),
        asset: args.asset ?? '0'.repeat(64),
      }],
      broadcast: true,
      tx_as_hex: false,
    }
    if (args.fee != null) params.fee = { fixed: args.fee }
    const res = await this.call('wallet.build_transaction', params)
    return res?.hash ?? 'submitted'
  }

  /** Subscribe to a wallet event (e.g. balance_changed, new_transaction). */
  async subscribe(notify: string): Promise<any> {
    return this.call('subscribe', { notify })
  }

  // ---- Node helpers (proxied through the wallet's daemon) ----

  async getNodeInfo(): Promise<any> {
    return this.call('node.get_info')
  }

  async getTransactionFromNode(hash: string): Promise<any> {
    return this.call('node.get_transaction', { hash })
  }

  async getContractLogs(caller: string): Promise<any[]> {
    try {
      const res = await this.call('node.get_contract_logs', { caller })
      return Array.isArray(res) ? res : []
    } catch {
      return []
    }
  }
}

// Singleton
let client: XSWDClient | null = null

export function getXSWDClient(): XSWDClient {
  if (!client) client = new XSWDClient()
  return client
}
