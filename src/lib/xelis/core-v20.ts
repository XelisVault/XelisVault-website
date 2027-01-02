// ============================================================================
// XelisVault Core v20.2 — Canonical Protocol Registry, Constants & RPC Readers
// ============================================================================
// Matches XelisVault/xelis-vault @ d468ac7 (XELIS 1.26 / xelis-vm v2.0.0 / V7).
//
// Mainnet Launch Cutover:
//   When Core v20.2 contracts deploy to XELIS mainnet (target Jun–Jul 2027),
//   fill in `CORE_V20_DEPLOYMENTS.mainnet.contracts` + `.assets` and set
//   `live: true`. Every page (/convert, /governance, /solvency) immediately
//   switches to live mainnet on-chain state with zero UI changes.

import { getChainInfo, rpcBatchCached, type BatchCall } from './rpc'
import { NETWORKS, type NetworkId } from './networks'
import { keyStr, parseCell } from './types'

export type CoreNetworkId = NetworkId

export const CORE_V20_VERSION = 'Core v20.2'
export const XEL_NATIVE_ASSET = '0'.repeat(64)

/** Official legacy XVLT token on XELIS mainnet (18,000,000 fixed supply). */
export const MAINNET_LEGACY_XVLT_ASSET =
  '6c93165b7f6d67300cc0d408bcc09c592acb04160f609e4ca746ea2ab6e98296'

// ---- Exact Silex Protocol Constants (verified against contracts/*/*.slx) ----

export const CORE_V20_CONSTANTS = {
  blockTimeSec: 5,
  toposPerHour: 720,
  toposPerDay: 17_280,
  toposPerWeek: 120_960,
  twoWeeksTopos: 241_920,
  claimWindowDefaultTopos: 1_555_200, // ~90 days

  // Governance v3.2.0 lock & vote bounds
  minLockTopos: 120_960n, // 1 week
  boostCapTopos: 6_307_200n, // 1 year → max 2.00x voting & real-yield boost
  tenYearsTopos: 63_072_000n, // 10 years (Founder veVLT lock)
  maxLockTopos: 630_720_000n, // 100 years hard upper bound
  votingPeriodTopos: 120_960n, // 7 days
  minDelayTopos: 17_280n, // 24h timelock floor
  defaultDelayTopos: 34_560n, // 48h standard timelock
  maxDelayTopos: 120_960n, // 7d timelock ceiling
  quorumBps: 1000n, // 10% of TVP snapshot
  approvalBps: 5000n, // > 50% of cast votes
  proposalThresholdBps: 100n, // 1% of TVP
  bpsScale: 10_000n,
  rewardScale: 1_000_000_000_000n,

  // Tokenomics & Converter caps
  vltMaxSupply: 10_000_000,
  xvltLegacySupply: 18_000_000,
  converterPoolVlt: 180_000,
  airdropMultisigVlt: 800_000,
  airdropMultisigSigners: 6,
  vaultchatMultisigVlt: 800_000,
  founderLockVlt: 1_500_000,

  // VaultEngine v5.3.0 & PSM v1.1.0 ratios
  protocolMcrPct: 200,
  safeMcrPct: 201, // 1% safety cushion against 1-unit fee_index rounding at exact 200.00%
  lcrPct: 150,
  recoveryTcrPct: 220,
  stabilityFeeAprPct: 2,
  liquidationPenaltyPct: 10,
  psmDefaultFeeBps: 10, // 0.10%
} as const

/** Canonical 10,000,000 VLT Genesis Allocation (100.0% fixed supply). */
export interface GenesisTranche {
  id: string
  label: string
  amountVlt: number
  pct: number
  custody: string
  lockNote: string
  color: string
}

export const GENESIS_ALLOCATION: GenesisTranche[] = [
  {
    id: 'ecosystem',
    label: 'Community & Ecosystem',
    amountVlt: 2_700_000,
    pct: 27.0,
    custody: 'Governance Timelock',
    lockNote: 'Liquidity mining, Stability Pool incentives, grants & integrations',
    color: 'var(--vault)',
  },
  {
    id: 'treasury',
    label: 'DAO Treasury & Surplus Buffer',
    amountVlt: 2_000_000,
    pct: 20.0,
    custody: 'Governance v3.2 + FeeRouter',
    lockNote: 'Protocol-owned backstop, audits, & long-term runway under 48h timelock',
    color: 'var(--xusd)',
  },
  {
    id: 'dex-seed',
    label: 'VLT / XEL DEX Liquidity Seed',
    amountVlt: 1_500_000,
    pct: 15.0,
    custody: 'LaunchDEX v2 Permanent Pool',
    lockNote: 'Deep spot market floor paired with XEL on audited LaunchDEX v2',
    color: 'oklch(0.76 0.11 182)',
  },
  {
    id: 'founder',
    label: 'Founder 10-Year veVLT Lock',
    amountVlt: 1_500_000,
    pct: 15.0,
    custody: '100% Locked in Governance v3.2',
    lockNote: 'Sent to founder wallet then staked for 10 years (63,072,000 topos) — boost capped at 2.0x',
    color: 'var(--vlt)',
  },
  {
    id: 'airdrop',
    label: 'Community Airdrop Reserve',
    amountVlt: 800_000,
    pct: 8.0,
    custody: '6-Address Native MultiSig',
    lockNote: 'Early users, PrivacyMixer testers, VaultChat & mainnet expansion drops',
    color: 'oklch(0.78 0.08 135)',
  },
  {
    id: 'vaultchat',
    label: 'VaultChat & Strategic Reserve',
    amountVlt: 800_000,
    pct: 8.0,
    custody: 'Native MultiSig Wallet (Pre-Launch)',
    lockNote: 'Held in a dedicated native XELIS MultiSig until VaultChat v2.1 launches — E2E chat relayers, mobile & future modules',
    color: 'oklch(0.64 0.04 220)',
  },
  {
    id: 'oracles',
    label: 'Oracles & Security Bounties',
    amountVlt: 520_000,
    pct: 5.2,
    custody: 'Governance / Bug Bounty Escrow',
    lockNote: 'StakedOracle v3.2 reporter bootstrap rewards & white-hat vulnerability payouts',
    color: 'oklch(0.72 0.03 230)',
  },
  {
    id: 'xvlt-converter',
    label: 'XVLT → VLT Conversion Pool',
    amountVlt: 180_000,
    pct: 1.8,
    custody: 'XVLTConverter v1.0.0 (Immutable)',
    lockNote: '2-week burn-to-claim pro-rata pool for legacy XVLT holders (max 100 XVLT = 1 VLT)',
    color: 'oklch(0.86 0.12 68)',
  },
]

