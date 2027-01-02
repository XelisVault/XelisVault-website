'use client'

import { create } from 'zustand'
import { XSWDClient, type XSWDAppData, type XSWDState } from './xswd'
import {
  createRelayedConnection,
  type RelayedConnection,
  type RelayerQRData,
} from './xswd-relay'
import { rpcCall } from './rpc'
import { valBool, valU64, type ValueCell } from './types'
import {
  CORE_V20_DEPLOYMENTS,
  CORE_V20_ENTRY_IDS,
  XEL_NATIVE_ASSET,
  explorerTxLink,
  type CoreNetworkId,
} from './core-v20'

export type CoreWalletMode = 'desktop' | 'relay' | null

export interface CoreTxOutcome {
  hash: string
  status: 'executed' | 'failed' | 'pending'
  explorerUrl: string
}

const CORE_APP_PERMISSIONS = [
  'get_network',
  'get_address',
  'get_balance',
  'track_asset',
  'build_transaction',
  'subscribe',
]

export const coreXswdClient = new XSWDClient()

function randomHexId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

function appDataFor(network: CoreNetworkId): Pick<XSWDAppData, 'name' | 'description' | 'permissions'> {
  return {
    name: 'XelisVault Core v20',
    description: `${network === 'mainnet' ? 'Mainnet' : 'Testnet 1.26'} veVLT staking, governance, and XVLT conversion. Review every tx.`,
    permissions: CORE_APP_PERMISSIONS,
  }
}

export function formatCoreConnectError(err: unknown, expectedNetwork: CoreNetworkId): string {
  const raw = err instanceof Error ? err.message : 'Connection failed'
  if (
    raw.includes('127.0.0.1:44325') ||
    raw.includes('localhost:44325') ||
    raw.toLowerCase().includes('reach the wallet')
  ) {
    return `Cannot reach a local XSWD wallet on ws://127.0.0.1:44325 or ws://localhost:44325. Make sure Genesix (or xelis_wallet) is running on ${expectedNetwork.toUpperCase()} with XSWD enabled, or switch to the "Web & mobile" QR relay tab (encrypted wss://relay.xelis.io).`
  }
  return raw
}

function checkAddressPrefix(addr: string, expectedNetwork: CoreNetworkId): boolean {
  const expectedPrefix = expectedNetwork === 'mainnet' ? 'xel:' : 'xet:'
  return typeof addr === 'string' && addr.startsWith(expectedPrefix) && addr.length >= 50
}

async function verifyConnectedCoreWallet(
  expectedNetwork: CoreNetworkId,
): Promise<{ address: string; network: CoreNetworkId }> {
  if (coreXswdClient.state !== 'connected') {
    throw new Error('Wallet is not connected.')
  }
  const address = await coreXswdClient.getAddress()
  let detected = ''
  try {
    const netRes = await coreXswdClient.call('wallet.get_network')
    detected = String(netRes ?? '').toLowerCase()
  } catch {
    try {
      const info = await coreXswdClient.getNodeInfo()
      detected = String(info?.network ?? info?.chain ?? '').toLowerCase()
    } catch {
      detected = ''
    }
  }
  const prefixOk = checkAddressPrefix(address, expectedNetwork)
  const netOk = !detected || detected === expectedNetwork
  if (!prefixOk || !netOk) {
    coreXswdClient.disconnect()
    const want = expectedNetwork === 'mainnet' ? 'MAINNET (xel:)' : 'TESTNET 1.26 (xet:)'
    throw new Error(
      `Wrong wallet network detected (${detected || 'prefix mismatch'}). Switch your wallet to ${want} and reconnect.`,
    )
  }
  return { address, network: expectedNetwork }
}

interface CoreWalletStore {
  state: XSWDState
  mode: CoreWalletMode
  network: CoreNetworkId
  address: string | null
  balances: {
    xel: bigint | null
    vlt: bigint | null
    xusd: bigint | null
    xvlt: bigint | null
  }
  balanceDenied: boolean
  error: string | null
  statusMessage: string | null
  modalOpen: boolean

