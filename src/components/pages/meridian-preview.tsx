'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  AlertTriangle,
  ArrowDownUp,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Landmark,
  Layers,
  LayoutDashboard,
  MessageSquareLock,
  RefreshCw,
  RotateCcw,
  Shield,
  Vault,
  Wallet,
  X,
  XCircle,
} from 'lucide-react'
import { CoreWalletModal } from '@/components/core/core-wallet-modal'
import { useCoreWallet } from '@/lib/xelis/core-wallet'
import { TokenBadge } from '@/components/preview/token-badge'
import { usePreviewStore, type PreviewSection } from '@/components/preview/preview-store'
import { PortfolioView, SwapPsmView, VaultsView } from '@/components/preview/views-core'
import {
  EarnStabilityView,
  GovernanceVltView,
  OracleChatView,
  PrivacyMixerView,
} from '@/components/preview/views-protocol'

const ORACLE_SCENARIOS = [
  { label: '−45% Crash', price: 1.32, cb: true, tone: 'danger' as const },
  { label: '$1.80', price: 1.8, cb: false, tone: 'neutral' as const },
  { label: '$2.40', price: 2.4, cb: false, tone: 'base' as const },
  { label: '$4.80', price: 4.8, cb: false, tone: 'bull' as const },
  { label: '$10.00', price: 10.0, cb: false, tone: 'bull' as const },
]

const NAV_ITEMS: {
  id: PreviewSection
  label: string
  shortLabel: string
  subtitle: string
  icon: typeof LayoutDashboard
}[] = [
  {
    id: 'portfolio',
    label: 'Portfolio & Wallet',
    shortLabel: 'Portfolio',
    subtitle: 'Confidential Net Worth, ElGamal Balances & Active Positions',
    icon: LayoutDashboard,
  },
  {
    id: 'vaults',
    label: 'My Vaults',
    shortLabel: 'Vaults',
    subtitle: 'VaultEngine v5.3 · Multi-Vault xUSD Collateralized Debt',
    icon: Vault,
  },
  {
    id: 'swap',
    label: 'Swap & PSM 1:1',
    shortLabel: 'Swap',
    subtitle: 'LaunchDEX v2 Instant Swap & PegStabilityModule 1:1 Reserve Desk',
    icon: ArrowDownUp,
  },
  {
    id: 'earn',
    label: 'Stability & Redeem',
    shortLabel: 'Stability',
    subtitle: 'Stability Pool Liquidation Yield & BTreeStore $1.00 Floor',
    icon: Layers,
  },
  {
    id: 'privacy',
    label: 'xUSD Privacy Pools',
    shortLabel: 'Privacy',
    subtitle: 'PrivacyMixerAsset · Ristretto255 DLEQ Ring Anonymity',
    icon: Shield,
  },
  {
    id: 'governance',
    label: 'veVLT & Convert',
    shortLabel: 'veVLT',
    subtitle: 'Governance v3.2 Real Yield, 10M Genesis & XVLT 100:1 Converter',
    icon: Landmark,
  },
  {
    id: 'oracle-chat',
    label: 'Oracle & VaultChat',
    shortLabel: 'Oracle',
    subtitle: 'StakedOracle v3.2 Mesh, V7 Breaker & VaultChat v2.1 E2E',
    icon: MessageSquareLock,
  },
]