// ---- Exact 0-based Silex Chunk IDs (CI-verified against contracts/*/*.slx) ----

export const CORE_V20_ENTRY_IDS = {
  XVLTConverter: {
    deposit: 8,
    claim: 9,
  },
  Governance: {
    stake: 16,
    extend_lock: 17,
    unstake: 18,
    sync_rewards: 19,
    claim_rewards: 20,
    propose: 21,
    vote: 22,
    queue_proposal: 23,
    execute_proposal: 25,
    schedule_execute_proposal: 27,
    cancel_proposal: 28,
  },
  VaultEngine: {
    open_vault: 35,
    add_collateral: 36,
    borrow: 37,
    repay: 38,
    withdraw_collateral: 39,
    sp_deposit: 40,
    sp_withdraw: 41,
    liquidate: 43,
    redeem: 45,
  },
  PegStabilityModule: {
    swap_reserve_for_xusd: 13,
    swap_xusd_for_reserve: 14,
    flush_fees: 15,
  },
} as const

// ---- Network Deployment Manifest (Testnet v20.2 + Mainnet Launch Slots) ----

export interface CoreDeploymentManifest {
  network: CoreNetworkId
  label: string
  live: boolean
  xelisVersion: string
  statusSummary: string
  contracts: {
    VLTAsset: string
    XVLTConverter: string
    StakedOracle: string
    VaultEngine: string
    FeeRouter: string
    PegStabilityModule: string
    Governance: string
  }
  assets: {
    XEL: string
    VLT: string
    xUSD: string
    XVLT: string
    reserveUsd: string
  }
}

export const CORE_V20_DEPLOYMENTS: Record<CoreNetworkId, CoreDeploymentManifest> = {
  testnet: {
    network: 'testnet',
    label: 'XELIS 1.26 Public Testnet',
    live: true,
    xelisVersion: '1.26.0 (BlockVersion::V7)',
    statusSummary:
      'Verified end-to-end (263/263 checks PASS) on XELIS 1.26.0-ccdc92a4 across oracle slashing, circuit-breaker auto-pause, Stability Pool liquidation, BTreeStore redemptions, governed migration, 10y veVLT lock, and XVLTConverter.',
    contracts: {
      VLTAsset: '3fc1e5e561f3c7d9654b00f0d79f2662a0939f2566d58d9c9c9255322127da63',
      XVLTConverter: '8adf62a5a378a85879591131ba0be2ff03d44aa8a8596a898dfd7b1dab7dad4e',
      StakedOracle: 'a32ec6e2b5690c84b76b3fc393ce6030092184089372ab4f5a9028af5537657d',
      VaultEngine: 'c498d1112bb2acd7cdf44a654a184b2f0c9defbc9d0998d499c5fced20e9cdc2',
      FeeRouter: '5731907f17495ec28223c0e85af8c904c0f5b71c157b4111e2bf958adf854512',
      PegStabilityModule: '5e5177c7c9a95a7c4ed16959ee98ef89e64d40d88d0f7f85efeb8f08f6159d07',
      Governance: '63d8b3f72ac286e08e095dbcab8c1e765b3a221b18df982e8577c22098c5fdf3',
    },
    assets: {
      XEL: XEL_NATIVE_ASSET,
      VLT: '83441c2f64508c0a91d3a86d13749068fc503d25a30e453f36b53c010c0f5a4f',
      xUSD: 'a6b48fce45226ee6592319f13791c46a09f20ff66451d5ada6a5435344477ef0',
      XVLT: '8507af459b6604347402910dc37a1253d3ce4519fffff3cee37424f5db916357',
      reserveUsd: '464c314c557bba093f29d2becb9082b9b972d6a258c0f1d4706a4aaa5800bf98',
    },
  },
  mainnet: {
    network: 'mainnet',
    label: 'XELIS Mainnet · Jun–Jul 2027 Target',
    live: false,
    xelisVersion: 'Awaiting XELIS 1.26 Mainnet Hardfork',
    statusSummary:
      'Mainnet Core v20.2 deployment activates once XELIS 1.26 (xelis-vm v2.0.0) lands on mainnet and independent audit review concludes. Legacy XVLT asset hash is already verified.',
    contracts: {
      VLTAsset: '',
      XVLTConverter: '',
      StakedOracle: '',
      VaultEngine: '',
      FeeRouter: '',
      PegStabilityModule: '',
      Governance: '',
    },
    assets: {
      XEL: XEL_NATIVE_ASSET,
      VLT: '',
      xUSD: '',
      XVLT: MAINNET_LEGACY_XVLT_ASSET,
      reserveUsd: '',
    },
  },
}

