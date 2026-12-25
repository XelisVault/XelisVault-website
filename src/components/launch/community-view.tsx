// Community view — the pump.fun board + the coin terminal (MAINNET, C101).
//
// Two modes, mirroring the trading view:
//   • GRID (no focus): every community coin as a rich card — price,
//     change, graduation progress (the demand proof), sparkline. The
//     community track is marked loudly (bordeaux) and separated from
//     the project track: NO validation happens here.
//   • COIN (focus): ONE coin — big chart, buy/sell with EXACT integer
//     quotes on the bonding curve (or against the pool once
//     migrated), the dual-condition graduation strip, the permissionless
//     migrate button, and the creator's post-migration claim.
//
// XELIS balances are confidential: "your balance" reads the connected
// wallet — the only possible source.

'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, Share2, Check } from 'lucide-react'
import { useCommunity, isCurveChartReady } from '@/lib/launch/community-store'
import { useMainnet } from '@/lib/launch/mainnet-store'
import { useToast } from '@/hooks/use-toast'
import { useLaunchWallet } from '@/lib/launch/wallet'
import { copyText } from '@/lib/clipboard'
import { coinSharePath, isUnlistedTicker, officialInfoOf } from '@/lib/launch/official'
import { useConnectModal } from '@/lib/launch/connect-modal'
import {
  buyCoinTx, sellCoinTx, migrateCoinTx, claimCreatorAllocationTx,
  swapXelForTokenTx, swapTokenForXelTx,
} from '@/lib/launch/tx'
import {
  coinBuyQuote, coinSellQuote, COIN_MIN_BUY, COIN_MAX_TRADE,
} from '@/lib/launch/community-math'
import {
  toAtomic, toHuman, withSlippage, fmtAtomic, dexXelToTokens, dexTokensToXel,
} from '@/lib/launch/chain-math'
import { AnimatedNumber, Bar, BracketButton, SquareDot, Sparkline } from './shared'
import { ProjectLogo } from './logos'
import { PriceChart } from './chart'
import { LpPanel, coinToDexProject } from './dex-view'
import { fmtXel, fmtPrice, fmtPct, shortAddr } from '@/lib/launch/math'
import { explorerAddressUrl, type CommunityParams } from '@/lib/launch/protocol'
import type { CommunityCoin } from '@/lib/launch/types'
import { cn } from '@/lib/utils'
import type { AppView } from './launchpad-view'

// ─────────────────────────────────────────────────────────────────
// Coin status chip — bordeaux track, loud and separate
// ─────────────────────────────────────────────────────────────────

const COIN_STATUS: Record<string, { cls: string; label: string; live?: boolean }> = {
  live: { cls: 'border-vlt/60 text-vlt', label: 'LIVE · BONDING CURVE', live: true },
  graduated: { cls: 'border-xusd/50 text-xusd', label: 'GRADUATED · READY TO MIGRATE', live: true },
  migrated: { cls: 'border-emerald-400/50 text-emerald-400', label: 'MIGRATED · DEX POOL' },
}

function CoinStatusTag({ status }: { status: string }) {
  const s = COIN_STATUS[status] ?? { cls: 'border-border text-muted-foreground', label: status.toUpperCase() }
  return (
    <span className={cn('inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]', s.cls)}>
      {s.live && <SquareDot />}
      {s.label}
    </span>
  )
}

/** The loud, permanent community marker (spec: label it everywhere). */
function NoValidationChip({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 border border-vlt/40 bg-vlt/[0.07] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-vlt', className)}>
      community · no validation
    </span>
  )
}

/** The platform's own tokens — gold house presentation. */
function OfficialChip({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 border border-vault/60 bg-vault/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-vault', className)}>
      official
    </span>
  )
}

function TrustedChip({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 border border-emerald-400/50 bg-emerald-400/5 px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-emerald-400', className)}>
      trusted
    </span>
  )
}

