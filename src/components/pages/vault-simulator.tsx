'use client'

import { useState, useMemo, useEffect, type KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Calculator,
  AlertTriangle,
  ShieldCheck,
  TrendingDown,
  Info,
  RotateCcw,
} from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { useLaunchStatus } from '@/components/app/launch-gate'
import { useDemo } from '@/lib/demo-store'

// Accurate Core v20.2 (VaultEngine v5.3.0 & PegStabilityModule v1.1.0) constants
const MCR_PCT = 200 // 200% protocol Minimum Collateral Ratio at borrow/withdraw (50% max LTV)
const SAFE_MCR_PCT = 201 // Recommended 1% cushion against 1-unit fee_index rounding at exact 200.00%
const LCR_PCT = 150 // 150% Liquidation Collateral Ratio
const RECOVERY_TCR_PCT = 220 // 220% System Recovery Mode threshold
const MAX_LTV = 50
const STABILITY_FEE_APR = 2
const LIQUIDATION_PENALTY = 10
const DEFAULT_XEL_PRICE = 2.0

// LaunchDEX v2 & PSM v1.1 defaults
const DEX_FEE_BPS = 30 // 0.30%
const DEX_POOL_XEL = 250_000
const DEX_POOL_XUSD = 500_000
const PSM_FEE_BPS = 10 // 0.10%
const PSM_CEILING_XUSD = 100_000
const PSM_USED_XUSD = 32_500

type SimTab = 'swap' | 'cdp'
type SwapVenue = 'dex' | 'psm'
type SwapDir = 'in' | 'out'
type HealthState = 'safe' | 'warning' | 'danger'

function getHealthState(crPct: number): HealthState {
  if (crPct >= RECOVERY_TCR_PCT) return 'safe'
  if (crPct >= LCR_PCT + 25) return 'warning'
  return 'danger'
}

const HEALTH_STYLES: Record<HealthState, { dot: string; text: string; bg: string; border: string; label: string }> = {
  safe: { dot: 'bg-vault', text: 'text-vault', bg: 'bg-vault/10', border: 'border-vault/35', label: 'Safe' },
  warning: { dot: 'bg-vlt', text: 'text-vlt', bg: 'bg-vlt/10', border: 'border-vlt/40', label: 'Watch' },
  danger: { dot: 'bg-destructive', text: 'text-destructive', bg: 'bg-destructive/10', border: 'border-destructive/40', label: 'Liquidation Risk' },
}