/** Verified Public Testnet v20.2 benchmark run telemetry (263/263 PASS, Dec 31 2026). */
export const VERIFIED_TESTNET_BENCHMARK = {
  runVersion: '1.26.0-ccdc92a4',
  checksPassed: 263,
  contractBugs: 0,
  founderLockVlt: 1_500_000,
  founderLockVp: 3_000_000,
  founderLockUnlockTopo: 63_078_750,
  founderYieldXel: 0.09,
  founderYieldXusd: 0.0424,
  converterBurnedXvlt: 4_000_000,
  converterClaimedVlt: 180_000,
  converterDepositors: 2,
  migrationCarriedPsmXusd: 200,
  oracleOutlierSlashPct: 5,
  spLiquidationGainXel: 13.8264,
} as const

// ---- Exact Silex Math Helpers (bit-for-bit parity with .slx contracts) ----

/** Governance v3.2.0: boost_bps = 10000 + floor(min(lock, 1yr) * 10000 / 1yr). */
export function computeBoostBps(lockTopos: bigint): bigint {
  const clamped =
    lockTopos < CORE_V20_CONSTANTS.minLockTopos
      ? CORE_V20_CONSTANTS.minLockTopos
      : lockTopos > CORE_V20_CONSTANTS.maxLockTopos
        ? CORE_V20_CONSTANTS.maxLockTopos
        : lockTopos
  const effLock =
    clamped > CORE_V20_CONSTANTS.boostCapTopos ? CORE_V20_CONSTANTS.boostCapTopos : clamped
  return (
    CORE_V20_CONSTANTS.bpsScale +
    (effLock * CORE_V20_CONSTANTS.bpsScale) / CORE_V20_CONSTANTS.boostCapTopos
  )
}

/** Governance v3.2.0: vp = floor(amount * boost_bps / 10000). */
export function computeVotingPower(amountAtomic: bigint, lockTopos: bigint): bigint {
  if (amountAtomic <= 0n) return 0n
  return (amountAtomic * computeBoostBps(lockTopos)) / CORE_V20_CONSTANTS.bpsScale
}

/**
 * XVLTConverter v1.0.0 exact payout formula:
 *   denom = max(totalBurned, minDenom)
 *   payout = floor(userXvlt * poolVlt / denom)
 */
export function computeConverterPayout(
  userXvltAtomic: bigint,
  totalBurnedAtomic: bigint,
  poolVltAtomic: bigint,
  minDenomAtomic: bigint,
): bigint {
  if (userXvltAtomic <= 0n || poolVltAtomic <= 0n) return 0n
  const denom = totalBurnedAtomic > minDenomAtomic ? totalBurnedAtomic : minDenomAtomic
  if (denom <= 0n) return 0n
  return (userXvltAtomic * poolVltAtomic) / denom
}

export function formatToposDuration(topos: number): string {
  if (!Number.isFinite(topos) || topos <= 0) return '0m'
  const totalSec = Math.round(topos * CORE_V20_CONSTANTS.blockTimeSec)
  const years = Math.floor(totalSec / (365 * 86_400))
  const remAfterYears = totalSec % (365 * 86_400)
  const days = Math.floor(remAfterYears / 86_400)
  const hours = Math.floor((remAfterYears % 86_400) / 3600)
  const mins = Math.floor((remAfterYears % 3600) / 60)
  if (years >= 1) return days > 0 ? `${years}y ${days}d` : `${years}y`
  if (days >= 1) return hours > 0 ? `${days}d ${hours}h` : `${days}d`
  if (hours >= 1) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  return `${Math.max(1, mins)}m`
}

export function formatAtomic(atomic: bigint, decimals = 2): string {
  const whole = Number(atomic) / 1e8
  if (!Number.isFinite(whole)) return '0'
  return whole.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  })
}

export function explorerContractLink(network: CoreNetworkId, hash: string): string {
  return `${NETWORKS[network].explorer}/?tab=contract#contract=${hash}`
}

export function explorerTxLink(network: CoreNetworkId, hash: string): string {
  return `${NETWORKS[network].explorer}/?tab=tx#tx=${hash}`
}

// ---- Low-level batched storage reader (1.25 + 1.26 OwnedValue safe) ----

function toBigInt(v: unknown): bigint {
  if (typeof v === 'bigint') return v
  if (typeof v === 'number' && Number.isFinite(v)) return BigInt(Math.trunc(v))
  if (typeof v === 'string' && /^-?\d+$/.test(v)) return BigInt(v)
  return 0n
}