  setNetwork: (net: CoreNetworkId) => void
  openModal: (preferredNetwork?: CoreNetworkId) => void
  closeModal: () => void
  clearError: () => void
  connectDesktop: (net?: CoreNetworkId) => Promise<void>
  connectRelay: (
    onQR: (qr: string | null, info?: { timeoutSeconds?: number }) => void,
    signal?: AbortSignal,
    net?: CoreNetworkId,
  ) => Promise<void>
  refreshBalances: () => Promise<void>
  disconnect: () => void
}

const EMPTY_BALANCES = { xel: null, vlt: null, xusd: null, xvlt: null }

export const useCoreWallet = create<CoreWalletStore>((set, get) => ({
  state: 'disconnected',
  mode: null,
  network: 'testnet',
  address: null,
  balances: EMPTY_BALANCES,
  balanceDenied: false,
  error: null,
  statusMessage: null,
  modalOpen: false,

  setNetwork: (net) => {
    const prev = get().network
    if (prev === net) return
    if (coreXswdClient.state !== 'disconnected') {
      coreXswdClient.disconnect()
    }
    set({
      network: net,
      state: 'disconnected',
      mode: null,
      address: null,
      balances: EMPTY_BALANCES,
      balanceDenied: false,
      error: null,
      statusMessage: null,
    })
  },

  openModal: (preferredNetwork) => {
    if (preferredNetwork && preferredNetwork !== get().network) {
      get().setNetwork(preferredNetwork)
    }
    set({ modalOpen: true })
  },
  closeModal: () => set({ modalOpen: false }),
  clearError: () => set({ error: null, statusMessage: null }),

  connectDesktop: async (net) => {
    const targetNet = net ?? get().network
    if (targetNet !== get().network) get().setNetwork(targetNet)
    set({ state: 'connecting', error: null, statusMessage: 'Opening local XSWD connection…' })
    try {
      const appData = appDataFor(targetNet)
      await coreXswdClient.connect(appData)
      coreXswdClient.prefetchPermissions(appData.permissions).catch(() => {})
      set({ statusMessage: `Verifying ${targetNet} address…` })
      const { address } = await verifyConnectedCoreWallet(targetNet)
      set({
        state: 'connected',
        mode: 'desktop',
        network: targetNet,
        address,
        error: null,
        statusMessage: null,
      })
      coreXswdClient.subscribe('balance_changed').catch(() => {})
      void get().refreshBalances()
    } catch (err) {
      coreXswdClient.disconnect()
      set({
        state: 'error',
        mode: null,
        address: null,
        balances: EMPTY_BALANCES,
        balanceDenied: false,
        statusMessage: null,
        error: formatCoreConnectError(err, targetNet),
      })
      throw err
    }
  },

  connectRelay: async (onQR, signal, net) => {
    const targetNet = net ?? get().network
    if (targetNet !== get().network) get().setNetwork(targetNet)
    let connection: RelayedConnection | null = null
    set({ state: 'connecting', error: null, statusMessage: 'Opening encrypted relay channel…' })
    try {
      const baseApp = appDataFor(targetNet)
      const appData: XSWDAppData = {
        id: randomHexId(),
        name: baseApp.name,
        description: baseApp.description,
        url: typeof window !== 'undefined' ? window.location.origin : null,
        permissions: baseApp.permissions,
      }
      connection = await createRelayedConnection({
        appData: {
          id: appData.id,
          name: appData.name,
          description: appData.description,
          url: appData.url ?? undefined,
          permissions: appData.permissions,
        },
        signal,
        onQRReady: (qr: RelayerQRData) => {
          set({ statusMessage: 'Waiting for your wallet to scan or approve the code…' })
          onQR(JSON.stringify(qr), { timeoutSeconds: 180 })
        },
        onError: () => onQR(null),
      })
      onQR(null)
      set({ statusMessage: 'Confirming wallet session…' })
      await coreXswdClient.connect(appData, connection.socket, connection.firstFrame)
      coreXswdClient.prefetchPermissions(appData.permissions).catch(() => {})
      set({ statusMessage: `Verifying ${targetNet} address…` })
      const { address } = await verifyConnectedCoreWallet(targetNet)
      set({
        state: 'connected',
        mode: 'relay',
        network: targetNet,
        address,
        error: null,
        statusMessage: null,
      })
      coreXswdClient.subscribe('balance_changed').catch(() => {})
      void get().refreshBalances()
    } catch (err) {
      try {
        connection?.close()
      } catch {
        /* ignore */
      }
      coreXswdClient.disconnect()
      onQR(null)
      const isCancelled =
        signal?.aborted || (err instanceof Error && err.message === 'Connection cancelled')
      if (isCancelled) {
        set({
          state: 'disconnected',
          mode: null,
          address: null,
          balances: EMPTY_BALANCES,
          balanceDenied: false,
          statusMessage: null,
          error: null,
        })
        return
      }
      set({
        state: 'error',
        mode: null,
        address: null,
        balances: EMPTY_BALANCES,
        balanceDenied: false,
        statusMessage: null,
        error: formatCoreConnectError(err, targetNet),
      })
      throw err
    }
  },

  refreshBalances: async () => {
    if (coreXswdClient.state !== 'connected') return
    const dep = CORE_V20_DEPLOYMENTS[get().network]
    const safeBal = async (asset: string): Promise<bigint | null> => {
      if (!/^[0-9a-fA-F]{64}$/.test(asset)) return null
      try {
        return await coreXswdClient.getBalance(asset)
      } catch {
        return null
      }
    }
    try {
      const [xel, vlt, xusd, xvlt] = await Promise.all([
        safeBal(XEL_NATIVE_ASSET),
        safeBal(dep.assets.VLT),
        safeBal(dep.assets.xUSD),
        safeBal(dep.assets.XVLT),
      ])
      set({
        balances: { xel, vlt, xusd, xvlt },
        balanceDenied: xel === null,
      })
    } catch {
      set({ balances: EMPTY_BALANCES, balanceDenied: true })
    }
  },

  disconnect: () => {
    if (coreXswdClient.state !== 'disconnected') coreXswdClient.disconnect()
    set({
      state: 'disconnected',
      mode: null,
      address: null,
      balances: EMPTY_BALANCES,
      balanceDenied: false,
      error: null,
      statusMessage: null,
    })
  },
}))