export function VaultSimulator() {
  const [tab, setTab] = useState<SimTab>('swap')
  const [venue, setVenue] = useState<SwapVenue>('dex')
  const [direction, setDirection] = useState<SwapDir>('in')
  const [swapInput, setSwapInput] = useState(250)

  const [collateral, setCollateral] = useState(1000)
  const [borrow, setBorrow] = useState(750)
  const [xelPrice, setXelPrice] = useState(DEFAULT_XEL_PRICE)
  const { isLaunched } = useLaunchStatus()
  const openApp = useDemo((s) => s.openApp)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const q = new URLSearchParams(window.location.search).get('tab')
    if (q === 'cdp' || q === 'swap') setTab(q)
  }, [])

  const onTabKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      setTab((prev) => (prev === 'swap' ? 'cdp' : 'swap'))
    }
  }

  // LaunchDEX v2 constant-product + PSM v1.0 1:1 quotes
  const swapQuote = useMemo(() => {
    const amt = Math.max(0, swapInput)
    if (venue === 'dex') {
      const feeFactor = 1 - DEX_FEE_BPS / 10_000
      if (direction === 'in') {
        const effIn = amt * feeFactor
        const out = (DEX_POOL_XUSD * effIn) / (DEX_POOL_XEL + effIn)
        const spot = DEX_POOL_XUSD / DEX_POOL_XEL
        const execPrice = amt > 0 ? out / amt : spot
        const impact = spot > 0 ? Math.max(0, ((spot - execPrice) / spot) * 100) : 0
        return {
          inLabel: 'XEL',
          outLabel: 'xUSD',
          out,
          feeAmt: amt * (DEX_FEE_BPS / 10_000),
          feeUnit: 'XEL',
          execRate: `1 XEL ≈ ${execPrice.toFixed(4)} xUSD`,
          impact,
          overCap: false,
          newUtilPct: (PSM_USED_XUSD / PSM_CEILING_XUSD) * 100,
        }
      }
      const effIn = amt * feeFactor
      const out = (DEX_POOL_XEL * effIn) / (DEX_POOL_XUSD + effIn)
      const spot = DEX_POOL_XEL / DEX_POOL_XUSD
      const execPrice = amt > 0 ? out / amt : spot
      const impact = spot > 0 ? Math.max(0, ((spot - execPrice) / spot) * 100) : 0
      return {
        inLabel: 'xUSD',
        outLabel: 'XEL',
        out,
        feeAmt: amt * (DEX_FEE_BPS / 10_000),
        feeUnit: 'xUSD',
        execRate: `1 xUSD ≈ ${execPrice.toFixed(4)} XEL`,
        impact,
        overCap: false,
        newUtilPct: (PSM_USED_XUSD / PSM_CEILING_XUSD) * 100,
      }
    }

    // PegStabilityModule v1.0 (1:1 DAI/LUSD <-> xUSD)
    const fee = amt * (PSM_FEE_BPS / 10_000)
    const out = Math.max(0, amt - fee)
    const nextUsed = direction === 'in' ? PSM_USED_XUSD + amt : Math.max(0, PSM_USED_XUSD - out)
    const overCap = direction === 'in' && nextUsed > PSM_CEILING_XUSD
    return {
      inLabel: direction === 'in' ? 'DAI / LUSD' : 'xUSD',
      outLabel: direction === 'in' ? 'xUSD' : 'DAI / LUSD',
      out,
      feeAmt: fee,
      feeUnit: 'xUSD',
      execRate: `1:1 Fixed Corridor (${(PSM_FEE_BPS / 100).toFixed(2)}% fee)`,
      impact: 0,
      overCap,
      newUtilPct: Math.min(100, (nextUsed / PSM_CEILING_XUSD) * 100),
    }
  }, [venue, direction, swapInput])

  // VaultEngine v5.3 CDP calculations (200% MCR / 201% safe cushion, 150% LCR, 220% Recovery)
  const calc = useMemo(() => {
    const collateralValue = collateral * xelPrice
    const ltv = collateralValue > 0 ? (borrow / collateralValue) * 100 : 0
    const crPct = borrow > 0 ? (collateralValue / borrow) * 100 : Infinity
    const healthFactor = borrow > 0 ? crPct / LCR_PCT : Infinity
    const liquidationPrice = collateral > 0 ? (borrow * (LCR_PCT / 100)) / collateral : 0
    const maxBorrow = collateralValue * (MAX_LTV / 100)
    const safeMaxBorrow = collateralValue / (SAFE_MCR_PCT / 100)
    const stabilityFee = borrow * (STABILITY_FEE_APR / 100)
    const liquidationPenalty = borrow * (LIQUIDATION_PENALTY / 100)
    const priceDropToLiquidation = xelPrice > 0 ? ((xelPrice - liquidationPrice) / xelPrice) * 100 : 0
    const state = getHealthState(crPct)
    const isUnderLTV = ltv <= MAX_LTV
    const needsSafeCushion = crPct >= MCR_PCT && crPct < SAFE_MCR_PCT
    const canOpenVault = isUnderLTV && crPct >= MCR_PCT && collateral > 0 && borrow >= 50
    return {
      collateralValue,
      ltv,
      crPct,
      healthFactor,
      liquidationPrice,
      maxBorrow,
      safeMaxBorrow,
      stabilityFee,
      liquidationPenalty,
      priceDropToLiquidation,
      state,
      isUnderLTV,
      needsSafeCushion,
      canOpenVault,
    }
  }, [collateral, borrow, xelPrice])

  const h = HEALTH_STYLES[calc.state]

  const resetCdp = () => {
    setCollateral(1000)
    setBorrow(750)
    setXelPrice(DEFAULT_XEL_PRICE)
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-background">
      <Nav />

      <main className="flex-1 relative pt-32 md:pt-36">
        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pb-24">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-vault transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to home
          </a>

          <div className="max-w-3xl mb-10">
            <Reveal>
              <SectionLabel>Dual-Track xUSD Simulator · Core v20.2</SectionLabel>
            </Reveal>
            <Reveal delay={0.06}>
              <h1 className="mt-5 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.02] text-foreground">
                One stablecoin,
                <span className="block italic font-light text-vault">two simple tracks.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-5 text-base md:text-lg text-muted-foreground leading-relaxed">
                Everyday users can swap into xUSD in one click with zero liquidation management.
                XEL holders who want dollar liquidity without selling spot exposure can open an
                overcollateralized VaultEngine v5.3 CDP.
              </p>
            </Reveal>
          </div>

          {/* Accessible two-track tablist */}
          <div
            role="tablist"
            aria-label="Choose xUSD interaction track"
            onKeyDown={onTabKeyDown}
            className="flex border-b border-border overflow-x-auto mb-10"
          >
            <button
              type="button"
              id="tab-swap"
              role="tab"
              aria-selected={tab === 'swap'}
              onClick={() => setTab('swap')}
              className={`relative shrink-0 px-6 py-4 text-sm font-mono uppercase tracking-[0.14em] transition-colors ${
                tab === 'swap' ? 'text-xusd' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              01 · 1-Click xUSD Swap &amp; PSM
              {tab === 'swap' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 border-b-2 border-xusd"
                />
              )}
            </button>
            <button
              type="button"
              id="tab-cdp"
              role="tab"
              aria-selected={tab === 'cdp'}
              onClick={() => setTab('cdp')}
              className={`relative shrink-0 px-6 py-4 text-sm font-mono uppercase tracking-[0.14em] transition-colors ${
                tab === 'cdp' ? 'text-vault' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              02 · VaultEngine v5.3 CDP
              {tab === 'cdp' && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 border-b-2 border-vault"
                />
              )}
            </button>
          </div>

          {/* ── Panel 1: 1-Click xUSD Swap & PSM ── */}
          <div role="tabpanel" aria-labelledby="tab-swap" hidden={tab !== 'swap'}>
            <div className="grid lg:grid-cols-[1fr_1.1fr] gap-8">
              <div className="border border-border bg-card/70 p-6 md:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="font-mono text-xs uppercase tracking-[0.16em] text-xusd flex items-center gap-2">
                    <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                    Everyday User Venue
                  </div>
                  <div className="flex border border-border">
                    <button
                      type="button"
                      onClick={() => setVenue('dex')}
                      className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
                        venue === 'dex' ? 'bg-xusd/15 text-xusd' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      LaunchDEX v2
                    </button>
                    <button
                      type="button"
                      onClick={() => setVenue('psm')}
                      className={`px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] border-l border-border ${
                        venue === 'psm' ? 'bg-xusd/15 text-xusd' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      PSM v1.1 (1:1)
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-2">
                    <label htmlFor="swap-input" className="text-sm font-medium text-foreground">
                      Pay ({swapQuote.inLabel})
                    </label>
                    <button
                      type="button"
                      onClick={() => setDirection((d) => (d === 'in' ? 'out' : 'in'))}
                      className="font-mono text-[11px] text-xusd hover:underline"
                    >
                      Flip direction ⇄
                    </button>
                  </div>
                  <input
                    id="swap-input"
                    type="number"
                    min={0}
                    step={venue === 'dex' ? 10 : 50}
                    value={swapInput}
                    onChange={(e) => setSwapInput(Math.max(0, Number(e.target.value)))}
                    className="w-full h-12 border border-border bg-ink px-4 font-mono text-base text-foreground focus:outline-none focus:border-xusd"
                  />
                </div>

                <div className="border-t border-border pt-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Estimated Receive ({swapQuote.outLabel})
                  </div>
                  <div className="mt-2 font-display text-4xl font-semibold text-xusd tabular-nums">
                    {swapQuote.out.toLocaleString('en-US', { maximumFractionDigits: 4 })}{' '}
                    <span className="text-lg font-mono text-muted-foreground">{swapQuote.outLabel}</span>
                  </div>
                  <div className="mt-2 font-mono text-xs text-muted-foreground">{swapQuote.execRate}</div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border text-xs font-mono">
                  <div>
                    <div className="text-muted-foreground uppercase tracking-[0.12em]">Protocol Fee</div>
                    <div className="mt-1 text-foreground tabular-nums">
                      {swapQuote.feeAmt.toFixed(4)} {swapQuote.feeUnit}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground uppercase tracking-[0.12em]">Price Impact</div>
                    <div className="mt-1 text-foreground tabular-nums">
                      {swapQuote.impact.toFixed(3)}%
                    </div>
                  </div>
                </div>

                {swapQuote.overCap && (
                  <div className="border border-destructive/40 bg-destructive/10 p-3.5 text-xs text-destructive flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Exceeds simulated global PSM debt ceiling ({PSM_CEILING_XUSD.toLocaleString('en-US')} xUSD).
                      Dual hard caps protect XEL-backed CDPs from external reserve concentration.
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <div className="border border-xusd/35 bg-xusd/5 p-6 md:p-8">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                    Zero Vault Management Required
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-foreground">
                    Why separate Swap from CDP?
                  </h2>
                  <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                    If you only want private, dollar-pegged spending money on XELIS, you should
                    never worry about health factors, oracle recovery mode, or liquidation penalties.
                    Hold xUSD directly in your encrypted wallet — or optionally mix it via{' '}
                    <strong className="text-foreground">PrivacyMixerAsset (10–10,000 xUSD pools)</strong>.
                  </p>
                  <ul className="mt-5 space-y-2.5 text-xs text-foreground/85 font-mono">
                    <li>· LaunchDEX v2: constant-product XEL ↔ xUSD pool (create_pool_open)</li>
                    <li>· PegStabilityModule v1.1: 1:1 capped reserve corridor (0.10% fee → FeeRouter v1.2)</li>
                    <li>· Ungated Exit: PSM redemptions stay open even during pause or Global Settlement</li>
                  </ul>
                </div>

                <div className="border border-border bg-card/60 p-6">
                  <div className="flex items-center justify-between text-xs font-mono mb-3">
                    <span className="uppercase tracking-[0.14em] text-muted-foreground">
                      Simulated PSM Debt Ceiling Utilization
                    </span>
                    <span className="text-xusd tabular-nums">
                      {swapQuote.newUtilPct.toFixed(1)}% of {PSM_CEILING_XUSD.toLocaleString('en-US')} xUSD
                    </span>
                  </div>
                  <div className="h-2 bg-ink overflow-hidden border border-border">
                    <div
                      className={`h-full transition-all ${swapQuote.overCap ? 'bg-destructive' : 'bg-xusd'}`}
                      style={{ width: `${Math.min(100, swapQuote.newUtilPct)}%` }}
                    />
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <a
                      href="/solvency"
                      className="btn-maison-ink inline-flex h-10 items-center gap-2 px-4 text-xs font-mono uppercase tracking-[0.12em]"
                    >
                      Verify Solvency <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                    <a
                      href="/compare"
                      className="btn-maison-ink inline-flex h-10 items-center gap-2 px-4 text-xs font-mono uppercase tracking-[0.12em]"
                    >
                      xUSD vs Zano fUSD <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Panel 2: VaultEngine v5.3 CDP ── */}
          <div role="tabpanel" aria-labelledby="tab-cdp" hidden={tab !== 'cdp'}>
            <div className="grid lg:grid-cols-[1fr_1.2fr] gap-8">
              <div className="border border-border bg-card/70 p-6 md:p-8 space-y-8">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-vault">
                  <Calculator className="w-4 h-4" aria-hidden="true" />
                  VaultEngine v5.3 Inputs
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="cdp-coll" className="text-sm font-medium text-foreground">
                      Deposit XEL Collateral
                    </label>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      ≈ ${calc.collateralValue.toFixed(2)} USD
                    </span>
                  </div>
                  <input
                    id="cdp-coll-num"
                    aria-label="Deposit XEL amount"
                    type="number"
                    value={collateral}
                    onChange={(e) => setCollateral(Math.max(0, Number(e.target.value)))}
                    min={0}
                    step={50}
                    className="w-full h-11 border border-border bg-ink px-3 text-sm font-mono text-foreground focus:outline-none focus:border-vault"
                  />
                  <input
                    id="cdp-coll"
                    type="range"
                    min={0}
                    max={5000}
                    step={50}
                    value={Math.min(collateral, 5000)}
                    aria-valuetext={`${collateral} XEL`}
                    onChange={(e) => setCollateral(Number(e.target.value))}
                    className="w-full accent-vault cursor-pointer h-8 focus-visible:outline-2 focus-visible:outline-vault focus-visible:outline-offset-4"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="cdp-borrow" className="text-sm font-medium text-foreground">
                      Borrow xUSD (min 50)
                    </label>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      safe max ${calc.safeMaxBorrow.toFixed(2)} ({SAFE_MCR_PCT}% CR)
                    </span>
                  </div>
                  <input
                    id="cdp-borrow-num"
                    aria-label="Borrow xUSD amount"
                    type="number"
                    value={borrow}
                    onChange={(e) => setBorrow(Math.max(0, Number(e.target.value)))}
                    min={0}
                    step={25}
                    className="w-full h-11 border border-border bg-ink px-3 text-sm font-mono text-foreground focus:outline-none focus:border-vault"
                  />
                  <input
                    id="cdp-borrow"
                    type="range"
                    min={0}
                    max={Math.max(calc.maxBorrow, 100)}
                    step={25}
                    value={Math.min(borrow, Math.max(calc.maxBorrow, 100))}
                    aria-valuetext={`${borrow} xUSD`}
                    onChange={(e) => setBorrow(Number(e.target.value))}
                    className="w-full accent-vault cursor-pointer h-8 focus-visible:outline-2 focus-visible:outline-vault focus-visible:outline-offset-4"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="cdp-price" className="text-sm font-medium text-foreground">
                      Simulated XEL Oracle Price (USD)
                    </label>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums">
                      ${xelPrice.toFixed(2)}
                    </span>
                  </div>
                  <input
                    id="cdp-price-num"
                    aria-label="XEL price in USD"
                    type="number"
                    value={xelPrice}
                    onChange={(e) => setXelPrice(Math.max(0.01, Number(e.target.value)))}
                    min={0.01}
                    step={0.05}
                    className="w-full h-11 border border-border bg-ink px-3 text-sm font-mono text-foreground focus:outline-none focus:border-vault"
                  />
                  <input
                    id="cdp-price"
                    type="range"
                    min={0.25}
                    max={25}
                    step={0.05}
                    value={Math.min(xelPrice, 25)}
                    aria-valuetext={`$${xelPrice.toFixed(2)} USD`}
                    onChange={(e) => setXelPrice(Number(e.target.value))}
                    className="w-full accent-vault cursor-pointer h-8 focus-visible:outline-2 focus-visible:outline-vault focus-visible:outline-offset-4"
                  />
                </div>

                <button
                  type="button"
                  onClick={resetCdp}
                  className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground hover:text-vault transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset defaults
                </button>
              </div>

              <div className="space-y-6">
                <div className={`border ${h.border} ${h.bg} p-6`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className={`flex items-center gap-2 text-xs font-mono uppercase tracking-wider ${h.text}`}>
                        <span className={`w-2 h-2 rounded-full ${h.dot}`} aria-hidden="true" />
                        Collateral Ratio (CR)
                      </div>
                      <div className={`mt-2 font-display text-5xl font-semibold ${h.text} tabular-nums`}>
                        {isFinite(calc.crPct) ? `${calc.crPct.toFixed(0)}%` : '∞'}
                      </div>
                      <div className={`mt-1 text-sm ${h.text}`}>
                        {h.label} · Health Factor {isFinite(calc.healthFactor) ? calc.healthFactor.toFixed(2) : '∞'} vs 150% LCR
                      </div>
                    </div>
                    <ShieldCheck className={`w-8 h-8 ${h.text} shrink-0`} aria-hidden="true" />
                  </div>

                  <div className="mt-6 h-2 bg-ink overflow-hidden border border-border">
                    <motion.div
                      className={`h-full ${h.dot}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (calc.crPct / 350) * 100)}%` }}
                      transition={{ type: 'spring', stiffness: 200, damping: 30 }}
                    />
                  </div>
                  <div className="flex justify-between mt-2 text-[10px] font-mono text-muted-foreground">
                    <span>150% LCR</span>
                    <span>200% MCR (201% safe)</span>
                    <span>220% Recovery</span>
                    <span>350%+</span>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <StatCard
                    label="Loan-to-Value (LTV)"
                    value={`${calc.ltv.toFixed(2)}%`}
                    sub={`max ${MAX_LTV}% protocol (49.75% safe)`}
                    danger={!calc.isUnderLTV}
                  />
                  <StatCard
                    label="Collateral Value"
                    value={`$${calc.collateralValue.toFixed(2)}`}
                    sub={`${collateral} XEL`}
                  />
                  <StatCard
                    label="Liquidation Price (150% LCR)"
                    value={`$${calc.liquidationPrice.toFixed(2)}`}
                    sub={`${calc.priceDropToLiquidation >= 0 ? '−' : '+'}${Math.abs(calc.priceDropToLiquidation).toFixed(1)}% drop buffer`}
                    danger={calc.priceDropToLiquidation < 25}
                    icon={<TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />}
                  />
                  <StatCard
                    label="Annual Stability Fee"
                    value={`${calc.stabilityFee.toFixed(2)} xUSD`}
                    sub={`${STABILITY_FEE_APR}% APR · yields to SP + FeeRouter v1.2`}
                  />
                </div>

                {calc.needsSafeCushion && (
                  <div className="border border-vlt/45 bg-vlt/10 p-4 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-vlt shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-xs text-muted-foreground leading-relaxed">
                      <strong className="text-vlt">Recommended ≥ {SAFE_MCR_PCT}% CR safety cushion:</strong>{' '}
                      borrowing at exact 200.00% CR can revert <code className="font-mono text-foreground">undercol</code> on-chain
                      due to 1-unit <code className="font-mono text-foreground">fee_index</code> rounding during stability-fee accrual.
                      Keep borrow ≤ <strong className="text-foreground">${calc.safeMaxBorrow.toFixed(2)} xUSD</strong>.
                    </div>
                  </div>
                )}

                {calc.state === 'danger' && (
                  <div className="border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-sm text-muted-foreground leading-relaxed">
                      <strong className="text-destructive">Liquidation threshold (150% LCR):</strong>{' '}
                      vaults below 150% CR can be absorbed immediately by the Stability Pool
                      ({LIQUIDATION_PENALTY}% penalty ≈{' '}
                      <strong className="text-foreground">{calc.liquidationPenalty.toFixed(2)} xUSD</strong>).
                    </div>
                  </div>
                )}

                <div className="border border-border bg-card/60 p-6 flex items-center justify-between gap-4 flex-wrap">
                  <div>
                    <div className="text-xs font-mono uppercase tracking-wider text-foreground">
                      {calc.canOpenVault ? 'Valid Core v20.2 Vault Position' : 'Adjust inputs to meet MCR'}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {calc.canOpenVault
                        ? calc.needsSafeCushion
                          ? 'Clears 200% protocol MCR, but ≥ 201% CR is advised for fee_index rounding headroom.'
                          : 'Clears 201% safe cushion and 50 xUSD minimum debt.'
                        : borrow < 50
                        ? 'Minimum borrow is 50 xUSD (dust DoS guard).'
                        : 'CR must be ≥ 200% (≥ 201% recommended) at mint.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => isLaunched && openApp()}
                    disabled={!isLaunched || !calc.canOpenVault}
                    className="btn-maison-primary inline-flex h-11 items-center rounded-[2px] px-6 text-xs font-mono uppercase tracking-[0.14em] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {isLaunched ? 'Preview Testnet App' : 'Testnet Track'}
                  </button>
                </div>

                <div className="border border-border bg-ink/60 p-4 flex items-start gap-3">
                  <Info className="w-4 h-4 text-vault shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    VaultEngine v5.3 runs on XELIS 1.26 with <strong className="text-foreground">StakedOracle v3.2</strong>{' '}
                    SHA-256 commit-reveal pricing, instant <strong className="text-foreground">Stability Pool</strong>{' '}
                    absorption, <strong className="text-foreground">BTreeStore</strong> $1 redemptions, and governed
                    migration hooks — zero off-chain bots. See live verification on{' '}
                    <a href="/solvency" className="text-vault hover:underline">
                      /solvency
                    </a>.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}

function StatCard({
  label,
  value,
  sub,
  danger,
  icon,
}: {
  label: string
  value: string
  sub?: string
  danger?: boolean
  icon?: React.ReactNode
}) {
  return (
    <div
      className={`border p-4 ${
        danger ? 'border-destructive/40 bg-destructive/10' : 'border-border bg-card/50'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
        {icon}
        {label}
      </div>
      <div
        className={`mt-2 font-display text-2xl font-semibold tabular-nums ${
          danger ? 'text-destructive' : 'text-foreground'
        }`}
      >
        {value}
      </div>
      {sub && (
        <div className={`mt-1 text-[11px] font-mono ${danger ? 'text-destructive' : 'text-muted-foreground'}`}>
          {sub}
        </div>
      )}
    </div>
  )
}
