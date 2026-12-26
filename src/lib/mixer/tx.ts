// PrivacyMixer V6.1 — mainnet transaction builders (XSWD + relayer proxy).
//
// Shares the same Launchpad XSWD singleton (getLaunchXSWDClient / useLaunchWallet)
// so a user connected on /launch stays connected on /mixer (both Genesix desktop
// and Web/Mobile QR relay).

import { getLaunchXSWDClient } from '@/lib/launch/xswd'
import { useLaunchWallet } from '@/lib/launch/wallet'
import { rpcCall } from '@/lib/xelis/rpc'
import { valAddr, valArray, valBytes, valU8, valU64 } from '@/lib/xelis/types'
import {
  DENOMS,
  MIXER_V6_CONTRACT,
  MIXER_V6_ENTRIES,
  V6_READ_ONLY,
  V6_WARNING,
  XEL_ASSET,
  explorerTxUrl,
  gasForRing,
} from './protocol'

export interface MixerTxResult {
  ok: boolean
  hash: string | null
  confirmed: boolean
  message: string
  explorerUrl: string | null
}

async function waitConfirmed(hash: string, maxAttempts = 30): Promise<boolean> {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 3000))
    try {
      const res = await rpcCall<{
        executed_in_block?: string
        topoheight?: number
        block_hash?: string
        blocks?: unknown[]
      }>('get_transaction', { hash }, { retries: 1, network: 'mainnet' })
      if (
        res &&
        (Boolean(res.executed_in_block) ||
          res.topoheight != null ||
          Boolean(res.block_hash) ||
          (Array.isArray(res.blocks) && res.blocks.length > 0))
      ) {
        return true
      }
    } catch {
      // still pending in mempool
    }
  }
  return false
}

export async function depositMixerTx(denomIdx: 0 | 1 | 2 | 3, pkHex: string): Promise<MixerTxResult> {
  if (V6_READ_ONLY) return { ok: false, hash: null, confirmed: false, message: V6_WARNING, explorerUrl: null }
  const client = getLaunchXSWDClient()
  if (client.state !== 'connected') {
    return {
      ok: false,
      hash: null,
      confirmed: false,
      message: 'Connect your XELIS mainnet wallet first.',
      explorerUrl: null,
    }
  }
  const denom = DENOMS[denomIdx]
  try {
    const hash = await client.invokeContract({
      contract: MIXER_V6_CONTRACT,
      entryId: MIXER_V6_ENTRIES.deposit,
      parameters: [valBytes(pkHex.toLowerCase())],
      deposits: { [XEL_ASSET]: { amount: denom.atomic } },
      maxGas: 5_000_000,
      permission: 'all',
    })
    if (!hash || hash === 'submitted') {
      return {
        ok: false,
        hash: null,
        confirmed: false,
        message: 'Wallet broadcast the deposit without returning a transaction hash.',
        explorerUrl: null,
      }
    }
    const confirmed = await waitConfirmed(hash)
    void useLaunchWallet.getState().refreshBalances()
    return {
      ok: true,
      hash,
      confirmed,
      message: confirmed
        ? `Deposited ${denom.label} into PrivacyMixer V6.1.`
        : `Deposit broadcast — confirming on-chain…`,
      explorerUrl: explorerTxUrl(hash),
    }
  } catch (err) {
    return {
      ok: false,
      hash: null,
      confirmed: false,
      message: err instanceof Error ? err.message : 'Deposit failed',
      explorerUrl: null,
    }
  }
}

export interface ReleaseTxArgs {
  denomIdx: 0 | 1 | 2 | 3
  ringIndices: readonly number[]
  keyImageHex: string
  c0Hex: string
  responsesHex: readonly string[]
  recipient: string
  relayerFeeAtomic: bigint
  notBeforeTopo: number
}

export async function releaseMixerTx(args: ReleaseTxArgs): Promise<MixerTxResult> {
  if (V6_READ_ONLY) return { ok: false, hash: null, confirmed: false, message: V6_WARNING, explorerUrl: null }
  const client = getLaunchXSWDClient()
  if (client.state !== 'connected') {
    return {
      ok: false,
      hash: null,
      confirmed: false,
      message: 'Connect your XELIS mainnet wallet first (or use a gasless relayer).',
      explorerUrl: null,
    }
  }
  try {
    const hash = await client.invokeContract({
      contract: MIXER_V6_CONTRACT,
      entryId: MIXER_V6_ENTRIES.release,
      parameters: [
        valU8(args.denomIdx),
        valArray(args.ringIndices.map((idx) => valU64(idx))),
        valBytes(args.keyImageHex.toLowerCase()),
        valBytes(args.c0Hex.toLowerCase()),
        valArray(args.responsesHex.map((r) => valBytes(r.toLowerCase()))),
        valAddr(args.recipient.trim()),
        valU64(args.relayerFeeAtomic),
        valU64(args.notBeforeTopo),
      ],
      maxGas: gasForRing(args.ringIndices.length),
      permission: 'all',
    })
    if (!hash || hash === 'submitted') {
      return {
        ok: false,
        hash: null,
        confirmed: false,
        message: 'Wallet broadcast the withdrawal without returning a transaction hash.',
        explorerUrl: null,
      }
    }
    const confirmed = await waitConfirmed(hash)
    void useLaunchWallet.getState().refreshBalances()
    return {
      ok: true,
      hash,
      confirmed,
      message: confirmed
        ? `Withdrawal confirmed — paid to ${args.recipient.slice(0, 14)}… with zero sender link.`
        : 'Withdrawal broadcast — confirming on-chain…',
      explorerUrl: explorerTxUrl(hash),
    }
  } catch (err) {
    return {
      ok: false,
      hash: null,
      confirmed: false,
      message: err instanceof Error ? err.message : 'Withdrawal failed',
      explorerUrl: null,
    }
  }
}

export interface RelayerHealth {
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
