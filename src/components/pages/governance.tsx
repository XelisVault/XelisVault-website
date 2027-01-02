'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  KeyRound,
  Lock,
  PieChart,
  RefreshCw,
  Scale,
  ShieldCheck,
  Unlock,
  Vote,
  Wallet,
} from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { CoreWalletModal } from '@/components/core/core-wallet-modal'
import {
  CORE_V20_CONSTANTS,
  CORE_V20_DEPLOYMENTS,
  GENESIS_ALLOCATION,
  VERIFIED_TESTNET_BENCHMARK,
  computeBoostBps,
  computeVotingPower,
  explorerContractLink,
  formatAtomic,
  formatToposDuration,
  readGovernanceState,
  type CoreNetworkId,
  type GovernanceLiveState,
  type ProposalStatus,
} from '@/lib/xelis/core-v20'
import {
  invokeGovClaimRewards,
  invokeGovExecute,
  invokeGovExtendLock,
  invokeGovQueue,
  invokeGovStake,
  invokeGovUnstake,
  invokeGovVote,
  useCoreWallet,
  type CoreTxOutcome,
} from '@/lib/xelis/core-wallet'
import { toAtomic } from '@/lib/xelis/types'

type GovTab = 'stake' | 'yield' | 'proposals' | 'genesis'

const GOV_TABS: { id: GovTab; label: string }[] = [
  { id: 'stake', label: '01 · Stake & Lock veVLT' },
  { id: 'yield', label: '02 · Real Yield (XEL + xUSD)' },
  { id: 'proposals', label: '03 · DAO Proposals' },
  { id: 'genesis', label: '04 · 10M Genesis & 10y Lock' },
]

interface LockPreset {
  id: string
  label: string
  sub: string
  days: number
  topos: bigint
}

const LOCK_PRESETS: LockPreset[] = [
  { id: '1w', label: '1 Week', sub: '1.02×', days: 7, topos: 120_960n },
  { id: '1m', label: '1 Month', sub: '1.08×', days: 30, topos: 518_400n },
  { id: '6m', label: '6 Months', sub: '1.50×', days: 182, topos: 3_144_960n },
  { id: '1y', label: '1 Year', sub: '2.00× Max', days: 365, topos: 6_307_200n },
  { id: '4y', label: '4 Years', sub: '2.00× Cap', days: 1460, topos: 25_228_800n },
  { id: '10y', label: '10 Years', sub: 'Founder Lock', days: 3650, topos: 63_072_000n },
  { id: '25y', label: '25 Years', sub: '2.00× Cap', days: 9125, topos: 157_680_000n },
  { id: '100y', label: '100 Years', sub: 'Hard Max', days: 36500, topos: 630_720_000n },
]

const STATUS_BADGE: Record<ProposalStatus, { label: string; cls: string }> = {
  active: { label: 'Voting Open', cls: 'border-vault/50 bg-vault/12 text-vault' },
  succeeded: { label: 'Ready to Queue', cls: 'border-xusd/50 bg-xusd/12 text-xusd' },
  queued: { label: 'In Timelock', cls: 'border-vlt/50 bg-vlt/12 text-vlt' },
  executable: { label: 'Executable', cls: 'border-vault/60 bg-vault/20 text-vault' },
  executed: { label: 'Executed', cls: 'border-border bg-card text-foreground' },
  defeated: { label: 'Defeated', cls: 'border-destructive/45 bg-destructive/10 text-destructive' },
  cancelled: { label: 'Cancelled', cls: 'border-border bg-ink text-muted-foreground' },
}

const BENCHMARK_PROPOSALS = [
  {
    id: 0,
    desc: 'StakedOracle.gov_set_cycle_params(12) — shorten testnet cycle for rapid validation',
    target: 'StakedOracle v3.2',
    status: 'executed' as const,
    note: 'Passed & executed via 48h/fast timelock',
  },
  {
    id: 1,
    desc: 'StakedOracle.gov_reset_circuit_breaker(0, $6.00) — recover after −45% crash stress test',
    target: 'StakedOracle v3.2',
    status: 'executed' as const,
    note: 'Cleared V7 auto-pause cleanly',
  },
  {
    id: 7,
    desc: 'VaultEngine_A.gov_transfer_xusd_ownership(VaultEngine_B) — native xUSD upgrade handoff',
    target: 'VaultEngine v5.3',
    status: 'executed' as const,
    note: 'Zero-downtime native asset migration',
  },
  {
    id: 8,
    desc: 'PSM.gov_set_vault_engine(VaultEngine_B) + FeeRouter.gov_set_vault_engine(VaultEngine_B)',
    target: 'PSM v1.1 + FeeRouter v1.2',
    status: 'executed' as const,
    note: 'Carried 200 xUSD PSM supply seamlessly',
  },
  {
    id: 16,
    desc: 'Full DAO Rotation: VLTAsset, StakedOracle, FeeRouter, PSM, XVLTConverter → GovProd_B',
    target: 'All Core v20.2 Modules',
    status: 'executed' as const,
    note: 'Stale governance rejected with notgov',
  },
]

function shortHash(h: string): string {
  return h.length > 18 ? `${h.slice(0, 10)}…${h.slice(-6)}` : h
}

function shortAddr(a: string): string {
  return a.length > 18 ? `${a.slice(0, 10)}…${a.slice(-6)}` : a
}

