'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Flame,
  Lock,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { CoreWalletModal } from '@/components/core/core-wallet-modal'
import {
  CORE_V20_CONSTANTS,
  CORE_V20_DEPLOYMENTS,
  MAINNET_LEGACY_XVLT_ASSET,
  VERIFIED_TESTNET_BENCHMARK,
  computeConverterPayout,
  explorerContractLink,
  formatAtomic,
  formatToposDuration,
  readConverterState,
  type ConverterLiveState,
  type CoreNetworkId,
} from '@/lib/xelis/core-v20'
import {
  invokeConverterClaim,
  invokeConverterDeposit,
  useCoreWallet,
  type CoreTxOutcome,
} from '@/lib/xelis/core-wallet'
import { toAtomic } from '@/lib/xelis/types'
import { copyText } from '@/lib/clipboard'

const ATOMIC = 100_000_000n

function shortHash(h: string): string {
  return h.length > 18 ? `${h.slice(0, 10)}…${h.slice(-6)}` : h
}

function shortAddr(a: string): string {
  return a.length > 18 ? `${a.slice(0, 10)}…${a.slice(-6)}` : a
}

export function ConvertPage() {
  const {
    network,
    setNetwork,
    state: walletState,
    address,
    balances,
    openModal,
  } = useCoreWallet()

  const [live, setLive] = useState<ConverterLiveState | null>(null)
  const [loading, setLoading] = useState(true)
  const [rpcError, setRpcError] = useState<string | null>(null)

  // Deposit form state (validated on blur/submit, cleared on input)
  const [depositInput, setDepositInput] = useState('')
  const [confirmBurn, setConfirmBurn] = useState(false)
  const [depositError, setDepositError] = useState<string | null>(null)
  const [txBusy, setTxBusy] = useState<'deposit' | 'claim' | null>(null)
  const [txOutcome, setTxOutcome] = useState<CoreTxOutcome | null>(null)
  const [txError, setTxError] = useState<string | null>(null)

  // Interactive pro-rata payout simulator
  const [simHoldings, setSimHoldings] = useState(100_000)
  const [simTotalBurned, setSimTotalBurned] = useState(9_000_000)
  const [simCapMode, setSimCapMode] = useState<'capped' | 'prorata'>('capped')

  const [copiedId, setCopiedId] = useState<string | null>(null)

  const loadState = useCallback(
    async (net: CoreNetworkId, addr: string | null) => {
      setLoading(true)
      setRpcError(null)
      try {
        const res = await readConverterState(net, addr)
        setLive(res)
      } catch (e: unknown) {
        setRpcError(e instanceof Error ? e.message : 'Unable to read XELIS RPC state.')
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    void loadState(network, address)
  }, [network, address, loadState])

  const connected = walletState === 'connected' && Boolean(address)
  const deployment = CORE_V20_DEPLOYMENTS[network]
  const canTransact =
    connected && Boolean(live?.contractDeployed) && Boolean(live?.initialized) && !live?.userBlocked

  const simResult = useMemo(() => {
    const userAtomic = BigInt(Math.max(0, Math.round(simHoldings))) * ATOMIC
    const totalBurnedNum = Math.max(simHoldings, simTotalBurned)
    const totalAtomic = BigInt(Math.max(1, Math.round(totalBurnedNum))) * ATOMIC
    const poolAtomic = BigInt(CORE_V20_CONSTANTS.converterPoolVlt) * ATOMIC
    const minDenomAtomic =
      simCapMode === 'capped' ? BigInt(CORE_V20_CONSTANTS.xvltLegacySupply) * ATOMIC : 0n
    const payoutAtomic = computeConverterPayout(userAtomic, totalAtomic, poolAtomic, minDenomAtomic)
    const payoutVlt = Number(payoutAtomic) / 1e8
    const denomXvlt = Math.max(
      totalBurnedNum,
      simCapMode === 'capped' ? CORE_V20_CONSTANTS.xvltLegacySupply : 0,
    )
    const xvltPerVlt = denomXvlt > 0 ? denomXvlt / CORE_V20_CONSTANTS.converterPoolVlt : 100
    const poolSharePct = (payoutVlt / CORE_V20_CONSTANTS.converterPoolVlt) * 100
    const totalDistributedVlt =
      denomXvlt > 0 ? (totalBurnedNum / denomXvlt) * CORE_V20_CONSTANTS.converterPoolVlt : 0
    const unclaimedSweepVlt = Math.max(0, CORE_V20_CONSTANTS.converterPoolVlt - totalDistributedVlt)
    return {
      payoutVlt,
      xvltPerVlt,
      poolSharePct,
      totalDistributedVlt,
      unclaimedSweepVlt,
    }
  }, [simHoldings, simTotalBurned, simCapMode])

  const validateDeposit = (raw: string, requireCheckbox: boolean): bigint | null => {
    const trimmed = raw.trim()
    if (!trimmed) {
      setDepositError('Enter the XVLT amount you want to burn.')
      return null
    }
    if (!/^\d+(\.\d{1,8})?$/.test(trimmed)) {
      setDepositError('Use a valid positive number with up to 8 decimal places.')
      return null
    }
    const atomic = toAtomic(trimmed)
    if (atomic <= 0n) {
      setDepositError('Amount must be greater than 0 XVLT.')
      return null
    }
    if (balances.xvlt != null && atomic > balances.xvlt) {
      setDepositError(`Exceeds connected wallet balance (${formatAtomic(balances.xvlt, 4)} XVLT).`)
      return null
    }
    if (requireCheckbox && !confirmBurn) {
      setDepositError('Confirm that deposited XVLT is permanently burned on-chain.')
      return null
    }
    setDepositError(null)
    return atomic
  }

  const handleDepositSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setTxError(null)
    setTxOutcome(null)

    if (!connected) {
      openModal(network)
      return
    }
    if (!live?.contractDeployed || !live.initialized) {
      setTxError(
        network === 'mainnet'
          ? 'Mainnet XVLTConverter activates at Core v20.2 launch (target Jun–Jul 2027). Use the simulator on the right to preview your allocation.'
          : 'XVLTConverter is awaiting fresh deployment on the current public testnet chain.',
      )
      return
    }
    if (live.phase !== 'depositing') {
      setTxError('The 2-week deposit window is closed. Eligible depositors can claim VLT below.')
      return
    }
    if (live.userBlocked) {
      setTxError('This address is blocked from the conversion program.')
      return
    }

    const atomic = validateDeposit(depositInput, true)
    if (atomic == null) return

    setTxBusy('deposit')
    try {
      const outcome = await invokeConverterDeposit(network, atomic, live.xvltAsset)
      setTxOutcome(outcome)
      if (outcome.status === 'executed') {
        setDepositInput('')
        setConfirmBurn(false)
      }
      await loadState(network, address)
    } catch (err: unknown) {
      setTxError(err instanceof Error ? err.message : 'Deposit transaction failed.')
    } finally {
      setTxBusy(null)
    }
  }

  const handleClaim = async () => {
    setTxError(null)
    setTxOutcome(null)
    if (!connected) {
      openModal(network)
      return
    }
    if (!live?.contractDeployed || !live.initialized) {
      setTxError('Contract is not active on this network yet.')
      return
    }
    setTxBusy('claim')
    try {
      const outcome = await invokeConverterClaim(network)
      setTxOutcome(outcome)
      await loadState(network, address)
    } catch (err: unknown) {
      setTxError(err instanceof Error ? err.message : 'Claim transaction failed.')
    } finally {
      setTxBusy(null)
    }
  }

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyText(value)
    if (ok) {
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800)
    }
  }

  const phaseLabel = useMemo(() => {
    if (!live) return 'Reading RPC…'
    if (!live.contractDeployed) {
      return network === 'mainnet' ? 'Pre-Launch · Jun–Jul 2027' : 'Awaiting Fresh 1.26 Re-Deploy'
    }
    if (live.phase === 'depositing') {
      return `Deposit Open · ${formatToposDuration(live.remainingDepositTopos)} left`
    }
    if (live.phase === 'claiming') {
      return `Claim Open · ${formatToposDuration(live.remainingClaimTopos)} left`
    }
    if (live.phase === 'expired') return 'Claim Window Closed'
    return 'Awaiting Initialization'
  }, [live, network])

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

          {/* Header & Controls */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-border">
            <div className="max-w-3xl">
              <Reveal>
                <SectionLabel className="text-vlt">
                  XVLTConverter v1.0.0 · Core v20.2
                </SectionLabel>
              </Reveal>
              <Reveal delay={0.06}>
                <h1 className="mt-5 font-display text-4xl sm:text-5xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.02] text-foreground">
                  Legacy XVLT to
                  <span className="block italic font-light text-vlt">official VLT conversion.</span>
                </h1>
              </Reveal>
              <Reveal delay={0.12}>
                <p className="mt-5 text-base md:text-lg text-muted-foreground leading-relaxed">
                  An immutable, time-bounded <strong className="text-foreground font-medium">2-week burn-to-claim pool</strong>{' '}
                  of <strong className="text-vlt font-medium">180,000 VLT</strong> (1.8% of the 10M hard cap) for
                  legacy XVLT holders. Deposited XVLT is permanently burned on-chain; after the 2-week window closes,
                  every participant claims their exact proportional VLT share directly from the contract.
                </p>
              </Reveal>
            </div>

            {/* Network Switcher + Wallet Button */}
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
                  aria-label="Refresh converter on-chain state"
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

          {/* Live RPC Status Banner */}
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
              <span className={live?.contractDeployed ? 'text-vault' : 'text-vlt'}>{phaseLabel}</span>
              {deployment.contracts.XVLTConverter && (
                <a
                  href={explorerContractLink(network, deployment.contracts.XVLTConverter)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 hover:text-vault transition-colors"
                >
                  {shortHash(deployment.contracts.XVLTConverter)}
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

          {/* 4-Column Telemetry Ledger */}
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 border border-border divide-y sm:divide-y-0 sm:divide-x divide-border bg-card/70">
            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Fixed Conversion Pool
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-vlt tabular-nums">
                {live?.contractDeployed
                  ? formatAtomic(live.poolVltAtomic, 0)
                  : CORE_V20_CONSTANTS.converterPoolVlt.toLocaleString('en-US')}{' '}
                <span className="text-base font-mono text-muted-foreground">VLT</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                1.80% of 10,000,000 VLT hard cap
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Deposit Window
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                14 <span className="text-base font-mono text-muted-foreground">days</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                {live?.contractDeployed
                  ? `Topos ${live.startTopo.toLocaleString('en-US')} → ${live.endTopo.toLocaleString('en-US')}`
                  : `${CORE_V20_CONSTANTS.twoWeeksTopos.toLocaleString('en-US')} topos · 5s blocks`}
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {live?.contractDeployed ? 'XVLT Burned On-Chain' : 'Testnet Benchmark Burn'}
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                {live?.contractDeployed
                  ? formatAtomic(live.totalXvltBurnedAtomic, 2)
                  : VERIFIED_TESTNET_BENCHMARK.converterBurnedXvlt.toLocaleString('en-US')}{' '}
                <span className="text-base font-mono text-muted-foreground">XVLT</span>
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                {live?.contractDeployed
                  ? `${live.depositorCount} unique depositor${live.depositorCount === 1 ? '' : 's'}`
                  : `${VERIFIED_TESTNET_BENCHMARK.converterClaimedVlt.toLocaleString('en-US')} VLT claimed · 0 remaining`}
              </div>
            </div>

            <div className="p-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                Hard Anti-Sniping Cap
              </div>
              <div className="mt-3 font-display text-3xl font-semibold text-vault tabular-nums">
                100 : 1
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                min_denom = 18M XVLT max ratio guard
              </div>
            </div>
          </div>

          {/* Two-Column Interactive Workbench */}
          <div className="mt-10 grid lg:grid-cols-[1.05fr_0.95fr] gap-8 items-start">
            {/* LEFT: Burn & Claim Action Terminal */}
            <section
              aria-labelledby="convert-action-heading"
              className="border border-border bg-card/75 p-6 md:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-border">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vlt">
                    On-Chain Burn &amp; Claim Terminal
                  </div>
                  <h2
                    id="convert-action-heading"
                    className="mt-1.5 font-display text-2xl font-semibold text-foreground"
                  >
                    Convert Legacy XVLT
                  </h2>
                </div>
                <span className="border border-border bg-ink px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  entry_id 8 &amp; 9
                </span>
              </div>

              {!live?.contractDeployed && (
                <div className="mt-5 border border-vlt/35 bg-vlt/8 p-4 text-xs leading-relaxed text-muted-foreground">
                  <strong className="text-vlt font-mono uppercase tracking-[0.12em]">
                    {network === 'mainnet' ? 'Mainnet Launch Ready' : 'Testnet 1.26 Note'}:
                  </strong>{' '}
                  {network === 'mainnet'
                    ? 'XVLTConverter v1.0.0 goes live on XELIS mainnet alongside XELIS 1.26 (target Jun–Jul 2027). Use the simulator on the right to calculate your exact payout today.'
                    : 'Public XELIS 1.26 testnet reset/reorged after our 263/263 PASS verification run. Once re-deployed, live burn & claim transactions execute directly from this form.'}
                </div>
              )}

              {/* Connected user live position summary */}
              {connected && address && (
                <div className="mt-5 grid sm:grid-cols-3 gap-3 text-xs font-mono">
                  <div className="border border-border bg-ink/70 p-3.5">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Wallet XVLT
                    </div>
                    <div className="mt-1.5 text-base font-semibold text-foreground tabular-nums">
                      {balances.xvlt != null ? formatAtomic(balances.xvlt, 4) : '—'}
                    </div>
                  </div>
                  <div className="border border-border bg-ink/70 p-3.5">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Your Burned XVLT
                    </div>
                    <div className="mt-1.5 text-base font-semibold text-vlt tabular-nums">
                      {live ? formatAtomic(live.userDepositedXvltAtomic, 4) : '0'}
                    </div>
                  </div>
                  <div className="border border-border bg-ink/70 p-3.5">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      Est. VLT Claim
                    </div>
                    <div className="mt-1.5 text-base font-semibold text-vault tabular-nums">
                      {live ? formatAtomic(live.userEstimatedVltAtomic, 4) : '0'}
                    </div>
                  </div>
                </div>
              )}

              {live?.userBlocked && (
                <div
                  role="alert"
                  className="mt-5 border border-destructive/50 bg-destructive/10 p-4 flex items-start gap-3 text-xs text-destructive"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    This address is flagged on the pre-lock exploit exclusion list (`bl:&lt;addr&gt;`) and cannot deposit into XVLTConverter.
                  </span>
                </div>
              )}

              {/* Step 1: Accessible Deposit / Burn Form */}
              <form
                aria-labelledby="burn-form-legend"
                onSubmit={(e) => void handleDepositSubmit(e)}
                noValidate
                className="mt-6 space-y-5"
              >
                <fieldset className="space-y-4">
                  <legend
                    id="burn-form-legend"
                    className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-foreground"
                  >
                    <Flame className="w-3.5 h-3.5 text-vlt" aria-hidden="true" />
                    Step 01 · Burn XVLT During 2-Week Window
                  </legend>

                  <div>
                    <div className="flex items-baseline justify-between gap-2 mb-2">
                      <label htmlFor="xvlt-burn-amount" className="text-sm font-medium text-foreground">
                        XVLT amount to burn
                      </label>
                      {balances.xvlt != null && balances.xvlt > 0n && (
                        <div className="flex items-center gap-1.5">
                          {[25, 50, 100].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => {
                                const part = (balances.xvlt! * BigInt(pct)) / 100n
                                setDepositInput((Number(part) / 1e8).toString())
                                setDepositError(null)
                              }}
                              className="border border-border bg-ink px-2 py-0.5 font-mono text-[10px] text-muted-foreground hover:border-vlt hover:text-vlt"
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <input
                      id="xvlt-burn-amount"
                      name="xvltAmount"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="e.g. 50000"
                      value={depositInput}
                      aria-invalid={Boolean(depositError)}
                      aria-describedby="xvlt-burn-hint xvlt-burn-error"
                      onChange={(e) => {
                        setDepositInput(e.target.value)
                        if (depositError) setDepositError(null)
                      }}
                      onBlur={() => {
                        if (depositInput.trim()) validateDeposit(depositInput, false)
                      }}
                      className="xv-input w-full border border-border bg-ink px-4 font-mono text-foreground placeholder:text-muted-foreground/60 focus:border-vlt"
                    />
                    <p id="xvlt-burn-hint" className="mt-1.5 font-mono text-[11px] text-muted-foreground">
                      Calls <code className="text-foreground">XVLTConverter.deposit()</code> (entry 8) with your XVLT deposit attached.
                    </p>
                    <p
                      id="xvlt-burn-error"
                      role="alert"
                      aria-live="polite"
                      className={`mt-1.5 font-mono text-xs text-destructive ${depositError ? '' : 'sr-only'}`}
                    >
                      {depositError ?? ''}
                    </p>
                  </div>

                  <label className="flex items-start gap-3 border border-border bg-ink/50 p-3.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmBurn}
                      onChange={(e) => {
                        setConfirmBurn(e.target.checked)
                        if (depositError) setDepositError(null)
                      }}
                      className="mt-0.5 size-5 accent-vlt shrink-0"
                    />
                    <span className="text-xs text-muted-foreground leading-relaxed">
                      I understand that deposited <strong className="text-foreground">XVLT is permanently burned on-chain</strong> via native{' '}
                      <code className="font-mono text-foreground">burn()</code> and converted into a pro-rata VLT claim unlocked after the 2-week deposit window closes.
                    </span>
                  </label>
                </fieldset>

                <button
                  type="submit"
                  disabled={txBusy !== null}
                  className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] font-semibold disabled:opacity-50"
                >
                  <Flame className="w-4 h-4" aria-hidden="true" />
                  {txBusy === 'deposit'
                    ? 'Awaiting wallet signature & block…'
                    : !connected
                      ? 'Connect Wallet to Burn XVLT'
                      : 'Burn XVLT for VLT Share'}
                </button>
              </form>

              {/* Step 2: Ungated Claim */}
              <div className="mt-8 pt-6 border-t border-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-vault">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    Step 02 · Claim VLT (Post-Window · Ungated)
                  </div>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    Works even if deposits are paused
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                  Once topoheight reaches <code className="font-mono text-foreground">end_topo</code>, pull your exact
                  proportional VLT allocation directly from contract storage. Each depositor claims once.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={txBusy !== null || Boolean(live?.userClaimed)}
                    onClick={() => void handleClaim()}
                    className="btn-maison-ink inline-flex min-h-12 flex-1 items-center justify-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em] border-vault/50 hover:border-vault text-foreground disabled:opacity-50"
                  >
                    {txBusy === 'claim'
                      ? 'Submitting claim…'
                      : live?.userClaimed
                        ? 'VLT Share Already Claimed'
                        : !connected
                          ? 'Connect Wallet to Claim VLT'
                          : canTransact && live?.phase === 'claiming'
                            ? `Claim ${formatAtomic(live.userEstimatedVltAtomic, 4)} VLT`
                            : 'Claim VLT Share (entry 9)'}
                  </button>
                </div>
              </div>

              {txError && (
                <div role="alert" className="mt-5 border border-destructive/50 bg-destructive/10 p-3.5 text-xs font-mono text-destructive">
                  {txError}
                </div>
              )}

              {txOutcome && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mt-5 border border-vault/45 bg-vault/10 p-4 text-xs font-mono space-y-1.5"
                >
                  <div className="text-vault uppercase tracking-[0.14em] font-semibold">
                    Transaction {txOutcome.status}
                  </div>
                  <div className="break-all text-foreground/90">{txOutcome.hash}</div>
                  <a
                    href={txOutcome.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-vault hover:underline"
                  >
                    View on XELIS Explorer <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              )}
            </section>

            {/* RIGHT: Interactive Pro-Rata Payout Simulator */}
            <section
              aria-labelledby="sim-heading"
              className="border border-border bg-ink/75 p-6 md:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-border">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                    Interactive Allocation Calculator
                  </div>
                  <h2 id="sim-heading" className="mt-1.5 font-display text-2xl font-semibold text-foreground">
                    Estimate Your VLT Payout
                  </h2>
                </div>
                <div className="inline-flex border border-border text-[10px] font-mono uppercase">
                  <button
                    type="button"
                    onClick={() => setSimCapMode('capped')}
                    className={`px-3 py-1.5 ${
                      simCapMode === 'capped'
                        ? 'bg-vault/15 text-vault'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    100:1 Anti-Snipe Cap
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimCapMode('prorata')}
                    className={`px-3 py-1.5 border-l border-border ${
                      simCapMode === 'prorata'
                        ? 'bg-vault/15 text-vault'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Pure Pro-Rata
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <label htmlFor="sim-xvlt" className="text-sm font-medium text-foreground">
                      Your Legacy XVLT Holdings
                    </label>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {simHoldings.toLocaleString('en-US')} XVLT
                    </span>
                  </div>
                  <input
                    id="sim-xvlt"
                    type="number"
                    min={0}
                    max={CORE_V20_CONSTANTS.xvltLegacySupply}
                    step={1000}
                    value={simHoldings}
                    onChange={(e) =>
                      setSimHoldings(
                        Math.min(CORE_V20_CONSTANTS.xvltLegacySupply, Math.max(0, Number(e.target.value) || 0)),
                      )
                    }
                    className="xv-input w-full border border-border bg-background px-4 font-mono text-foreground focus:border-vault"
                  />
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <label htmlFor="sim-total" className="text-sm font-medium text-foreground">
                      Total Community XVLT Burned in 2-Week Window
                    </label>
                    <span className="font-mono text-xs text-vlt tabular-nums">
                      {Math.max(simHoldings, simTotalBurned).toLocaleString('en-US')} / 18,000,000
                    </span>
                  </div>
                  <input
                    id="sim-total"
                    type="range"
                    min={Math.max(100_000, simHoldings)}
                    max={CORE_V20_CONSTANTS.xvltLegacySupply}
                    step={100_000}
                    value={Math.max(simHoldings, simTotalBurned)}
                    onChange={(e) => setSimTotalBurned(Number(e.target.value))}
                    className="w-full accent-vlt cursor-pointer h-8"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                    <span>1M XVLT</span>
                    <span>9M (50%)</span>
                    <span>18M (100% supply)</span>
                  </div>
                </div>
              </div>

              {/* Result readout */}
              <div className="border border-vlt/40 bg-vlt/8 p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                  Estimated Official VLT Payout
                </div>
                <div className="mt-2 font-display text-4xl font-semibold text-foreground tabular-nums">
                  {simResult.payoutVlt.toLocaleString('en-US', { maximumFractionDigits: 2 })}{' '}
                  <span className="text-lg font-mono text-vlt">VLT</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-muted-foreground tabular-nums">
                  <span>Rate: {simResult.xvltPerVlt.toFixed(1)} XVLT = 1 VLT</span>
                  <span>Pool share: {simResult.poolSharePct.toFixed(3)}%</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="border border-border bg-card/60 p-4">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Total Pool Distributed
                  </div>
                  <div className="mt-1.5 text-lg font-semibold text-foreground tabular-nums">
                    {simResult.totalDistributedVlt.toLocaleString('en-US', { maximumFractionDigits: 0 })} VLT
                  </div>
                </div>
                <div className="border border-border bg-card/60 p-4">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    Unclaimed → DAO After Deadline
                  </div>
                  <div className="mt-1.5 text-lg font-semibold text-xusd tabular-nums">
                    {simResult.unclaimedSweepVlt.toLocaleString('en-US', { maximumFractionDigits: 0 })} VLT
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4 text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground">On-chain formula:</strong>{' '}
                <code className="font-mono text-vault">
                  payout = user_xvlt × 180,000 / max(total_burned, min_denom)
                </code>
                . When <code className="font-mono text-foreground">min_denom = 18,000,000 XVLT</code>, no single
                early whale can snipe the full 180k VLT pool if participation is low — the exchange rate stays strictly
                bounded at 100 XVLT = 1 VLT, and unclaimed VLT sweeps to DAO governance strictly after the claim deadline.
              </div>
            </section>
          </div>

          {/* Security Invariants & Official Asset Hashes */}
          <section aria-labelledby="converter-invariants" className="mt-16 pt-12 border-t border-border">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                  Verifiable On-Chain Guarantees
                </div>
                <h2
                  id="converter-invariants"
                  className="mt-2 font-display text-2xl md:text-3xl font-semibold text-foreground"
                >
                  Why XVLTConverter cannot be rugged or altered
                </h2>
              </div>
              <a
                href="https://github.com/XelisVault/xelis-vault/blob/main/contracts/token/XVLTConverter.slx"
                target="_blank"
                rel="noreferrer"
                className="btn-maison-ink inline-flex h-10 items-center gap-2 px-4 text-xs font-mono uppercase tracking-[0.14em]"
              >
                Read XVLTConverter.slx <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Lock,
                  title: 'Zero Admin Withdraw Switch',
                  desc: 'There is no admin function to withdraw VLT or XVLT. After lock_governance(), admin keys are deleted from storage permanently.',
                },
                {
                  icon: Flame,
                  title: 'Native On-Chain XVLT Burn',
                  desc: 'Every deposit executes XELIS native burn(dep, xvlt_asset) immediately — legacy XVLT can never be recycled or resold.',
                },
                {
                  icon: Clock,
                  title: 'Write-Once Schedule',
                  desc: 'init_converter() writes pool size, start_topo, end_topo, and claim_deadline once. Nobody can shorten the window or dilute the pool.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Ungated claim() Exit',
                  desc: 'Once the 2-week deposit period closes, claim() stays unconditionally open until claim_deadline — even if deposits are paused.',
                },
              ].map((item) => (
                <div key={item.title} className="border border-border bg-card/60 p-5">
                  <item.icon className="w-5 h-5 text-vlt" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>

            {/* Verified Legacy XVLT Asset Reference */}
            <div className="mt-8 border border-border bg-ink/70 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Verified Mainnet Legacy XVLT Asset Hash (18,000,000 Supply)
                </div>
                <div className="mt-1.5 font-mono text-xs text-foreground break-all">
                  {MAINNET_LEGACY_XVLT_ASSET}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy('xvlt', MAINNET_LEGACY_XVLT_ASSET)}
                  className="inline-flex min-h-10 items-center gap-1.5 border border-border bg-card px-3.5 py-2 font-mono text-xs text-foreground hover:border-vault hover:text-vault"
                >
                  {copiedId === 'xvlt' ? (
                    <Check className="w-3.5 h-3.5 text-vault" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {copiedId === 'xvlt' ? 'Copied' : 'Copy Asset Hash'}
                </button>
                <a
                  href="/governance"
                  className="btn-maison-ink inline-flex min-h-10 items-center gap-1.5 px-4 py-2 font-mono text-xs uppercase tracking-[0.12em]"
                >
                  Stake VLT in veVLT <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
