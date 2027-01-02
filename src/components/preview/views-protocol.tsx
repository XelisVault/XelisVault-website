'use client'

import { useMemo, useRef, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Flame,
  KeyRound,
  Lock,
  MessageSquareLock,
  RefreshCw,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react'
import { RingVisualizer, TokenBadge } from './token-badge'
import { usePreviewStore } from './preview-store'
import { computeBoostBps, GENESIS_ALLOCATION } from '@/lib/xelis/core-v20'

function fmtNum(n: number, hide: boolean, decimals = 2): string {
  if (hide) return '••••'
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals === 0 ? 0 : Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  })
}

// ============================================================================
//  4. STABILITY POOL & BTREESTORE $1.00 REDEMPTION
// ============================================================================

export function EarnStabilityView() {
  const {
    wallet,
    vaults,
    sp,
    xelPrice,
    hideBalances,
    depositSp,
    withdrawSp,
    triggerLiquidation,
    harvestSp,
    redeemXusd,
  } = usePreviewStore()

  const [spMode, setSpMode] = useState<'deposit' | 'withdraw'>('deposit')
  const [spInput, setSpInput] = useState('500')
  const [redeemInput, setRedeemInput] = useState('250')

  const nSp = Math.max(0, Number(spInput) || 0)
  const nRedeem = Math.max(0, Number(redeemInput) || 0)
  const poolSharePct = sp.poolTotalXusd > 0 ? (sp.depositedXusd / sp.poolTotalXusd) * 100 : 0
  const estXelOut = (nRedeem * 0.995) / xelPrice

  // Live BTreeStore vault ordering (user vaults + benchmark mainnet vaults sorted by lowest CR)
  const orderedQueue = useMemo(() => {
    const benchmark = [
      { id: 42, label: 'Arbitrageur Vault #42', collateralXel: 1_250, debtXusd: 1_720, isUser: false },
      { id: 77, label: 'MM Desk Vault #77', collateralXel: 5_000, debtXusd: 5_600, isUser: false },
      { id: 88, label: 'DAO Hedged Vault #88', collateralXel: 9_400, debtXusd: 8_200, isUser: false },
    ]
    const all = [
      ...vaults.map((v) => ({ ...v, isUser: true })),
      ...benchmark,
    ]
      .filter((v) => v.debtXusd > 0)
      .map((v) => ({
        ...v,
        cr: ((v.collateralXel * xelPrice) / v.debtXusd) * 100,
      }))
      .sort((a, b) => a.cr - b.cr)
    return all
  }, [vaults, xelPrice])

  const handleSpSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (spMode === 'deposit') depositSp(nSp)
    else withdrawSp(nSp)
  }

  const handleRedeemSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    redeemXusd(nRedeem)
  }

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: 'Your SP Deposit',
            value: `${fmtNum(sp.depositedXusd, hideBalances, 0)} xUSD`,
            sub: `${poolSharePct.toFixed(2)}% of pool`,
            tone: 'text-xusd',
          },
          {
            label: 'Claimable Discounted XEL',
            value: `+${fmtNum(sp.claimableXel, hideBalances, 2)} XEL`,
            sub: `$${(sp.claimableXel * xelPrice).toLocaleString('en-US', { maximumFractionDigits: 0 })} (+10% liq. bonus)`,
            tone: 'text-vault',
          },
          {
            label: 'Accrued Protocol Fees',
            value: `+${fmtNum(sp.claimableFeeXusd, hideBalances, 2)} xUSD`,
            sub: '25% FeeRouter stream',
            tone: 'text-vlt',
          },
          {
            label: 'Total Pool Depth',
            value: `$${(sp.poolTotalXusd / 1000).toFixed(1)}k`,
            sub: 'Instant bad-debt backstop',
            tone: 'text-foreground',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="min-w-0 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
          >
            <div className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {kpi.label}
            </div>
            <div className={`mt-1.5 truncate font-display text-2xl font-semibold tabular-nums ${kpi.tone}`}>
              {kpi.value}
            </div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">{kpi.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Stability Pool Engine */}
        <div className="min-w-0 lg:col-span-6 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <TokenBadge token="xUSD" size={34} />
              <div>
                <h2 className="font-display text-xl font-semibold text-foreground">Stability Pool Engine</h2>
                <p className="font-mono text-[11px] text-muted-foreground">
                  Absorb undercollateralized vaults at −10% XEL discount
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#07090E] p-1">
            {(['deposit', 'withdraw'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSpMode(m)}
                className={`min-h-10 rounded-lg font-mono text-xs font-semibold uppercase tracking-[0.12em] transition-colors ${
                  spMode === m
                    ? 'bg-xusd text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {m === 'deposit' ? 'Deposit xUSD' : 'Withdraw xUSD'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSpSubmit} className="space-y-4">
            <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sp-amount" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  {spMode === 'deposit' ? 'Deposit Amount (xUSD)' : 'Withdraw Amount (xUSD)'}
                </label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  Max:{' '}
                  {fmtNum(spMode === 'deposit' ? wallet.xUSD : sp.depositedXusd, hideBalances, 1)} xUSD
                </span>
              </div>
              <input
                id="sp-amount"
                name="spAmount"
                type="text"
                inputMode="decimal"
                value={spInput}
                onChange={(e) => setSpInput(e.target.value)}
                className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-xusd focus:border-xusd"
              />
              <div className="flex gap-1.5">
                {[0.25, 0.5, 0.75, 1].map((pct) => {
                  const base = spMode === 'deposit' ? wallet.xUSD : sp.depositedXusd
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setSpInput(String(Math.floor(base * pct)))}
                      className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-mono text-[11px] text-muted-foreground hover:border-xusd/45 hover:text-xusd"
                    >
                      {pct === 1 ? 'MAX' : `${pct * 100}%`}
                    </button>
                  )
                })}
              </div>
            </div>

            <button
              type="submit"
              className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
            >
              {spMode === 'deposit' ? `Stake ${nSp.toLocaleString('en-US')} xUSD in Pool` : `Withdraw ${nSp.toLocaleString('en-US')} xUSD`}
            </button>
          </form>

          {/* Interactive Liquidation Simulator & Harvest */}
          <div className="grid gap-2.5 pt-2 border-t border-white/[0.07] sm:grid-cols-2">
            <button
              type="button"
              onClick={() => triggerLiquidation()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-vlt/45 bg-vlt/12 px-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-vlt transition-colors hover:bg-vlt hover:text-primary-foreground"
            >
              <Zap size={14} aria-hidden="true" />
              Trigger Liquidation
            </button>
            <button
              type="button"
              disabled={sp.claimableXel <= 0 && sp.claimableFeeXusd <= 0}
              onClick={() => harvestSp()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-vault/45 bg-vault/12 px-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-vault transition-colors hover:bg-vault hover:text-primary-foreground disabled:opacity-40"
            >
              <Sparkles size={14} aria-hidden="true" />
              Harvest Gains
            </button>
          </div>
        </div>

        {/* Right: BTreeStore Ordered Redemption Queue */}
        <div className="min-w-0 lg:col-span-6 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-foreground">
                BTreeStore $1.00 Floor Redemption
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Native XELIS 1.26 BTreeStore indexes vaults by lowest CR — zero-gas-loop deterministic redemption order.
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-vault/30 bg-vault/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-vault">
              0.50% Fee
            </span>
          </div>

          {/* Live Sorted Queue */}
          <div className="space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Redemption Priority Order (Lowest CR Redeemed First)
            </div>
            <div className="divide-y divide-white/[0.05] rounded-xl border border-white/[0.07] bg-[#07090E] overflow-hidden">
              {orderedQueue.slice(0, 5).map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 font-mono text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                        idx === 0
                          ? 'bg-destructive/20 text-destructive ring-1 ring-destructive/50'
                          : 'bg-white/[0.06] text-muted-foreground'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="truncate text-foreground">{item.label}</span>
                    {item.isUser && (
                      <span className="shrink-0 rounded bg-vault/15 px-1.5 py-0.5 text-[9px] uppercase text-vault">
                        Yours
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    <span className="hidden sm:inline text-muted-foreground">
                      {item.debtXusd.toLocaleString('en-US')} xUSD
                    </span>
                    <span
                      className={`font-semibold ${
                        item.cr < 150
                          ? 'text-destructive'
                          : item.cr < 200
                            ? 'text-amber-300'
                            : item.cr < 220
                              ? 'text-vlt'
                              : 'text-vault'
                      }`}
                    >
                      {item.cr.toFixed(1)}% CR
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleRedeemSubmit} className="space-y-3">
            <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="redeem-xusd" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  Burn xUSD at $1.00 Oracle Value
                </label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  Wallet: {fmtNum(wallet.xUSD, hideBalances, 1)} xUSD
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="redeem-xusd"
                  name="redeemAmount"
                  type="text"
                  inputMode="decimal"
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(e.target.value)}
                  className="xv-input min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-base font-semibold tabular-nums text-xusd focus:border-vault"
                />
                <div className="rounded-lg border border-vault/30 bg-vault/10 px-3.5 py-2.5 font-mono text-xs text-vault tabular-nums shrink-0">
                  ≈ {estXelOut.toFixed(2)} XEL
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-xusd/50 bg-xusd/14 px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-xusd transition-colors hover:bg-xusd hover:text-primary-foreground"
            >
              Redeem {nRedeem.toLocaleString('en-US')} xUSD → {estXelOut.toFixed(2)} XEL
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
//  5. xUSD PRIVACY POOLS (PrivacyMixerAsset v3 · Ristretto255 DLEQ)
// ============================================================================

export function PrivacyMixerView() {
  const { wallet, notes, hideBalances, shieldXusd, unshieldNote } = usePreviewStore()
  const [denom, setDenom] = useState<10 | 100 | 1000 | 10000>(100)
  const [ringSize, setRingSize] = useState(16)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const unspent = notes.filter((n) => n.status === 'unspent')
  const shieldedTotal = unspent.reduce((a, n) => a + n.denom, 0)

  const copyCommit = async (id: string, commit: string) => {
    try {
      await navigator.clipboard.writeText(commit)
      setCopiedId(id)
      setTimeout(() => setCopiedId(null), 1800)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Left: Interactive Ristretto255 Ring Composer */}
      <div className="min-w-0 lg:col-span-6 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-xusd/35 bg-xusd/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-xusd">
              <Shield size={11} aria-hidden="true" />
              PrivacyMixerAsset · Merlin v3
            </span>
            <h2 className="mt-2 font-display text-2xl font-semibold text-foreground">
              Shield xUSD into Ring Pool
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Asset-bound Ristretto255 DLEQ ring signatures sever deposit-to-withdrawal linkability with native XELIS L1 verification.
            </p>
          </div>
        </div>

        {/* Interactive Animated Ring Visualizer */}
        <div className="rounded-2xl border border-white/[0.07] bg-[#07090E] py-3">
          <RingVisualizer ringSize={ringSize} denom={denom} />
        </div>

        {/* Denomination Picker */}
        <div className="space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            <span>Fixed Pool Denomination</span>
            <span className="tabular-nums">
              Wallet: {fmtNum(wallet.xUSD, hideBalances, 1)} xUSD
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([10, 100, 1000, 10000] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDenom(d)}
                className={`min-h-11 rounded-xl border font-mono text-xs font-semibold tabular-nums transition-all ${
                  denom === d
                    ? 'border-xusd bg-xusd/16 text-xusd shadow-[0_0_20px_-8px_rgba(125,228,238,0.6)]'
                    : 'border-white/10 bg-[#07090E] text-muted-foreground hover:border-white/25 hover:text-foreground'
                }`}
              >
                {d.toLocaleString('en-US')} xUSD
              </button>
            ))}
          </div>
        </div>

        {/* Ring Size Slider */}
        <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
          <div className="flex items-center justify-between font-mono text-xs">
            <label htmlFor="ring-size-slider" className="text-muted-foreground">
              Decoy Ring Size (k members)
            </label>
            <span className="font-semibold text-xusd tabular-nums">
              k = {ringSize} ({Math.log2(ringSize).toFixed(1)} bits entropy)
            </span>
          </div>
          <input
            id="ring-size-slider"
            type="range"
            min={4}
            max={32}
            step={2}
            value={ringSize}
            onChange={(e) => setRingSize(Number(e.target.value))}
            className="w-full accent-[var(--xusd)]"
          />
          <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
            <span>k=4 Fast</span>
            <span>k=16 Standard</span>
            <span>k=32 Maximum Privacy</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => shieldXusd(denom, ringSize)}
          className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
        >
          <KeyRound size={15} aria-hidden="true" />
          Shield {denom.toLocaleString('en-US')} xUSD · Generate Private Note
        </button>
      </div>

      {/* Right: Encrypted Notes Vault */}
      <div className="min-w-0 lg:col-span-6 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
          <div>
            <h3 className="font-display text-xl font-semibold text-foreground">Your Shielded Notes Vault</h3>
            <p className="font-mono text-[11px] text-muted-foreground">
              {unspent.length} unspent · {fmtNum(shieldedTotal, hideBalances, 0)} xUSD privately parked
            </p>
          </div>
          <TokenBadge token="xUSD" size={32} />
        </div>

        <div className="space-y-3">
          {notes.map((n) => (
            <div
              key={n.id}
              className={`rounded-xl border p-4 transition-colors ${
                n.status === 'unspent'
                  ? 'border-xusd/30 bg-[#07090E]'
                  : 'border-white/[0.06] bg-white/[0.02] opacity-65'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <TokenBadge token="xUSD" size={28} />
                  <div>
                    <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
                      {n.denom.toLocaleString('en-US')} xUSD Note
                    </div>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      Ring k={n.ringSize} · Created {n.createdAt}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                    n.status === 'unspent'
                      ? 'border-vault/40 bg-vault/12 text-vault'
                      : 'border-white/15 bg-white/[0.04] text-muted-foreground'
                  }`}
                >
                  {n.status}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#0B0E14] px-3 py-2">
                <code className="truncate font-mono text-[11px] text-xusd/90">{n.commitment}</code>
                <button
                  type="button"
                  onClick={() => void copyCommit(n.id, n.commitment)}
                  aria-label="Copy commitment"
                  className="shrink-0 text-muted-foreground hover:text-xusd"
                >
                  {copiedId === n.id ? <Check size={14} className="text-vault" /> : <Copy size={14} />}
                </button>
              </div>

              {n.status === 'unspent' && (
                <button
                  type="button"
                  onClick={() => unshieldNote(n.id)}
                  className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-vault/40 bg-vault/10 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-vault transition-colors hover:bg-vault hover:text-primary-foreground"
                >
                  Withdraw Anonymously (+{(n.denom * 0.997).toFixed(1)} xUSD · 0.30% Fee)
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
//  6. veVLT GOVERNANCE, REAL YIELD & XVLT CONVERTER (10M VLT GENESIS)
// ============================================================================

const LOCK_PRESETS = [
  { label: '1 Week', days: 7, tag: 'Min' },
  { label: '6 Months', days: 182, tag: '1.50×' },
  { label: '1 Year', days: 365, tag: '2.00× Cap' },
  { label: '10 Years', days: 3650, tag: 'Founder' },
  { label: '100 Years', days: 36500, tag: 'Max' },
]

export function GovernanceVltView() {
  const {
    wallet,
    vevlt,
    xelPrice,
    hideBalances,
    stakeVlt,
    claimGovYield,
    burnXvlt,
  } = usePreviewStore()

  const [stakeInput, setStakeInput] = useState('10000')
  const [lockDays, setLockDays] = useState(3650)
  const [xvltInput, setXvltInput] = useState('50000')

  const nStake = Math.max(0, Number(stakeInput) || 0)
  const nXvlt = Math.max(0, Number(xvltInput) || 0)

  const currentBoost = Number(computeBoostBps(BigInt(lockDays) * 17_280n)) / 10_000
  const projVeVlt = nStake * currentBoost

  const boostCurveData = useMemo(() => {
    const points = [
      { label: '1w', days: 7 },
      { label: '3m', days: 90 },
      { label: '6m', days: 182 },
      { label: '9m', days: 274 },
      { label: '1y', days: 365 },
      { label: '3y', days: 1095 },
      { label: '10y', days: 3650 },
      { label: '100y', days: 36500 },
    ]
    return points.map((p) => ({
      label: p.label,
      days: p.days,
      boost: Number(computeBoostBps(BigInt(p.days) * 17_280n)) / 10_000,
    }))
  }, [])

  const nearestCurveLabel = useMemo(() => {
    let best = boostCurveData[0]
    let diff = Math.abs(lockDays - best.days)
    for (const pt of boostCurveData) {
      const d = Math.abs(lockDays - pt.days)
      if (d < diff) {
        best = pt
        diff = d
      }
    }
    return best
  }, [boostCurveData, lockDays])

  const handleStake = (e: React.FormEvent) => {
    e.preventDefault()
    stakeVlt(nStake, lockDays)
  }

  const handleBurn = (e: React.FormEvent) => {
    e.preventDefault()
    burnXvlt(nXvlt)
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: veVLT Lock Workbench & Boost Curve */}
        <div className="min-w-0 lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <TokenBadge token="VLT" size={38} />
              <div>
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  Governance v3.2 · veVLT Staking
                </h2>
                <p className="font-mono text-[11px] text-muted-foreground">
                  1w to 100y horizon · 2.00× boost cap at 1 year · 100% Real Yield (XEL + xUSD)
                </p>
              </div>
            </div>
            <span className="rounded-full border border-vlt/40 bg-vlt/12 px-3 py-1 font-mono text-xs font-semibold text-vlt tabular-nums">
              {currentBoost.toFixed(2)}× Boost
            </span>
          </div>

          {/* Boost Curve Chart */}
          <div className="rounded-xl border border-white/[0.06] bg-[#07090E] p-4">
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <span>Voting &amp; Real-Yield Multiplier Curve</span>
              <span className="text-vlt">Capped at 2.00× (Fair Governance)</span>
            </div>
            <div className="h-[160px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={boostCurveData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="vevltBoostFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#D6BE88" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="#D6BE88" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[1, 2.15]}
                    ticks={[1, 1.5, 2]}
                    tickFormatter={(v: number) => `${v.toFixed(1)}×`}
                    tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C1017',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                    }}
                    formatter={(val: number) => [`${val.toFixed(2)}×`, 'veVLT Boost']}
                  />
                  <Area
                    type="monotone"
                    dataKey="boost"
                    stroke="#D6BE88"
                    strokeWidth={2.2}
                    fill="url(#vevltBoostFill)"
                  />
                  <ReferenceDot
                    x={nearestCurveLabel.label}
                    y={nearestCurveLabel.boost}
                    r={6}
                    fill="#14E8B6"
                    stroke="#07090E"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <form onSubmit={handleStake} className="space-y-4">
            {/* Horizon Presets */}
            <div className="space-y-2">
              <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Select Lock Duration
              </span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {LOCK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setLockDays(p.days)}
                    className={`rounded-xl border px-2.5 py-2 text-center transition-colors ${
                      lockDays === p.days
                        ? 'border-vlt bg-vlt/15 text-vlt'
                        : 'border-white/10 bg-[#07090E] text-muted-foreground hover:border-white/25 hover:text-foreground'
                    }`}
                  >
                    <div className="font-mono text-xs font-semibold">{p.label}</div>
                    <div className="mt-0.5 font-mono text-[10px] opacity-80">{p.tag}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="stake-vlt-input" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                  VLT to Lock
                </label>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  Wallet: {fmtNum(wallet.VLT, hideBalances, 0)} VLT
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  id="stake-vlt-input"
                  name="stakeVlt"
                  type="text"
                  inputMode="decimal"
                  value={stakeInput}
                  onChange={(e) => setStakeInput(e.target.value)}
                  className="xv-input min-w-0 flex-1 rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-vlt focus:border-vlt"
                />
                <div className="rounded-lg border border-vlt/35 bg-vlt/10 px-3.5 py-2.5 font-mono text-xs text-vlt tabular-nums shrink-0">
                  +{projVeVlt.toLocaleString('en-US', { maximumFractionDigits: 0 })} veVLT
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
            >
              <Lock size={14} aria-hidden="true" />
              Lock {nStake.toLocaleString('en-US')} VLT for {lockDays >= 365 ? `${(lockDays / 365).toFixed(0)} Years` : `${lockDays} Days`}
            </button>
          </form>
        </div>

        {/* Right: Real Yield Claim + XVLT Legacy Converter */}
        <div className="min-w-0 lg:col-span-5 space-y-5">
          {/* Real Yield Box */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-foreground">Your veVLT Real Yield</h3>
                <p className="font-mono text-[11px] text-muted-foreground">
                  Locked: {fmtNum(vevlt.lockedVlt, hideBalances, 0)} VLT ({(vevlt.lockDays / 365).toFixed(1)}y)
                </p>
              </div>
              <span className="rounded-full border border-vault/30 bg-vault/10 px-2.5 py-0.5 font-mono text-[10px] text-vault">
                50% FeeRouter
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.06] bg-[#07090E] p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
                  <TokenBadge token="XEL" size={16} /> Claimable XEL
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold text-vault tabular-nums">
                  {fmtNum(vevlt.pendingXel, hideBalances, 2)}
                </div>
                <div className="font-mono text-[10px] text-muted-foreground tabular-nums">
                  ≈ ${(vevlt.pendingXel * xelPrice).toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-[#07090E] p-3">
                <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-muted-foreground">
                  <TokenBadge token="xUSD" size={16} /> Claimable xUSD
                </div>
                <div className="mt-1.5 font-mono text-lg font-semibold text-xusd tabular-nums">
                  {fmtNum(vevlt.pendingXusd, hideBalances, 2)}
                </div>
                <div className="font-mono text-[10px] text-muted-foreground">Zero VLT inflation</div>
              </div>
            </div>

            <button
              type="button"
              disabled={vevlt.pendingXel <= 0 && vevlt.pendingXusd <= 0}
              onClick={() => claimGovYield()}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-vlt/45 bg-vlt/12 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-vlt transition-colors hover:bg-vlt hover:text-primary-foreground disabled:opacity-40"
            >
              <Sparkles size={14} aria-hidden="true" />
              Claim Real Yield (Principal Stays Locked)
            </button>
          </div>

          {/* XVLT → VLT Legacy Converter */}
          <form
            onSubmit={handleBurn}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <TokenBadge token="XVLT" size={30} />
                <div>
                  <h3 className="font-display text-lg font-semibold text-foreground">XVLT → VLT Converter</h3>
                  <p className="font-mono text-[10px] text-muted-foreground">
                    2-Week Burn Window · 180,000 VLT Pool · Max 100:1
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-3.5 space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-muted-foreground">
                <label htmlFor="burn-xvlt">Burn Legacy XVLT</label>
                <span className="tabular-nums">Avail: {fmtNum(wallet.XVLT, hideBalances, 0)} XVLT</span>
              </div>
              <input
                id="burn-xvlt"
                name="burnXvlt"
                type="text"
                inputMode="decimal"
                value={xvltInput}
                onChange={(e) => setXvltInput(e.target.value)}
                className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3 font-mono text-base font-semibold tabular-nums text-vlt focus:border-vlt"
              />
              <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                <span>Est. Pro-Rata VLT Claim:</span>
                <span className="font-semibold text-vault tabular-nums">
                  {(nXvlt / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })} VLT
                </span>
              </div>
              {vevlt.burnedXvlt > 0 && (
                <div className="font-mono text-[11px] text-vlt">
                  Burned this session: {vevlt.burnedXvlt.toLocaleString('en-US')} XVLT →{' '}
                  {(vevlt.burnedXvlt / 100).toLocaleString('en-US')} VLT reserved
                </div>
              )}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] font-mono text-xs font-semibold uppercase tracking-[0.14em] text-foreground transition-colors hover:border-vlt/55 hover:bg-vlt/12 hover:text-vlt"
            >
              <Flame size={14} aria-hidden="true" />
              Burn {nXvlt.toLocaleString('en-US')} XVLT
            </button>
          </form>
        </div>
      </div>

      {/* Canonical 10,000,000 VLT Genesis Allocation */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-semibold text-foreground">
              Canonical 10,000,000 VLT Genesis Supply
            </h3>
            <p className="text-xs text-muted-foreground">
              Fixed immutable cap in VLTAsset v1.2 — zero future minting, multi-sig custody on pre-launch &amp; airdrop reserves.
            </p>
          </div>
          <span className="rounded-full border border-vlt/35 bg-vlt/10 px-3 py-1 font-mono text-[11px] font-semibold text-vlt tabular-nums">
            10,000,000 VLT · 100.0%
          </span>
        </div>

        {/* Stacked Genesis Distribution Bar */}
        <div className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.05] gap-0.5">
          {GENESIS_ALLOCATION.map((t) => (
            <div
              key={t.id}
              title={`${t.label}: ${t.pct}% (${t.amountVlt.toLocaleString('en-US')} VLT)`}
              style={{ width: `${t.pct}%`, background: t.color }}
              className="h-full first:rounded-l-full last:rounded-r-full transition-opacity hover:opacity-85"
            />
          ))}
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {GENESIS_ALLOCATION.map((t) => (
            <div
              key={t.id}
              className="rounded-xl border border-white/[0.06] bg-[#07090E] p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ background: t.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate text-xs font-semibold text-foreground">{t.label}</span>
                </div>
                <span className="shrink-0 font-mono text-xs font-semibold text-vlt tabular-nums">
                  {t.pct.toFixed(1)}%
                </span>
              </div>
              <div className="font-mono text-xs text-foreground/90 tabular-nums">
                {t.amountVlt.toLocaleString('en-US')} VLT
              </div>
              <div className="font-mono text-[10px] text-vault/90">{t.custody}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================================
//  7. STAKEDORACLE v3.2 & VAULTCHAT v2.1 E2E MESSENGER
// ============================================================================

export function OracleChatView() {
  const {
    xelPrice,
    circuitBreaker,
    setOracleScenario,
    threads,
    activeThreadId,
    setActiveThreadId,
    sendChatMessage,
  } = usePreviewStore()

  const [inspectCipher, setInspectCipher] = useState(false)
  const [chatDraft, setChatDraft] = useState('')
  const msgEndRef = useRef<HTMLDivElement>(null)

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0]

  // Reactive Spot vs 30m TWAP series
  const oracleSeries = useMemo(() => {
    const base = 2.4
    const pts = [
      { round: 'R-7', spot: base * 0.99, twap: base * 0.995 },
      { round: 'R-6', spot: base * 1.01, twap: base * 1.0 },
      { round: 'R-5', spot: base * 1.02, twap: base * 1.005 },
      { round: 'R-4', spot: base * 0.98, twap: base * 1.002 },
      { round: 'R-3', spot: base * 1.0, twap: base * 1.0 },
      { round: 'R-2', spot: (base + xelPrice) / 2, twap: base * 0.7 + xelPrice * 0.3 },
      { round: 'Now', spot: xelPrice, twap: base * 0.45 + xelPrice * 0.55 },
    ]
    return pts.map((p) => ({
      round: p.round,
      spot: Number(p.spot.toFixed(2)),
      twap: Number(p.twap.toFixed(2)),
    }))
  }, [xelPrice])

  const reporters = [
    { id: 'REP-01', name: 'Meridian Validator', bond: '5,000 XEL', reported: xelPrice * 1.001, status: 'Accepted' },
    { id: 'REP-02', name: 'Nordic BlockDAG Node', bond: '5,000 XEL', reported: xelPrice * 0.999, status: 'Accepted' },
    { id: 'REP-03', name: 'Genesis Oracle Desk', bond: '6,500 XEL', reported: xelPrice, status: 'Accepted' },
    { id: 'REP-04', name: 'Zurich Telemetry', bond: '5,000 XEL', reported: xelPrice * 1.002, status: 'Accepted' },
    { id: 'REP-05', name: 'Rogue Feed #5', bond: '4,750 XEL', reported: xelPrice * 1.38, status: 'Slashed −5%' },
  ]

  const submitChat = () => {
    if (!chatDraft.trim() || !activeThread) return
    sendChatMessage(activeThread.id, chatDraft)
    setChatDraft('')
    setTimeout(() => msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60)
  }

  return (
    <div className="space-y-6">
      {/* STAKEDORACLE v3.2 */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <TokenBadge token="XEL" size={36} />
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">
                StakedOracle v3.2 · Commit-Reveal Mesh
              </h2>
              <p className="font-mono text-[11px] text-muted-foreground">
                SHA-256 commit-reveal · 5% outlier slashing · V7 auto-pause circuit breaker on &gt;25% deviation
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {circuitBreaker ? (
              <button
                type="button"
                onClick={() => setOracleScenario(2.4, false, 'Governance Circuit Breaker Reset')}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-vault/50 bg-vault/15 px-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-vault hover:bg-vault hover:text-primary-foreground"
              >
                <RefreshCw size={13} aria-hidden="true" />
                Reset Breaker ($2.40)
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOracleScenario(1.32, true, 'Flash Crash (−45%)')}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-destructive/50 bg-destructive/15 px-3.5 font-mono text-xs font-semibold uppercase tracking-[0.1em] text-destructive hover:bg-destructive hover:text-white"
              >
                <ShieldAlert size={13} aria-hidden="true" />
                Simulate −45% Flash Crash
              </button>
            )}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Spot vs TWAP Chart */}
          <div className="min-w-0 lg:col-span-6 rounded-xl border border-white/[0.06] bg-[#07090E] p-4">
            <div className="mb-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
              <span className="text-muted-foreground">Spot Median vs 30m TWAP</span>
              <span className={circuitBreaker ? 'text-destructive font-semibold' : 'text-vault'}>
                {circuitBreaker ? 'V7 BREAKER TRIPPED' : `NOMINAL · $${xelPrice.toFixed(2)}`}
              </span>
            </div>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={oracleSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis
                    dataKey="round"
                    tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                    tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                    axisLine={false}
                    tickLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0C1017',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                    }}
                    formatter={(val: number, name: string) => [`$${val.toFixed(2)}`, name === 'spot' ? 'Spot Median' : '30m TWAP']}
                  />
                  <Line type="monotone" dataKey="spot" stroke="#14E8B6" strokeWidth={2.4} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="twap" stroke="#7DE4EE" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 5 Bonded Reporters Responsive Table */}
          <div className="min-w-0 lg:col-span-6">
            <div
              tabIndex={0}
              role="region"
              aria-label="StakedOracle bonded reporters"
              className="xv-table-wrap rounded-xl border border-white/[0.06] bg-[#07090E]"
            >
              <table className="xv-table text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    <th className="px-3.5 py-2.5">Reporter</th>
                    <th className="px-3.5 py-2.5">Bond</th>
                    <th className="px-3.5 py-2.5">Price</th>
                    <th className="px-3.5 py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {reporters.map((r) => {
                    const slashed = r.status.includes('Slashed')
                    return (
                      <tr key={r.id} className={slashed ? 'bg-destructive/[0.06]' : ''}>
                        <td data-label="Reporter" className="px-3.5 py-2.5 text-foreground">
                          {r.name}
                        </td>
                        <td data-label="Bond" className="px-3.5 py-2.5 text-muted-foreground tabular-nums">
                          {r.bond}
                        </td>
                        <td data-label="Price" className="px-3.5 py-2.5 tabular-nums text-foreground">
                          ${r.reported.toFixed(2)}
                        </td>
                        <td data-label="Status" className="px-3.5 py-2.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              slashed
                                ? 'bg-destructive/20 text-destructive'
                                : 'bg-vault/12 text-vault'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* VAULTCHAT v2.1 E2E MESSENGER */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 overflow-hidden shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <MessageSquareLock size={18} className="text-xusd" aria-hidden="true" />
            <div>
              <h3 className="font-display text-xl font-semibold text-foreground">
                VaultChat v2.1 · Encrypted On-Chain Dead-Drop
              </h3>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                X25519 ECDH · ChaCha20-Poly1305 · 800k VLT Strategic Reserve in Native MultiSig
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-pressed={inspectCipher}
            onClick={() => setInspectCipher((v) => !v)}
            className={`inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors ${
              inspectCipher
                ? 'border-xusd bg-xusd/15 text-xusd'
                : 'border-white/12 bg-white/[0.03] text-muted-foreground hover:text-foreground'
            }`}
          >
            <Activity size={13} aria-hidden="true" />
            {inspectCipher ? 'Ciphertext Visible' : 'Inspect ChaCha20'}
          </button>
        </div>

        <div className="grid md:grid-cols-12 min-h-[360px]">
          {/* Thread List */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-white/[0.07] bg-[#07090E]/70 p-3 space-y-1.5">
            {threads.map((t) => {
              const selected = activeThread?.id === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    selected
                      ? 'border-vault/45 bg-vault/10'
                      : 'border-transparent hover:border-white/10 hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">{t.name}</span>
                    <span
                      className={`size-2 shrink-0 rounded-full ${t.online ? 'bg-vault' : 'bg-muted-foreground/40'}`}
                      title={t.online ? 'Online' : 'Offline'}
                    />
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                    {t.role}
                  </div>
                  <div className="mt-1 truncate font-mono text-[10px] text-xusd/80">{t.address}</div>
                </button>
              )
            })}
          </div>

          {/* Active Conversation */}
          <div className="md:col-span-8 flex flex-col justify-between p-4 sm:p-5 bg-[#07090E]/30">
            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {activeThread?.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.from === 'self' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${
                      m.from === 'self'
                        ? 'border-vault/35 bg-vault/12 text-foreground'
                        : 'border-white/[0.08] bg-[#0F131B] text-foreground/95'
                    }`}
                  >
                    <p>{m.text}</p>
                    {inspectCipher && (
                      <div className="mt-2 rounded-lg border border-xusd/25 bg-[#06080C] px-2.5 py-1.5 font-mono text-[10px] text-xusd/90 break-all">
                        cipher: {m.cipher}
                      </div>
                    )}
                  </div>
                  <span className="mt-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                    {m.time} · Topo #{m.topo.toLocaleString('en-US')}
                  </span>
                </div>
              ))}
              <div ref={msgEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                submitChat()
              }}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="vaultchat-input" className="sr-only">
                Encrypted message
              </label>
              <input
                id="vaultchat-input"
                name="chatMessage"
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                    e.preventDefault()
                    submitChat()
                  }
                }}
                placeholder={`Send E2E encrypted dead-drop to ${activeThread?.name ?? 'peer'}…`}
                className="xv-input min-w-0 flex-1 rounded-xl border border-white/12 bg-[#07090E] px-4 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-vault"
              />
              <button
                type="submit"
                className="btn-maison-primary inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
              >
                <Send size={14} aria-hidden="true" />
                Encrypt &amp; Anchor
              </button>
            </form>
          </div>
        </div>
      </div>

      {circuitBreaker && (
        <div className="flex items-center gap-3 rounded-2xl border border-destructive/45 bg-destructive/12 p-4 font-mono text-xs text-destructive">
          <AlertTriangle size={16} className="shrink-0" />
          StakedOracle V7 Circuit Breaker is currently latched (`bpz=true`). Switch to My Vaults to verify that new borrowing is automatically blocked while collateral top-ups and repayments remain open.
        </div>
      )}
    </div>
  )
}