/** Copy the trade page's share link — the URL opens THIS coin directly. */
export function ShareCoinButton({ coin, size = 'sm' }: { coin: CommunityCoin; size?: 'sm' | 'md' }) {
  const { toast } = useToast()
  const [copied, setCopied] = useState(false)
  async function share() {
    const path = coinSharePath(coin.ticker, coin.id, !!coin.official, coin.status === 'migrated')
    const url = `${window.location.origin}${path}`
    const ok = await copyText(url)
    setCopied(ok)
    if (ok) setTimeout(() => setCopied(false), 2000)
    toast({
      title: ok ? 'Link copied' : 'Copy failed',
      description: ok ? url : 'Select and copy the address bar URL instead.',
    })
  }
  return (
    <button
      type="button"
      onClick={share}
      className={cn(
        'inline-flex items-center gap-2 border font-mono font-semibold uppercase tracking-[0.16em] transition-colors',
        coin.official
          ? 'border-vault/50 bg-vault/[0.06] text-vault hover:border-vault hover:bg-vault/15'
          : 'border-border bg-card/50 text-muted-foreground hover:border-vlt/40 hover:text-vlt',
        size === 'sm' ? 'px-3 py-1.5 text-[10px]' : 'px-4 py-2 text-[11px]',
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
      {copied ? 'copied' : 'share'}
    </button>
  )
}

// ─────────────────────────────────────────────────────────────────
// GRID MODE — the board
// ─────────────────────────────────────────────────────────────────

function coinChange(c: CommunityCoin): number {
  const series = c.status === 'migrated' ? (c.pool ?? c.curve) : (c.curve ?? c.pool)
  if (!series || series.history.length < 2) return 0
  const first = series.history[0]
  return first > 0 ? ((c.price - first) / first) * 100 : 0
}

function CoinCard({ c, rank, onOpen, params }: { c: CommunityCoin; rank: number; onOpen: () => void; params: CommunityParams }) {
  const chg = coinChange(c)
  const onCurve = c.status !== 'migrated'
  return (
    <motion.button
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3, delay: rank * 0.04 }}
      onClick={onOpen}
      className="group relative flex flex-col border border-border/80 bg-card/50 p-5 text-left transition-colors hover:border-vlt/50 hover:bg-card/80"
    >
      <span className="absolute right-4 top-4 font-mono text-[9px] text-muted-foreground" aria-hidden>
        {String(rank + 1).padStart(2, '0')}
      </span>

      <div className="flex items-start justify-between gap-3 pr-6">
        <div className="flex items-center gap-3">
          <ProjectLogo ticker={c.ticker} size="md" />
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold tracking-tight">{c.name}</span>
              <span className="font-mono text-[11px] text-muted-foreground">${c.ticker}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <CoinStatusTag status={c.status} />
              <NoValidationChip />
            </div>
          </div>
        </div>
        <Sparkline
          data={(c.status === 'migrated' ? (c.pool ?? c.curve) : (c.curve ?? c.pool))?.history.slice(-48) ?? []}
          width={78}
          height={26}
        />
      </div>

      <div className="mt-4 flex items-end justify-between">
        <div>
          <div className="font-display text-2xl font-semibold tabular-nums">{fmtPrice(c.price)}</div>
          <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">XEL per {c.ticker}</div>
        </div>
        <div className="text-right">
          <div className={cn('font-mono text-sm font-semibold tabular-nums', chg >= 0 ? 'text-emerald-400' : 'text-destructive')}>
            {fmtPct(chg, 1)}
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
            mcap {fmtXel(c.marketCap)} XEL
          </div>
        </div>
      </div>

      {/* graduation strip (curve era) or pool depth (migrated) */}
      {onCurve && c.curve ? (
        <div className="mt-4 border border-xusd/25 bg-xusd/5 p-3">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-muted-foreground">
              graduation <span className="text-foreground">{fmtXel(c.curve.reserves)} / {fmtXel(c.curve.gradDepth)} XEL</span>
            </span>
            <span className="flex items-center gap-2">
              <span className={cn('font-mono text-[9px] uppercase tracking-[0.12em]',
                c.graduation?.continuityMet ? 'text-emerald-400'
                  : c.graduation ? 'text-amber-400' : 'text-muted-foreground/60')}>
                {c.graduation?.continuityMet
                  ? 'continuity ✓'
                  : c.graduation ? `continuity ${(c.graduation.continuityProgress * 100).toFixed(0)}%` : 'continuity…'}
              </span>
              <span className="font-bold tabular-nums text-xusd">{((c.graduation?.bindingProgress ?? c.progress) * 100).toFixed(1)}%</span>
            </span>
          </div>
          <Bar value={c.graduation?.bindingProgress ?? c.progress} className="mt-2" barClassName="bg-xusd" />
          <div className="mt-2 flex items-center justify-between font-mono text-[10px]">
            <span className="text-foreground">
              {c.graduation && (c.graduation.depthMet || c.graduation.continuityMet) && c.graduation.needGross > 0
                ? `≈ ${fmtXel(c.graduation.needGross)} XEL of buys to fire — depth alone isn't enough`
                : c.graduation && c.graduation.needGross > 0
                  ? `≈ ${fmtXel(c.graduation.needGross)} XEL of buys to go`
                  : `${fmtXel(Math.max(0, c.curve.gradDepth - c.curve.reserves))} XEL of depth to go`}
            </span>
            <span className="text-foreground">{c.curve.trades} trades</span>
          </div>
        </div>
      ) : c.pool ? (
        <div className="mt-4 border border-emerald-400/25 bg-emerald-400/5 p-3 font-mono text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">pool depth</span>
            <span className="text-foreground">{fmtXel(c.pool.xel)} XEL</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-muted-foreground">locked seed (anti-rug floor)</span>
            <span className="text-emerald-400">{fmtXel(c.pool.seedLocked)} XEL</span>
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-3 gap-2">
        {[
          ['VOLUME', fmtXel(c.status === 'migrated' && c.pool ? c.pool.volume : (c.curve?.volume ?? c.pool?.volume ?? 0))],
          ['TRADES', String(c.status === 'migrated' && c.pool ? c.pool.trades : (c.curve?.trades ?? c.pool?.trades ?? 0))],
          ['CREATOR', `${(c.teamBps / 100).toFixed(1)}%`],
        ].map(([k, v]) => (
          <div key={k} className="border border-border/70 bg-background/50 p-2.5 text-center">
            <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">{k}</div>
            <div className="mt-1 font-mono text-xs font-semibold tabular-nums text-foreground">{v}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 font-mono text-[10px] uppercase tracking-[0.16em]">
        <span className="text-muted-foreground">
          fee {(((c.status === 'migrated' && c.pool ? c.pool.feeBps : (c.curve?.feeBps ?? c.pool?.feeBps)) ?? params.curveFeeBps) / 100).toFixed(2)}% · {c.status === 'migrated' ? 'DEX pool' : 'bonding curve'}
        </span>
        <span className="text-vlt opacity-0 transition-opacity group-hover:opacity-100">open coin →</span>
      </div>
    </motion.button>
  )
}

// ─────────────────────────────────────────────────────────────────
// COIN MODE — trade panels
// ─────────────────────────────────────────────────────────────────

/** Square side-switch: BUY | SELL — exchange colors: green buys,
 *  red sells. */
function SideSwitch({ side, onChange }: { side: 'buy' | 'sell'; onChange: (s: 'buy' | 'sell') => void }) {
  return (
    <div className="grid grid-cols-2 border border-border">
      {(['buy', 'sell'] as const).map((s) => (
        <button
          key={s}
          onClick={() => onChange(s)}
          className={cn(
            'relative py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors',
            side === s
              ? s === 'buy' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-destructive/12 text-destructive'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {s === 'buy' ? '▲ Buy' : '▼ Sell'}
          {side === s && (
            <motion.span
              layoutId="coin-side-marker"
              className={cn('absolute inset-x-0 bottom-0 h-[2px]', s === 'buy' ? 'bg-emerald-400' : 'bg-destructive')}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
        </button>
      ))}
    </div>
  )
}

const SLIPPAGE_CHOICES = [0.5, 1, 2, 5]

/** Curve-era trade panel: exact integer quotes on the curve. */
function CoinTradePanel({ coin }: { coin: CommunityCoin }) {
  const { toast } = useToast()
  const wallet = useLaunchWallet()
  const openConnect = useConnectModal((s) => s.show)
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [buyAmount, setBuyAmount] = useState('5')
  const [sellAmount, setSellAmount] = useState('1000')
  const [slippagePct, setSlippagePct] = useState(2)
  const [busy, setBusy] = useState(false)

  const curve = coin.curve
  // the XSWD session is what matters for signing — the address is
  // best-effort enrichment and must never block a trade
  const connected = wallet.state === 'connected'
  const owned = coin.asset ? (wallet.assetBalances[coin.asset] ?? 0) : 0
  const xelBalance = wallet.xelBalance ?? 0

  useEffect(() => {
    if (connected && coin.asset) void wallet.ensureAsset(coin.asset)
  }, [connected, coin.asset])

  const buyAmt = Math.max(0, Number(buyAmount) || 0)
  const sellAmt = Math.max(0, Number(sellAmount) || 0)

  // EXACT integer quotes — the same formulas the contract runs, on the
  // curve pair (x = xr + vx, y = yr + y0)
  const xr = curve ? toAtomic(curve.reserves) : 0n
  const yr = curve ? toAtomic(curve.inventory) : 0n
  const y0 = curve ? toAtomic(curve.initialInventory) : 0n
  const vx = curve ? toAtomic(curve.virtualXel) : 0n

  const buyQuote = curve && buyAmt > 0
    ? coinBuyQuote(xr, yr, y0, vx, toAtomic(buyAmt), curve.feeBps)
    : null
  const sellQuote = curve && sellAmt > 0
    ? coinSellQuote(xr, yr, y0, vx, toAtomic(sellAmt), curve.feeBps)
    : null
  const buyFee = curve && buyAmt > 0 ? (toAtomic(buyAmt) * BigInt(curve.feeBps)) / 10000n : 0n

  // the whale guard: a single buy can never exceed the REAL inventory
  const whale = buyQuote != null && buyQuote > yr
  const tooSmall = buyAmt > 0 && toAtomic(buyAmt) < COIN_MIN_BUY
  const tooBig = buyAmt > 0 && toAtomic(buyAmt) > COIN_MAX_TRADE

  const minTokensOut = buyQuote ? withSlippage(buyQuote, Math.round(slippagePct * 100)) : 0n
  const minXelOut = sellQuote ? withSlippage(sellQuote, Math.round(slippagePct * 100)) : 0n

  async function execute() {
    if (!curve || !coin.asset) return
    setBusy(true)
    try {
      const res = side === 'buy'
        ? await buyCoinTx(coin.cid, toAtomic(buyAmt), minTokensOut)
        : await sellCoinTx(coin.cid, coin.asset, toAtomic(sellAmt), minXelOut)
      toast({
        title: res.ok ? (side === 'buy' ? 'Buy broadcast' : 'Sell broadcast') : 'Transaction failed',
        description: res.message,
        variant: res.ok ? 'default' : 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  const insufficient = side === 'buy' ? buyAmt > xelBalance : sellAmt > owned
  const amountInvalid = side === 'buy' ? buyAmt <= 0 : sellAmt <= 0
  // NOT connected → the button stays clickable and opens the connect
  // modal (never a dead end)
  const disabled = !connected ? false : busy || amountInvalid || insufficient || whale || tooSmall || tooBig

  return (
    <div className="flex h-full flex-col border border-border/70 bg-card/50">
      <div className="border-b border-border/60 p-3">
        <SideSwitch side={side} onChange={setSide} />
      </div>

      <div className="flex-1 space-y-4 p-4">
        <div>
          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>{side === 'buy' ? 'you pay' : 'you sell'}</span>
            <span className={cn(side === 'sell' && owned > 0 && 'text-foreground')}>
              {side === 'buy' ? (
                <><AnimatedNumber value={xelBalance} format={(v) => fmtXel(v)} /> XEL</>
              ) : (
                <><AnimatedNumber value={owned} format={(v) => fmtXel(v)} /> {coin.ticker}</>
              )}
            </span>
          </div>
          <div className="relative mt-1.5">
            <input
              type="number"
              min={0}
              step="any"
              value={side === 'buy' ? buyAmount : sellAmount}
              onChange={(e) => side === 'buy' ? setBuyAmount(e.target.value) : setSellAmount(e.target.value)}
              aria-label={side === 'buy' ? 'XEL amount to buy' : 'Token amount to sell'}
              className="h-12 w-full border border-border bg-background/70 pr-16 pl-4 text-right font-mono text-lg tabular-nums text-foreground focus:border-vlt/60 focus:outline-none"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">
              {side === 'buy' ? 'XEL' : coin.ticker}
            </span>
          </div>
          <div className="mt-2 flex gap-1.5">
            {side === 'buy'
              ? [1, 5, 10, 50].map((q) => (
                  <button
                    key={q}
                    onClick={() => setBuyAmount(String(q))}
                    className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-vlt/40 hover:text-vlt"
                  >
                    {q}
                  </button>
                ))
              : [25, 50, 75].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setSellAmount(String(owned * pct / 100))}
                    className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                  >
                    {pct}%
                  </button>
                ))}
            <button
              onClick={() => side === 'buy' ? setBuyAmount(String(Math.floor(xelBalance * 100) / 100)) : setSellAmount(String(owned))}
              className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-vlt/40 hover:text-vlt"
            >
              MAX
            </button>
          </div>
        </div>

        {/* slippage (min_out protection on both sides) */}
        <div className="flex items-center justify-between border border-border/60 bg-background/40 px-3 py-2 font-mono text-[10px] text-muted-foreground">
          <span>slippage tolerance</span>
          <div className="flex gap-1">
            {SLIPPAGE_CHOICES.map((s) => (
              <button
                key={s}
                onClick={() => setSlippagePct(s)}
                className={cn(
                  'border px-2 py-0.5 transition-colors',
                  slippagePct === s
                    ? 'border-vlt/50 bg-vlt/10 text-vlt'
                    : 'border-border hover:text-foreground',
                )}
              >
                {s}%
              </button>
            ))}
          </div>
        </div>

        {/* quote */}
        {side === 'buy' && buyQuote && buyAmt > 0 && (
          <div className="space-y-2.5 border border-vlt/25 bg-vlt/5 p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">you receive (est.)</span>
              <span className="font-mono text-lg font-bold tabular-nums text-vlt">
                {toHuman(buyQuote).toLocaleString('en-US', { maximumFractionDigits: 2 })} <span className="text-xs">{coin.ticker}</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 border-t border-vlt/15 pt-2.5 font-mono text-[10px]">
              <div>
                <div className="text-muted-foreground">MIN OUT</div>
                <div className="mt-0.5 tabular-nums text-foreground">{toHuman(minTokensOut).toFixed(2)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">FEE {curve ? (curve.feeBps / 100).toFixed(2) : 1}%</div>
                <div className="mt-0.5 tabular-nums text-foreground">{toHuman(buyFee).toFixed(3)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">AVG PRICE</div>
                <div className="mt-0.5 tabular-nums text-foreground">
                  {fmtPrice(buyAmt / Math.max(1e-12, toHuman(buyQuote)))}
                </div>
              </div>
            </div>
            {whale && (
              <p className="font-mono text-[10px] text-destructive">
                exceeds the curve&apos;s real inventory ({fmtXel(curve?.inventory ?? 0)} {coin.ticker}) — the whale guard will revert it (curverr)
              </p>
            )}
            {tooSmall && <p className="font-mono text-[10px] text-destructive">minimum buy 0.01 XEL (tiny)</p>}
            {tooBig && <p className="font-mono text-[10px] text-destructive">maximum 100 000 XEL per buy (toobig)</p>}
          </div>
        )}
        {side === 'sell' && sellQuote && sellAmt > 0 && (
          <div className="space-y-2.5 border border-destructive/25 bg-destructive/5 p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">you receive (est.)</span>
              <span className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                {fmtAtomic(sellQuote, 4)} <span className="text-xs">XEL</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-destructive/15 pt-2.5 font-mono text-[10px]">
              <div>
                <div className="text-muted-foreground">FEE {curve ? (curve.feeBps / 100).toFixed(2) : 1}%</div>
                <div className="mt-0.5 text-foreground">included</div>
              </div>
              <div>
                <div className="text-muted-foreground">MIN OUT</div>
                <div className="mt-0.5 tabular-nums text-foreground">{toHuman(minXelOut).toFixed(4)}</div>
              </div>
            </div>
          </div>
        )}

        <BracketButton
          variant={side === 'buy' ? 'strong' : 'danger'}
          size="lg"
          className={cn(
            'w-full',
            // exchange-green buy button — near-black label from the
            // strong variant, champagne brackets, readable everywhere
            side === 'buy' && 'border-emerald-500 bg-emerald-500',
          )}
          disabled={disabled}
          onClick={!connected ? openConnect : execute}
        >
          {!connected
            ? 'connect wallet to trade'
            : insufficient
              ? `insufficient ${side === 'buy' ? 'XEL' : coin.ticker}`
              : whale
                ? 'too big for the curve'
                : side === 'buy' ? `Buy ${coin.ticker}` : `Sell ${coin.ticker}`}
        </BracketButton>

        <div className="border border-border/60 bg-background/40 p-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
          {side === 'buy'
            ? `out = (yr+y0)·net / ((xr+vx)+net) — the exact on-chain formula (u128, integer-exact). Your buy pays the ${(curve ? curve.feeBps / 100 : 1).toFixed(2)}% curve fee and pushes the price up the curve. Graduation needs BOTH conditions — real depth ≥ ${fmtXel(curve?.gradDepth ?? 50)} XEL AND price continuity — and fires automatically inside the buy that crosses them.${coin.graduation && coin.graduation.needGross > 0 && !coin.graduation.depthMet && !coin.graduation.continuityMet ? ` Currently ≈ ${fmtXel(coin.graduation.needGross)} XEL of buys away.` : coin.graduation && !coin.graduation.continuityMet && coin.graduation.depthMet ? ` Depth is done — continuity still needs ≈ ${fmtXel(coin.graduation.needGross)} XEL of buys (a buy adds real XEL AND takes tokens out, which is why it's more than the depth gap).` : ''}`
            : 'Sells are NEVER blockable — no pause, no trust gate, nothing. The WHOLE attached deposit is sold and paid from the live reserves, instantly, in full. Mind the direction: a sell removes real XEL from the curve and puts tokens back — it moves BOTH graduation conditions away.'}
        </div>
      </div>

      {connected && (
        <div className="border-t border-border/60 p-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">your wallet</div>
          <div className="mt-2 flex items-center justify-between font-mono text-xs">
            <span className="tabular-nums text-foreground">
              {fmtXel(owned)} {coin.ticker}
            </span>
            <span className="tabular-nums text-muted-foreground">
              ≈ {fmtXel(owned * coin.price)} XEL
            </span>
          </div>
        </div>
      )}
    </div>
  )
}

/** Pool-era swap panel (migrated coins trade on LaunchDEX). */
function CoinSwapPanel({ coin, setView }: {
  coin: CommunityCoin
  setView: (v: AppView, id?: string) => void
}) {
  const { toast } = useToast()
  const wallet = useLaunchWallet()
  const openConnect = useConnectModal((s) => s.show)
  const params = useMainnet((s) => s.params)
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [buyAmount, setBuyAmount] = useState('5')
  const [sellAmount, setSellAmount] = useState('1000')
  const [slippagePct, setSlippagePct] = useState(1)
  const [busy, setBusy] = useState(false)

  const pool = coin.pool
  const feeBps = params.dexSwapFeeBps
  const connected = wallet.state === 'connected'
  const owned = coin.asset ? (wallet.assetBalances[coin.asset] ?? 0) : 0
  const xelBalance = wallet.xelBalance ?? 0

  useEffect(() => {
    if (connected && coin.asset) void wallet.ensureAsset(coin.asset)
  }, [connected, coin.asset])

  const buyAmt = Math.max(0, Number(buyAmount) || 0)
  const sellAmt = Math.max(0, Number(sellAmount) || 0)
  const x = pool ? toAtomic(pool.xel) : 0n
  const y = pool ? toAtomic(pool.token) : 0n

  const buyQuote = pool && buyAmt > 0 ? dexXelToTokens(x, y, toAtomic(buyAmt), feeBps) : null
  const sellQuote = pool && sellAmt > 0 ? dexTokensToXel(x, y, toAtomic(sellAmt), feeBps) : null
  const minTokensOut = buyQuote ? withSlippage(buyQuote, Math.round(slippagePct * 100)) : 0n
  const minXelOut = sellQuote ? withSlippage(sellQuote, Math.round(slippagePct * 100)) : 0n

  async function execute() {
    if (!coin.asset) return
    setBusy(true)
    try {
      const res = side === 'buy'
        ? await swapXelForTokenTx(coin.asset, toAtomic(buyAmt), minTokensOut)
        : await swapTokenForXelTx(coin.asset, toAtomic(sellAmt), minXelOut)
      toast({
        title: res.ok ? 'Swap broadcast' : 'Swap failed',
        description: res.message,
        variant: res.ok ? 'default' : 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  const buysPaused = side === 'buy' && Boolean(pool?.buysPaused)
  const insufficient = side === 'buy' ? buyAmt > xelBalance : sellAmt > owned
  // not connected → the button opens the connect modal instead of
  // being a disabled dead end
  const disabled = !connected ? false : busy || buysPaused || (side === 'buy' ? buyAmt <= 0 : sellAmt <= 0) || insufficient
  const lpPct = Math.round(params.dexFeeSplitBps / 100)
  const protoPct = 100 - lpPct

  return (
    <div className="flex h-full flex-col border border-border/70 bg-card/50">
      <div className="border-b border-border/60 p-3">
        <SideSwitch side={side} onChange={setSide} />
      </div>
      <div className="flex-1 space-y-4 p-4">
        <div className="border border-emerald-400/25 bg-emerald-400/5 p-3 font-mono text-[11px]">
          <div className="flex justify-between">
            <span className="text-muted-foreground">permanent pool</span>
            <span className="text-foreground">{fmtXel(pool?.xel ?? 0)} XEL ↔ {fmtXel(pool?.token ?? 0)} {coin.ticker}</span>
          </div>
          <div className="mt-1.5 flex justify-between">
            <span className="text-muted-foreground">anti-rug floor (locked seed)</span>
            <span className="text-emerald-400">{fmtXel(pool?.seedLocked ?? 0)} XEL</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
            <span>{side === 'buy' ? 'you pay' : 'you sell'}</span>
            <span>
              {side === 'buy' ? (
                <><AnimatedNumber value={xelBalance} format={(v) => fmtXel(v)} /> XEL</>
              ) : (
                <><AnimatedNumber value={owned} format={(v) => fmtXel(v)} /> {coin.ticker}</>
              )}
            </span>
          </div>
          <div className="relative mt-1.5">
            <input
              type="number" min={0} step="any"
              value={side === 'buy' ? buyAmount : sellAmount}
              onChange={(e) => side === 'buy' ? setBuyAmount(e.target.value) : setSellAmount(e.target.value)}
              className="h-12 w-full border border-border bg-background/70 pr-16 pl-4 text-right font-mono text-lg tabular-nums text-foreground focus:border-vlt/60 focus:outline-none"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">
              {side === 'buy' ? 'XEL' : coin.ticker}
            </span>
          </div>
          <div className="mt-2 flex gap-1.5">
            {side === 'buy'
              ? [1, 5, 10, 50].map((q) => (
                  <button
                    key={q}
                    onClick={() => setBuyAmount(String(q))}
                    className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-vlt/40 hover:text-vlt"
                  >
                    {q}
                  </button>
                ))
              : [25, 50, 75].map((pct) => (
                  <button
                    key={pct}
                    onClick={() => setSellAmount(String(owned * pct / 100))}
                    className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
                  >
                    {pct}%
                  </button>
                ))}
            <button
              onClick={() => side === 'buy' ? setBuyAmount(String(Math.floor(xelBalance * 100) / 100)) : setSellAmount(String(owned))}
              className="flex-1 border border-border bg-background/50 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-vlt/40 hover:text-vlt"
            >
              MAX
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border border-border/60 bg-background/40 px-3 py-2 font-mono text-[10px] text-muted-foreground">
          <span>slippage tolerance</span>
          <div className="flex gap-1">
            {SLIPPAGE_CHOICES.map((s) => (
              <button
                key={s}
                onClick={() => setSlippagePct(s)}
                className={cn(
                  'border px-2 py-0.5 transition-colors',
                  slippagePct === s ? 'border-vlt/50 bg-vlt/10 text-vlt' : 'border-border hover:text-foreground',
                )}
              >
                {s}%
              </button>
            ))}
          </div>
        </div>

        {side === 'buy' && buyQuote && buyAmt > 0 && (
          <div className="space-y-2.5 border border-vlt/25 bg-vlt/5 p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">you receive (est.)</span>
              <span className="font-mono text-lg font-bold tabular-nums text-vlt">
                {toHuman(buyQuote).toLocaleString('en-US', { maximumFractionDigits: 2 })} <span className="text-xs">{coin.ticker}</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-vlt/15 pt-2.5 font-mono text-[10px]">
              <div>
                <div className="text-muted-foreground">MIN OUT</div>
                <div className="mt-0.5 tabular-nums text-foreground">{toHuman(minTokensOut).toFixed(2)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">FEE {(feeBps / 100).toFixed(2)}%</div>
                <div className="mt-0.5 text-foreground">included</div>
              </div>
            </div>
          </div>
        )}
        {side === 'sell' && sellQuote && sellAmt > 0 && (
          <div className="space-y-2.5 border border-destructive/25 bg-destructive/5 p-3.5">
            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[11px] text-muted-foreground">you receive (est.)</span>
              <span className="font-mono text-lg font-bold tabular-nums text-emerald-400">
                {fmtAtomic(sellQuote, 4)} <span className="text-xs">XEL</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 border-t border-destructive/15 pt-2.5 font-mono text-[10px]">
              <div>
                <div className="text-muted-foreground">MIN OUT</div>
                <div className="mt-0.5 tabular-nums text-foreground">{toHuman(minXelOut).toFixed(4)}</div>
              </div>
              <div>
                <div className="text-muted-foreground">FEE {(feeBps / 100).toFixed(2)}%</div>
                <div className="mt-0.5 text-foreground">included</div>
              </div>
            </div>
          </div>
        )}

        <BracketButton
          variant={side === 'buy' ? 'strong' : 'danger'}
          size="lg"
          className={cn(
            'w-full',
            side === 'buy' && 'border-emerald-500 bg-emerald-500',
          )}
          disabled={disabled}
          onClick={!connected ? openConnect : execute}
        >
          {!connected
            ? 'connect wallet to swap'
            : buysPaused
              ? 'buys paused'
              : insufficient
                ? `insufficient ${side === 'buy' ? 'XEL' : coin.ticker}`
                : side === 'buy' ? `Buy ${coin.ticker}` : `Sell ${coin.ticker}`}
        </BracketButton>

        <BracketButton
          variant="quiet"
          size="sm"
          className="w-full"
          onClick={() => setView('dex', coin.official ? coin.ticker : `coin-${coin.id}`)}
        >
          Manage liquidity on LaunchDEX →
        </BracketButton>

        <div className="border border-border/60 bg-background/40 p-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
          The curve is closed forever — the permanent LaunchDEX pool owns this market now. Swaps at{' '}
          {(feeBps / 100).toFixed(2)}%, split {protoPct}/{lpPct} between the protocol and liquidity providers; the
          seed floor is protocol-locked and can never be pulled.
        </div>
      </div>
    </div>
  )
}

/** Combined Swap | Liquidity terminal for migrated coins (LaunchDEX). */
function CoinDexTerminal({ coin, setView }: {
  coin: CommunityCoin
  setView: (v: AppView, id?: string) => void
}) {
  const [mode, setMode] = useState<'swap' | 'liquidity'>('swap')

  useEffect(() => {
    setMode('swap')
  }, [coin.id])

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 border border-border bg-card/50">
        {([
          ['swap', 'Swap · Buy / Sell'],
          ['liquidity', 'Liquidity · Add / Remove'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMode(key)}
            className={cn(
              'relative py-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors',
              mode === key
                ? key === 'swap'
                  ? 'bg-emerald-500/12 text-emerald-400'
                  : 'bg-xusd/12 text-xusd'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {label}
            {mode === key && (
              <motion.span
                layoutId={`coin-dex-mode-${coin.id}`}
                className={cn(
                  'absolute inset-x-0 bottom-0 h-[2px]',
                  key === 'swap' ? 'bg-emerald-400' : 'bg-xusd',
                )}
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              />
            )}
          </button>
        ))}
      </div>

      {mode === 'swap' ? (
        <CoinSwapPanel coin={coin} setView={setView} />
      ) : (
        <LpPanel project={coinToDexProject(coin)} />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────
// COIN MODE — actions (migrate + creator claim)
// ─────────────────────────────────────────────────────────────────

function CoinActions({ coin }: { coin: CommunityCoin }) {
  const { toast } = useToast()
  const wallet = useLaunchWallet()
  const openConnect = useConnectModal((s) => s.show)
  const [busy, setBusy] = useState<string | null>(null)
  // the session is what signs; the address only refines the creator
  // check (the claim stays safe on-chain regardless)
  const connected = wallet.state === 'connected'
  const isCreator = !!wallet.address && coin.creator === wallet.address

  async function run(kind: string, fn: () => Promise<{ ok: boolean; message: string }>) {
    setBusy(kind)
    try {
      const res = await fn()
      toast({
        title: res.ok ? 'Broadcast' : 'Failed',
        description: res.message,
        variant: res.ok ? 'default' : 'destructive',
      })
    } finally {
      setBusy(null)
    }
  }

  // nothing to do once migrated and claimed
  const showMigrate = coin.status === 'graduated'
  const showClaim = coin.status === 'migrated' && isCreator && !coin.creatorPaid
  if (!showMigrate && !showClaim) return null

  return (
    <div className="space-y-3 border border-xusd/25 bg-xusd/5 p-4">
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        <SquareDot className="text-xusd" /> the next step is permissionless
      </div>
      {showMigrate && (
        <>
          <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
            The demand proof is done. Anyone — you, the last buyer, a keeper bot — can trigger the
            atomic migration: the real reserves + inventory seed a permanent LaunchDEX pool, the{' '}
            fee is carved from the SEED (never the live curve), and the buyers&apos; own money
            becomes the protocol-locked anti-rug floor.
          </p>
          <BracketButton
            variant="teal"
            className="w-full"
            disabled={busy != null}
            onClick={connected ? () => run('migrate', () => migrateCoinTx(coin.cid)) : openConnect}
          >
            {busy === 'migrate' ? 'signing…' : !connected ? 'connect wallet to migrate' : 'Migrate to LaunchDEX'}
          </BracketButton>
        </>
      )}
      {showClaim && (
        <>
          <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
            You created this coin. Your {(coin.teamBps / 100).toFixed(1)}% allocation — reserved off
            the curve since launch — is claimable now that the coin has graduated AND migrated.
            Paid exactly once, privately.
          </p>
          <BracketButton
            variant="vlt"
            className="w-full"
            disabled={busy != null}
            onClick={connected ? () => run('claim', () => claimCreatorAllocationTx(coin.cid)) : openConnect}
          >
            {busy === 'claim' ? 'signing…' : !connected ? 'connect wallet to claim' : 'Claim creator allocation'}
          </BracketButton>
        </>
      )}
    </div>
  )
}

/** On-chain scoreboard. */
function CoinScoreboard({ coin }: { coin: CommunityCoin }) {
  const creatorLink = (
    <a
      href={explorerAddressUrl(coin.creator)}
      target="_blank"
      rel="noreferrer"
      className="text-foreground hover:text-vlt hover:underline"
    >
      {shortAddr(coin.creator)} ↗
    </a>
  )
  const rows: [string, React.ReactNode][] = [
    ['CREATOR', creatorLink],
    ['STATUS', coin.status.toUpperCase()],
    ['SUPPLY (fixed forever)', coin.totalSupply.toLocaleString('en-US')],
    ['CREATOR ALLOCATION', `${(coin.teamBps / 100).toFixed(1)}%${coin.creatorPaid ? ' · claimed' : coin.status === 'migrated' ? ' · unclaimed' : ' · post-migration'}`],
    ...(coin.curve ? ([
      ['REAL RESERVES', `${fmtXel(coin.curve.reserves)} XEL`],
      ['CURVE INVENTORY', `${fmtXel(coin.curve.inventory)} ${coin.ticker}`],
      ['VIRTUAL DEPTH', `${fmtXel(coin.curve.virtualXel)} XEL (never moves)`],
      ['GRADUATION DEPTH', `${fmtXel(coin.curve.gradDepth)} XEL`],
      ['BUY / SELL VOLUME', `${fmtXel(coin.curve.volume)} XEL · ${coin.curve.trades} trades`],
    ] as [string, string][]) : []),
    ...(coin.pool ? ([
      ['POOL DEPTH', `${fmtXel(coin.pool.xel)} XEL ↔ ${fmtXel(coin.pool.token)} ${coin.ticker}`],
      ['LOCKED SEED', `${fmtXel(coin.pool.seedLocked)} XEL (never leaves)`],
      ['POOL VOLUME', `${fmtXel(coin.pool.volume)} XEL · ${coin.pool.trades} swaps`],
    ] as [string, string][]) : []),
    ['ASSET', coin.asset ? `${coin.asset.slice(0, 10)}…${coin.asset.slice(-6)}` : '—'],
  ]
  return (
    <div className="flex h-full flex-col border border-border/70 bg-card/50">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <SquareDot className="text-vlt" /> on-chain record
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">kept by the factory</span>
      </div>
      <div className="flex-1 p-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 px-2.5 py-2 font-mono text-[11px] hover:bg-card/70">
            <span className="shrink-0 text-muted-foreground">{k}</span>
            <span className="truncate text-right tabular-nums text-foreground">{v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────
// The view
// ─────────────────────────────────────────────────────────────────

type Filter = 'all' | 'live' | 'graduated' | 'migrated'

/** Fires the on-chain history backfill once for the focused coin — a
 *  brand-new visitor gets the FULL chart (rebuilt from the factory's
 *  public transactions), not a blank one. */
function CoinHistoryEnsurer({ cid }: { cid: number }) {
  const ensureCoinHistory = useCommunity((s) => s.ensureCoinHistory)
  useEffect(() => {
    void ensureCoinHistory(cid)
  }, [cid, ensureCoinHistory])
  return null
}

// ─────────────────────────────────────────────────────────────────
// Chart loading panel — the honest "it's rebuilding from the chain"
// state: animated candles, live progress, and the time warning
// ─────────────────────────────────────────────────────────────────

/** Staggered candle bars — a chart "warming up" while the chain is
 *  walked. Purely decorative (aria-hidden), gold with red accents,
 *  like the real candles. */
function LoadingCandles() {
  const bars = [22, 34, 28, 46, 38, 56, 48, 64, 58, 70, 62, 78]
  return (
    <div className="flex h-16 items-end gap-[5px]" aria-hidden>
      {bars.map((h, i) => (
        <motion.span
          key={i}
          className={cn('w-[7px]', i % 3 === 2 ? 'bg-destructive/50' : 'bg-vault/70')}
          initial={{ height: h * 0.4 }}
          animate={{ height: [h * 0.4, h, h * 0.5, h * 0.85, h * 0.4] }}
          transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.13, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}

/** Ticking elapsed-seconds counter — the "it can take time" made
 *  visible: the user SEES seconds pass while the scan works. */
function Elapsed({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const s = Math.max(0, Math.floor((now - startedAt) / 1000))
  return <span className="tabular-nums">{s}s</span>
}

/** The panel shown INSTEAD of the chart while the price history is
 *  being rebuilt from the chain (and never a blank chart without
 *  explanation). Same height as the chart — no layout jump when it
 *  lands. */
function ChartLoadingPanel({ coin, era }: { coin: CommunityCoin; era?: 'curve' | 'pool' }) {
  const bf = useCommunity((s) => s.backfills[coin.cid])

  // pool era (migrated coin's DEX chart): the price lives on the DEX
  // pool — sampled live here AND kept in the shared vault archive, so
  // the first points arrive within seconds and the history builds for
  // everyone over time. (The launchpad era keeps its own panels below.)
  if ((era == null || era === 'pool') && (coin.migratedTopo > 0 || !coin.curve)) {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-border bg-foreground/[0.015] px-6 text-center">
        <LoadingCandles />
        <div className="font-mono text-xs text-muted-foreground">
          collecting live pool prices — the first candles arrive within seconds
        </div>
        <div className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          this token trades on its LaunchDEX pool; the chart draws itself from the live
          reserves, and the shared vault archive keeps every sample so the history keeps
          growing for every visitor.
        </div>
      </div>
    )
  }

  // no backfill state yet — the store is still resolving the coin
  // (archive GET / topoheight fetch) before anything else starts
  if (!bf || bf.phase === 'starting') {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-border bg-foreground/[0.015] px-6 text-center">
        <LoadingCandles />
        <div className="font-mono text-xs text-muted-foreground">
          opening the on-chain history…
        </div>
        <p className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          the full price history is served from the shared vault archive — one request, the
          whole chart. On the very first visit ever, the server walks the chain once so nobody
          has to again.
        </p>
      </div>
    )
  }

  // the archive is serving / walking — the shared server-side history
  if (bf.source === 'archive' && (bf.phase === 'scanning' || bf.phase === 'rebuilding')) {
    const pct = Math.max(0, Math.min(1, bf.progress ?? 0))
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-border bg-foreground/[0.015] px-6 text-center">
        <LoadingCandles />
        <div className="font-mono text-xs text-muted-foreground">
          building the shared archive — <span className="text-foreground">
            {Math.round(pct * 100)}%
          </span> {' '}· <Elapsed startedAt={bf.startedAt} />
        </div>
        <div className="w-64">
          <Bar value={pct} barClassName="bg-xusd" />
          <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/70">
            vault archive · one server-side walk, shared by everyone
          </div>
        </div>
        <p className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          the server is walking every block of this coin&apos;s life, once — trades are stored
          durably and the finished chart is replayed from the archive on every later visit.
          If it takes too long the browser takes over automatically.
        </p>
      </div>
    )
  }

  // the walk or the replay is running — live progress
  if (bf.phase === 'scanning' || bf.phase === 'rebuilding') {
    const pct = bf.totalTrades > 0 && bf.foundTrades > 0
      ? Math.min(1, bf.foundTrades / bf.totalTrades)
      : bf.phase === 'rebuilding' ? 1 : 0
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-border bg-foreground/[0.015] px-6 text-center">
        <LoadingCandles />
        <div className="font-mono text-xs text-muted-foreground">
          {bf.phase === 'scanning' ? (
            <>
              scanning the chain — page <span className="text-foreground">{bf.pages}</span>
              {bf.maxPages > 0 && <>/<span className="text-foreground">{bf.maxPages}</span></>}
              {bf.totalTrades > 0 && (
                <>
                  {' '}· <span className="text-foreground">{bf.foundTrades}/{bf.totalTrades}</span> trades found
                </>
              )}
            </>
          ) : (
            <>replaying every trade on the curve…</>
          )}
          {' '}· <Elapsed startedAt={bf.startedAt} />
        </div>
        {/* progress: trades found / on-chain counter (the completeness
            target) — shimmer while nothing is found yet */}
        <div className="w-64">
          {pct > 0 ? (
            <Bar value={pct} barClassName="bg-vault" />
          ) : (
            <div className="relative h-[3px] w-full overflow-hidden bg-foreground/10">
              <motion.div
                className="absolute inset-y-0 w-1/3 bg-vault/80"
                initial={{ x: '-100%' }}
                animate={{ x: '400%' }}
                transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
              />
            </div>
          )}
          <div className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground/70">
            {pct > 0
              ? `${Math.round(pct * 100)}% of the coin's trades recovered`
              : "walking the blocks down to this coin's birth"}
          </div>
        </div>
        <p className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          the archive didn&apos;t answer — this browser is walking the chain itself: every trade,
          in every block, read directly from the XELIS mainnet. Usually about ten seconds; the
          finished chart is stored locally and identical on every computer.
        </p>
      </div>
    )
  }

  // done but still nothing to draw — the coin is BRAND NEW
  if (bf.phase === 'done') {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-border bg-foreground/[0.015] px-6 text-center">
        <LoadingCandles />
        <div className="font-mono text-xs text-muted-foreground">
          this coin is brand new — the chart starts with the first trades
        </div>
        <div className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
          the bonding curve price exists the moment trading begins; the candles will
          draw here as soon as the first buys land on-chain.
        </div>
      </div>
    )
  }

  // error — the node was unreachable; a retry fires on the next scan
  return (
    <div className="flex h-[360px] flex-col items-center justify-center gap-4 border border-dashed border-destructive/40 bg-foreground/[0.015] px-6 text-center">
      <LoadingCandles />
      <div className="font-mono text-xs text-muted-foreground">
        couldn&apos;t reach the chain to rebuild the history
      </div>
      <div className="max-w-md font-mono text-[10px] leading-relaxed text-muted-foreground/70">
        the mainnet node was busy — the rebuild retries automatically on the next scan
        (~1 minute). Nothing is lost: the chart rebuilds the same on every computer.
      </div>
    </div>
  )
}

export function CommunityView({ setView, focusId }: {
  setView: (v: AppView, id?: string) => void
  focusId?: string | null
}) {
  const coins = useCommunity((s) => s.coins)
  const cParams = useCommunity((s) => s.cParams)
  const status = useCommunity((s) => s.status)
  const backfills = useCommunity((s) => s.backfills)
  const [filter, setFilter] = useState<Filter>('all')
  // era toggle for a MIGRATED coin's chart (launchpad curve vs DEX
  // pool). null = untouched → auto (the launchpad era once its frozen
  // history has landed, the DEX era before that). Reset on focus change.
  const [eraPref, setEraPref] = useState<'curve' | 'pool' | null>(null)
  useEffect(() => { setEraPref(null) }, [focusId])

  // focus resolves by cid OR by ticker — unlisted tickers are excluded
  // from all public boards and public deep links
  const focused = coins.find((c) => !isUnlistedTicker(c.ticker) && (c.id === focusId
    || (focusId != null && c.ticker.toUpperCase() === focusId.toUpperCase()))) ?? null

  // deep link still resolving (store loading) or pointing at nothing —
  // never flash the board before the terminal settles
  if (focusId && !focused) {
    return (
      <div className="mt-14 border border-dashed border-border p-10 text-center font-mono text-sm text-muted-foreground">
        {status !== 'live'
          ? 'connecting to the XELIS mainnet…'
          : 'this token does not exist or is not available on this board'}
      </div>
    )
  }

  // ── COIN MODE: one coin, the full terminal ──
  if (focusId && focused) {
    const coin = focused
    // the two eras of a migrated coin — the launchpad curve (frozen,
    // served whole by the archive once walked) and the DEX pool (live
    // samples). A live coin only ever has the curve.
    const curveReady = !!coin.curve && isCurveChartReady(coin, backfills[coin.cid])
    const poolReady = (coin.pool?.history?.length ?? 0) >= 2
    const era: 'curve' | 'pool' = coin.migratedTopo > 0
      ? (eraPref ?? (curveReady ? 'curve' : 'pool'))
      : 'curve'
    const series = era === 'pool' ? coin.pool : coin.curve
    const history = series?.history ?? []
    const change = coinChange(coin)
    const official = coin.official ? officialInfoOf(coin.ticker) : null
    // the chart lands ONLY when the FULL history is here: never while
    // the chain rebuild runs (the loading panel then covers the whole
    // walk) and never from a live-sampled fragment — this is what kept
    // the "scanning the chain" animation on screen for the entire
    // rebuild instead of flashing a 0-candle chart mid-walk.
    const chartReady = era === 'pool' ? poolReady : curveReady
    // the migration marker on the launchpad chart: the absolute grid
    // point of the migration block (the curve series ends there)
    const markPoint = era === 'curve' && coin.migratedTopo > 0 && coin.curve?.intervalTopo
      ? Math.floor(coin.migratedTopo / coin.curve.intervalTopo)
      : null
    const curveEndMs = era === 'curve' ? coin.curve?.endTsMs : undefined

    return (
      <div>
        <CoinHistoryEnsurer cid={coin.cid} />
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            onClick={() => coin.official ? setView('launchpad') : setView('community', '')}
            className="group inline-flex items-center gap-2 border border-border bg-card/50 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-vlt/40 hover:text-vlt"
          >
            <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
            {coin.official ? 'projects' : 'all coins'}
          </button>
          <div className="flex items-center gap-2">
            {coin.status === 'migrated' && coin.pool && (
              <button
                type="button"
                onClick={() => setView('dex', coin.official ? coin.ticker : `coin-${coin.id}`)}
                className="inline-flex items-center gap-2 border border-xusd/40 bg-xusd/10 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-xusd transition-colors hover:border-xusd hover:bg-xusd/20"
              >
                LaunchDEX view →
              </button>
            )}
            <ShareCoinButton coin={coin} />
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-[1fr_330px]">
          {/* Chart + data */}
          <div className="min-w-0 space-y-4">
            <div className="border border-border/70 bg-card/50 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-3">
                    <ProjectLogo ticker={coin.ticker} size="lg" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold tracking-tight">{coin.name}</h2>
                        <span className="font-mono text-xs text-muted-foreground">${coin.ticker}</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {coin.official ? (
                          <>
                            <OfficialChip />
                            <TrustedChip />
                            <CoinStatusTag status={coin.status} />
                          </>
                        ) : (
                          <>
                            <CoinStatusTag status={coin.status} />
                            <NoValidationChip />
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-2xl font-semibold tabular-nums">{fmtPrice(coin.price)}</div>
                  <div className={cn('font-mono text-xs font-semibold tabular-nums', change >= 0 ? 'text-emerald-400' : 'text-destructive')}>
                    {fmtPct(change, 1)} · XEL
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                    mcap {fmtXel(coin.marketCap)} XEL
                  </div>
                </div>
              </div>

              {/* description + official links */}
              {(coin.description || coin.website || coin.twitter || coin.telegram || coin.discord || official?.github) && (
                <div className={cn('mt-4 p-3.5', coin.official
                  ? 'border border-vault/30 bg-vault/[0.04]'
                  : 'border border-border/60 bg-background/40')}>
                  {coin.description && (
                    <p className="text-[13px] leading-relaxed text-muted-foreground">{coin.description}</p>
                  )}
                  {(coin.website || coin.twitter || coin.telegram || coin.discord || official?.github) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-mono text-[11px]">
                      {coin.website && (
                        <a href={coin.website} target="_blank" rel="noreferrer" className="text-vault hover:underline">website ↗</a>
                      )}
                      {coin.twitter && (
                        <a href={coin.twitter} target="_blank" rel="noreferrer" className="text-vault hover:underline">X ↗</a>
                      )}
                      {coin.telegram && (
                        <a href={coin.telegram} target="_blank" rel="noreferrer" className="text-vault hover:underline">telegram ↗</a>
                      )}
                      {coin.discord && (
                        <a href={coin.discord} target="_blank" rel="noreferrer" className="text-vault hover:underline">discord ↗</a>
                      )}
                      {official?.github && (
                        <a href={official.github} target="_blank" rel="noreferrer" className="text-vault hover:underline">source ↗</a>
                      )}
                      {coin.asset && (
                        <a
                          href={explorerAddressUrl(coin.asset)}
                          target="_blank"
                          rel="noreferrer"
                          title={`Asset ${coin.asset}`}
                          className="text-muted-foreground hover:text-vault"
                        >
                          asset ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4">
                {/* era switch — a migrated coin has TWO lives: the
                    launchpad curve (frozen full history, marked at the
                    migration) and the DEX pool (live) */}
                {coin.migratedTopo > 0 && (curveReady || poolReady) && (
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex" role="group" aria-label="Chart era">
                      {([['curve', 'launchpad'], ['pool', 'dex']] as const).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setEraPref(k)}
                          disabled={k === 'curve' && !curveReady}
                          aria-pressed={era === k}
                          className={cn(
                            'border px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.16em] transition-colors',
                            k === 'curve' ? 'border-r-0' : '',
                            era === k
                              ? k === 'curve'
                                ? 'border-vault/60 bg-vault/12 text-vault'
                                : 'border-xusd/60 bg-xusd/12 text-xusd'
                              : 'border-border bg-background/60 text-muted-foreground hover:text-foreground',
                            k === 'curve' && !curveReady ? 'cursor-wait opacity-60' : '',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
                      {era === 'curve'
                        ? <>curve era · frozen at migration — <span className="text-xusd">topo {coin.migratedTopo.toLocaleString('en-US')}</span></>
                        : <>dex era · live pool since <span className="text-xusd">topo {coin.migratedTopo.toLocaleString('en-US')}</span></>}
                    </div>
                  </div>
                )}
                {chartReady ? (
                  <PriceChart
                    data={history}
                    ohlc={series?.ohlc}
                    histStart={series?.histStart ?? 0}
                    height={360}
                    defaultMode="candles"
                    accent={era === 'pool' ? 'teal' : 'gold'}
                    pointSeconds={series?.pointSeconds ?? 30}
                    endMs={curveEndMs}
                    mark={markPoint != null ? {
                      point: markPoint,
                      label: 'MIGRATION · DEX',
                      onClick: poolReady ? () => setEraPref('pool') : undefined,
                    } : undefined}
                  />
                ) : (
                  <ChartLoadingPanel coin={coin} era={era} />
                )}
              </div>

              {/* graduation card — the dual demand proof (curve era) */}
              {coin.curve && coin.status !== 'migrated' && (
                <div className="mt-4 border border-xusd/25 bg-xusd/5 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <span className="text-muted-foreground">
                      graduation — <span className="text-foreground">two conditions</span>, both checked after every buy
                    </span>
                    {coin.status === 'graduated' || (coin.graduation?.depthMet && coin.graduation?.continuityMet) ? (
                      <span className="font-bold uppercase tracking-[0.14em] text-emerald-400">done — migrate when ready</span>
                    ) : coin.graduation ? (
                      <span className="font-semibold tabular-nums text-xusd">
                        ≈ {fmtXel(coin.graduation.needGross)} XEL of buys to auto-graduate
                      </span>
                    ) : null}
                  </div>

                  {/* condition 1 — depth */}
                  <div className="mt-3">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={cn(coin.graduation?.depthMet ? 'text-emerald-400' : 'text-foreground')}>
                        {coin.graduation?.depthMet ? '✓' : '…'} 1 · real depth
                        <span className="text-muted-foreground"> {fmtXel(coin.curve.reserves)} / {fmtXel(coin.curve.gradDepth)} XEL</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">{((coin.graduation?.depthProgress ?? coin.progress) * 100).toFixed(1)}%</span>
                    </div>
                    <Bar value={coin.graduation?.depthProgress ?? coin.progress} className="mt-1.5" barClassName="bg-xusd" />
                  </div>

                  {/* condition 2 — price continuity */}
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className={cn(coin.graduation?.continuityMet ? 'text-emerald-400' : 'text-foreground')}>
                        {coin.graduation?.continuityMet ? '✓' : '…'} 2 · price continuity
                        <span className="text-muted-foreground">
                          {' '}real XEL share {(coin.graduation?.xShare ?? 0) * 100 >= 1 ? `${((coin.graduation?.xShare ?? 0) * 100).toFixed(1)}%` : '< 0.1%'}
                          {' '}vs token side {((coin.graduation?.yShare ?? 0) * 100).toFixed(1)}%
                        </span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">{((coin.graduation?.continuityProgress ?? 0) * 100).toFixed(1)}%</span>
                    </div>
                    <Bar value={coin.graduation?.continuityProgress ?? 0} className="mt-1.5" barClassName="bg-xusd" />
                  </div>

                  {/* the honest explainer */}
                  <p className="mt-3 font-mono text-[9.5px] leading-relaxed text-muted-foreground">
                    Condition 1 counts the real XEL inside the curve; condition 2 requires the XEL side to be
                    at least as &quot;real&quot; as the token side — the pool will open at or above the curve&apos;s
                    price, never below. Every buy helps <span className="text-foreground">twice</span> (adds real
                    XEL, takes tokens out), which is why{' '}
                    {coin.graduation && coin.graduation.needGross > 0 ? (
                      <>the real need is ≈ <span className="text-foreground">{fmtXel(coin.graduation.needGross)} XEL</span> of buys
                        (depth would reach {fmtXel(coin.graduation.targetDepth)} XEL, not {fmtXel(coin.curve.gradDepth)})</>
                    ) : (
                      <>both conditions are already met</>
                    )}. Graduation fires <span className="text-foreground">automatically inside the buy</span> that
                    crosses them — no button, no permission. Sells push <span className="text-foreground">both</span> conditions
                    the wrong way. Once graduated, anyone can migrate the coin to a permanent LaunchDEX pool (permissionless, one transaction).
                  </p>
                </div>
              )}

              {/* stats row */}
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  ['VOLUME', `${fmtXel((era === 'pool' ? coin.pool?.volume : coin.curve?.volume) ?? coin.pool?.volume ?? coin.curve?.volume ?? 0)} XEL`],
                  ['TRADES', String((era === 'pool' ? coin.pool?.trades : coin.curve?.trades) ?? coin.pool?.trades ?? coin.curve?.trades ?? 0)],
                  ['MARKET CAP', `${fmtXel(coin.marketCap)} XEL`],
                  [coin.status === 'migrated' ? 'POOL DEPTH' : 'CURVE INVENTORY',
                    coin.status === 'migrated'
                      ? fmtXel(coin.pool?.xel ?? 0)
                      : fmtXel(coin.curve?.inventory ?? 0)],
                ].map(([k, v]) => (
                  <div key={k} className="border border-border/70 bg-background/50 p-3">
                    <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{k}</div>
                    <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-foreground">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            <CoinScoreboard coin={coin} />
          </div>

          {/* Trade + actions */}
          <div className="min-w-0 space-y-4">
            {coin.status === 'migrated' && coin.pool ? (
              <CoinDexTerminal coin={coin} setView={setView} />
            ) : coin.curve && !coin.curve.frozen ? (
              <CoinTradePanel coin={coin} />
            ) : null}
            <CoinActions coin={coin} />
          </div>
        </div>
      </div>
    )
  }

  // ── GRID MODE: the board ──
  // official tokens are NOT community coins — they live on the project
  // side (the Launchpad flagship banner). This board shows the pure
  // community track only.
  const boardCoins = coins.filter((c) => !c.official && !isUnlistedTicker(c.ticker))
  const filtered = filter === 'all' ? boardCoins : boardCoins.filter((c) => c.status === filter)
  const liveCount = boardCoins.filter((c) => c.status === 'live').length
  const graduatedCount = boardCoins.filter((c) => c.status === 'graduated').length
  const migratedCount = boardCoins.filter((c) => c.status === 'migrated').length
  const totalVol = boardCoins.reduce((a, c) => a + (c.curve?.volume ?? c.pool?.volume ?? 0), 0)

  return (
    <div>
      {/* stats */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          { k: 'COINS LAUNCHED', v: String(boardCoins.length), sub: `${liveCount} live · ${graduatedCount} graduated · ${migratedCount} migrated` },
          { k: 'TRACK VOLUME', v: fmtXel(totalVol), sub: 'XEL · all community coins' },
          { k: 'LAUNCH COST', v: `≈ ${fmtXel(cParams.submissionFee + cParams.assetBudget)} XEL`, sub: 'one transaction, no vote' },
          { k: 'GRADUATION', v: `${fmtXel(cParams.graduationDepth)} XEL`, sub: 'real depth + price continuity' },
        ].map((s, i) => (
          <motion.div
            key={s.k}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.4 }}
            className="border border-border/70 bg-card/50 p-4"
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{s.k}</div>
            <div className="mt-2 font-display text-2xl font-semibold tabular-nums">{s.v}</div>
            <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground">{s.sub}</div>
          </motion.div>
        ))}
      </div>

      {/* honesty banner */}
      <div className="mt-5 border border-vlt/30 bg-vlt/[0.06] p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
        <span className="font-semibold uppercase tracking-[0.18em] text-vlt">The community track — the casino next to the serious shelf.</span>{' '}
        No vote, no validation, ~2 XEL per launch. What the contract GUARANTEES: fixed supply, no
        founder liquidity to pull, a protocol-locked pool seed, sells that can never be blocked,
        no honeypot surface. What it does NOT: tell you which coin is worth anything. DYOR.
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-base font-semibold tracking-tight">Community coins · mainnet</h2>
        <div className="flex items-center gap-1.5">
          {(['all', 'live', 'graduated', 'migrated'] as Filter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors',
                filter === f
                  ? 'border-vlt/60 bg-vlt/10 text-vlt'
                  : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <motion.div layout className="mt-4 grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((c, i) => (
              <CoinCard
                key={c.id}
                c={c}
                rank={i}
                params={cParams}
                onOpen={() => c.status === 'migrated' && c.pool ? setView('dex', c.official ? c.ticker : `coin-${c.id}`) : setView('community', c.id)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <div className="mt-8 border border-dashed border-border p-10 text-center">
          <div className="font-mono text-sm text-muted-foreground">
            {status !== 'live'
              ? 'connecting to the XELIS mainnet…'
              : boardCoins.length === 0
                ? 'No community coins yet — the factory is live, the board is empty.'
                : `no ${filter} coins right now`}
          </div>
          {status === 'live' && boardCoins.length === 0 && (
            <BracketButton variant="vlt" className="mt-6" onClick={() => setView('coin-launch')}>
              Launch the first coin · ≈ {fmtXel(cParams.submissionFee + cParams.assetBudget)} XEL
            </BracketButton>
          )}
        </div>
      )}
    </div>
  )
}
