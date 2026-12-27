// PrivacyMixer V6.2.1 — live MAINNET on-chain reader (node.xelis.io).
//
// Reads directly from the XELIS mainnet RPC via batched POSTs. Zero indexer,
// zero trusted backend: every stat displayed in the UI comes straight from
// PrivacyMixerV6 contract storage.

import { rpcBatchCached, rpcCall, type BatchCall } from '@/lib/xelis/rpc'
import { keyStr, parseCell } from '@/lib/xelis/types'
import {
  DEFAULT_COOLDOWN_TOPOS,
  DEFAULT_FEE_BPS,
  MIXER_V6_CONTRACT,
  XEL_ASSET,
} from './protocol'
import { spentKeyOf } from './crypto'

export interface MixerStats {
  topoheight: number
  contractBalanceAtomic: bigint
  totalDepositedAtomic: bigint
  totalReleasedAtomic: bigint
  pendingPoolAtomic: bigint
  notesIssued: number
  notesSpent: number
  activeNotes: number
  bountyPaidAtomic: bigint
  feesOwedAtomic: bigint
  feeBps: number
  cooldownTopos: number
  paused: boolean
  emode: boolean
  owner: string | null
  feeRecipient: string | null
  poolCounts: [number, number, number, number]
  solvencyOk: boolean
  fetchedAt: number
}

export interface PoolNote {
  index: number
  pkHex: string
  unlockTopo: number
}

function asBig(v: unknown): bigint {
  if (v == null) return 0n
  try {
    return BigInt(v as string | number | bigint)
  } catch {
    return 0n
  }
}

function asNum(v: unknown, fallback = 0): number {
  if (v == null) return fallback
  const n = Number(v)
  return Number.isFinite(n) ? n : fallback
}

function asBool(v: unknown): boolean {
  return v === true
}

function asStr(v: unknown): string | null {
  if (v == null) return null
  const s = String(v)
  return s.length > 0 ? s : null
}

function bytesToHexNormalized(v: unknown): string | null {
  if (typeof v === 'string') {
    const clean = v.trim().toLowerCase()
    return /^[0-9a-f]{64}$/.test(clean) ? clean : null
  }
  if (Array.isArray(v) && v.length === 32) {
    return v.map((b) => Number(b).toString(16).padStart(2, '0')).join('')
  }
  return null
}

const STAT_KEYS = [
  'version', 'td', 'tr', 'pd', 'ni', 'ns', 'bp', 'fo', 'fb', 'cd',
  'pz', 'em', 'own', 'frc',
  'cnt:0', 'cnt:1', 'cnt:2', 'cnt:3',
] as const

const STATS_CACHE_TTL_MS = 10_000
let statsCache: { value: MixerStats; expires: number } | null = null
let statsInFlight: Promise<MixerStats> | null = null

export function fetchMixerStats(force = false): Promise<MixerStats> {
  if (!force && statsCache && statsCache.expires > Date.now()) {
    return Promise.resolve(statsCache.value)
  }
  if (!force && statsInFlight) {
    return statsInFlight
  }

  const run = async (): Promise<MixerStats> => {
    const calls: BatchCall[] = STAT_KEYS.map((k) => ({
      method: 'get_contract_data',
      params: { contract: MIXER_V6_CONTRACT, key: keyStr(k) },
    }))

    const [infoRes, balRes, dataRes] = await Promise.all([
      rpcCall<{ topoheight?: number, network?: string }>('get_info', undefined, {
        network: 'mainnet',
        retries: 2,
        cacheTtlMs: 4000,
      }),
      rpcCall<{ data?: unknown; balance?: unknown } | unknown>(
        'get_contract_balance',
        { contract: MIXER_V6_CONTRACT, asset: XEL_ASSET },
        { network: 'mainnet', retries: 2, cacheTtlMs: 4000 },
      ).catch(() => null),
      rpcBatchCached(calls, { network: 'mainnet', retries: 2 }),
    ])

    const get = (key: (typeof STAT_KEYS)[number]): unknown => {
      const i = STAT_KEYS.indexOf(key)
      const entry = dataRes[i]
      if (!entry || entry.error || !entry.result?.data) return null
      return parseCell(entry.result.data)
    }

    if (infoRes.network !== 'mainnet' || !Number.isSafeInteger(infoRes.topoheight) ||
        get('version') !== 'PrivacyMixer v6.2.1' || get('fb') !== 30n || get('cd') !== 120n ||
        typeof get('em') !== 'boolean' || typeof get('pz') !== 'boolean' ||
        STAT_KEYS.some(key => !['version','em','pz','own','frc'].includes(key) && typeof get(key) !== 'bigint')) {
      throw Error('Could not verify the V6.2.1 mainnet contract. Refresh before continuing.')
    }

    let contractBalanceAtomic = 0n
    if (balRes && typeof balRes === 'object') {
      const obj = balRes as { data?: unknown; balance?: unknown }
      if (obj.data != null) contractBalanceAtomic = asBig(obj.data)
      else if (obj.balance != null) contractBalanceAtomic = asBig(obj.balance)
    } else if (balRes != null) {
      contractBalanceAtomic = asBig(balRes)
    }

    const totalDepositedAtomic = asBig(get('td'))
    const totalReleasedAtomic = asBig(get('tr'))
    const pendingPoolAtomic = asBig(get('pd'))
    const notesIssued = asNum(get('ni'))
    const notesSpent = asNum(get('ns'))
    const poolCounts: [number, number, number, number] = [
      asNum(get('cnt:0')),
      asNum(get('cnt:1')),
      asNum(get('cnt:2')),
      asNum(get('cnt:3')),
    ]

    if (poolCounts.reduce((sum,n) => sum+n,0) !== notesIssued ||
        (pendingPoolAtomic > 0n && balRes == null)) throw Error('Inconsistent pool data. Refresh to retry.')
    const result: MixerStats = {
      topoheight: asNum(infoRes?.topoheight),
      contractBalanceAtomic,
      totalDepositedAtomic,
      totalReleasedAtomic,
      pendingPoolAtomic,
      notesIssued,
      notesSpent,
      activeNotes: Math.max(0, notesIssued - notesSpent),
      bountyPaidAtomic: asBig(get('bp')),
      feesOwedAtomic: asBig(get('fo')),
      feeBps: asNum(get('fb'), DEFAULT_FEE_BPS),
      cooldownTopos: asNum(get('cd'), DEFAULT_COOLDOWN_TOPOS),
      paused: asBool(get('pz')),
      emode: asBool(get('em')),
      owner: asStr(get('own')),
      feeRecipient: asStr(get('frc')),
      poolCounts,
      solvencyOk: contractBalanceAtomic >= pendingPoolAtomic,
      fetchedAt: Date.now(),
    }
    statsCache = { value: result, expires: Date.now() + STATS_CACHE_TTL_MS }
    return result
  }

  statsInFlight = run().finally(() => {
    statsInFlight = null
  })
  return statsInFlight
}