let coreSyncInitialized = false

export function initCoreWalletSync() {
  if (coreSyncInitialized) return
  coreSyncInitialized = true
  coreXswdClient.onStateChange((s, msg) => {
    if (s === 'disconnected' || s === 'error') {
      const cur = useCoreWallet.getState()
      if (cur.state === 'error' && cur.error) return
      useCoreWallet.setState({
        state: s,
        mode: null,
        address: null,
        balances: EMPTY_BALANCES,
        balanceDenied: false,
        statusMessage: null,
        error:
          s === 'error'
            ? formatCoreConnectError(msg ?? 'Wallet connection lost', cur.network)
            : null,
      })
    } else if (s === 'awaiting-approval') {
      useCoreWallet.setState({
        state: s,
        statusMessage: 'Waiting for approval in your wallet…',
      })
    }
  })

  let timer: ReturnType<typeof setTimeout> | null = null
  coreXswdClient.onNotification(() => {
    if (useCoreWallet.getState().state !== 'connected') return
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      void useCoreWallet.getState().refreshBalances()
    }, 900)
  })
}

// ---- Signed Contract Invocations (Core v20.2) ----

async function waitForExecution(
  hash: string,
  network: CoreNetworkId,
): Promise<'executed' | 'failed' | 'pending'> {
  type LogEvent = { type: string; value: unknown }
  for (let i = 0; i < 16; i++) {
    await new Promise((r) => setTimeout(r, 2500))
    const events = await rpcCall<LogEvent[]>('get_contract_logs', { caller: hash }, { network, retries: 1 }).catch(
      () => null,
    )
    if (!Array.isArray(events)) continue
    if (events.some((e) => e.type === 'exit_error' || (e.type === 'exit_code' && e.value !== 0))) {
      return 'failed'
    }
    if (events.some((e) => e.type === 'exit_code' && e.value === 0)) {
      return 'executed'
    }
  }
  return 'pending'
}