function toBool(v: unknown): boolean {
  return v === true || v === 'true' || v === 1 || v === 1n
}

function toStr(v: unknown): string {
  if (typeof v === 'string') return v
  if (v == null) return ''
  return String(v)
}

interface KeyQuery {
  contract: string
  key: string
}

async function readContractKeys(
  network: CoreNetworkId,
  queries: KeyQuery[],
): Promise<Map<string, unknown>> {
  const out = new Map<string, unknown>()
  const valid = queries.filter((q) => /^[0-9a-fA-F]{64}$/.test(q.contract))
  if (valid.length === 0) return out
  const calls: BatchCall[] = valid.map((q) => ({
    method: 'get_contract_data',
    params: { contract: q.contract, key: keyStr(q.key) },
  }))
  const results = await rpcBatchCached(calls, { network, retries: 2 })
  results.forEach((res, idx) => {
    const q = valid[idx]
    const mapKey = `${q.contract}:${q.key}`
    if (res?.result && res.result.data !== undefined) {
      out.set(mapKey, parseCell(res.result.data))
    } else {
      out.set(mapKey, null)
    }
  })
  return out
}

async function readContractBalances(
  network: CoreNetworkId,
  queries: { contract: string; asset: string }[],
): Promise<Map<string, bigint | null>> {
  const out = new Map<string, bigint | null>()
  const valid = queries.filter(
    (q) => /^[0-9a-fA-F]{64}$/.test(q.contract) && /^[0-9a-fA-F]{64}$/.test(q.asset),
  )
  if (valid.length === 0) return out
  const calls: BatchCall[] = valid.map((q) => ({
    method: 'get_contract_balance',
    params: { contract: q.contract, asset: q.asset },
  }))
  const results = await rpcBatchCached(calls, { network, retries: 2 })
  results.forEach((res, idx) => {
    const q = valid[idx]
    const mapKey = `${q.contract}:${q.asset}`
    if (res?.result && res.result.data !== undefined) {
      out.set(mapKey, toBigInt(parseCell(res.result.data)))
    } else {
      out.set(mapKey, null)
    }
  })
  return out
}

// ---- 1. XVLTConverter v1.0.0 Reader ----

export type ConverterPhase = 'uninitialized' | 'depositing' | 'claiming' | 'expired'

export interface ConverterLiveState {
  network: CoreNetworkId
  chainOnline: boolean
  chainVersion: string
  topoheight: number
  contractHash: string
  contractDeployed: boolean
  initialized: boolean
  paused: boolean
  govLocked: boolean
  xvltAsset: string
  vltAsset: string
  poolVltAtomic: bigint
  totalXvltBurnedAtomic: bigint
  claimedVltAtomic: bigint
  depositorCount: number
  startTopo: number
  endTopo: number
  claimDeadlineTopo: number
  minDenomXvltAtomic: bigint
  phase: ConverterPhase
  remainingDepositTopos: number
  remainingClaimTopos: number
  userDepositedXvltAtomic: bigint
  userClaimed: boolean
  userBlocked: boolean
  userEstimatedVltAtomic: bigint
}

