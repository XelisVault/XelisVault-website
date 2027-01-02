'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import QRCode from 'qrcode'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  EyeOff,
  Lock,
  Plus,
  QrCode,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Vault,
  Wallet,
  X,
} from 'lucide-react'
import { TokenBadge, VaultHealthArc, type PreviewToken } from './token-badge'
import { usePreviewStore } from './preview-store'
import { useCoreWallet } from '@/lib/xelis/core-wallet'

function fmtUsd(n: number, hide: boolean): string {
  if (hide) return '••••••'
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtNum(n: number, hide: boolean, decimals = 2): string {
  if (hide) return '••••'
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals === 0 ? 0 : Math.min(decimals, 2),
    maximumFractionDigits: decimals,
  })
}

function calcCr(collXel: number, debtXusd: number, xelPrice: number): number {
  if (debtXusd <= 0) return Infinity
  return ((collXel * xelPrice) / debtXusd) * 100
}

function crTone(cr: number) {
  if (!isFinite(cr)) return { badge: 'border-vault/35 bg-vault/10 text-vault', bar: 'bg-vault', text: 'text-vault', label: '0 Debt' }
  if (cr < 150) return { badge: 'border-destructive/50 bg-destructive/15 text-destructive', bar: 'bg-destructive', text: 'text-destructive', label: 'Liquidatable' }
  if (cr < 200) return { badge: 'border-amber-400/50 bg-amber-400/15 text-amber-300', bar: 'bg-amber-400', text: 'text-amber-300', label: 'Below MCR' }
  if (cr < 220) return { badge: 'border-vlt/45 bg-vlt/12 text-vlt', bar: 'bg-vlt', text: 'text-vlt', label: 'Watch' }
  return { badge: 'border-vault/35 bg-vault/12 text-vault', bar: 'bg-vault', text: 'text-vault', label: 'Healthy' }
}

// ============================================================================
//  1. PORTFOLIO & CONFIDENTIAL WALLET VIEW
// ============================================================================