export function GovernancePage() {
  const {
    network,
    setNetwork,
    state: walletState,
    address,
    balances,
    openModal,
  } = useCoreWallet()

  const [tab, setTab] = useState<GovTab>('stake')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const [live, setLive] = useState<GovernanceLiveState | null>(null)
  const [loading, setLoading] = useState(true)
  const [rpcError, setRpcError] = useState<string | null>(null)

  // Staking form state
  const [stakeAmount, setStakeAmount] = useState('10000')
  const [lockDays, setLockDays] = useState<number>(365)
  const [stakeError, setStakeError] = useState<string | null>(null)

  // Real-yield calculator state
  const [yieldStakeVlt, setYieldStakeVlt] = useState(25_000)
  const [yieldLockDays, setYieldLockDays] = useState(365)
  const [yieldTotalStaked, setYieldTotalStaked] = useState(3_500_000)
  const [yieldMonthlyFeesUsd, setYieldMonthlyFeesUsd] = useState(120_000)
  const [yieldVltPriceUsd, setYieldVltPriceUsd] = useState(1.25)

  // Tx feedback
  const [txBusy, setTxBusy] = useState<string | null>(null)
  const [txOutcome, setTxOutcome] = useState<CoreTxOutcome | null>(null)
  const [txError, setTxError] = useState<string | null>(null)

  const loadState = useCallback(async (net: CoreNetworkId, addr: string | null) => {
    setLoading(true)
    setRpcError(null)
    try {
      const res = await readGovernanceState(net, addr)
      setLive(res)
    } catch (e: unknown) {
      setRpcError(e instanceof Error ? e.message : 'Unable to read XELIS RPC state.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadState(network, address)
  }, [network, address, loadState])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search).get('tab')
    if (q === 'stake' || q === 'yield' || q === 'proposals' || q === 'genesis') {
      setTab(q)
    }
  }, [])

  const connected = walletState === 'connected' && Boolean(address)
  const deployment = CORE_V20_DEPLOYMENTS[network]

  const lockTopos = useMemo(() => {
    const raw = BigInt(Math.max(7, Math.min(36_500, Math.round(lockDays)))) * 17_280n
    if (raw < CORE_V20_CONSTANTS.minLockTopos) return CORE_V20_CONSTANTS.minLockTopos
    if (raw > CORE_V20_CONSTANTS.maxLockTopos) return CORE_V20_CONSTANTS.maxLockTopos
    return raw
  }, [lockDays])

  const previewStake = useMemo(() => {
    const num = Number(stakeAmount)
    const atomic =
      /^\d+(\.\d{1,8})?$/.test(stakeAmount.trim()) && Number.isFinite(num) && num > 0
        ? toAtomic(stakeAmount.trim())
        : 0n
    const boostBps = computeBoostBps(lockTopos)
    const boostMult = Number(boostBps) / 10_000
    const vpAtomic = computeVotingPower(atomic, lockTopos)
    const unlockDate = new Date(Date.now() + Number(lockTopos) * 5_000)
    const unlockLabel = unlockDate.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    })
    return {
      atomic,
      boostMult,
      vpAtomic,
      unlockLabel,
      capped: lockTopos >= CORE_V20_CONSTANTS.boostCapTopos,
    }
  }, [stakeAmount, lockTopos])

  const yieldCalc = useMemo(() => {
    const userLockTopos = BigInt(Math.max(7, Math.min(36_500, yieldLockDays))) * 17_280n
    const userMult = Number(computeBoostBps(userLockTopos)) / 10_000
    const userVp = Math.max(0, yieldStakeVlt) * userMult
    // Assume average pool lock multiplier ~1.65x
    const poolVp = Math.max(userVp, yieldTotalStaked * 1.65)
    const stakerSharePct = poolVp > 0 ? (userVp / poolVp) * 100 : 0
    const annualStakerPoolUsd = yieldMonthlyFeesUsd * 12 * 0.45 // FeeRouter 45% to veVLT stakers
    const userAnnualUsd = annualStakerPoolUsd * (stakerSharePct / 100)
    const stakedValueUsd = Math.max(1, yieldStakeVlt * yieldVltPriceUsd)
    const aprPct = (userAnnualUsd / stakedValueUsd) * 100
    return {
      userMult,
      userVp,
      stakerSharePct,
      annualStakerPoolUsd,
      userAnnualUsd,
      aprPct,
    }
  }, [yieldStakeVlt, yieldLockDays, yieldTotalStaked, yieldMonthlyFeesUsd, yieldVltPriceUsd])

  const switchTab = (next: GovTab, focus = false) => {
    setTab(next)
    if (focus) {
      const idx = GOV_TABS.findIndex((t) => t.id === next)
      tabRefs.current[idx]?.focus()
    }
  }

  const handleTabKeyDown = (e: KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % GOV_TABS.length
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + GOV_TABS.length) % GOV_TABS.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = GOV_TABS.length - 1
    if (nextIdx != null) {
      e.preventDefault()
      switchTab(GOV_TABS[nextIdx].id, true)
    }
  }

  const validateStakeInput = (raw: string): bigint | null => {
    const trimmed = raw.trim()
    if (!trimmed) {
      setStakeError('Enter the VLT amount you want to stake and lock.')
      return null
    }
    if (!/^\d+(\.\d{1,8})?$/.test(trimmed)) {
      setStakeError('Use a valid positive number with up to 8 decimal places.')
      return null
    }
    const atomic = toAtomic(trimmed)
    if (atomic <= 0n) {
      setStakeError('Amount must be greater than 0 VLT.')
      return null
    }
    if (balances.vlt != null && atomic > balances.vlt) {
      setStakeError(`Exceeds connected wallet VLT balance (${formatAtomic(balances.vlt, 4)} VLT).`)
      return null
    }
    setStakeError(null)
    return atomic
  }

  const runGovTx = async (label: string, fn: () => Promise<CoreTxOutcome>) => {
    setTxError(null)
    setTxOutcome(null)
    if (!connected) {
      openModal(network)
      return
    }
    if (!live?.contractDeployed) {
      setTxError(
        network === 'mainnet'
          ? 'Mainnet Governance v3.2.0 activates with Core v20.2 in Jun–Jul 2027. Preview boost & yield curves above today.'
          : 'Governance v3.2.0 is awaiting fresh deployment on the current public 1.26 testnet chain.',
      )
      return
    }
    setTxBusy(label)
    try {
      const outcome = await fn()
      setTxOutcome(outcome)
      await loadState(network, address)
    } catch (err: unknown) {
      setTxError(err instanceof Error ? err.message : 'Governance transaction failed.')
    } finally {
      setTxBusy(null)
    }
  }

  const handleStakeSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const atomic = validateStakeInput(stakeAmount)
    if (atomic == null) return
    await runGovTx('stake', () => invokeGovStake(network, atomic, lockTopos, live?.vltAsset))
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-background">
      <Nav />
      <CoreWalletModal />

      <main className="flex-1 relative pt-32 md:pt-36">
        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pb-24">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-vault transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to home
          </a>

          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-border">
            <div className="max-w-3xl">
              <Reveal>
                <SectionLabel className="text-vlt">
                  Governance v3.2.0 · FeeRouter v1.2.0 · Core v20.2
                </SectionLabel>
              </Reveal>
              <Reveal delay={0.06}>
                <h1 className="mt-5 font-display text-4xl sm:text-5xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.02] text-foreground">
                  veVLT Staking &amp;
                  <span className="block italic font-light text-vlt">Sovereign DAO Governance.</span>
                </h1>
              </Reveal>
              <Reveal delay={0.12}>
                <p className="mt-5 text-base md:text-lg text-muted-foreground leading-relaxed">
                  Lock VLT for any horizon from <strong className="text-foreground font-medium">1 week to 100 years</strong>.
                  Voting weight and <strong className="text-vault font-medium">real XEL + xUSD yield</strong> scale linearly up
                  to a hard <strong className="text-vlt font-medium">2.0× cap at 1 year</strong> — letting founders lock 10
                  years on-chain for verifiable alignment without diluting community voters.
                </p>
              </Reveal>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
              <div className="inline-flex border border-border bg-ink/80" role="group" aria-label="Select XELIS network">
                {(['testnet', 'mainnet'] as const).map((net) => {
                  const active = network === net
                  return (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setNetwork(net)}
                      aria-pressed={active}
                      className={`min-h-10 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors ${
                        active
                          ? 'bg-vlt/15 text-vlt border-b-2 border-vlt'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {net === 'testnet' ? 'Testnet 1.26' : 'Mainnet 2027'}
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadState(network, address)}
                  disabled={loading}
                  aria-label="Refresh governance on-chain state"
                  className="btn-maison-ink inline-flex h-11 w-11 items-center justify-center disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => openModal(network)}
                  className="btn-maison-primary inline-flex h-11 items-center gap-2 rounded-[2px] px-5 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                >
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                  {connected && address ? shortAddr(address) : 'Connect Wallet'}
                </button>
              </div>
            </div>
          </div>

          {/* Live RPC Status Strip */}
          <div className="mt-8 border border-border bg-card/60 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
            <div className="flex items-center gap-2.5">
              <span
                className={`size-2 rounded-full ${
                  live?.contractDeployed
                    ? 'bg-vault'
                    : live?.chainOnline
                      ? 'bg-vlt'
                      : 'bg-muted-foreground'
                }`}
                aria-hidden="true"
              />
              <span className="text-foreground">{deployment.label}</span>
              <span className="text-foreground/25">/</span>
              <span className="text-muted-foreground tabular-nums">
                {live?.chainOnline
                  ? `Topo #${live.topoheight.toLocaleString('en-US')} · ${live.chainVersion || 'XELIS'}`
                  : 'Connecting to node RPC…'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-muted-foreground">
              <span className={live?.contractDeployed ? 'text-vault' : 'text-vlt'}>
                {live?.contractDeployed
                  ? 'Live On-Chain · GovProd v3.2.0'
                  : network === 'mainnet'
                    ? 'Pre-Launch · Jun–Jul 2027'
                    : 'Verified 263/263 · Awaiting 1.26 Re-Deploy'}
              </span>
              {deployment.contracts.Governance && (
                <a
                  href={explorerContractLink(network, deployment.contracts.Governance)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-vault transition-colors"
                >
                  {shortHash(deployment.contracts.Governance)}
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {rpcError && (
            <div role="alert" className="mt-4 border border-destructive/40 bg-destructive/10 p-4 text-xs font-mono text-destructive">
              RPC notice: {rpcError}
            </div>
          )}

          {/* 4-Column Protocol Telemetry */}
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 border border-border divide-y sm:divide-y-0 sm:divide-x divide-border bg-card/70">
            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {live?.contractDeployed ? 'Total VLT Locked' : 'Benchmark Founder Lock'}
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-vlt tabular-nums">
                {live?.contractDeployed
                  ? formatAtomic(live.totalStakedVltAtomic, 0)
                  : VERIFIED_TESTNET_BENCHMARK.founderLockVlt.toLocaleString('en-US')}{' '}
                <span className="text-base font-mono text-muted-foreground">VLT</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                {live?.contractDeployed
                  ? `of ${CORE_V20_CONSTANTS.vltMaxSupply.toLocaleString('en-US')} fixed cap`
                  : '10-year lock · 63,072,000 topos'}
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Total Voting Power (veVLT)
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                {live?.contractDeployed
                  ? formatAtomic(live.totalVotingPowerAtomic, 0)
                  : VERIFIED_TESTNET_BENCHMARK.founderLockVp.toLocaleString('en-US')}{' '}
                <span className="text-base font-mono text-muted-foreground">VP</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-vault">
                Hard 2.00× boost cap at 1 year
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Real-Yield Pool (FeeRouter 45%)
              </div>
              <div className="mt-3 font-display text-2xl font-semibold text-vault tabular-nums">
                {live?.contractDeployed
                  ? `${formatAtomic(live.unclaimedXelAtomic, 4)} XEL`
                  : `${VERIFIED_TESTNET_BENCHMARK.founderYieldXel.toFixed(4)} XEL`}
              </div>
              <div className="mt-1 font-mono text-xs text-xusd tabular-nums">
                +{' '}
                {live?.contractDeployed
                  ? `${formatAtomic(live.unclaimedXusdAtomic, 4)} xUSD`
                  : `${VERIFIED_TESTNET_BENCHMARK.founderYieldXusd.toFixed(4)} xUSD`}{' '}
                unclaimed
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                DAO Quorum &amp; Timelock
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                48h <span className="text-base font-mono text-muted-foreground">delay</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                10% Quorum · &gt;50% Approval · 1% Propose
              </div>
            </div>
          </div>

          {/* Global Transaction Feedback */}
          {txError && (
            <div role="alert" className="mt-6 border border-destructive/50 bg-destructive/10 p-4 text-xs font-mono text-destructive">
              {txError}
            </div>
          )}
          {txOutcome && (
            <div
              role="status"
              aria-live="polite"
              className="mt-6 border border-vault/45 bg-vault/10 p-4 text-xs font-mono flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <span className="text-vault uppercase tracking-[0.14em] font-semibold">
                  Transaction {txOutcome.status}:{' '}
                </span>
                <span className="text-foreground/90 break-all">{txOutcome.hash}</span>
              </div>
              <a
                href={txOutcome.explorerUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-vault hover:underline shrink-0"
              >
                Explorer <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          {/* Accessible 4-Tab Bar */}
          <div
            role="tablist"
            aria-label="veVLT Governance sections"
            data-accent="vlt"
            className="xv-tablist mt-10 border-b border-border"
          >
            {GOV_TABS.map((t, idx) => {
              const selected = tab === t.id
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el
                  }}
                  id={`gov-tab-${t.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => switchTab(t.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`px-5 py-4 font-mono text-xs uppercase tracking-[0.14em] transition-colors ${
                    selected ? 'text-vlt' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {t.label}
                </button>
              )
            })}
          </div>

          {/* ════════════════ TAB 01: STAKE & LOCK veVLT ════════════════ */}
          <div
            role="tabpanel"
            aria-labelledby="gov-tab-stake"
            hidden={tab !== 'stake'}
            className="pt-8"
          >
            <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-8 items-start">
              {/* Stake Form */}
              <form
                aria-labelledby="stake-form-title"
                onSubmit={(e) => void handleStakeSubmit(e)}
                noValidate
                className="border border-border bg-card/75 p-6 md:p-8 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vlt">
                      Governance.stake(lock_topos) · Entry 16
                    </div>
                    <h2 id="stake-form-title" className="mt-1 font-display text-2xl font-semibold text-foreground">
                      Lock VLT for veVLT Power &amp; Real Yield
                    </h2>
                  </div>
                  <Lock className="w-5 h-5 text-vlt" aria-hidden="true" />
                </div>

                <fieldset className="space-y-5">
                  <legend className="sr-only">VLT stake amount and lock duration</legend>

                  {/* Amount input */}
                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <label htmlFor="vlt-stake-amount" className="text-sm font-medium text-foreground">
                        VLT Amount to Lock
                      </label>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums">
                        Wallet: {balances.vlt != null ? `${formatAtomic(balances.vlt, 4)} VLT` : connected ? '—' : 'Not connected'}
                      </span>
                    </div>
                    <input
                      id="vlt-stake-amount"
                      name="vltAmount"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      value={stakeAmount}
                      aria-invalid={Boolean(stakeError)}
                      aria-describedby="vlt-stake-error"
                      onChange={(e) => {
                        setStakeAmount(e.target.value)
                        if (stakeError) setStakeError(null)
                      }}
                      onBlur={() => {
                        if (stakeAmount.trim()) validateStakeInput(stakeAmount)
                      }}
                      className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-vlt"
                    />
                    <p
                      id="vlt-stake-error"
                      role="alert"
                      aria-live="polite"
                      className={`mt-1.5 font-mono text-xs text-destructive ${stakeError ? '' : 'sr-only'}`}
                    >
                      {stakeError ?? ''}
                    </p>
                  </div>

                  {/* Lock Horizon Presets */}
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-sm font-medium text-foreground">Choose Lock Duration</span>
                      <span className="font-mono text-xs text-vlt tabular-nums">
                        {formatToposDuration(Number(lockTopos))} · {Number(lockTopos).toLocaleString('en-US')} topos
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LOCK_PRESETS.map((p) => {
                        const active = Math.abs(lockDays - p.days) <= 1
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setLockDays(p.days)}
                            className={`border px-3 py-2.5 text-left transition-colors ${
                              active
                                ? 'border-vlt bg-vlt/15 text-foreground'
                                : 'border-border bg-ink/70 text-muted-foreground hover:border-foreground/35 hover:text-foreground'
                            }`}
                          >
                            <div className="font-mono text-xs font-semibold">{p.label}</div>
                            <div className={`font-mono text-[10px] mt-0.5 ${active ? 'text-vlt' : 'text-muted-foreground'}`}>
                              {p.sub}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Custom Days Input */}
                  <div>
                    <div className="flex items-baseline justify-between mb-2">
                      <label htmlFor="vlt-lock-days" className="text-xs font-mono uppercase tracking-[0.14em] text-muted-foreground">
                        Custom Horizon (7 to 36,500 days / 100 years)
                      </label>
                      <span className="font-mono text-xs text-foreground tabular-nums">
                        Unlocks ≈ {previewStake.unlockLabel}
                      </span>
                    </div>
                    <input
                      id="vlt-lock-days"
                      type="number"
                      min={7}
                      max={36500}
                      step={1}
                      value={lockDays}
                      onChange={(e) => setLockDays(Math.max(7, Math.min(36500, Number(e.target.value) || 7)))}
                      className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground focus:border-vlt"
                    />
                  </div>
                </fieldset>

                {/* Live Boost Preview Box */}
                <div className="grid sm:grid-cols-3 gap-3 border border-vlt/35 bg-vlt/8 p-4 font-mono">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Boost Multiplier
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-vlt tabular-nums">
                      {previewStake.boostMult.toFixed(2)}×
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Voting Power Added
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">
                      {formatAtomic(previewStake.vpAtomic, 2)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Cap Status
                    </div>
                    <div className="mt-1.5 text-xs text-vault">
                      {previewStake.capped ? 'Max 2.00× Reached' : 'Linear Ramp → 1y'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={txBusy !== null}
                    className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    {txBusy === 'stake'
                      ? 'Awaiting wallet approval…'
                      : !connected
                        ? 'Connect Wallet to Stake VLT'
                        : 'Stake & Lock VLT'}
                  </button>
                  {connected && live?.user && live.user.stakedVltAtomic > 0n && (
                    <button
                      type="button"
                      disabled={txBusy !== null}
                      onClick={() => void runGovTx('extend', () => invokeGovExtendLock(network, lockTopos))}
                      className="btn-maison-ink inline-flex min-h-12 items-center justify-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em]"
                    >
                      {txBusy === 'extend' ? 'Extending…' : 'Extend Lock (Entry 17)'}
                    </button>
                  )}
                </div>
              </form>

              {/* Right Column: Boost Curve + Connected Position */}
              <div className="space-y-6">
                {/* Connected User veVLT Position */}
                <div className="border border-border bg-ink/75 p-6">
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-border">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                      Your Active veVLT Position
                    </span>
                    {connected && live?.user?.lockExpired ? (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vault">
                        Unlocked
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                        {connected ? 'On-chain storage' : 'Connect to inspect'}
                      </span>
                    )}
                  </div>

                  {connected && live?.user && live.user.stakedVltAtomic > 0n ? (
                    <div className="mt-4 space-y-4">
                      <div className="grid grid-cols-2 gap-4 font-mono">
                        <div>
                          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Locked VLT
                          </div>
                          <div className="mt-1 font-display text-2xl font-semibold text-vlt tabular-nums">
                            {formatAtomic(live.user.stakedVltAtomic, 4)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Voting Power
                          </div>
                          <div className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">
                            {formatAtomic(live.user.votingPowerAtomic, 4)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Unlock Topo
                          </div>
                          <div className="mt-1 text-sm text-foreground tabular-nums">
                            #{live.user.unlockTopo.toLocaleString('en-US')}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                            Remaining Lock
                          </div>
                          <div className="mt-1 text-sm text-vault tabular-nums">
                            {live.user.lockExpired
                              ? 'Ready to unstake'
                              : formatToposDuration(live.user.remainingLockTopos)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={txBusy !== null || !live.user.lockExpired}
                        onClick={() => void runGovTx('unstake', () => invokeGovUnstake(network))}
                        className="btn-maison-ink inline-flex min-h-11 w-full items-center justify-center gap-2 px-4 text-xs font-mono uppercase tracking-[0.14em] disabled:opacity-45"
                      >
                        <Unlock className="w-4 h-4" aria-hidden="true" />
                        {txBusy === 'unstake'
                          ? 'Unstaking…'
                          : live.user.lockExpired
                            ? 'Unstake VLT (Entry 18 · Always Ungated)'
                            : `Locked until topo #${live.user.unlockTopo.toLocaleString('en-US')}`}
                      </button>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-muted-foreground leading-relaxed">
                      {connected
                        ? 'No active veVLT lock found for this address on the selected network. Lock VLT on the left to start earning 45% of FeeRouter XEL + xUSD inflows.'
                        : 'Connect your Genesix desktop or mobile relay wallet to inspect your locked VLT, extend your horizon, or unstake after expiry.'}
                    </p>
                  )}
                </div>

                {/* Anti-Dilution Boost Curve Visual */}
                <div className="border border-border bg-card/60 p-6">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vlt">
                    Anti-Dilution Boost Curve
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-foreground">
                    10-year commitment, capped at 2.00× power
                  </h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    In <code className="font-mono text-foreground">Governance.slx v3.2.0</code>,{' '}
                    <code className="font-mono text-vault">eff_lock = min(lock_topos, 6_307_200)</code>.
                    Anyone can lock for 4y, 10y, or 100y as public skin-in-the-game proof, while boost stays
                    strictly capped at <strong className="text-foreground">2.00× at 1 year</strong> so community
                    participants are never out-boosted by mega-duration locks.
                  </p>

                  <div className="mt-5 space-y-2.5 font-mono text-xs">
                    {[
                      { label: '1 week (120,960 topos)', mult: '1.02×', pct: 51 },
                      { label: '6 months (3,144,960 topos)', mult: '1.50×', pct: 75 },
                      { label: '1 year (6,307,200 topos)', mult: '2.00× MAX', pct: 100 },
                      { label: '10 years (63,072,000 topos · Founder)', mult: '2.00× CAP', pct: 100 },
                      { label: '100 years (630,720,000 topos · Max)', mult: '2.00× CAP', pct: 100 },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="flex justify-between text-[11px] mb-1">
                          <span className="text-muted-foreground">{row.label}</span>
                          <span className="text-vlt font-semibold">{row.mult}</span>
                        </div>
                        <div className="h-1.5 bg-ink border border-border overflow-hidden">
                          <div className="h-full bg-vlt" style={{ width: `${row.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ════════════════ TAB 02: REAL YIELD (XEL + xUSD) ════════════════ */}
          <div
            role="tabpanel"
            aria-labelledby="gov-tab-yield"
            hidden={tab !== 'yield'}
            className="pt-8"
          >
            <div className="grid lg:grid-cols-[0.95fr_1.05fr] gap-8 items-start">
              {/* Live Claim Panel */}
              <div className="border border-border bg-card/75 p-6 md:p-8 space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                      FeeRouter v1.2.0 → Governance v3.2.0
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-foreground">
                      Claim Real Yield
                    </h2>
                  </div>
                  <Coins className="w-5 h-5 text-vault" aria-hidden="true" />
                </div>

                <p className="text-sm text-muted-foreground leading-relaxed">
                  <strong className="text-foreground">45% of all protocol fees</strong> (VaultEngine borrowing &amp;
                  redemption fees, PegStabilityModule 0.10% swaps, LaunchDEX v2, and PrivacyMixer) stream
                  autonomously via <code className="font-mono text-foreground">FeeRouter v1.2.0</code> into{' '}
                  <code className="font-mono text-foreground">Governance v3.2.0</code> O(1) accumulators. Claim
                  anytime without unlocking your VLT.
                </p>

                <div className="grid sm:grid-cols-2 gap-4 font-mono">
                  <div className="border border-vault/40 bg-vault/8 p-4">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-vault">
                      Claimable XEL Yield
                    </div>
                    <div className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
                      {connected && live?.user
                        ? formatAtomic(live.user.pendingXelAtomic, 6)
                        : '0.0000'}{' '}
                      <span className="text-sm text-muted-foreground">XEL</span>
                    </div>
                  </div>
                  <div className="border border-xusd/40 bg-xusd/8 p-4">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-xusd">
                      Claimable xUSD Yield
                    </div>
                    <div className="mt-2 font-display text-3xl font-semibold text-foreground tabular-nums">
                      {connected && live?.user
                        ? formatAtomic(live.user.pendingXusdAtomic, 6)
                        : '0.0000'}{' '}
                      <span className="text-sm text-muted-foreground">xUSD</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={txBusy !== null}
                  onClick={() => void runGovTx('claim', () => invokeGovClaimRewards(network))}
                  className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold disabled:opacity-50"
                >
                  {txBusy === 'claim'
                    ? 'Claiming XEL & xUSD…'
                    : !connected
                      ? 'Connect Wallet to Claim Real Yield'
                      : 'Claim XEL + xUSD Rewards (Entry 20)'}
                </button>

                <div className="border-t border-border pt-4 grid grid-cols-2 gap-3 text-xs font-mono text-muted-foreground">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em]">Stakers Share</div>
                    <div className="mt-1 text-vault font-semibold">45% (XEL + xUSD)</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em]">Stability / Buffer</div>
                    <div className="mt-1 text-xusd font-semibold">25%</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em]">Oracle Reporters</div>
                    <div className="mt-1 text-foreground font-semibold">15%</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em]">Treasury / Burn</div>
                    <div className="mt-1 text-vlt font-semibold">15%</div>
                  </div>
                </div>
              </div>

              {/* Interactive Real-Yield APR Simulator */}
              <div className="border border-border bg-ink/75 p-6 md:p-8 space-y-5">
                <div className="pb-4 border-b border-border">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vlt">
                    Non-Inflationary Revenue Model
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-foreground">
                    Estimate Annual Real Yield
                  </h3>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ry-stake" className="block text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1.5">
                      Your Staked VLT
                    </label>
                    <input
                      id="ry-stake"
                      type="number"
                      min={100}
                      max={10_000_000}
                      step={1000}
                      value={yieldStakeVlt}
                      onChange={(e) => setYieldStakeVlt(Math.max(0, Number(e.target.value) || 0))}
                      className="xv-input w-full border border-border bg-background px-3.5 font-mono text-foreground focus:border-vault"
                    />
                  </div>
                  <div>
                    <label htmlFor="ry-days" className="block text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1.5">
                      Lock Horizon (Days)
                    </label>
                    <input
                      id="ry-days"
                      type="number"
                      min={7}
                      max={36500}
                      step={30}
                      value={yieldLockDays}
                      onChange={(e) => setYieldLockDays(Math.max(7, Math.min(36500, Number(e.target.value) || 7)))}
                      className="xv-input w-full border border-border bg-background px-3.5 font-mono text-foreground focus:border-vault"
                    />
                  </div>
                  <div>
                    <label htmlFor="ry-fees" className="block text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1.5">
                      Monthly Protocol Fees (USD)
                    </label>
                    <input
                      id="ry-fees"
                      type="number"
                      min={1000}
                      step={10_000}
                      value={yieldMonthlyFeesUsd}
                      onChange={(e) => setYieldMonthlyFeesUsd(Math.max(0, Number(e.target.value) || 0))}
                      className="xv-input w-full border border-border bg-background px-3.5 font-mono text-foreground focus:border-vault"
                    />
                  </div>
                  <div>
                    <label htmlFor="ry-price" className="block text-xs font-mono uppercase tracking-[0.12em] text-muted-foreground mb-1.5">
                      Assumed VLT Price (USD)
                    </label>
                    <input
                      id="ry-price"
                      type="number"
                      min={0.05}
                      step={0.1}
                      value={yieldVltPriceUsd}
                      onChange={(e) => setYieldVltPriceUsd(Math.max(0.01, Number(e.target.value) || 0.01))}
                      className="xv-input w-full border border-border bg-background px-3.5 font-mono text-foreground focus:border-vault"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-xs mb-1">
                    <label htmlFor="ry-total" className="text-muted-foreground">
                      Total Protocol VLT Staked
                    </label>
                    <span className="text-foreground tabular-nums">
                      {yieldTotalStaked.toLocaleString('en-US')} / 10,000,000 VLT
                    </span>
                  </div>
                  <input
                    id="ry-total"
                    type="range"
                    min={500_000}
                    max={8_000_000}
                    step={250_000}
                    value={yieldTotalStaked}
                    onChange={(e) => setYieldTotalStaked(Number(e.target.value))}
                    className="w-full accent-vault cursor-pointer h-8"
                  />
                </div>

                <div className="grid sm:grid-cols-3 gap-3 border border-vault/35 bg-vault/8 p-4 font-mono">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Est. Real APR
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-vault tabular-nums">
                      {yieldCalc.aprPct.toFixed(1)}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Annual Payout
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">
                      ${yieldCalc.userAnnualUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Your VP Share
                    </div>
                    <div className="mt-1 font-display text-2xl font-semibold text-vlt tabular-nums">
                      {yieldCalc.stakerSharePct.toFixed(2)}%
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ════════════════ TAB 03: DAO PROPOSALS ════════════════ */}
          <div
            role="tabpanel"
            aria-labelledby="gov-tab-proposals"
            hidden={tab !== 'proposals'}
            className="pt-8"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                  Checkpointed Voting · Typed Cross-Contract Timelock
                </div>
                <h2 id="proposals-table-title" className="mt-1.5 font-display text-2xl md:text-3xl font-semibold text-foreground">
                  {live?.proposals.length ? 'Live On-Chain Proposals' : 'Verified Core v20.2 Governance Proposals'}
                </h2>
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                1% TVP to propose · 10% quorum · &gt;50% yes · 24h–7d timelock
              </div>
            </div>

            {live?.proposals && live.proposals.length > 0 ? (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby="proposals-table-title"
                className="xv-table-wrap border border-border bg-card/70"
              >
                <table className="xv-table text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                      <th scope="col" className="px-4 py-3.5">ID</th>
                      <th scope="col" className="px-4 py-3.5">Description &amp; Target</th>
                      <th scope="col" className="px-4 py-3.5">Status</th>
                      <th scope="col" className="px-4 py-3.5">Votes (For / Against)</th>
                      <th scope="col" className="px-4 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {live.proposals.map((p) => {
                      const badge = STATUS_BADGE[p.status]
                      return (
                        <tr key={p.id} className="hover:bg-ink/40">
                          <td data-label="ID" className="px-4 py-4 font-semibold text-vlt">
                            #{p.id}
                          </td>
                          <td data-label="Proposal" className="px-4 py-4 max-w-md">
                            <div className="text-foreground font-sans text-sm font-medium">{p.description}</div>
                            <div className="mt-1 text-[11px] text-muted-foreground">
                              Target {shortHash(p.target)} · entry #{p.chunkId}
                            </div>
                          </td>
                          <td data-label="Status" className="px-4 py-4">
                            <span className={`inline-block border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td data-label="Votes" className="px-4 py-4 tabular-nums">
                            <span className="text-vault">{formatAtomic(p.yesVotes, 0)}</span>
                            <span className="text-muted-foreground"> / </span>
                            <span className="text-destructive">{formatAtomic(p.noVotes, 0)}</span>
                          </td>
                          <td data-label="Actions" className="px-4 py-4 text-right">
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              {p.status === 'active' && !p.userVoted && (
                                <>
                                  <button
                                    type="button"
                                    disabled={txBusy !== null}
                                    onClick={() => void runGovTx(`vote-${p.id}`, () => invokeGovVote(network, p.id, true))}
                                    className="border border-vault/50 bg-vault/12 px-2.5 py-1.5 text-[10px] uppercase text-vault hover:bg-vault hover:text-primary-foreground"
                                  >
                                    Vote For
                                  </button>
                                  <button
                                    type="button"
                                    disabled={txBusy !== null}
                                    onClick={() => void runGovTx(`vote-${p.id}`, () => invokeGovVote(network, p.id, false))}
                                    className="border border-destructive/50 bg-destructive/10 px-2.5 py-1.5 text-[10px] uppercase text-destructive hover:bg-destructive hover:text-foreground"
                                  >
                                    Against
                                  </button>
                                </>
                              )}
                              {p.status === 'succeeded' && (
                                <button
                                  type="button"
                                  disabled={txBusy !== null}
                                  onClick={() => void runGovTx(`queue-${p.id}`, () => invokeGovQueue(network, p.id))}
                                  className="border border-xusd/50 bg-xusd/12 px-2.5 py-1.5 text-[10px] uppercase text-xusd"
                                >
                                  Queue
                                </button>
                              )}
                              {p.status === 'executable' && (
                                <button
                                  type="button"
                                  disabled={txBusy !== null}
                                  onClick={() => void runGovTx(`exec-${p.id}`, () => invokeGovExecute(network, p.id))}
                                  className="border border-vault bg-vault px-2.5 py-1.5 text-[10px] uppercase text-primary-foreground font-semibold"
                                >
                                  Execute
                                </button>
                              )}
                              {p.userVoted && (
                                <span className="text-[10px] text-muted-foreground py-1">Voted</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border border-border bg-ink/70 p-4 text-xs text-muted-foreground leading-relaxed">
                  Showing verified proposals executed during our{' '}
                  <strong className="text-foreground">263/263 PASS XELIS 1.26.0 testnet validation</strong>. Live
                  proposals on the selected network automatically appear here with direct{' '}
                  <code className="font-mono text-vault">vote()</code>,{' '}
                  <code className="font-mono text-xusd">queue_proposal()</code>, and{' '}
                  <code className="font-mono text-vlt">execute_proposal()</code> controls.
                </div>

                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="proposals-table-title"
                  className="xv-table-wrap border border-border bg-card/70"
                >
                  <table className="xv-table text-left text-xs font-mono">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        <th scope="col" className="px-4 py-3.5">ID</th>
                        <th scope="col" className="px-4 py-3.5">Action Executed On-Chain</th>
                        <th scope="col" className="px-4 py-3.5">Target Contract</th>
                        <th scope="col" className="px-4 py-3.5">Outcome</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {BENCHMARK_PROPOSALS.map((bp) => (
                        <tr key={bp.id}>
                          <td data-label="ID" className="px-4 py-4 font-semibold text-vlt">
                            #{bp.id}
                          </td>
                          <td data-label="Action" className="px-4 py-4">
                            <div className="text-foreground">{bp.desc}</div>
                            <div className="mt-1 text-[11px] text-muted-foreground">{bp.note}</div>
                          </td>
                          <td data-label="Target" className="px-4 py-4 text-xusd">
                            {bp.target}
                          </td>
                          <td data-label="Outcome" className="px-4 py-4">
                            <span className="inline-flex items-center gap-1 border border-vault/45 bg-vault/10 px-2 py-0.5 text-[10px] uppercase text-vault">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              Executed
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* ════════════════ TAB 04: 10M GENESIS & 10Y FOUNDER LOCK ════════════════ */}
          <div
            role="tabpanel"
            aria-labelledby="gov-tab-genesis"
            hidden={tab !== 'genesis'}
            className="pt-8 space-y-8"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vlt">
                  VLTAsset v1.2.0 · Hard Fixed Cap
                </div>
                <h2 id="genesis-table-title" className="mt-1.5 font-display text-2xl md:text-3xl font-semibold text-foreground">
                  10,000,000 VLT Genesis Distribution
                </h2>
              </div>
              <div className="font-mono text-xs text-muted-foreground">
                Zero inflation · Native XELIS MaxSupplyMode::Fixed(10M)
              </div>
            </div>

            {/* Proportional 8-Tranche Bar */}
            <div
              className="flex h-10 w-full overflow-hidden border border-border"
              role="img"
              aria-label="10 million VLT genesis distribution across 8 tranches totaling 100 percent"
            >
              {GENESIS_ALLOCATION.map((tr) => (
                <div
                  key={tr.id}
                  style={{ width: `${tr.pct}%`, backgroundColor: tr.color }}
                  title={`${tr.label}: ${tr.pct}% (${tr.amountVlt.toLocaleString('en-US')} VLT)`}
                  className="flex items-center justify-center font-mono text-[10px] font-bold text-black/90 border-r border-black/30 last:border-r-0 overflow-hidden"
                >
                  {tr.pct >= 8 ? `${tr.pct}%` : ''}
                </div>
              ))}
            </div>

            {/* Responsive Allocation Table */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="genesis-table-title"
              className="xv-table-wrap border border-border bg-card/70"
            >
              <table className="xv-table text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-border text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    <th scope="col" className="px-4 py-3.5">Tranche</th>
                    <th scope="col" className="px-4 py-3.5">Allocation</th>
                    <th scope="col" className="px-4 py-3.5">Share</th>
                    <th scope="col" className="px-4 py-3.5">Custody &amp; Enforcement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {GENESIS_ALLOCATION.map((tr) => (
                    <tr key={tr.id}>
                      <td data-label="Tranche" className="px-4 py-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="size-2.5 shrink-0"
                            style={{ backgroundColor: tr.color }}
                            aria-hidden="true"
                          />
                          <div>
                            <div className="font-sans text-sm font-semibold text-foreground">{tr.label}</div>
                            <div className="text-[11px] font-sans text-muted-foreground mt-0.5">{tr.lockNote}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Allocation" className="px-4 py-4 text-foreground font-semibold tabular-nums whitespace-nowrap">
                        {tr.amountVlt.toLocaleString('en-US')} VLT
                      </td>
                      <td data-label="Share" className="px-4 py-4 text-vlt font-semibold tabular-nums">
                        {tr.pct.toFixed(1)}%
                      </td>
                      <td data-label="Custody" className="px-4 py-4 text-muted-foreground">
                        {tr.custody}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Founder 10-Year Lock + Native MultiSig Reserves + XVLTConverter Callout */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className="border border-vlt/40 bg-vlt/8 p-5">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                  Founder Alignment Proof
                </div>
                <h3 className="mt-2.5 font-display text-lg font-semibold text-foreground">
                  1,500,000 VLT · 10-Year Lock
                </h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  100% locked inside <code className="font-mono text-foreground">Governance v3.2.0</code> for{' '}
                  <strong className="text-foreground">63,072,000 topos (10 years)</strong>, capped at{' '}
                  <strong className="text-foreground">3,000,000 VP (2.0×)</strong>, earning real XEL + xUSD yield
                  without touching principal.
                </p>
              </div>

              <div className="border border-vault/40 bg-vault/8 p-5">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  6-Address Native MultiSig
                </div>
                <h3 className="mt-2.5 font-display text-lg font-semibold text-foreground">
                  800,000 VLT Community Airdrop
                </h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Held exclusively inside a <strong className="text-foreground">6-address native XELIS MultiSig</strong>{' '}
                  wallet for PrivacyMixer users, testnet contributors, and mainnet expansion drops.
                </p>
              </div>

              <div className="border border-border bg-card/75 p-5">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-foreground">
                  <KeyRound className="w-4 h-4 text-xusd" aria-hidden="true" />
                  Pre-Launch Native MultiSig
                </div>
                <h3 className="mt-2.5 font-display text-lg font-semibold text-foreground">
                  800,000 VLT VaultChat Reserve
                </h3>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Safeguarded in a dedicated <strong className="text-foreground">native XELIS MultiSig wallet</strong>{' '}
                  until VaultChat v2.1 launches — funding E2E chat relayers, mobile apps, and strategic integrations.
                </p>
              </div>

              <div className="border border-xusd/40 bg-xusd/8 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                    <Scale className="w-4 h-4" aria-hidden="true" />
                    Legacy XVLT Holders
                  </div>
                  <h3 className="mt-2.5 font-display text-lg font-semibold text-foreground">
                    180,000 VLT Converter Pool
                  </h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    Immutable <code className="font-mono text-foreground">XVLTConverter v1.0.0</code> 2-week
                    burn-to-claim pro-rata migration pool (100:1 max cap).
                  </p>
                </div>
                <a
                  href="/convert"
                  className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.14em] text-xusd hover:underline"
                >
                  Open Converter <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* Bottom Protocol Guarantees Strip */}
          <div className="mt-16 pt-10 border-t border-border grid sm:grid-cols-3 gap-6 text-xs text-muted-foreground">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-vault shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-mono uppercase tracking-[0.14em] text-foreground">Irreversible DAO Lock</div>
                <p className="mt-1 leading-relaxed">
                  Calling <code className="font-mono text-foreground">lock_governance()</code> permanently deletes
                  admin override keys across VaultEngine, PSM, StakedOracle, FeeRouter, VLTAsset, and XVLTConverter.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Vote className="w-5 h-5 text-vlt shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-mono uppercase tracking-[0.14em] text-foreground">Checkpointed Snapshots</div>
                <p className="mt-1 leading-relaxed">
                  Binary-searched <code className="font-mono text-foreground">vp_at_topo()</code> checkpoints prevent
                  flash-stake governance attacks while dropping expired boost back to 1.0× automatically.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PieChart className="w-5 h-5 text-xusd shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-mono uppercase tracking-[0.14em] text-foreground">Governed Upgradability</div>
                <p className="mt-1 leading-relaxed">
                  Every Core v20.2 contract supports timelocked migration hooks (including native{' '}
                  <code className="font-mono text-foreground">xUSD</code> asset handoff) so the DAO can adopt future
                  XELIS VM upgrades cleanly.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