export async function readConverterState(
  network: CoreNetworkId,
  userAddress?: string | null,
): Promise<ConverterLiveState> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  const ch = dep.contracts.XVLTConverter

  let chainOnline = false
  let chainVersion = ''
  let topoheight = 0
  try {
    const info = await getChainInfo(network)
    chainOnline = true
    chainVersion = String(info.version ?? '')
    topoheight = Number(info.topoheight ?? 0)
  } catch {
    chainOnline = false
  }

  const base: ConverterLiveState = {
    network,
    chainOnline,
    chainVersion,
    topoheight,
    contractHash: ch,
    contractDeployed: false,
    initialized: false,
    paused: false,
    govLocked: false,
    xvltAsset: dep.assets.XVLT,
    vltAsset: dep.assets.VLT,
    poolVltAtomic: BigInt(CORE_V20_CONSTANTS.converterPoolVlt) * 100_000_000n,
    totalXvltBurnedAtomic: 0n,
    claimedVltAtomic: 0n,
    depositorCount: 0,
    startTopo: 0,
    endTopo: 0,
    claimDeadlineTopo: 0,
    minDenomXvltAtomic: BigInt(CORE_V20_CONSTANTS.xvltLegacySupply) * 100_000_000n,
    phase: 'uninitialized',
    remainingDepositTopos: 0,
    remainingClaimTopos: 0,
    userDepositedXvltAtomic: 0n,
    userClaimed: false,
    userBlocked: false,
    userEstimatedVltAtomic: 0n,
  }

  if (!chainOnline || !ch) return base

  const keys = ['ini', 'pz', 'glk', 'xva', 'vlt', 'plv', 'txv', 'clv', 'dc', 'st', 'en', 'cd', 'mdn']
  if (userAddress) {
    keys.push(`dp:${userAddress}`, `cl:${userAddress}`, `bl:${userAddress}`)
  }

  const cells = await readContractKeys(
    network,
    keys.map((key) => ({ contract: ch, key })),
  )
  const get = (k: string) => cells.get(`${ch}:${k}`)

  // Detect whether contract storage exists on this chain
  if (get('ini') === null && get('plv') === null && get('pz') === null) {
    return base
  }

  const initialized = toBool(get('ini'))
  const paused = toBool(get('pz'))
  const govLocked = toBool(get('glk'))
  const xvltAsset = toStr(get('xva')) || dep.assets.XVLT
  const vltAsset = toStr(get('vlt')) || dep.assets.VLT
  const poolVltAtomic = toBigInt(get('plv'))
  const totalXvltBurnedAtomic = toBigInt(get('txv'))
  const claimedVltAtomic = toBigInt(get('clv'))
  const depositorCount = Number(toBigInt(get('dc')))
  const startTopo = Number(toBigInt(get('st')))
  const endTopo = Number(toBigInt(get('en')))
  const claimDeadlineTopo = Number(toBigInt(get('cd')))
  const minDenomXvltAtomic = toBigInt(get('mdn'))

  let phase: ConverterPhase = 'uninitialized'
  if (initialized) {
    if (topoheight < endTopo) phase = 'depositing'
    else if (topoheight <= claimDeadlineTopo) phase = 'claiming'
    else phase = 'expired'
  }

  const userDepositedXvltAtomic = userAddress ? toBigInt(get(`dp:${userAddress}`)) : 0n
  const userClaimed = userAddress ? toBool(get(`cl:${userAddress}`)) : false
  const userBlocked = userAddress ? toBool(get(`bl:${userAddress}`)) : false
  const userEstimatedVltAtomic = computeConverterPayout(
    userDepositedXvltAtomic,
    totalXvltBurnedAtomic,
    poolVltAtomic,
    minDenomXvltAtomic,
  )

  return {
    network,
    chainOnline,
    chainVersion,
    topoheight,
    contractHash: ch,
    contractDeployed: true,
    initialized,
    paused,
    govLocked,
    xvltAsset,
    vltAsset,
    poolVltAtomic,
    totalXvltBurnedAtomic,
    claimedVltAtomic,
    depositorCount,
    startTopo,
    endTopo,
    claimDeadlineTopo,
    minDenomXvltAtomic,
    phase,
    remainingDepositTopos: Math.max(0, endTopo - topoheight),
    remainingClaimTopos: Math.max(0, claimDeadlineTopo - topoheight),
    userDepositedXvltAtomic,
    userClaimed,
    userBlocked,
    userEstimatedVltAtomic,
  }
}

// ---- 2. Governance v3.2.0 Reader ----

export type ProposalStatus =
  | 'active'
  | 'succeeded'
  | 'queued'
  | 'executable'
  | 'executed'
  | 'defeated'
  | 'cancelled'

export interface GovernanceProposal {
  id: number
  proposer: string
  target: string
  chunkId: number
  actionType: number
  description: string
  startTopo: number
  endTopo: number
  delayTopos: number
  tvpSnapshot: bigint
  yesVotes: bigint
  noVotes: bigint
  etaTopo: number
  executed: boolean
  cancelled: boolean
  userVoted: boolean
  status: ProposalStatus
}

export interface GovernanceUserPosition {
  stakedVltAtomic: bigint
  votingPowerAtomic: bigint
  unlockTopo: number
  pendingXelAtomic: bigint
  pendingXusdAtomic: bigint
  lockExpired: boolean
  remainingLockTopos: number
}

export interface GovernanceLiveState {
  network: CoreNetworkId
  chainOnline: boolean
  chainVersion: string
  topoheight: number
  contractHash: string
  contractDeployed: boolean
  vltAsset: string
  xusdAsset: string
  totalStakedVltAtomic: bigint
  totalVotingPowerAtomic: bigint
  proposalCount: number
  guardianCount: number
  guardianQuorum: number
  paused: boolean
  unclaimedXelAtomic: bigint
  unclaimedXusdAtomic: bigint
  accXelPerVp: bigint
  accXusdPerVp: bigint
  proposals: GovernanceProposal[]
  user: GovernanceUserPosition | null
}

function deriveProposalStatus(
  p: Omit<GovernanceProposal, 'status'>,
  topoheight: number,
): ProposalStatus {
  if (p.cancelled) return 'cancelled'
  if (p.executed) return 'executed'
  if (p.etaTopo > 0) {
    return topoheight >= p.etaTopo ? 'executable' : 'queued'
  }
  if (topoheight <= p.endTopo) return 'active'
  const totalVotes = p.yesVotes + p.noVotes
  const quorumOk =
    p.tvpSnapshot > 0n &&
    totalVotes * CORE_V20_CONSTANTS.bpsScale >=
      p.tvpSnapshot * CORE_V20_CONSTANTS.quorumBps
  const approved =
    totalVotes > 0n &&
    p.yesVotes * CORE_V20_CONSTANTS.bpsScale >
      totalVotes * CORE_V20_CONSTANTS.approvalBps
  return quorumOk && approved ? 'succeeded' : 'defeated'
}

