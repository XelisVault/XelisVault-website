import { XSWDClient, type XSWDAppData } from '@/lib/xelis/xswd'
import { createRelayedConnection, type RelayedConnection, type RelayerQRData } from '@/lib/xelis/xswd-relay'
import { rpcCall } from '@/lib/xelis/rpc'
import { valAddr, valArray, valBytes, valU8, valU64 } from '@/lib/xelis/types'
import { DENOMS, MIXER_V6_CONTRACT, MIXER_V6_ENTRIES, V6_READ_ONLY, V6_WARNING,
  XEL_ASSET, explorerTxUrl, gasForRing } from './protocol'
import { fetchMixerStats } from './reader'
import { isValidXelisAddress } from './crypto'
import type { Pool } from './backup'

export interface MixerTxResult {
  ok: boolean
  hash: string | null
  confirmed: boolean
  message: string
  explorerUrl: string | null
}

// XSWD validates this list against wallet methods. node.get_info is a daemon call.
export const MIXER_APP_DATA: Pick<XSWDAppData, 'name' | 'description' | 'permissions'> = {
  name: 'XelisVault PrivacyMixer',
  description: 'Mainnet V6.2.1 deposits, withdrawals and relay submissions. Review each transaction.',
  permissions: ['get_network', 'get_address', 'get_balance', 'build_transaction', 'subscribe'],
}

export const mixerClient = new XSWDClient()

function randomHexId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Mainnet-flavoured connection error with guidance toward the QR relay. */
export function mixerConnectError(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Connection failed'
  if (
    raw.includes('127.0.0.1:44325') ||
    raw.includes('localhost:44325') ||
    raw.toLowerCase().includes('reach the wallet')
  ) {
    return 'Cannot reach the wallet on ws://127.0.0.1:44325 or ws://localhost:44325. Make sure Genesix (or xelis_wallet) is running on MAINNET with XSWD enabled. Note: Safari, Brave Shields, or Local Network Access prompts can block ws:// from https:// — use the "Web & mobile" QR relay tab (encrypted wss://relay.xelis.io) if blocked.'
  }
  return raw
}

export interface MixerRelaySession {
  connection: RelayedConnection
  appData: XSWDAppData
}

/** Open an encrypted XSWD relay channel for Genesix Web (wallet.xelis.io) or Mobile. */
export function startMixerRelaySession(handlers: {
  onQRReady?: (qr: RelayerQRData) => void
  onWalletJoined?: () => void
  onError?: (error: Error) => void
  onClose?: (event: CloseEvent) => void
  signal?: AbortSignal
}): Promise<MixerRelaySession> {
  const appData: XSWDAppData = {
    id: randomHexId(),
    name: MIXER_APP_DATA.name ?? 'XelisVault PrivacyMixer',
    description: MIXER_APP_DATA.description ?? 'Mainnet V6.2.1 deposits, withdrawals and relay submissions.',
    url: typeof window !== 'undefined' ? window.location.origin : null,
    permissions: MIXER_APP_DATA.permissions,
  }
  return createRelayedConnection({
    appData: {
      id: appData.id,
      name: appData.name,
      description: appData.description,
      url: appData.url ?? undefined,
      permissions: appData.permissions,
    },
    onQRReady: handlers.onQRReady,
    onConnected: handlers.onWalletJoined,
    onError: handlers.onError,
    onClose: handlers.onClose,
    signal: handlers.signal,
  }).then((connection) => ({ connection, appData }))
}

/** Verify an already-connected mixer wallet (desktop XSWD or relay) is on mainnet. */
export async function verifyConnectedMixerWallet(): Promise<{ address: string; network: string }> {
  if (mixerClient.state !== 'connected') {
    throw Error('Wallet is not connected.')
  }
  const address = await mixerClient.getAddress()
  let network = ''
  try {
    const netRes = await mixerClient.call('wallet.get_network')
    network = String(netRes ?? '').toLowerCase()
  } catch {
    try {
      const info = await mixerClient.getNodeInfo()
      network = String(info?.network ?? info?.chain ?? '').toLowerCase()
    } catch {
      network = ''
    }
  }
  if (!isValidXelisAddress(address, 'xel') || network !== 'mainnet') {
    mixerClient.disconnect()
    throw Error('Choose a mainnet wallet and connect again.')
  }
  return { address, network: 'mainnet' }
}

export async function connectMixer() {
  if (mixerClient.state !== 'connected') {
    await mixerClient.connect(MIXER_APP_DATA)
  }
  return (await verifyConnectedMixerWallet()).address
}