export async function fetchPoolNotes(denomIdx: number, count: number): Promise<PoolNote[]> {
  if (count <= 0) return []
  const calls: BatchCall[] = []
  for (let i = 0; i < count; i++) {
    calls.push({
      method: 'get_contract_data',
      params: { contract: MIXER_V6_CONTRACT, key: keyStr(`pk:${denomIdx}:${i}`) },
    })
    calls.push({
      method: 'get_contract_data',
      params: { contract: MIXER_V6_CONTRACT, key: keyStr(`u:${denomIdx}:${i}`) },
    })
  }
  const results = await rpcBatchCached(calls, { network: 'mainnet', retries: 2 })
  const notes: PoolNote[] = []
  for (let i = 0; i < count; i++) {
    const pkEntry = results[i * 2]
    const uEntry = results[i * 2 + 1]
    const pkRaw = pkEntry && !pkEntry.error && pkEntry.result?.data
      ? parseCell(pkEntry.result.data)
      : null
    const uRaw = uEntry && !uEntry.error && uEntry.result?.data
      ? parseCell(uEntry.result.data)
      : null
    const pkHex = bytesToHexNormalized(pkRaw)
    if (!pkHex || !Number.isSafeInteger(asNum(uRaw)) || asNum(uRaw) <= 0) {
      throw new Error('Pool data incomplete. Try again after the node synchronizes.')
    }
    if (pkHex) {
      notes.push({
        index: i,
        pkHex,
        unlockTopo: asNum(uRaw),
      })
    }
  }
  return notes
}

export async function checkKeyImageSpent(kiHex: string): Promise<boolean> {
  try {
    const res = await rpcCall<{ data?: unknown }>(
      'get_contract_data',
      { contract: MIXER_V6_CONTRACT, key: keyStr(spentKeyOf(kiHex)) },
      { network: 'mainnet', retries: 2 },
    )
    const spent = parseCell(res?.data)
    if (typeof spent !== 'boolean') throw Error('Missing note status')
    return spent
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('No data found with requested key')) return false
    throw Error('Unable to verify whether this note was spent.')
  }
}

export type SpentStatus = 'unspent' | 'spent' | 'unknown'

/**
 * Normalize either a public storage nullifier (`ki:<64-hex>`) or a raw
 * 32-byte key image hex (`<64-hex>`) to the contract storage key format.
 */
export function normalizeSpentKey(input: string): string | null {
  const clean = input.trim().toLowerCase()
  if (/^ki:[0-9a-f]{64}$/.test(clean)) return clean
  if (/^[0-9a-f]{64}$/.test(clean)) return spentKeyOf(clean)
  return null
}

/**
 * Check live spent status on XELIS mainnet for any list of `ki:<64-hex>`
 * storage keys or raw `<64-hex>` key images. Returns a map keyed by each
 * normalized `ki:...` key. rpcBatchCached sends uncached HTTP batch POSTs
 * in chunks of BATCH_LIMIT (20). Network/unexpected errors map to 'unknown'
 * so the UI never falsely displays a spent note as available.
 */
export async function checkSpentKeysBatch(rawKeys: string[]): Promise<Record<string, SpentStatus>> {
  const unique = new Set<string>()
  for (const raw of rawKeys) {
    const norm = normalizeSpentKey(raw)
    if (norm) unique.add(norm)
  }
  const keys = [...unique]
  const out: Record<string, SpentStatus> = {}
  if (keys.length === 0) return out

  const calls: BatchCall[] = keys.map((k) => ({
    method: 'get_contract_data',
    params: { contract: MIXER_V6_CONTRACT, key: keyStr(k) },
  }))

  try {
    const results = await rpcBatchCached(calls, { network: 'mainnet', retries: 2 })
    keys.forEach((key, idx) => {
      const entry = results[idx]
      if (!entry) {
        out[key] = 'unknown'
        return
      }
      if (entry.error) {
        const msg = String(entry.error.message ?? '')
        out[key] = msg.includes('No data found with requested key') ? 'unspent' : 'unknown'
        return
      }
      const parsed = parseCell(entry.result?.data)
      if (parsed === true) out[key] = 'spent'
      else if (parsed === false) out[key] = 'unspent'
      else out[key] = 'unknown'
    })
  } catch {
    for (const key of keys) out[key] = 'unknown'
  }
  return out
}