export function PortfolioView() {
  const {
    wallet,
    vaults,
    sp,
    notes,
    vevlt,
    xelPrice,
    vltPrice,
    hideBalances,
    setSection,
    setSelectedVaultId,
    harvestSp,
    claimGovYield,
    sendPrivateTransfer,
  } = usePreviewStore()
  const coreWallet = useCoreWallet()

  const activeAddress =
    coreWallet.state === 'connected' && coreWallet.address
      ? coreWallet.address
      : 'xel:9q4m7w2k8v6p3n5r1t0c4x8y2z7h9d3f5g1j6l8m2n4p6q8r0s2t4u6v8w0x8f2c'

  // Modals (native top-layer <dialog>)
  const [sendOpen, setSendOpen] = useState(false)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [sendToken, setSendToken] = useState<PreviewToken>('xUSD')
  const [sendTo, setSendTo] = useState('xel:7k2n9p4m1q8r3t6v5w0x2y4z8a1b3c5d7e9f2g4h6j8k0l2m4n6p8q0r2s4t9a1e')
  const [sendAmt, setSendAmt] = useState('250')
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [copiedAddr, setCopiedAddr] = useState(false)

  const sendDialogRef = useRef<HTMLDialogElement>(null)
  const recvDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = sendDialogRef.current
    if (!el) return
    el.setAttribute('closedby', 'any')
    if (sendOpen && !el.open) el.showModal()
    else if (!sendOpen && el.open) el.close()
  }, [sendOpen])

  useEffect(() => {
    const el = recvDialogRef.current
    if (!el) return
    el.setAttribute('closedby', 'any')
    if (receiveOpen && !el.open) {
      el.showModal()
      void (async () => {
        try {
          const url = await QRCode.toDataURL(activeAddress, {
            width: 240,
            margin: 2,
            color: { dark: '#05070a', light: '#ffffff' },
          })
          setQrDataUrl(url)
        } catch {
          setQrDataUrl(null)
        }
      })()
    } else if (!receiveOpen && el.open) {
      el.close()
    }
  }, [receiveOpen, activeAddress])

  // Aggregate values
  const liquidUsd =
    wallet.XEL * xelPrice +
    wallet.xUSD +
    wallet.DAI +
    wallet.VLT * vltPrice +
    (wallet.XVLT / 100) * vltPrice

  const vaultCollXel = vaults.reduce((a, v) => a + v.collateralXel, 0)
  const vaultCollUsd = vaultCollXel * xelPrice
  const vaultDebtUsd = vaults.reduce((a, v) => a + v.debtXusd, 0)

  const unspentNotes = notes.filter((n) => n.status === 'unspent')
  const shieldedXusd = unspentNotes.reduce((a, n) => a + n.denom, 0)

  const earningUsd =
    sp.depositedXusd +
    sp.claimableXel * xelPrice +
    sp.claimableFeeXusd +
    vevlt.lockedVlt * vltPrice +
    vevlt.pendingXel * xelPrice +
    vevlt.pendingXusd +
    shieldedXusd

  const netWorth = liquidUsd + vaultCollUsd + earningUsd - vaultDebtUsd
  const baselineNetWorth =
    14_500 * 2.4 +
    3_250 +
    4_000 +
    65_000 * 1.45 +
    1_800 * 1.45 +
    6_000 * 2.4 -
    5_050 +
    2_200 +
    58.4 * 2.4 +
    24.6 +
    35_000 * 1.45 +
    18.45 * 2.4 +
    142.8 +
    1_100
  const deltaPct = ((netWorth - baselineNetWorth) / baselineNetWorth) * 100

  // Reactive 30-day portfolio equity curve
  const chartData = useMemo(() => {
    const multipliers = [
      0.79, 0.81, 0.80, 0.84, 0.86, 0.85, 0.88, 0.90, 0.89, 0.93, 0.95, 0.94,
      0.97, 0.99, 0.98, 1.0,
    ]
    const labels = [
      'D-30', 'D-28', 'D-26', 'D-24', 'D-22', 'D-20', 'D-18', 'D-16',
      'D-14', 'D-12', 'D-10', 'D-8', 'D-6', 'D-4', 'D-2', 'Now',
    ]
    return multipliers.map((m, idx) => {
      const val = idx === multipliers.length - 1 ? netWorth : netWorth * m
      return {
        day: labels[idx],
        value: Number(val.toFixed(2)),
      }
    })
  }, [netWorth])

  const walletAssets: {
    token: PreviewToken
    name: string
    price: number
    balance: number
    usd: number
    privacy: string
    quickLabel: string
    onQuick: () => void
  }[] = [
    {
      token: 'XEL',
      name: 'XELIS Native',
      price: xelPrice,
      balance: wallet.XEL,
      usd: wallet.XEL * xelPrice,
      privacy: 'Twisted ElGamal L1',
      quickLabel: 'Vault',
      onQuick: () => setSection('vaults'),
    },
    {
      token: 'xUSD',
      name: 'XELIS USD Stablecoin',
      price: 1.0,
      balance: wallet.xUSD,
      usd: wallet.xUSD,
      privacy: 'Confidential + Ring Pool',
      quickLabel: 'Shield',
      onQuick: () => setSection('privacy'),
    },
    {
      token: 'VLT',
      name: 'XelisVault Governance',
      price: vltPrice,
      balance: wallet.VLT,
      usd: wallet.VLT * vltPrice,
      privacy: '10M Fixed Cap',
      quickLabel: 'Lock veVLT',
      onQuick: () => setSection('governance'),
    },
    {
      token: 'DAI',
      name: 'Bridged Reserve DAI',
      price: 1.0,
      balance: wallet.DAI,
      usd: wallet.DAI,
      privacy: 'PSM 1:1 Eligible',
      quickLabel: 'PSM 1:1',
      onQuick: () => setSection('swap'),
    },
    {
      token: 'XVLT',
      name: 'Legacy LaunchDEX XVLT',
      price: vltPrice / 100,
      balance: wallet.XVLT,
      usd: (wallet.XVLT / 100) * vltPrice,
      privacy: '100:1 Converter Pool',
      quickLabel: 'Convert',
      onQuick: () => setSection('governance'),
    },
  ]

  const totalLiquidForBar = Math.max(1, liquidUsd)

  const handleCopyAddr = async () => {
    try {
      await navigator.clipboard.writeText(activeAddress)
      setCopiedAddr(true)
      setTimeout(() => setCopiedAddr(false), 2000)
    } catch {
      /* ignore */
    }
  }

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const ok = sendPrivateTransfer(sendToken, sendTo, Number(sendAmt) || 0)
    if (ok) setSendOpen(false)
  }

  return (
    <div className="space-y-6">
      {/* HERO NET WORTH + LIVE 30D PORTFOLIO EQUITY CURVE */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 size-80 rounded-full opacity-60 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(20,232,182,0.16), transparent 68%)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 size-80 rounded-full opacity-50 blur-3xl"
          style={{ background: 'radial-gradient(circle, rgba(125,228,238,0.13), transparent 68%)' }}
        />

        <div className="relative grid gap-6 xl:grid-cols-12 xl:items-center">
          {/* Left: Balance & Breakdown */}
          <div className="min-w-0 xl:col-span-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-vault/30 bg-vault/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-vault">
                  <Lock size={11} aria-hidden="true" />
                  Confidential Net Worth
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums ${
                    deltaPct >= 0
                      ? 'bg-vault/12 text-vault'
                      : 'bg-destructive/15 text-destructive'
                  }`}
                >
                  {deltaPct >= 0 ? '+' : ''}
                  {deltaPct.toFixed(1)}% vs base
                </span>
              </div>

              <button
                type="button"
                onClick={() => setReceiveOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-vault/40 hover:text-foreground"
              >
                <QrCode size={13} className="text-vault" aria-hidden="true" />
                <span>{activeAddress.slice(0, 10)}…{activeAddress.slice(-5)}</span>
              </button>
            </div>

            <div>
              <div className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-foreground tabular-nums">
                {fmtUsd(netWorth, hideBalances)}
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Homomorphic Twisted ElGamal balances · {vaults.length} active CDP vaults · {unspentNotes.length} shielded xUSD notes
              </p>
            </div>

            {/* 4 Net Worth Breakdown Pills */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {[
                { label: 'Liquid', val: fmtUsd(liquidUsd, hideBalances), tone: 'text-foreground' },
                { label: 'Vault Coll.', val: fmtUsd(vaultCollUsd, hideBalances), tone: 'text-vault' },
                { label: 'Staked & SP', val: fmtUsd(earningUsd, hideBalances), tone: 'text-vlt' },
                { label: 'xUSD Debt', val: hideBalances ? '••••' : `−$${vaultDebtUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, tone: 'text-xusd' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="min-w-0 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.09em] text-muted-foreground">
                    {stat.label}
                  </div>
                  <div className={`mt-1 truncate font-mono text-sm font-semibold tabular-nums ${stat.tone}`}>
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Primary Action Buttons */}
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap pt-1">
              <button
                type="button"
                onClick={() => setSection('vaults')}
                className="btn-maison-primary inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em]"
              >
                <Plus size={14} aria-hidden="true" />
                Mint xUSD
              </button>
              <button
                type="button"
                onClick={() => {
                  setSendToken('xUSD')
                  setSendOpen(true)
                }}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-foreground transition-colors hover:border-vault/45 hover:bg-vault/10"
              >
                <Send size={13} className="text-vault" aria-hidden="true" />
                Private Send
              </button>
              <button
                type="button"
                onClick={() => setReceiveOpen(true)}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-foreground transition-colors hover:border-xusd/45 hover:bg-xusd/10"
              >
                <QrCode size={13} className="text-xusd" aria-hidden="true" />
                Receive QR
              </button>
              <button
                type="button"
                onClick={() => setSection('swap')}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.1em] text-foreground transition-colors hover:border-vlt/45 hover:bg-vlt/10"
              >
                <ArrowDownUp size={13} className="text-vlt" aria-hidden="true" />
                Swap
              </button>
            </div>
          </div>

          {/* Right: Live Reactive 30D Equity Chart */}
          <div className="min-w-0 xl:col-span-6 rounded-xl border border-white/[0.06] bg-[#07090E]/90 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  30D Confidential Equity Curve
                </div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Live reactive to StakedOracle XEL/USD (${xelPrice.toFixed(2)})
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <TokenBadge token="XEL" size={22} />
                <TokenBadge token="xUSD" size={22} />
                <TokenBadge token="VLT" size={22} />
              </div>
            </div>
            <div className="h-[210px] w-full min-w-0">
              {hideBalances ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/10 text-muted-foreground">
                  <EyeOff size={20} className="text-vault" />
                  <span className="font-mono text-xs uppercase tracking-[0.14em]">
                    Privacy Mask Active · Chart Hidden
                  </span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 18, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="meridianEquityFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#14E8B6" stopOpacity={0.35} />
                        <stop offset="55%" stopColor="#7DE4EE" stopOpacity={0.12} />
                        <stop offset="100%" stopColor="#07090E" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      interval={2}
                      padding={{ right: 8 }}
                    />
                    <YAxis
                      tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
                      tick={{ fill: '#8894A4', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                      width={54}
                      domain={['dataMin * 0.96', 'dataMax * 1.03']}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0C1017',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                      }}
                      formatter={(val: number) => [`$${val.toLocaleString('en-US', { maximumFractionDigits: 0 })}`, 'Net Worth']}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#14E8B6"
                      strokeWidth={2.2}
                      fill="url(#meridianEquityFill)"
                      animationDuration={450}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* YOUR ACTIVE VAULTS AT A GLANCE */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Vault size={16} className="text-vault" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
              Your Active xUSD Vaults
            </h2>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
              {vaults.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSection('vaults')}
            className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.14em] text-vault transition-opacity hover:opacity-80"
          >
            Manage all vaults <ArrowRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {vaults.map((v) => {
            const cr = calcCr(v.collateralXel, v.debtXusd, xelPrice)
            const tone = crTone(cr)
            const liqPrice = v.debtXusd > 0 ? (v.debtXusd * 1.5) / v.collateralXel : 0
            const barPct = isFinite(cr) ? Math.max(4, Math.min(100, ((cr - 100) / 250) * 100)) : 100
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedVaultId(v.id)
                  setSection('vaults')
                }}
                className="group min-w-0 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-5 text-left transition-all hover:border-vault/45 hover:bg-[#0F131B] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex -space-x-2 shrink-0">
                      <TokenBadge token="XEL" size={34} />
                      <TokenBadge token="xUSD" size={34} className="ring-2 ring-[#0B0E14]" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground group-hover:text-vault transition-colors">
                        {v.label}
                      </div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        Vault #{v.id} · {v.createdAt}
                      </div>
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums ${tone.badge}`}>
                    {isFinite(cr) ? `${cr.toFixed(0)}% CR` : '0 Debt'}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2.5">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      Collateral
                    </div>
                    <div className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-foreground">
                      {fmtNum(v.collateralXel, hideBalances, 0)} XEL
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {fmtUsd(v.collateralXel * xelPrice, hideBalances)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      xUSD Debt
                    </div>
                    <div className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-xusd">
                      {fmtNum(v.debtXusd, hideBalances, 0)} xUSD
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">2.0% APR</div>
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                      Liq. Price
                    </div>
                    <div className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-foreground">
                      {liqPrice > 0 ? `$${liqPrice.toFixed(2)}` : '—'}
                    </div>
                    <div className={`font-mono text-[11px] ${tone.text}`}>{tone.label}</div>
                  </div>
                </div>

                {/* Health Bar */}
                <div className="mt-4">
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                      style={{ width: `${barPct}%` }}
                    />
                    {/* 150% LCR & 200% MCR ticks */}
                    <div className="absolute inset-y-0 left-[20%] w-px bg-destructive/80" title="150% LCR" />
                    <div className="absolute inset-y-0 left-[40%] w-px bg-vlt/85" title="200% MCR" />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span>150% LCR · 200% MCR</span>
                    <span className="inline-flex items-center gap-1 text-vault opacity-80 group-hover:opacity-100">
                      Open cockpit <ArrowUpRight size={12} />
                    </span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* CONFIDENTIAL WALLET + ACTIVE PROTOCOL POSITIONS */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Confidential Wallet Table */}
        <div className="min-w-0 xl:col-span-8 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Wallet size={16} className="text-xusd" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                Confidential Wallet
              </h2>
              <span className="rounded-full border border-xusd/30 bg-xusd/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-xusd">
                ElGamal Encrypted
              </span>
            </div>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Total Liquid: <strong className="text-foreground">{fmtUsd(liquidUsd, hideBalances)}</strong>
            </span>
          </div>

          <div className="mt-2 divide-y divide-white/[0.05]">
            {walletAssets.map((a) => {
              const sharePct = Math.min(100, (a.usd / totalLiquidForBar) * 100)
              return (
                <div
                  key={a.token}
                  className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <TokenBadge token={a.token} size={40} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{a.token}</span>
                        <span className="truncate text-xs text-muted-foreground">{a.name}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
                        <span>${a.price.toFixed(a.price < 0.1 ? 4 : 2)}</span>
                        <span>·</span>
                        <span className="truncate">{a.privacy}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="sm:text-right min-w-0">
                      <div className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {fmtNum(a.balance, hideBalances, a.token === 'XVLT' ? 0 : 2)} {a.token}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 sm:justify-end">
                        <div className="hidden sm:block h-1.5 w-14 overflow-hidden rounded-full bg-white/[0.07]">
                          <div className="h-full rounded-full bg-vault/75" style={{ width: `${Math.max(4, sharePct)}%` }} />
                        </div>
                        <span className="font-mono text-xs text-muted-foreground tabular-nums">
                          {fmtUsd(a.usd, hideBalances)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSendToken(a.token)
                          setSendOpen(true)
                        }}
                        aria-label={`Send ${a.token}`}
                        className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-muted-foreground transition-colors hover:border-vault/45 hover:text-vault"
                      >
                        <Send size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={a.onQuick}
                        className="inline-flex h-9 items-center rounded-lg border border-white/10 bg-white/[0.04] px-3 font-mono text-[11px] text-foreground transition-colors hover:border-vault/50 hover:bg-vault/12 hover:text-vault"
                      >
                        {a.quickLabel}
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: Active Protocol Yield & Privacy Cards */}
        <div className="min-w-0 xl:col-span-4 space-y-4">
          {/* Stability Pool Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TokenBadge token="xUSD" size={28} />
                <div>
                  <div className="text-sm font-semibold text-foreground">Stability Pool</div>
                  <div className="font-mono text-[10px] text-muted-foreground">25% Protocol Fees + 10% Liq.</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSection('earn')}
                className="font-mono text-[11px] text-xusd hover:underline"
              >
                Open →
              </button>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-mono text-[10px] uppercase text-muted-foreground">Deposited</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-xusd tabular-nums">
                  {fmtNum(sp.depositedXusd, hideBalances, 0)} xUSD
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-mono text-[10px] uppercase text-muted-foreground">Claimable</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-vault tabular-nums">
                  +{fmtNum(sp.claimableXel, hideBalances, 1)} XEL
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={sp.claimableXel <= 0 && sp.claimableFeeXusd <= 0}
              onClick={() => harvestSp()}
              className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-vault/40 bg-vault/12 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-vault transition-colors hover:bg-vault hover:text-primary-foreground disabled:opacity-40"
            >
              <Sparkles size={13} aria-hidden="true" />
              Harvest {fmtNum(sp.claimableXel, hideBalances, 1)} XEL + {fmtNum(sp.claimableFeeXusd, hideBalances, 1)} xUSD
            </button>
          </div>

          {/* veVLT Real Yield Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TokenBadge token="VLT" size={28} />
                <div>
                  <div className="text-sm font-semibold text-foreground">veVLT Governance</div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    {(vevlt.lockDays / 365).toFixed(1)}y Lock · 2.00× Boost Cap
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSection('governance')}
                className="font-mono text-[11px] text-vlt hover:underline"
              >
                Manage →
              </button>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-mono text-[10px] uppercase text-muted-foreground">Locked VLT</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-vlt tabular-nums">
                  {fmtNum(vevlt.lockedVlt, hideBalances, 0)} VLT
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.03] p-2.5">
                <div className="font-mono text-[10px] uppercase text-muted-foreground">Real Yield</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {fmtUsd(vevlt.pendingXel * xelPrice + vevlt.pendingXusd, hideBalances)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={vevlt.pendingXel <= 0 && vevlt.pendingXusd <= 0}
              onClick={() => claimGovYield()}
              className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-vlt/45 bg-vlt/12 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-vlt transition-colors hover:bg-vlt hover:text-primary-foreground disabled:opacity-40"
            >
              Claim {fmtNum(vevlt.pendingXel, hideBalances, 1)} XEL + {fmtNum(vevlt.pendingXusd, hideBalances, 0)} xUSD
            </button>
          </div>

          {/* Shielded xUSD Privacy Notes Summary */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-full border border-xusd/40 bg-xusd/12 text-xusd">
                  <Shield size={14} aria-hidden="true" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-foreground">Shielded xUSD Notes</div>
                  <div className="font-mono text-[10px] text-muted-foreground">Ristretto255 DLEQ Ring Pools</div>
                </div>
              </div>
              <span className="rounded-full border border-xusd/35 bg-xusd/10 px-2 py-0.5 font-mono text-[10px] text-xusd tabular-nums">
                {unspentNotes.length} unspent
              </span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <div className="font-display text-2xl font-semibold text-xusd tabular-nums">
                {fmtNum(shieldedXusd, hideBalances, 0)} xUSD
              </div>
              <button
                type="button"
                onClick={() => setSection('privacy')}
                className="inline-flex items-center gap-1 font-mono text-xs text-vault hover:underline"
              >
                Open Mixer <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* NATIVE <dialog>: PRIVATE SEND MODAL */}
      <dialog
        ref={sendDialogRef}
        aria-labelledby="meridian-send-title"
        onClose={() => setSendOpen(false)}
        className="xv-dialog rounded-2xl"
      >
        <form onSubmit={handleSendSubmit} className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                Twisted ElGamal Confidential L1
              </p>
              <h3 id="meridian-send-title" className="mt-1 font-display text-2xl font-semibold text-foreground">
                Send Encrypted Transfer
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close send dialog"
              onClick={() => setSendOpen(false)}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground hover:border-vault hover:text-vault"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div>
            <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-2">
              Asset
            </span>
            <div className="grid grid-cols-5 gap-1.5">
              {(['XEL', 'xUSD', 'VLT', 'DAI', 'XVLT'] as PreviewToken[]).map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => setSendToken(tok)}
                  className={`flex flex-col items-center gap-1 rounded-xl border py-2 font-mono text-[11px] transition-colors ${
                    sendToken === tok
                      ? 'border-vault bg-vault/12 text-vault'
                      : 'border-white/10 bg-white/[0.02] text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <TokenBadge token={tok} size={22} />
                  <span>{tok}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="send-recipient" className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1.5">
              Recipient Mainnet Address (xel:)
            </label>
            <input
              id="send-recipient"
              name="recipient"
              type="text"
              required
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={sendTo}
              onChange={(e) => setSendTo(e.target.value)}
              className="xv-input w-full rounded-xl border border-white/12 bg-[#07090E] px-3.5 font-mono text-xs text-foreground focus:border-vault"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="send-amount" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Amount ({sendToken})
              </label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                Avail: {wallet[sendToken].toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <input
              id="send-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              required
              value={sendAmt}
              onChange={(e) => setSendAmt(e.target.value)}
              className="xv-input w-full rounded-xl border border-white/12 bg-[#07090E] px-3.5 font-mono text-base font-semibold tabular-nums text-foreground focus:border-vault"
            />
            <div className="mt-2 flex gap-1.5">
              {[0.25, 0.5, 0.75, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setSendAmt(String(Math.floor(wallet[sendToken] * pct)))}
                  className="flex-1 rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-mono text-[11px] text-muted-foreground hover:border-vault/40 hover:text-vault"
                >
                  {pct === 1 ? 'MAX' : `${pct * 100}%`}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-vault/25 bg-vault/[0.07] p-3 font-mono text-[11px] text-vault/90">
            Zero-knowledge Bulletproofs hide the transferred amount on-chain while guaranteeing solvency.
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
            >
              <Send size={14} aria-hidden="true" />
              Dispatch Confidential Tx
            </button>
          </div>
        </form>
      </dialog>

      {/* NATIVE <dialog>: RECEIVE QR MODAL */}
      <dialog
        ref={recvDialogRef}
        aria-labelledby="meridian-recv-title"
        onClose={() => setReceiveOpen(false)}
        className="xv-dialog rounded-2xl"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                Confidential Mainnet Receive
              </p>
              <h3 id="meridian-recv-title" className="mt-1 font-display text-2xl font-semibold text-foreground">
                Your XELIS Vault Address
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close receive QR dialog"
              onClick={() => setReceiveOpen(false)}
              className="inline-flex size-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground hover:border-vault hover:text-vault"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-4 rounded-xl border border-white/[0.08] bg-[#07090E] p-5">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Confidential XELIS receive QR code"
                width={200}
                height={200}
                className="size-48 rounded-xl bg-white p-2"
                draggable={false}
              />
            ) : (
              <div className="flex size-48 items-center justify-center rounded-xl border border-white/10 font-mono text-xs text-muted-foreground">
                Rendering QR…
              </div>
            )}
            <p className="w-full break-all rounded-lg border border-white/10 bg-white/[0.03] p-3 text-center font-mono text-[11px] text-foreground/90">
              {activeAddress}
            </p>
            <button
              type="button"
              onClick={() => void handleCopyAddr()}
              className="btn-maison-primary inline-flex min-h-11 items-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
            >
              {copiedAddr ? <Check size={14} /> : <Copy size={14} />}
              {copiedAddr ? 'Address Copied' : 'Copy Confidential Address'}
            </button>
          </div>

          <p className="text-center font-mono text-[11px] text-muted-foreground">
            Accepts native XEL, xUSD, VLT, DAI &amp; XVLT with homomorphic balance encryption.
          </p>
        </div>
      </dialog>
    </div>
  )
}

// ============================================================================
//  2. MULTI-VAULT CDP COMMAND DECK
// ============================================================================

export function VaultsView() {
  const {
    wallet,
    vaults,
    selectedVaultId,
    setSelectedVaultId,
    xelPrice,
    circuitBreaker,
    hideBalances,
    openNewVault,
    vaultDepositMint,
    vaultRepayWithdraw,
    closeVault,
  } = usePreviewStore()

  const activeVault = vaults.find((v) => v.id === selectedVaultId) ?? vaults[0] ?? null

  const [createMode, setCreateMode] = useState(vaults.length === 0)
  const [actionTab, setActionTab] = useState<'mint' | 'repay'>('mint')

  // Create vault form state
  const [newLabel, setNewLabel] = useState('Yield Strategy Vault')
  const [newColl, setNewColl] = useState('1500')
  const [newDebt, setNewDebt] = useState('1500')

  // Existing vault adjust state
  const [addXel, setAddXel] = useState('500')
  const [mintXusd, setMintXusd] = useState('400')
  const [repayXusd, setRepayXusd] = useState('500')
  const [wdXel, setWdXel] = useState('0')

  const nAddXel = Math.max(0, Number(addXel) || 0)
  const nMintXusd = Math.max(0, Number(mintXusd) || 0)
  const nRepayXusd = Math.max(0, Number(repayXusd) || 0)
  const nWdXel = Math.max(0, Number(wdXel) || 0)

  const nNewColl = Math.max(0, Number(newColl) || 0)
  const nNewDebt = Math.max(0, Number(newDebt) || 0)
  const newVaultPreviewCr = calcCr(nNewColl, nNewDebt, xelPrice)

  const currentCr = activeVault ? calcCr(activeVault.collateralXel, activeVault.debtXusd, xelPrice) : Infinity
  const projColl = activeVault
    ? actionTab === 'mint'
      ? activeVault.collateralXel + nAddXel
      : Math.max(0, activeVault.collateralXel - nWdXel)
    : 0
  const projDebt = activeVault
    ? actionTab === 'mint'
      ? activeVault.debtXusd + nMintXusd
      : Math.max(0, activeVault.debtXusd - nRepayXusd)
    : 0
  const projCr = calcCr(projColl, projDebt, xelPrice)
  const hasPendingEdit =
    actionTab === 'mint' ? nAddXel > 0 || nMintXusd > 0 : nRepayXusd > 0 || nWdXel > 0

  const liqPrice = activeVault && activeVault.debtXusd > 0 ? (activeVault.debtXusd * 1.5) / activeVault.collateralXel : 0
  const dropCushion = liqPrice > 0 ? ((xelPrice - liqPrice) / xelPrice) * 100 : 100
  const projLiqPrice = projDebt > 0 && projColl > 0 ? (projDebt * 1.5) / projColl : 0

  const handleOpenSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (openNewVault(newLabel, nNewColl, nNewDebt)) {
      setCreateMode(false)
    }
  }

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeVault) return
    if (actionTab === 'mint') {
      if (vaultDepositMint(activeVault.id, nAddXel, nMintXusd)) {
        setAddXel('0')
        setMintXusd('0')
      }
    } else {
      if (vaultRepayWithdraw(activeVault.id, nRepayXusd, nWdXel)) {
        setRepayXusd('0')
        setWdXel('0')
      }
    }
  }

  const fillSafeMaxNew = () => {
    const safeDebt = Math.floor((nNewColl * xelPrice) / 2.01)
    setNewDebt(String(Math.max(0, safeDebt)))
  }

  const fillSafeMaxMint = () => {
    if (!activeVault) return
    const maxTotalDebt = Math.floor(((activeVault.collateralXel + nAddXel) * xelPrice) / 2.01)
    const additional = Math.max(0, maxTotalDebt - activeVault.debtXusd)
    setMintXusd(String(additional))
  }

  return (
    <div className="space-y-6">
      {/* MULTI-VAULT SELECTOR BAR */}
      <div className="flex flex-wrap items-center gap-3">
        {vaults.map((v) => {
          const cr = calcCr(v.collateralXel, v.debtXusd, xelPrice)
          const tone = crTone(cr)
          const selected = !createMode && activeVault?.id === v.id
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setCreateMode(false)
                setSelectedVaultId(v.id)
              }}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all ${
                selected
                  ? 'border-vault/60 bg-vault/10 shadow-[0_0_24px_-10px_rgba(20,232,182,0.45)]'
                  : 'border-white/[0.08] bg-[#0B0E14]/90 hover:border-white/20'
              }`}
            >
              <TokenBadge token="xUSD" size={30} />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">{v.label}</span>
                  <span className={`font-mono text-[11px] font-semibold tabular-nums ${tone.text}`}>
                    {isFinite(cr) ? `${cr.toFixed(0)}%` : '∞'}
                  </span>
                </div>
                <div className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {fmtNum(v.collateralXel, hideBalances, 0)} XEL · {fmtNum(v.debtXusd, hideBalances, 0)} xUSD
                </div>
              </div>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setCreateMode((c) => !c)}
          className={`inline-flex min-h-[60px] items-center gap-2 rounded-2xl border border-dashed px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
            createMode
              ? 'border-vault bg-vault/15 text-vault'
              : 'border-vault/40 bg-vault/[0.04] text-vault hover:bg-vault/10'
          }`}
        >
          <Plus size={15} aria-hidden="true" />
          Open New Vault
        </button>
      </div>

      {/* CREATE NEW VAULT PANEL */}
      <AnimatePresence mode="wait">
        {createMode || !activeVault ? (
          <motion.div
            key="create-vault"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            <div className="min-w-0 lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <TokenBadge token="XEL" size={30} />
                  <ArrowRight size={14} className="text-muted-foreground" />
                  <TokenBadge token="xUSD" size={30} />
                  <span className="ml-auto rounded-full border border-vault/30 bg-vault/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-vault">
                    VaultEngine v5.3
                  </span>
                </div>
                <h3 className="mt-4 font-display text-2xl font-semibold text-foreground">
                  New Collateralized Vault
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Lock XEL and mint confidential xUSD at 2.0% fixed stability fee. Maintain ≥ 201% CR for clean 1-unit fee_index rounding headroom.
                </p>
              </div>

              <div className="my-5">
                <VaultHealthArc crPct={newVaultPreviewCr} />
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5 font-mono text-xs">
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Collateral Value</div>
                  <div className="mt-0.5 font-semibold text-foreground tabular-nums">
                    ${(nNewColl * xelPrice).toLocaleString('en-US', { maximumFractionDigits: 0 })}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-muted-foreground">Liq. Price (150%)</div>
                  <div className="mt-0.5 font-semibold text-xusd tabular-nums">
                    {nNewDebt > 0 && nNewColl > 0 ? `$${((nNewDebt * 1.5) / nNewColl).toFixed(2)}` : '—'}
                  </div>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleOpenSubmit}
              className="min-w-0 lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-6 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  Configure Position Parameters
                </h4>
                {vaults.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCreateMode(false)}
                    className="font-mono text-xs text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="new-vault-name" className="block font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-1.5">
                  Vault Name
                </label>
                <input
                  id="new-vault-name"
                  name="vaultName"
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  className="xv-input w-full rounded-xl border border-white/12 bg-[#07090E] px-4 text-sm text-foreground focus:border-vault"
                />
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label htmlFor="new-vault-coll" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                    <TokenBadge token="XEL" size={22} />
                    Deposit XEL Collateral
                  </label>
                  <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    Wallet: {wallet.XEL.toLocaleString('en-US', { maximumFractionDigits: 1 })} XEL
                  </span>
                </div>
                <input
                  id="new-vault-coll"
                  name="collXel"
                  type="text"
                  inputMode="decimal"
                  value={newColl}
                  onChange={(e) => setNewColl(e.target.value)}
                  className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-foreground focus:border-vault"
                />
                <input
                  type="range"
                  aria-label="XEL collateral slider"
                  min={100}
                  max={Math.max(100, Math.floor(wallet.XEL))}
                  step={50}
                  value={Math.min(Math.floor(wallet.XEL), nNewColl)}
                  onChange={(e) => setNewColl(e.target.value)}
                  className="w-full accent-[var(--vault)]"
                />
              </div>

              <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="new-vault-debt" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                    <TokenBadge token="xUSD" size={22} />
                    Mint xUSD Debt
                  </label>
                  <button
                    type="button"
                    onClick={fillSafeMaxNew}
                    className="rounded-md border border-xusd/40 bg-xusd/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-xusd hover:bg-xusd/20"
                  >
                    Safe Max (201% CR)
                  </button>
                </div>
                <input
                  id="new-vault-debt"
                  name="debtXusd"
                  type="text"
                  inputMode="decimal"
                  value={newDebt}
                  onChange={(e) => setNewDebt(e.target.value)}
                  className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-xusd focus:border-xusd"
                />
                <p className="font-mono text-[11px] text-muted-foreground">
                  Min borrow: 50 xUSD · Protocol MCR: 200% · Recommended floor: ≥ 201%
                </p>
              </div>

              {circuitBreaker && (
                <div className="flex items-center gap-2.5 rounded-xl border border-destructive/45 bg-destructive/12 p-3.5 font-mono text-xs text-destructive">
                  <AlertTriangle size={15} className="shrink-0" />
                  V7 Circuit Breaker active — minting xUSD is paused until StakedOracle resets.
                </div>
              )}

              <button
                type="submit"
                className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
              >
                <Vault size={15} aria-hidden="true" />
                Deploy Vault &amp; Mint {nNewDebt.toLocaleString('en-US')} xUSD
              </button>
            </form>
          </motion.div>
        ) : (
          /* EXISTING VAULT COMMAND DECK */
          <motion.div
            key={`vault-${activeVault.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid gap-6 lg:grid-cols-12"
          >
            {/* Left: Health Gauge & Telemetry */}
            <div className="min-w-0 lg:col-span-5 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-6 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex -space-x-2 shrink-0">
                    <TokenBadge token="XEL" size={36} />
                    <TokenBadge token="xUSD" size={36} className="ring-2 ring-[#0B0E14]" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-xl font-semibold text-foreground">
                      {activeVault.label}
                    </h3>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      Vault #{activeVault.id} · {activeVault.createdAt}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => closeVault(activeVault.id)}
                  title="Repay all debt & close vault"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-destructive/50 hover:text-destructive"
                >
                  <Trash2 size={13} aria-hidden="true" />
                  Close
                </button>
              </div>

              <div className="my-5">
                <VaultHealthArc
                  crPct={currentCr}
                  previewCrPct={hasPendingEdit ? projCr : null}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Collateral Locked
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {fmtNum(activeVault.collateralXel, hideBalances, 1)} XEL
                  </div>
                  <div className="font-mono text-[11px] text-vault tabular-nums">
                    {fmtUsd(activeVault.collateralXel * xelPrice, hideBalances)}
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Minted xUSD Debt
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-xusd">
                    {fmtNum(activeVault.debtXusd, hideBalances, 1)} xUSD
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">2.0% fixed APR</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Liquidation Price
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground">
                    {liqPrice > 0 ? `$${liqPrice.toFixed(2)}` : '—'}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">At 150% LCR</div>
                </div>
                <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Drop Cushion
                  </div>
                  <div
                    className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                      dropCushion > 30 ? 'text-vault' : dropCushion > 12 ? 'text-vlt' : 'text-destructive'
                    }`}
                  >
                    {liqPrice > 0 ? `−${Math.max(0, dropCushion).toFixed(1)}%` : 'Safe'}
                  </div>
                  <div className="font-mono text-[11px] text-muted-foreground">Spot ${xelPrice.toFixed(2)}</div>
                </div>
              </div>
            </div>

            {/* Right: Tactile Deposit/Mint or Repay/Withdraw Form */}
            <form
              onSubmit={handleAdjustSubmit}
              className="min-w-0 lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
            >
              {/* Segmented Toggle */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-[#07090E] p-1">
                {(['mint', 'repay'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActionTab(tab)}
                    className={`min-h-10 rounded-lg font-mono text-xs font-semibold uppercase tracking-[0.12em] transition-all ${
                      actionTab === tab
                        ? 'bg-vault text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab === 'mint' ? 'Deposit & Mint xUSD' : 'Repay & Withdraw XEL'}
                  </button>
                ))}
              </div>

              {actionTab === 'mint' ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vault-add-xel" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                        <TokenBadge token="XEL" size={22} />
                        Add XEL Collateral
                      </label>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Wallet: {wallet.XEL.toLocaleString('en-US', { maximumFractionDigits: 1 })} XEL
                      </span>
                    </div>
                    <input
                      id="vault-add-xel"
                      name="addXel"
                      type="text"
                      inputMode="decimal"
                      value={addXel}
                      onChange={(e) => setAddXel(e.target.value)}
                      className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-foreground focus:border-vault"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 0.1, 0.25, 0.5].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setAddXel(String(Math.floor(wallet.XEL * pct)))}
                          className="flex-1 min-w-[54px] rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-mono text-[11px] text-muted-foreground hover:border-vault/40 hover:text-vault"
                        >
                          {pct === 0 ? '0' : `${pct * 100}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vault-mint-xusd" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                        <TokenBadge token="xUSD" size={22} />
                        Mint Additional xUSD
                      </label>
                      <button
                        type="button"
                        onClick={fillSafeMaxMint}
                        className="rounded-md border border-xusd/40 bg-xusd/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-xusd hover:bg-xusd/20"
                      >
                        Safe Max (201% CR)
                      </button>
                    </div>
                    <input
                      id="vault-mint-xusd"
                      name="mintXusd"
                      type="text"
                      inputMode="decimal"
                      value={mintXusd}
                      onChange={(e) => setMintXusd(e.target.value)}
                      className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-xusd focus:border-xusd"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vault-repay-xusd" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                        <TokenBadge token="xUSD" size={22} />
                        Repay xUSD Debt
                      </label>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Wallet: {wallet.xUSD.toLocaleString('en-US', { maximumFractionDigits: 1 })} xUSD
                      </span>
                    </div>
                    <input
                      id="vault-repay-xusd"
                      name="repayXusd"
                      type="text"
                      inputMode="decimal"
                      value={repayXusd}
                      onChange={(e) => setRepayXusd(e.target.value)}
                      className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-xusd focus:border-xusd"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[0.25, 0.5, 1].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            setRepayXusd(
                              String(Math.min(wallet.xUSD, Math.round(activeVault.debtXusd * pct))),
                            )
                          }
                          className="flex-1 min-w-[70px] rounded-lg border border-white/10 bg-white/[0.03] py-1.5 font-mono text-[11px] text-muted-foreground hover:border-xusd/45 hover:text-xusd"
                        >
                          {pct === 1 ? 'Repay 100%' : `Repay ${pct * 100}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/[0.07] bg-[#07090E] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vault-wd-xel" className="flex items-center gap-2 font-mono text-xs font-semibold text-foreground">
                        <TokenBadge token="XEL" size={22} />
                        Withdraw Unlocked XEL
                      </label>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        Locked: {activeVault.collateralXel.toLocaleString('en-US', { maximumFractionDigits: 1 })} XEL
                      </span>
                    </div>
                    <input
                      id="vault-wd-xel"
                      name="wdXel"
                      type="text"
                      inputMode="decimal"
                      value={wdXel}
                      onChange={(e) => setWdXel(e.target.value)}
                      className="xv-input w-full rounded-lg border border-white/10 bg-[#0B0E14] px-3.5 font-mono text-lg font-semibold tabular-nums text-foreground focus:border-vault"
                    />
                  </div>
                </div>
              )}

              {/* Live Before → After Simulation Box */}
              <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 space-y-2 font-mono text-xs">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Collateral</span>
                  <span className="tabular-nums text-foreground">
                    {activeVault.collateralXel.toLocaleString('en-US')} →{' '}
                    <strong className="text-vault">{projColl.toLocaleString('en-US')} XEL</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>xUSD Debt</span>
                  <span className="tabular-nums text-foreground">
                    {activeVault.debtXusd.toLocaleString('en-US')} →{' '}
                    <strong className="text-xusd">{projDebt.toLocaleString('en-US')} xUSD</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between text-muted-foreground">
                  <span>Projected Liq. Price</span>
                  <span className="tabular-nums text-foreground">
                    {liqPrice > 0 ? `$${liqPrice.toFixed(2)}` : '—'} →{' '}
                    <strong>{projLiqPrice > 0 ? `$${projLiqPrice.toFixed(2)}` : '—'}</strong>
                  </span>
                </div>
              </div>

              {circuitBreaker && actionTab === 'mint' && nMintXusd > 0 && (
                <div className="flex items-center gap-2.5 rounded-xl border border-destructive/45 bg-destructive/12 p-3.5 font-mono text-xs text-destructive">
                  <AlertTriangle size={15} className="shrink-0" />
                  V7 Circuit Breaker tripped (`bpz=true`): new xUSD minting is paused. Collateral top-ups &amp; repayments stay open.
                </div>
              )}

              <button
                type="submit"
                className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
              >
                {actionTab === 'mint' ? 'Execute Deposit & Mint' : 'Execute Repay & Withdraw'}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ============================================================================
//  3. 1-CLICK SWAP (LaunchDEX v2) & 1:1 PSM (PegStabilityModule v1.1)
// ============================================================================

export function SwapPsmView() {
  const {
    wallet,
    xelPrice,
    psmUsed,
    psmCap,
    hideBalances,
    executeSwap,
    setSection,
  } = usePreviewStore()

  const [venue, setVenue] = useState<'dex' | 'psm'>('dex')
  const [dir, setDir] = useState<'in' | 'out'>('in')
  const [amount, setAmount] = useState('500')

  const nAmt = Math.max(0, Number(amount) || 0)

  const fromToken: PreviewToken =
    venue === 'dex' ? (dir === 'in' ? 'XEL' : 'xUSD') : dir === 'in' ? 'DAI' : 'xUSD'
  const toToken: PreviewToken =
    venue === 'dex' ? (dir === 'in' ? 'xUSD' : 'XEL') : dir === 'in' ? 'xUSD' : 'DAI'

  const fromBal = wallet[fromToken]
  const toBal = wallet[toToken]

  const quoteOut = useMemo(() => {
    if (nAmt <= 0) return 0
    if (venue === 'dex') {
      const net = nAmt * 0.997
      return dir === 'in' ? net * xelPrice * 0.9992 : (net / xelPrice) * 0.9992
    }
    return nAmt * 0.999
  }, [nAmt, venue, dir, xelPrice])

  const feePct = venue === 'dex' ? '0.30%' : '0.10%'
  const psmPct = Math.min(100, (psmUsed / psmCap) * 100)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    executeSwap(venue, dir, nAmt)
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Main Swap Terminal */}
      <form
        onSubmit={handleSubmit}
        className="min-w-0 lg:col-span-7 rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 sm:p-6 space-y-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-foreground">
              {venue === 'dex' ? 'LaunchDEX v2 · 1-Click Swap' : 'PSM v1.1 · 1:1 Reserve Desk'}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {venue === 'dex'
                ? 'Audited constant-product AMM · 100% protocol share routed to FeeRouter v1.2'
                : 'Arbitrage-grade 1:1 peg anchor with ungated redemption exit'}
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-white/10 bg-[#07090E] p-1">
            {([
              { id: 'dex', label: 'LaunchDEX v2' },
              { id: 'psm', label: 'PSM 1:1' },
            ] as const).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setVenue(v.id)
                  setAmount(v.id === 'dex' ? '500' : '1000')
                }}
                className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-colors ${
                  venue === v.id
                    ? 'bg-vault text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pay Card */}
        <div className="relative space-y-2">
          <div className="rounded-2xl border border-white/[0.08] bg-[#07090E] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="swap-pay-input" className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                You Pay
              </label>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                Balance: {fmtNum(fromBal, hideBalances, 2)} {fromToken}
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                id="swap-pay-input"
                name="payAmount"
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-w-0 flex-1 bg-transparent font-display text-3xl font-semibold tabular-nums text-foreground focus:outline-none"
                placeholder="0.00"
              />
              <div className="inline-flex shrink-0 items-center gap-2.5 self-start sm:self-center rounded-full border border-white/12 bg-[#111621] py-1.5 pl-2 pr-4">
                <TokenBadge token={fromToken} size={28} />
                <span className="font-mono text-sm font-semibold text-foreground">{fromToken}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[0.25, 0.5, 0.75, 1].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setAmount(String(Math.floor(fromBal * pct)))}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-[11px] text-muted-foreground hover:border-vault/45 hover:text-vault"
                >
                  {pct === 1 ? 'MAX' : `${pct * 100}%`}
                </button>
              ))}
            </div>
          </div>

          {/* Floating Flip Button */}
          <div className="flex justify-center -my-4 relative z-10">
            <motion.button
              type="button"
              whileTap={{ rotate: 180 }}
              onClick={() => setDir((d) => (d === 'in' ? 'out' : 'in'))}
              aria-label="Invert swap direction"
              className="inline-flex size-10 items-center justify-center rounded-full border border-vault/45 bg-[#0F141D] text-vault shadow-lg transition-colors hover:bg-vault hover:text-primary-foreground"
            >
              <ArrowDownUp size={16} aria-hidden="true" />
            </motion.button>
          </div>

          {/* Receive Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#07090E] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                You Receive (Estimated)
              </span>
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                Balance: {fmtNum(toBal, hideBalances, 2)} {toToken}
              </span>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1 truncate font-display text-3xl font-semibold tabular-nums text-vault">
                {quoteOut.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
              <div className="inline-flex shrink-0 items-center gap-2.5 self-start sm:self-center rounded-full border border-white/12 bg-[#111621] py-1.5 pl-2 pr-4">
                <TokenBadge token={toToken} size={28} />
                <span className="font-mono text-sm font-semibold text-foreground">{toToken}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Execution Quote Breakdown */}
        <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 space-y-2 font-mono text-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Execution Rate</span>
            <span className="text-foreground tabular-nums">
              {venue === 'dex'
                ? dir === 'in'
                  ? `1 XEL = $${xelPrice.toFixed(2)} xUSD`
                  : `1 xUSD = ${(1 / xelPrice).toFixed(4)} XEL`
                : '1 DAI = 1.0000 xUSD (Peg Parity)'}
            </span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Protocol Fee → FeeRouter v1.2</span>
            <span className="text-vault">{feePct}</span>
          </div>
          <div className="flex items-center justify-between text-muted-foreground">
            <span>Estimated Price Impact</span>
            <span className="text-foreground">{venue === 'dex' ? '0.08%' : '0.00% (Fixed 1:1)'}</span>
          </div>
        </div>

        <button
          type="submit"
          className="btn-maison-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-mono text-xs font-semibold uppercase tracking-[0.14em]"
        >
          Swap {nAmt.toLocaleString('en-US')} {fromToken} → {quoteOut.toFixed(2)} {toToken}
        </button>
      </form>

      {/* Side Telemetry: PSM 1:1 Corridor & Debt Ceiling */}
      <div className="min-w-0 lg:col-span-5 space-y-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/95 p-5 space-y-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <TokenBadge token="xUSD" size={32} />
              <div>
                <h3 className="font-semibold text-foreground">xUSD Peg Corridor</h3>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-xusd">
                  Dual-Track Arbitrage Anchor
                </p>
              </div>
            </div>
            <span className="rounded-full border border-vault/35 bg-vault/10 px-2.5 py-1 font-mono text-xs font-semibold text-vault tabular-nums">
              $1.000
            </span>
          </div>

          {/* Peg Visual Bar */}
          <div className="rounded-xl border border-white/[0.06] bg-[#07090E] p-4 space-y-2.5">
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
              <span>$0.995 Redeem Floor</span>
              <span className="text-vault font-semibold">$1.000 Target</span>
              <span>$1.001 PSM Cap</span>
            </div>
            <div className="relative h-2.5 rounded-full bg-white/[0.06]">
              <div className="absolute inset-y-0 left-[18%] right-[18%] rounded-full bg-gradient-to-r from-xusd/60 via-vault to-xusd/60" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-4 rounded-full border-2 border-vault bg-[#07090E] shadow-[0_0_12px_rgba(20,232,182,0.8)]" />
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Above $1.001, arbitrageurs mint xUSD via PSM v1.1 for 0.10%. Below $0.995, anyone burns xUSD via BTreeStore for $1.00 of XEL.
            </p>
          </div>

          {/* PSM Debt Ceiling */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-xs">
              <span className="text-muted-foreground">PSM Debt Ceiling Utilization</span>
              <span className="font-semibold text-xusd tabular-nums">
                {psmUsed.toLocaleString('en-US', { maximumFractionDigits: 0 })} / {psmCap.toLocaleString('en-US')} xUSD
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-xusd transition-all duration-300"
                style={{ width: `${Math.max(2, psmPct)}%` }}
              />
            </div>
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>{psmPct.toFixed(1)}% utilized</span>
              <span>Exits always ungated</span>
            </div>
          </div>
        </div>

        {/* Next-Step Quick Jumps */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setSection('privacy')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 text-left transition-colors hover:border-xusd/45"
          >
            <Shield size={16} className="text-xusd" aria-hidden="true" />
            <div className="mt-2 font-semibold text-sm text-foreground">Shield xUSD</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">Break linkability in ring pools</div>
          </button>
          <button
            type="button"
            onClick={() => setSection('earn')}
            className="rounded-2xl border border-white/[0.08] bg-[#0B0E14]/90 p-4 text-left transition-colors hover:border-vault/45"
          >
            <Sparkles size={16} className="text-vault" aria-hidden="true" />
            <div className="mt-2 font-semibold text-sm text-foreground">Earn in SP</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">25% fees + 10% liq. XEL</div>
          </button>
        </div>
      </div>
    </div>
  )
}