export async function execution(hash:string) {
  type Event = {type:string, value:unknown}
  for (let i=0; i<20; i++) {
    await new Promise(resolve=>setTimeout(resolve,2500))
    const events = await rpcCall<Event[]>('get_contract_logs',{caller:hash},{network:'mainnet',retries:1}).catch(()=>null)
    if (!Array.isArray(events)) continue
    if (events.some(e=>e.type==='exit_error' || (e.type==='exit_code' && e.value!==0))) return 'failed'
    if (events.some(e=>e.type==='exit_code' && e.value===0)) return 'executed'
  }
  return 'unknown'
}

export async function invoke(address:string, action:{pool:Pool, publicKey:string} | RelayPayload) {
  if (V6_READ_ONLY) throw Error(V6_WARNING)
  if (!address || mixerClient.state!=='connected' || (await verifyConnectedMixerWallet()).address!==address)
    throw Error('Wallet changed. Reconnect and review the transaction.')
  const state = await fetchMixerStats(true)
  if (!state.solvencyOk) throw Error('Insufficient contract reserves. Keep your note.')
  const shared = {contract:MIXER_V6_CONTRACT,permission:'none' as const}
  let hash:string
  if ('pool' in action) {
    if (state.paused || state.emode) throw Error('Deposits closed.')
    hash = await mixerClient.invokeContract({...shared,entryId:MIXER_V6_ENTRIES.deposit,
      parameters:[valBytes(action.publicKey)],deposits:{[XEL_ASSET]:{amount:DENOMS[action.pool].atomic}},maxGas:10000000})
  } else {
    if (action.relayer_fee && (state.emode || address===action.recipient))
      throw Error('This wallet cannot earn a relay fee for this withdrawal.')
    hash = await mixerClient.invokeContract({...shared,entryId:MIXER_V6_ENTRIES.release,
      parameters:[valU8(action.denom_idx), valArray(action.ring_indices.map(valU64)),
        valBytes(action.key_image),valBytes(action.c0),valArray(action.responses.map(valBytes)),
        valAddr(action.recipient),valU64(action.relayer_fee),valU64(action.not_before_topo)],
      maxGas:gasForRing(action.ring_indices.length)})
  }
  if (!/^[a-f0-9]{64}$/.test(hash)) throw Error('Unknown submission status. Check wallet history before retrying.')
  return hash
}

export interface RelayerHealth {
  states?: string[]
  configured: boolean
  online: boolean
  relayCount?: number
  contract?: string
  relayer_address?: string
  relayer_balance_xel?: string
  relayer_balance_atomic?: number
  pool_counts?: Record<string, number>
  fee_bps?: number
  cooldown_topos?: number
  paused?: boolean
  emode?: boolean
  error?: string
}

export async function fetchRelayerHealth(): Promise<RelayerHealth> {
  try {
    const res = await fetch('/api/mixer/relayer', { cache: 'no-store' })
    if (!res.ok) return { configured: false, online: false, error: `HTTP ${res.status}` }
    return (await res.json()) as RelayerHealth
  } catch {
    return { configured: false, online: false, error: 'Relayer status unavailable' }
  }
}

export interface RelayPayload {
  denom_idx: number
  ring_indices: number[]
  key_image: string
  c0: string
  responses: string[]
  recipient: string
  relayer_fee: number
  not_before_topo: number
}

export async function submitViaRelayer(payload: RelayPayload, race = false): Promise<MixerTxResult> {
  if (V6_READ_ONLY) return { ok: false, hash: null, confirmed: false, message: V6_WARNING, explorerUrl: null }
  try {
    const res = await fetch(race ? '/api/mixer/relayer?race=1' : '/api/mixer/relayer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      tx_hash?: string
      hash?: string
      error?: string
      message?: string
    }
    if (!res.ok || data.ok === false) {
      return {
        ok: false,
        hash: null,
        confirmed: false,
        message: data.error || data.message || `Relayer rejected request (HTTP ${res.status})`,
        explorerUrl: null,
      }
    }
    const txHash = data.tx_hash || data.hash || null
    const { checkKeyImageSpent } = await import('./reader')
    let confirmed = false
    for (let i = 0; txHash && i < 15; i++) {
      await new Promise(resolve => setTimeout(resolve, 3000))
      if (await checkKeyImageSpent(payload.key_image)) {
        confirmed = true
        break
      }
    }
    return {
      ok: Boolean(txHash),
      hash: txHash,
      confirmed,
      message: confirmed
        ? 'Note spent on-chain. The reported transaction may differ from the winning relay.'
        : txHash
          ? 'Relay reported submission. Spend unconfirmed. Check note status before retrying.'
          : 'Relayer accepted proof.',
      explorerUrl: txHash ? explorerTxUrl(txHash) : null,
    }
  } catch (err) {
    return {
      ok: false,
      hash: null,
      confirmed: false,
      message: err instanceof Error ? err.message : 'Relayer request failed',
      explorerUrl: null,
    }
  }
}