export async function readGovernanceState(
  network: CoreNetworkId,
  userAddress?: string | null,
): Promise<GovernanceLiveState> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  const ch = dep.contracts.Governance

  let chainOnline = false
  let chainVersion = ''
  let topoheight = 0
  try {
    const info = await getChainInfo(network)
    chainOnline = true
    chainVersion = String(info.version ?? '')
    topoheight = Number(info.topoheight ?? 0)
  } catch {
    chainOnline = false
  }

  const base: GovernanceLiveState = {
    network,
    chainOnline,
    chainVersion,
    topoheight,
    contractHash: ch,
    contractDeployed: false,
    vltAsset: dep.assets.VLT,
    xusdAsset: dep.assets.xUSD,
    totalStakedVltAtomic: 0n,
    totalVotingPowerAtomic: 0n,
    proposalCount: 0,
    guardianCount: 3,
    guardianQuorum: 2,
    paused: false,
    unclaimedXelAtomic: 0n,
    unclaimedXusdAtomic: 0n,
    accXelPerVp: 0n,
    accXusdPerVp: 0n,
    proposals: [],
    user: null,
  }

  if (!chainOnline || !ch) return base

  const keys = ['vlt', 'xua', 'tst', 'tvp', 'pc', 'gc', 'gq', 'pz', 'uxl', 'uxu', 'axp', 'aup']
  if (userAddress) {
    keys.push(
      `st:${userAddress}:am`,
      `st:${userAddress}:vp`,
      `st:${userAddress}:ul`,
      `st:${userAddress}:px`,
      `st:${userAddress}:pu`,
      `st:${userAddress}:rx`,
      `st:${userAddress}:ru`,
    )
  }

  const cells = await readContractKeys(
    network,
    keys.map((key) => ({ contract: ch, key })),
  )
  const get = (k: string) => cells.get(`${ch}:${k}`)

  if (get('tst') === null && get('tvp') === null && get('pc') === null) {
    return base
  }

  const vltAsset = toStr(get('vlt')) || dep.assets.VLT
  const xusdAsset = toStr(get('xua')) || dep.assets.xUSD
  const totalStakedVltAtomic = toBigInt(get('tst'))
  const totalVotingPowerAtomic = toBigInt(get('tvp'))
  const proposalCount = Number(toBigInt(get('pc')))
  const guardianCount = Number(toBigInt(get('gc')))
  const guardianQuorum = Number(toBigInt(get('gq')))
  const paused = toBool(get('pz'))
  const unclaimedXelAtomic = toBigInt(get('uxl'))
  const unclaimedXusdAtomic = toBigInt(get('uxu'))
  const accXelPerVp = toBigInt(get('axp'))
  const accXusdPerVp = toBigInt(get('aup'))

  let user: GovernanceUserPosition | null = null
  if (userAddress) {
    const am = toBigInt(get(`st:${userAddress}:am`))
    const vp = toBigInt(get(`st:${userAddress}:vp`))
    const ul = Number(toBigInt(get(`st:${userAddress}:ul`)))
    const pxStored = toBigInt(get(`st:${userAddress}:px`))
    const puStored = toBigInt(get(`st:${userAddress}:pu`))
    const rx = toBigInt(get(`st:${userAddress}:rx`))
    const ru = toBigInt(get(`st:${userAddress}:ru`))
    const accXelDue = (vp * accXelPerVp) / CORE_V20_CONSTANTS.rewardScale
    const accXusdDue = (vp * accXusdPerVp) / CORE_V20_CONSTANTS.rewardScale
    const pendingXelAtomic = pxStored + (accXelDue > rx ? accXelDue - rx : 0n)
    const pendingXusdAtomic = puStored + (accXusdDue > ru ? accXusdDue - ru : 0n)
    user = {
      stakedVltAtomic: am,
      votingPowerAtomic: vp,
      unlockTopo: ul,
      pendingXelAtomic,
      pendingXusdAtomic,
      lockExpired: am > 0n && topoheight >= ul,
      remainingLockTopos: Math.max(0, ul - topoheight),
    }
  }

  // Load up to the 12 most recent proposals in one batched wave
  const proposals: GovernanceProposal[] = []
  const maxShow = Math.min(proposalCount, 12)
  if (maxShow > 0) {
    const startId = Math.max(0, proposalCount - maxShow)
    const pQueries: KeyQuery[] = []
    const fields = ['pr', 'tg', 'ch', 'at', 'ds', 'st', 'en', 'dl', 'tv', 'yf', 'no', 'et', 'ex', 'ca']
    for (let pid = proposalCount - 1; pid >= startId; pid--) {
      for (const f of fields) {
        pQueries.push({ contract: ch, key: `p:${pid}:${f}` })
      }
      if (userAddress) {
        pQueries.push({ contract: ch, key: `vt:${pid}:${userAddress}` })
      }
    }
    const pCells = await readContractKeys(network, pQueries)
    const pg = (k: string) => pCells.get(`${ch}:${k}`)
    for (let pid = proposalCount - 1; pid >= startId; pid--) {
      const partial: Omit<GovernanceProposal, 'status'> = {
        id: pid,
        proposer: toStr(pg(`p:${pid}:pr`)),
        target: toStr(pg(`p:${pid}:tg`)),
        chunkId: Number(toBigInt(pg(`p:${pid}:ch`))),
        actionType: Number(toBigInt(pg(`p:${pid}:at`))),
        description: toStr(pg(`p:${pid}:ds`)) || `Governance Proposal #${pid}`,
        startTopo: Number(toBigInt(pg(`p:${pid}:st`))),
        endTopo: Number(toBigInt(pg(`p:${pid}:en`))),
        delayTopos: Number(toBigInt(pg(`p:${pid}:dl`))),
        tvpSnapshot: toBigInt(pg(`p:${pid}:tv`)),
        yesVotes: toBigInt(pg(`p:${pid}:yf`)),
        noVotes: toBigInt(pg(`p:${pid}:no`)),
        etaTopo: Number(toBigInt(pg(`p:${pid}:et`))),
        executed: toBool(pg(`p:${pid}:ex`)),
        cancelled: toBool(pg(`p:${pid}:ca`)),
        userVoted: userAddress ? toBool(pg(`vt:${pid}:${userAddress}`)) : false,
      }
      proposals.push({
        ...partial,
        status: deriveProposalStatus(partial, topoheight),
      })
    }
  }

  return {
    network,
    chainOnline,
    chainVersion,
    topoheight,
    contractHash: ch,
    contractDeployed: true,
    vltAsset,
    xusdAsset,
    totalStakedVltAtomic,
    totalVotingPowerAtomic,
    proposalCount,
    guardianCount,
    guardianQuorum,
    paused,
    unclaimedXelAtomic,
    unclaimedXusdAtomic,
    accXelPerVp,
    accXusdPerVp,
    proposals,
    user,
  }
}