async function invokeCoreEntry(args: {
  network: CoreNetworkId
  contract: string
  entryId: number
  parameters: ValueCell[]
  deposits?: Record<string, { amount: bigint; private?: boolean }>
  maxGas?: number
}): Promise<CoreTxOutcome> {
  if (!/^[0-9a-fA-F]{64}$/.test(args.contract)) {
    throw new Error('This Core v20.2 contract is not deployed on the selected network yet.')
  }
  if (coreXswdClient.state !== 'connected') {
    throw new Error('Connect your XELIS wallet first.')
  }
  const hash = await coreXswdClient.invokeContract({
    contract: args.contract,
    entryId: args.entryId,
    parameters: args.parameters,
    deposits: args.deposits,
    maxGas: args.maxGas ?? 6_000_000,
    permission: 'all',
  })
  if (!/^[a-f0-9]{64}$/i.test(hash)) {
    throw new Error('Transaction did not return a valid hash. Check wallet history before retrying.')
  }
  const status = await waitForExecution(hash, args.network)
  void useCoreWallet.getState().refreshBalances()
  return {
    hash,
    status,
    explorerUrl: explorerTxLink(args.network, hash),
  }
}

export async function invokeConverterDeposit(
  network: CoreNetworkId,
  xvltAmountAtomic: bigint,
  xvltAssetOverride?: string,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  const xvltAsset = xvltAssetOverride || dep.assets.XVLT
  if (xvltAmountAtomic <= 0n) throw new Error('Enter a positive XVLT amount to burn.')
  return invokeCoreEntry({
    network,
    contract: dep.contracts.XVLTConverter,
    entryId: CORE_V20_ENTRY_IDS.XVLTConverter.deposit,
    parameters: [],
    deposits: { [xvltAsset]: { amount: xvltAmountAtomic, private: false } },
    maxGas: 6_000_000,
  })
}

export async function invokeConverterClaim(network: CoreNetworkId): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.XVLTConverter,
    entryId: CORE_V20_ENTRY_IDS.XVLTConverter.claim,
    parameters: [],
    maxGas: 6_000_000,
  })
}

export async function invokeGovStake(
  network: CoreNetworkId,
  vltAmountAtomic: bigint,
  lockTopos: bigint,
  vltAssetOverride?: string,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  const vltAsset = vltAssetOverride || dep.assets.VLT
  if (vltAmountAtomic <= 0n) throw new Error('Enter a positive VLT amount to lock.')
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.stake,
    parameters: [valU64(lockTopos)],
    deposits: { [vltAsset]: { amount: vltAmountAtomic, private: false } },
    maxGas: 8_000_000,
  })
}

export async function invokeGovExtendLock(
  network: CoreNetworkId,
  lockTopos: bigint,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.extend_lock,
    parameters: [valU64(lockTopos)],
    maxGas: 6_000_000,
  })
}

export async function invokeGovUnstake(network: CoreNetworkId): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.unstake,
    parameters: [],
    maxGas: 6_000_000,
  })
}

export async function invokeGovClaimRewards(network: CoreNetworkId): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.claim_rewards,
    parameters: [],
    maxGas: 8_000_000,
  })
}

export async function invokeGovVote(
  network: CoreNetworkId,
  proposalId: number,
  support: boolean,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.vote,
    parameters: [valU64(proposalId), valBool(support)],
    maxGas: 6_000_000,
  })
}

export async function invokeGovQueue(
  network: CoreNetworkId,
  proposalId: number,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.queue_proposal,
    parameters: [valU64(proposalId)],
    maxGas: 6_000_000,
  })
}

export async function invokeGovExecute(
  network: CoreNetworkId,
  proposalId: number,
): Promise<CoreTxOutcome> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  return invokeCoreEntry({
    network,
    contract: dep.contracts.Governance,
    entryId: CORE_V20_ENTRY_IDS.Governance.execute_proposal,
    parameters: [valU64(proposalId)],
    maxGas: 12_000_000,
  })
}
