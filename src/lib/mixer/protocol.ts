// PrivacyMixer V6.1 ("Ring Dead-Drop") — MAINNET protocol bindings.
//
// Deployed and verified live on XELIS Mainnet:
//   Contract: 6a1f7c7e99d63db0d4839b569426107d576382f4cda39ee7dc1c69fc8c6231e8
//   Bytecode SHA-256: d4a448695ea1e606e93607c0aeae68228712d8686f7f2c7f6c3daf1fa3336853
//   Version: v6.1.1 (fixed-base DLEQ linkable ring signatures over Ristretto255 + Merlin v3)

export const MIXER_V6_CONTRACT =
  '6a1f7c7e99d63db0d4839b569426107d576382f4cda39ee7dc1c69fc8c6231e8'

export const MIXER_V6_BYTECODE_SHA256 =
  'd4a448695ea1e606e93607c0aeae68228712d8686f7f2c7f6c3daf1fa3336853'

export const MIXER_V6_VERSION = 'v6.1.1'

/** Native XEL asset hash (all zeroes on every XELIS network). */
export const XEL_ASSET = '0'.repeat(64)

/** Official XELIS mainnet explorer. */
export const EXPLORER_URL = 'https://explorer.xelis.io'

/** Average mainnet block/topo time in seconds. */
export const TOPO_SECONDS = 5

/** Entry-point chunk IDs in PrivacyMixerV6.slx (v6.1.1, declaration order). */
export const MIXER_V6_ENTRIES = {
  deposit: 11,
  release: 12,
  pause: 13,
  unpause: 14,
  emergency_exit: 15,
  raise_alarm: 16,
} as const

export interface MixerDenom {
  idx: 0 | 1 | 2 | 3
  xel: number
  label: string
  atomic: bigint
}

/** Fixed anonymity pool denominations (8 decimals). */
export const DENOMS: readonly MixerDenom[] = [
  { idx: 0, xel: 1, label: '1 XEL', atomic: 100_000_000n },
  { idx: 1, xel: 10, label: '10 XEL', atomic: 1_000_000_000n },
  { idx: 2, xel: 100, label: '100 XEL', atomic: 10_000_000_000n },
  { idx: 3, xel: 1000, label: '1,000 XEL', atomic: 100_000_000_000n },
] as const

export const MIN_RING_SIZE = 4
export const MAX_RING_SIZE = 32
export const RING_SIZE_OPTIONS = [4, 8, 16, 32] as const

/** Uniform protocol cooldown (topoheights; ~10 min at 5s/topo). */
export const DEFAULT_COOLDOWN_TOPOS = 120

/** Stale low-liquidity pool escape window (~30 days at 5s/topo). */
export const STALE_POOL_ESCAPE_TOPOS = 518_400

/** Protocol withdraw fee (basis points; hard-capped at 1.00%). */
export const DEFAULT_FEE_BPS = 30
export const MAX_FEE_BPS = 100

/** Maximum user-signed relayer fee (1.00 XEL in atomic units). */
export const MAX_RELAYER_FEE = 100_000_000n

export interface RelayerFeeTier {
  maxRing: number
  minFeeAtomic: bigint
  maxGas: number
}

/** Relayer fee & max_gas schedule matching scripts/mixer_relayer.py. */
export const RELAYER_FEE_TABLE: readonly RelayerFeeTier[] = [
  { maxRing: 4, minFeeAtomic: 4_000_000n, maxGas: 5_000_000 },
  { maxRing: 8, minFeeAtomic: 7_000_000n, maxGas: 10_000_000 },
  { maxRing: 16, minFeeAtomic: 13_000_000n, maxGas: 16_000_000 },
  { maxRing: 32, minFeeAtomic: 25_000_000n, maxGas: 28_000_000 },
] as const

export function gasForRing(k: number): number {
  for (const tier of RELAYER_FEE_TABLE) {
    if (k <= tier.maxRing) return tier.maxGas
  }
  return 28_000_000
}

export function minRelayerFeeForRing(k: number): bigint {
  for (const tier of RELAYER_FEE_TABLE) {
    if (k <= tier.maxRing) return tier.minFeeAtomic
  }
  return 25_000_000n
}

export function explorerTxUrl(hash: string): string {
  return `${EXPLORER_URL}/?tab=tx#tx=${hash}`
}

export function explorerContractUrl(hash: string): string {
  return `${EXPLORER_URL}/?tab=contract#contract=${hash}`
}

export function explorerAddressUrl(addr: string): string {
  return `${EXPLORER_URL}/?tab=account#account=${addr}`
}

export function formatXel(atomic: bigint | number | string | null | undefined, maxDecimals = 4): string {
  if (atomic == null) return '0'
  try {
    const val = Number(BigInt(atomic)) / 1e8
    return val.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxDecimals,
    })
  } catch {
    return '0'
  }
}

export function formatDurationTopos(topos: number): string {
  const secs = Math.max(0, Math.round(topos * TOPO_SECONDS))
  if (secs < 60) return `${secs}s`
  const mins = Math.floor(secs / 60)
  const rem = secs % 60
  if (mins < 60) return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`
  const hrs = Math.floor(mins / 60)
  const rmins = mins % 60
  return rmins > 0 ? `${hrs}h ${rmins}m` : `${hrs}h`
}

// Emergency rescue, topoheight 10666922. Keep this deployment read-only
// even when the RPC is unavailable or returns cached pre-rescue data.
export const V6_RESCUE_TX = '1b56d0b3c873892220c436bdd117073559ad377b0cd6e829b1418fe40fc0ee56'
export const V6_READ_ONLY = MIXER_V6_CONTRACT === '6a1f7c7e99d63db0d4839b569426107d576382f4cda39ee7dc1c69fc8c6231e8'
export const MIXER_UPDATE = 'We’re preparing an upgrade to PrivacyMixer that will use upcoming XELIS features.'
export const V6_WARNING = 'PrivacyMixer is unavailable while we prepare the upgrade.'