// ---- 3. Core v20.2 Full Protocol Solvency Snapshot (/solvency) ----

export interface CoreV20SolvencySnapshot {
  network: CoreNetworkId
  chainOnline: boolean
  chainVersion: string
  topoheight: number
  anyDeployed: boolean
  vault: {
    hash: string
    deployed: boolean
    vaultCount: number
    totalCollateralXel: bigint
    totalDebtXusd: bigint
    spDepositedXusd: bigint
    psmMintedXusd: bigint
    psmCeilingXusd: bigint
    borrowPaused: boolean
    paused: boolean
    shutdown: boolean
    govLocked: boolean
    contractXelBalance: bigint
  }
  oracle: {
    hash: string
    deployed: boolean
    providers: number
    feeds: number
    totalStakedVlt: bigint
    spotPriceUsd: number
    twapPriceUsd: number
    circuitBreaker: boolean
    lastUpdateTopo: number
  }
  psm: {
    hash: string
    deployed: boolean
    paused: boolean
    feeInBps: number
    feeOutBps: number
    totalMintedXusd: bigint
    feesXusd: bigint
    govLocked: boolean
  }
  governance: {
    hash: string
    deployed: boolean
    totalStakedVlt: bigint
    totalVotingPower: bigint
    proposalCount: number
    unclaimedXel: bigint
    unclaimedXusd: bigint
  }
  converter: {
    hash: string
    deployed: boolean
    poolVlt: bigint
    totalXvltBurned: bigint
    claimedVlt: bigint
    depositors: number
    govLocked: boolean
  }
  feeRouter: {
    hash: string
    deployed: boolean
    distXel: bigint
    distXusd: bigint
    bufXel: bigint
    bufXusd: bigint
    stakersBps: number
    bufferBps: number
    oracleBps: number
    treasuryBps: number
  }
}