export function MeridianPreviewPage() {
  const {
    section,
    setSection,
    hideBalances,
    toggleHideBalances,
    activityOpen,
    setActivityOpen,
    xelPrice,
    circuitBreaker,
    setOracleScenario,
    resetAll,
    wallet,
    vaults,
    notes,
    activity,
    toast,
    dismissToast,
  } = usePreviewStore()

  const coreWallet = useCoreWallet()
  const isConnected = coreWallet.state === 'connected' && Boolean(coreWallet.address)
  const unspentNotes = notes.filter((n) => n.status === 'unspent').length
  const currentMeta = NAV_ITEMS.find((i) => i.id === section) ?? NAV_ITEMS[0]

  // Auto-dismiss toast notifications
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => dismissToast(), 4200)
    return () => clearTimeout(timer)
  }, [toast, dismissToast])

  // Escape key closes Activity drawer
  useEffect(() => {
    if (!activityOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivityOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activityOpen, setActivityOpen])

  return (
    <div className="min-h-dvh bg-[#05070A] text-foreground selection:bg-vault/30">
      {/* Subtle fixed ambient obsidian-meridian light field */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute -top-40 left-[18%] h-[420px] w-[520px] rounded-full opacity-45 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(20,232,182,0.11), transparent 70%)' }}
        />
        <div
          className="absolute top-[28%] -right-32 h-[420px] w-[420px] rounded-full opacity-40 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(125,228,238,0.09), transparent 70%)' }}
        />
      </div>

      <div className="relative flex min-h-dvh">
        {/* ============================================================
            DESKTOP LEFT SOVEREIGN NAVIGATION RAIL (lg+)
           ============================================================ */}
        <aside className="hidden lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:sticky lg:top-0 lg:h-dvh border-r border-white/[0.07] bg-[#07090E]/95 backdrop-blur-xl">
          {/* Brand Lockup */}
          <div className="px-5 pt-5 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-3">
              <div className="relative size-10 aspect-square shrink-0 rounded-full overflow-hidden ring-1 ring-white/20 bg-black flex items-center justify-center">
                <img
                  src="/images/xelisvault-logo.png"
                  alt="XELIS Vault official seal"
                  width={40}
                  height={40}
                  className="w-full h-full object-contain"
                  draggable={false}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-semibold tracking-tight text-foreground">
                    XELIS Vault
                  </span>
                  <span className="rounded bg-vault/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-vault">
                    v20.2
                  </span>
                </div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Meridian Preview
                </div>
              </div>
            </div>
            <Link
              href="/"
              prefetch={false}
              className="mt-3 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-vault"
            >
              <ArrowLeft size={11} aria-hidden="true" />
              Back to xelisvault.xyz
            </Link>
          </div>

          {/* Nav Links */}
          <nav aria-label="Meridian workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const active = section === item.id
              const badge =
                item.id === 'vaults'
                  ? String(vaults.length)
                  : item.id === 'privacy'
                    ? String(unspentNotes)
                    : null
              const alertDot = item.id === 'oracle-chat' && circuitBreaker
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                    active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground hover:bg-white/[0.03]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="meridian-sidebar-active"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-xl border border-vault/40 bg-vault/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    />
                  )}
                  <Icon
                    size={16}
                    aria-hidden="true"
                    className={`relative z-10 shrink-0 ${active ? 'text-vault' : 'text-muted-foreground'}`}
                  />
                  <span className="relative z-10 flex-1 truncate">{item.label}</span>
                  {badge && (
                    <span
                      className={`relative z-10 rounded-full px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                        active
                          ? 'bg-vault/20 text-vault font-semibold'
                          : 'bg-white/[0.06] text-muted-foreground'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                  {alertDot && (
                    <span
                      className="relative z-10 size-2 rounded-full bg-destructive shadow-[0_0_8px_rgba(239,68,68,0.85)]"
                      title="V7 Circuit Breaker Tripped"
                    />
                  )}
                </button>
              )
            })}
          </nav>

          {/* Bottom Sovereign Wallet Mini-Card */}
          <div className="p-3.5 border-t border-white/[0.06] space-y-2.5 bg-[#05070B]">
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0E14] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-vault">
                  <span className="size-1.5 rounded-full bg-vault animate-pulse" aria-hidden="true" />
                  {isConnected ? 'Genesix Live' : 'Sandbox Wallet'}
                </span>
                <button
                  type="button"
                  onClick={() => resetAll()}
                  title="Reset sandbox balances"
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  <TokenBadge token="XEL" size={18} />
                  <span className="truncate tabular-nums text-foreground">
                    {hideBalances ? '•••' : wallet.XEL.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <TokenBadge token="xUSD" size={18} />
                  <span className="truncate tabular-nums text-xusd">
                    {hideBalances ? '•••' : wallet.xUSD.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => coreWallet.openModal('mainnet')}
                className="btn-maison-primary inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em]"
              >
                <Wallet size={13} aria-hidden="true" />
                {isConnected && coreWallet.address
                  ? `${coreWallet.address.slice(0, 7)}…${coreWallet.address.slice(-4)}`
                  : 'Connect Genesix / QR'}
              </button>
            </div>
          </div>
        </aside>

        {/* ============================================================
            MAIN APPLICATION CANVAS
           ============================================================ */}
        <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
          {/* Top Sticky Market & Control Bar */}
          <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#06080D]/90 backdrop-blur-xl">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              {/* Mobile Logo + Active Breadcrumb */}
              <div className="flex items-center gap-3 min-w-0">
                <Link
                  href="/"
                  prefetch={false}
                  aria-label="Back to XELIS Vault home"
                  className="lg:hidden relative size-9 aspect-square shrink-0 rounded-full overflow-hidden ring-1 ring-white/20 bg-black flex items-center justify-center"
                >
                  <img
                    src="/images/xelisvault-logo.png"
                    alt="XELIS Vault official seal"
                    width={36}
                    height={36}
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                </Link>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate font-display text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                      {currentMeta.label}
                    </h1>
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-vault/30 bg-vault/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-vault">
                      <span className="size-1.5 rounded-full bg-vault" aria-hidden="true" />
                      Unlisted Preview
                    </span>
                  </div>
                  <p className="hidden md:block truncate font-mono text-[11px] text-muted-foreground">
                    {currentMeta.subtitle}
                  </p>
                </div>
              </div>

              {/* Right Utility Strip: Oracle Stress Pills + Mask + Activity + Wallet */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Live Oracle Scenario Stress Trigger Strip */}
                <div className="hidden xl:flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0B0E14] p-1">
                  <div className="flex items-center gap-1.5 px-2 font-mono text-[11px] text-foreground tabular-nums">
                    <TokenBadge token="XEL" size={18} />
                    <span className="font-semibold">${xelPrice.toFixed(2)}</span>
                  </div>
                  {ORACLE_SCENARIOS.map((sc) => {
                    const active = Math.abs(xelPrice - sc.price) < 0.01
                    return (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => setOracleScenario(sc.price, sc.cb, `Oracle Scenario: ${sc.label}`)}
                        className={`rounded-lg px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                          active
                            ? sc.cb
                              ? 'bg-destructive text-white'
                              : 'bg-vault text-primary-foreground'
                            : sc.cb
                              ? 'text-destructive/90 hover:bg-destructive/15'
                              : 'text-muted-foreground hover:bg-white/[0.05] hover:text-foreground'
                        }`}
                      >
                        {sc.label}
                      </button>
                    )
                  })}
                </div>

                {/* Hide/Show Balance Toggle */}
                <button
                  type="button"
                  onClick={toggleHideBalances}
                  aria-pressed={hideBalances}
                  aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                  title={hideBalances ? 'Show confidential balances' : 'Mask confidential balances'}
                  className="inline-flex size-10 items-center justify-center rounded-xl border border-white/10 bg-[#0B0E14] text-muted-foreground transition-colors hover:border-vault/45 hover:text-vault"
                >
                  {hideBalances ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>

                {/* Activity Drawer Trigger */}
                <button
                  type="button"
                  onClick={() => setActivityOpen(true)}
                  aria-expanded={activityOpen}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-[#0B0E14] px-3 font-mono text-xs text-foreground transition-colors hover:border-vault/45 hover:text-vault"
                >
                  <History size={15} aria-hidden="true" />
                  <span className="hidden sm:inline">Activity</span>
                  <span className="rounded-full bg-vault/15 px-1.5 py-0.5 text-[10px] font-semibold text-vault tabular-nums">
                    {activity.length}
                  </span>
                </button>

                {/* Mobile Connect Wallet CTA */}
                <button
                  type="button"
                  onClick={() => coreWallet.openModal('mainnet')}
                  className="lg:hidden btn-maison-primary inline-flex h-10 items-center gap-1.5 rounded-xl px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]"
                >
                  <Wallet size={14} aria-hidden="true" />
                  {isConnected ? 'Live' : 'Wallet'}
                </button>
              </div>
            </div>

            {/* Compact Oracle Price Stress Strip on < xl screens */}
            <div className="xl:hidden border-t border-white/[0.05] px-4 py-2 sm:px-6 overflow-x-auto hide-scrollbar">
              <div className="flex items-center gap-1.5 min-w-max">
                <div className="flex items-center gap-1.5 pr-2 font-mono text-[11px] text-foreground tabular-nums">
                  <TokenBadge token="XEL" size={18} />
                  <span className="font-semibold">${xelPrice.toFixed(2)}</span>
                </div>
                {ORACLE_SCENARIOS.map((sc) => {
                  const active = Math.abs(xelPrice - sc.price) < 0.01
                  return (
                    <button
                      key={sc.label}
                      type="button"
                      onClick={() => setOracleScenario(sc.price, sc.cb, `Oracle Scenario: ${sc.label}`)}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors ${
                        active
                          ? sc.cb
                            ? 'border-destructive bg-destructive text-white'
                            : 'border-vault bg-vault text-primary-foreground'
                          : sc.cb
                            ? 'border-destructive/35 bg-destructive/10 text-destructive'
                            : 'border-white/10 bg-white/[0.03] text-muted-foreground'
                      }`}
                    >
                      {sc.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </header>

          {/* Global V7 Circuit Breaker Alert Ribbon */}
          <AnimatePresence>
            {circuitBreaker && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden border-b border-destructive/40 bg-destructive/14"
              >
                <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
                  <div className="flex items-center gap-2.5 font-mono text-xs text-destructive">
                    <AlertTriangle size={15} className="shrink-0" aria-hidden="true" />
                    <span>
                      <strong>V7 Circuit Breaker Tripped (bpz=true)</strong> — StakedOracle detected −45% XEL flash crash ($1.32). New xUSD borrows auto-paused; collateral top-ups, repayments &amp; PSM exits stay open.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOracleScenario(2.4, false, 'Governance Circuit Breaker Reset')}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-vault/50 bg-[#07090E] px-3 font-mono text-[11px] font-semibold text-vault hover:bg-vault hover:text-primary-foreground"
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    Reset to $2.40
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Workspace Main Content */}
          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={section}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                {section === 'portfolio' && <PortfolioView />}
                {section === 'vaults' && <VaultsView />}
                {section === 'swap' && <SwapPsmView />}
                {section === 'earn' && <EarnStabilityView />}
                {section === 'privacy' && <PrivacyMixerView />}
                {section === 'governance' && <GovernanceVltView />}
                {section === 'oracle-chat' && <OracleChatView />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* ============================================================
          MOBILE STICKY BOTTOM APP DOCK (< lg)
         ============================================================ */}
      <nav
        aria-label="Mobile workspace navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.09] bg-[#06080D]/95 backdrop-blur-xl px-2 py-1.5"
      >
        <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-w-[66px] flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 px-1.5 font-mono text-[10px] transition-colors ${
                  active
                    ? 'bg-vault/15 text-vault font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* ============================================================
          SLIDE-OVER ACTIVITY LEDGER DRAWER
         ============================================================ */}
      <AnimatePresence>
        {activityOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActivityOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-xs"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Sandbox activity ledger"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 flex h-dvh w-full max-w-md flex-col border-l border-white/[0.1] bg-[#080B10] shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <Activity size={17} className="text-vault" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-lg font-semibold text-foreground">
                      Simulated Chain Activity
                    </h2>
                    <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                      XELIS 1.26 · BlockVersion::V7 Sandbox
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close activity ledger"
                  onClick={() => setActivityOpen(false)}
                  className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground hover:border-vault hover:text-vault"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {activity.map((item) => {
                  const accent =
                    item.tone === 'alert'
                      ? 'border-destructive/40 bg-destructive/[0.07]'
                      : item.tone === 'xusd'
                        ? 'border-xusd/30 bg-xusd/[0.05]'
                        : item.tone === 'vlt'
                          ? 'border-vlt/30 bg-vlt/[0.05]'
                          : 'border-vault/30 bg-vault/[0.05]'
                  return (
                    <div key={item.id} className={`rounded-xl border p-3.5 space-y-1.5 ${accent}`}>
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="uppercase tracking-[0.14em] text-vault font-semibold">
                          {item.module}
                        </span>
                        <span className="text-muted-foreground tabular-nums">{item.time}</span>
                      </div>
                      <div className="text-sm font-semibold text-foreground">{item.title}</div>
                      <p className="text-xs leading-relaxed text-muted-foreground">{item.detail}</p>
                      <div className="font-mono text-[10px] text-muted-foreground/80">
                        tx: {item.txHash.slice(0, 14)}…{item.txHash.slice(-8)}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-white/[0.08] p-4">
                <button
                  type="button"
                  onClick={() => resetAll()}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] font-mono text-xs uppercase tracking-[0.12em] text-muted-foreground hover:border-vault hover:text-vault"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Reset Sandbox State
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ============================================================
          FLOATING TOAST NOTIFICATION
         ============================================================ */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className={`fixed right-4 bottom-20 lg:bottom-6 z-40 flex max-w-sm items-start gap-3 rounded-2xl border px-4 py-3.5 shadow-2xl backdrop-blur-xl ${
              toast.tone === 'err'
                ? 'border-destructive/55 bg-[#190B0E]/95 text-foreground'
                : toast.tone === 'warn'
                  ? 'border-vlt/55 bg-[#17130A]/95 text-foreground'
                  : 'border-vault/50 bg-[#081513]/95 text-foreground'
            }`}
          >
            {toast.tone === 'err' ? (
              <XCircle size={18} className="mt-0.5 shrink-0 text-destructive" aria-hidden="true" />
            ) : toast.tone === 'warn' ? (
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-vlt" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-vault" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-foreground">{toast.title}</div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{toast.detail}</p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={dismissToast}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* REAL XSWD GENESIX / QR RELAY MODAL */}
      <CoreWalletModal />
    </div>
  )
}