export async function readCoreV20Solvency(
  network: CoreNetworkId = 'testnet',
): Promise<CoreV20SolvencySnapshot> {
  const dep = CORE_V20_DEPLOYMENTS[network]
  const c = dep.contracts

  let chainOnline = false
  let chainVersion = ''
  let topoheight = 0
  try {
    const info = await getChainInfo(network)
    chainOnline = true
    chainVersion = String(info.version ?? '')
    topoheight = Number(info.topoheight ?? 0)
  } catch {
    chainOnline = false
  }

  const queries: KeyQuery[] = [
    // VaultEngine v5.3.0
    ...['vc', 'tcl', 'tpr', 'spd', 'pmm', 'pmc', 'bpz', 'pz', 'shd', 'glk'].map((key) => ({
      contract: c.VaultEngine,
      key,
    })),
    // StakedOracle v3.2.0
    ...['pc', 'fc', 'tst', 'f:0:px', 'f:0:tw', 'f:0:cb', 'f:0:tp'].map((key) => ({
      contract: c.StakedOracle,
      key,
    })),
    // PegStabilityModule v1.1.0
    ...['pz', 'fib', 'fob', 'tmm', 'fxu', 'glk'].map((key) => ({
      contract: c.PegStabilityModule,
      key,
    })),
    // Governance v3.2.0
    ...['tst', 'tvp', 'pc', 'uxl', 'uxu'].map((key) => ({
      contract: c.Governance,
      key,
    })),
    // XVLTConverter v1.0.0
    ...['plv', 'txv', 'clv', 'dc', 'glk'].map((key) => ({
      contract: c.XVLTConverter,
      key,
    })),
    // FeeRouter v1.2.0
    ...['dx', 'du', 'bx', 'bu', 'sst', 'sbf', 'sor', 'str'].map((key) => ({
      contract: c.FeeRouter,
      key,
    })),
  ]

  const [cells, balances] = chainOnline
    ? await Promise.all([
        readContractKeys(network, queries),
        readContractBalances(network, [{ contract: c.VaultEngine, asset: XEL_NATIVE_ASSET }]),
      ])
    : [new Map<string, unknown>(), new Map<string, bigint | null>()]

  const g = (contract: string, key: string) => cells.get(`${contract}:${key}`) ?? null

  const vaultDeployed = g(c.VaultEngine, 'vc') !== null || g(c.VaultEngine, 'tcl') !== null
  const oracleDeployed = g(c.StakedOracle, 'pc') !== null || g(c.StakedOracle, 'fc') !== null
  const psmDeployed = g(c.PegStabilityModule, 'fib') !== null || g(c.PegStabilityModule, 'pz') !== null
  const govDeployed = g(c.Governance, 'tst') !== null || g(c.Governance, 'tvp') !== null
  const convDeployed = g(c.XVLTConverter, 'plv') !== null || g(c.XVLTConverter, 'dc') !== null
  const frDeployed = g(c.FeeRouter, 'sst') !== null || g(c.FeeRouter, 'dx') !== null

  return {
    network,
    chainOnline,
    chainVersion,
    topoheight,
    anyDeployed:
      vaultDeployed || oracleDeployed || psmDeployed || govDeployed || convDeployed || frDeployed,
    vault: {
      hash: c.VaultEngine,
      deployed: vaultDeployed,
      vaultCount: Number(toBigInt(g(c.VaultEngine, 'vc'))),
      totalCollateralXel: toBigInt(g(c.VaultEngine, 'tcl')),
      totalDebtXusd: toBigInt(g(c.VaultEngine, 'tpr')),
      spDepositedXusd: toBigInt(g(c.VaultEngine, 'spd')),
      psmMintedXusd: toBigInt(g(c.VaultEngine, 'pmm')),
      psmCeilingXusd: toBigInt(g(c.VaultEngine, 'pmc')),
      borrowPaused: toBool(g(c.VaultEngine, 'bpz')),
      paused: toBool(g(c.VaultEngine, 'pz')),
      shutdown: toBool(g(c.VaultEngine, 'shd')),
      govLocked: toBool(g(c.VaultEngine, 'glk')),
      contractXelBalance: balances.get(`${c.VaultEngine}:${XEL_NATIVE_ASSET}`) ?? 0n,
    },
    oracle: {
      hash: c.StakedOracle,
      deployed: oracleDeployed,
      providers: Number(toBigInt(g(c.StakedOracle, 'pc'))),
      feeds: Number(toBigInt(g(c.StakedOracle, 'fc'))),
      totalStakedVlt: toBigInt(g(c.StakedOracle, 'tst')),
      spotPriceUsd: Number(toBigInt(g(c.StakedOracle, 'f:0:px'))) / 1e8,
      twapPriceUsd: Number(toBigInt(g(c.StakedOracle, 'f:0:tw'))) / 1e8,
      circuitBreaker: toBool(g(c.StakedOracle, 'f:0:cb')),
      lastUpdateTopo: Number(toBigInt(g(c.StakedOracle, 'f:0:tp'))),
    },
    psm: {
      hash: c.PegStabilityModule,
      deployed: psmDeployed,
      paused: toBool(g(c.PegStabilityModule, 'pz')),
      feeInBps: Number(toBigInt(g(c.PegStabilityModule, 'fib'))),
      feeOutBps: Number(toBigInt(g(c.PegStabilityModule, 'fob'))),
      totalMintedXusd: toBigInt(g(c.PegStabilityModule, 'tmm')),
      feesXusd: toBigInt(g(c.PegStabilityModule, 'fxu')),
      govLocked: toBool(g(c.PegStabilityModule, 'glk')),
    },
    governance: {
      hash: c.Governance,
      deployed: govDeployed,
      totalStakedVlt: toBigInt(g(c.Governance, 'tst')),
      totalVotingPower: toBigInt(g(c.Governance, 'tvp')),
      proposalCount: Number(toBigInt(g(c.Governance, 'pc'))),
      unclaimedXel: toBigInt(g(c.Governance, 'uxl')),
      unclaimedXusd: toBigInt(g(c.Governance, 'uxu')),
    },
    converter: {
      hash: c.XVLTConverter,
      deployed: convDeployed,
      poolVlt: toBigInt(g(c.XVLTConverter, 'plv')),
      totalXvltBurned: toBigInt(g(c.XVLTConverter, 'txv')),
      claimedVlt: toBigInt(g(c.XVLTConverter, 'clv')),
      depositors: Number(toBigInt(g(c.XVLTConverter, 'dc'))),
      govLocked: toBool(g(c.XVLTConverter, 'glk')),
    },
    feeRouter: {
      hash: c.FeeRouter,
      deployed: frDeployed,
      distXel: toBigInt(g(c.FeeRouter, 'dx')),
      distXusd: toBigInt(g(c.FeeRouter, 'du')),
      bufXel: toBigInt(g(c.FeeRouter, 'bx')),
      bufXusd: toBigInt(g(c.FeeRouter, 'bu')),
      stakersBps: Number(toBigInt(g(c.FeeRouter, 'sst'))) || 4500,
      bufferBps: Number(toBigInt(g(c.FeeRouter, 'sbf'))) || 2500,
      oracleBps: Number(toBigInt(g(c.FeeRouter, 'sor'))) || 1500,
      treasuryBps: Number(toBigInt(g(c.FeeRouter, 'str'))) || 1500,
    },
  }
}
