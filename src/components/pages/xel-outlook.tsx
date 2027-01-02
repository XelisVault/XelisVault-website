'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Dices,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import type { XelMarketPayload } from '@/app/api/xel/market/route'

type ScenarioId = 'organic' | 'catalyst' | 'standard' | 'supercycle'
type ViewportWindow = '180D' | '1Y' | '2Y' | 'ALL'

interface ScenarioPreset {
  id: ScenarioId
  name: string
  short: string
  tagline: string
  accent: string
  vaultLockPct: number
  xusdSupplyM: number
  dailyVolM: number
  macroMult: number
}

const SCENARIOS: ScenarioPreset[] = [
  {
    id: 'organic',
    name: 'Organic Baseline',
    short: 'Baseline',
    tagline: 'Steady BlockDAG PoW cycles, pullbacks & gradual liquidity growth.',
    accent: '#9CB2C4',
    vaultLockPct: 12,
    xusdSupplyM: 12,
    dailyVolM: 2,
    macroMult: 0.85,
  },
  {
    id: 'catalyst',
    name: 'Summer 2027 Catalyst',
    short: 'Jun–Jul 2027',
    tagline: 'Core v20 launch breakout, profit-taking flushes & xUSD lockup flywheel.',
    accent: '#14E8B6',
    vaultLockPct: 26,
    xusdSupplyM: 75,
    dailyVolM: 14,
    macroMult: 1.2,
  },
  {
    id: 'standard',
    name: 'Privacy DeFi Standard',
    short: 'DeFi Standard',
    tagline: 'Multi-wave expansion with deep -35% resets as XELIS leads private DeFi.',
    accent: '#6CE8EC',
    vaultLockPct: 42,
    xusdSupplyM: 280,
    dailyVolM: 48,
    macroMult: 1.6,
  },
  {
    id: 'supercycle',
    name: '18.4M Supply Shock',
    short: 'Supply Shock',
    tagline: 'Violent liquidity squeezes & whale take-profit sweeps on the 18.4M cap.',
    accent: '#D9BF88',
    vaultLockPct: 58,
    xusdSupplyM: 850,
    dailyVolM: 130,
    macroMult: 2.1,
  },
]

interface DailyCandle {
  t: number
  dateStr: string
  year: number
  month: number
  open: number
  high: number
  low: number
  close: number
  volumeUsd: number
  ema50: number
  isFuture: boolean
  circulating: number
  lockedXel: number
  marketCap: number
  regime: 'history' | 'accumulation' | 'breakout' | 'profit-taking' | 'consolidation' | 'super-wave'
  event?: {
    id: string
    tag: string
    title: string
    detail: string
    tone: 'bull' | 'flush' | 'neutral'
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY_MS = 24 * 60 * 60 * 1000

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gaussian(rand: () => number): number {
  const u1 = Math.max(1e-7, rand())
  const u2 = rand()
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

function formatPrice(v: number): string {
  if (!Number.isFinite(v)) return '$—'
  if (v >= 1000) return `$${v.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
  if (v >= 100) return `$${v.toFixed(1)}`
  if (v >= 10) return `$${v.toFixed(2)}`
  if (v >= 1) return `$${v.toFixed(3)}`
  return `$${v.toFixed(4)}`
}

function formatCompactUsd(v: number): string {
  if (!Number.isFinite(v)) return '$—'
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`
  return `$${v.toFixed(0)}`
}

function formatSupply(v: number): string {
  if (v >= 1e6) return `${(v / 1e6).toFixed(2)}M XEL`
  return `${Math.round(v).toLocaleString('en-US')} XEL`
}

function formatDate(d: Date): string {
  return `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}, ${d.getUTCFullYear()}`
}

/**
 * Generates realistic 1D (daily) OHLC candlesticks combining:
 *  - Real historical XEL/USD daily closes converted to authentic daily OHLC + wicks + volume
 *  - Multi-year (1,460 daily candles, Jan 2027 → Dec 2030/2031) market microstructure simulation
 *    with genuine crypto behavior:
 *      * GARCH-like volatility clustering (quiet ranges explode into volatile impulse waves)
 *      * Overbought profit-taking flushes (-18% to -42% cascades when RSI/extension spikes!)
 *      * Multi-week bull flags, failed breakouts, support retests & mid-cycle bear traps (-40% to -52%)
 *      * Long liquidation wicks (lower wicks on panic flushes, upper rejection wicks at peaks)
 *      * Volume surges on both breakout green candles AND profit-taking red capitulation candles
 */
function buildDailyCandles(
  market: XelMarketPayload,
  params: {
    vaultLockPct: number
    xusdSupplyM: number
    dailyVolM: number
    macroMult: number
  },
  seedOffset: number,
): { candles: DailyCandle[]; splitIndex: number } {
  const rand = mulberry32(20270615 + seedOffset * 7919)
  const hist = market.history.length >= 10 ? market.history : [{ t: Date.now(), p: market.spotUsd }]
  const spot = Math.max(0.01, market.spotUsd || hist[hist.length - 1].p)
  const baseCirc = Math.max(1_000_000, market.circulatingSupply || 3_650_000)
  const maxSupply = Math.max(baseCirc + 1_000_000, market.maxSupply || 18_400_000)
  const baseVol = Math.max(180_000, market.volume24hUsd ?? 550_000)

  const candles: DailyCandle[] = []
  let ema50 = hist[0].p

  // 1) Historical 1D candles synthesized faithfully from real daily closes
  for (let i = 0; i < hist.length; i++) {
    const pt = hist[i]
    const prevClose = i === 0 ? pt.p * (1 + (rand() - 0.5) * 0.03) : hist[i - 1].p
    const open = prevClose
    const close = pt.p
    const bodyMax = Math.max(open, close)
    const bodyMin = Math.min(open, close)
    const dayMove = Math.abs(close - open) / Math.max(0.0001, open)
    const wickScale = Math.max(0.014, dayMove * 0.65 + 0.012)
    const high = bodyMax * (1 + rand() * wickScale * 1.45)
    const low = Math.max(0.005, bodyMin * (1 - rand() * wickScale * 1.35))

    const d = new Date(pt.t)
    const circEst = Math.max(1_800_000, baseCirc - (hist.length - 1 - i) * 3_100)
    ema50 = i === 0 ? close : ema50 + (2 / 51) * (close - ema50)

    const volSpike = 0.65 + Math.min(4.2, dayMove * 28) + rand() * 0.55
    candles.push({
      t: pt.t,
      dateStr: formatDate(d),
      year: d.getUTCFullYear(),
      month: d.getUTCMonth(),
      open,
      high,
      low,
      close,
      volumeUsd: baseVol * volSpike,
      ema50,
      isFuture: false,
      circulating: circEst,
      lockedXel: circEst * 0.02,
      marketCap: close * circEst,
      regime: 'history',
    })
  }

  const splitIndex = candles.length - 1
  const lastHistTime = hist[hist.length - 1].t

  // 2) Calibrate realistic 4-year macro fundamental fair-value anchor (1,460 daily candles)
  const horizonDays = 1460 // 4 full years (2027, 2028, 2029, 2030)
  const targetLock = Math.min(0.66, Math.max(0.05, params.vaultLockPct / 100))
  const targetXusdUsd = params.xusdSupplyM * 1_000_000
  const targetDailyVolUsd = params.dailyVolM * 1_000_000

  const finalCirc = baseCirc + (maxSupply - baseCirc) * (1 - Math.exp(-0.55 * 1.2))
  const finalLiquid = Math.max(finalCirc * 0.25, finalCirc * (1 - targetLock))
  const finalScarcity = Math.pow(finalCirc / finalLiquid, 0.78)
  const horizonNetworkVal =
    (spot * baseCirc * 4.2 + targetXusdUsd * 2.0 + targetDailyVolUsd * 365 * 0.014) *
    Math.pow(params.macroMult, 1.15)
  const horizonFairPrice = Math.max(spot * 2.2, (horizonNetworkVal / finalCirc) * finalScarcity)
  const logSpan = Math.log(horizonFairPrice / spot)

  // Piecewise fundamental valuation curve in log-space (with realistic macro cycles!)
  // Notice: macro fair value itself includes a genuine post-euphoria cool-off in late 2028–mid 2029
  // before the 18.4M hard-cap supply squeeze in 2030!
  const macroAnchorLog = (day: number): number => {
    const f = day / horizonDays
    // Quiet pre-launch drift (Q1–Q2 2027, days 0..175)
    const preLaunch = 0.09 * Math.min(1, day / 175)
    // Wave 1: June–July 2027 Core v20 Mainnet Ignition (days 175..430)
    const wave1 = 0.44 / (1 + Math.exp(-(day - 235) / 38))
    // Mid-cycle macro drawdown / hangover (days 440..780): pulls back meaningfully!
    const midCycleReset = -0.17 * Math.exp(-Math.pow((day - 640) / 145, 2))
    // Wave 2: Institutional privacy DeFi & 18.4M hard-cap scarcity squeeze (days 760..1360)
    const wave2 = 0.52 / (1 + Math.exp(-(day - 960) / 115))
    // Late profit-taking plateau (days 1360..1460)
    const lateCool = -0.045 * Math.max(0, (day - 1340) / 120)

    const raw = preLaunch + wave1 + midCycleReset + wave2 + lateCool
    const raw0 = 0.44 / (1 + Math.exp(235 / 38)) + 0.52 / (1 + Math.exp(960 / 115))
    const rawEnd = 0.09 + 0.44 + 0.52 - 0.045
    const norm = Math.max(-0.08, (raw - raw0) / (rawEnd - raw0))
    return Math.log(spot) + logSpan * norm * (0.92 + 0.08 * f)
  }

  // Microstructure state variables (real trader psychology!)
  let logPrice = Math.log(spot)
  let prevClose = spot
  let sigma = 0.038 // daily volatility (GARCH-clustered)
  let momentum = 0 // short-term trend impulse
  let flushDaysLeft = 0 // active profit-taking cascade countdown
  let flushIntensity = 0
  let consolidationDaysLeft = 0
  let recentPeak = spot
  let rollingEma20 = spot

  for (let day = 1; day <= horizonDays; day++) {
    const t = lastHistTime + day * DAY_MS
    const d = new Date(t)
    const yr = d.getUTCFullYear()
    const mo = d.getUTCMonth()
    const frac = day / horizonDays

    const circulating = baseCirc + (maxSupply - baseCirc) * (1 - Math.exp(-0.55 * frac * 1.2))
    const adoptProgress = Math.min(1, Math.max(0, (logPrice - Math.log(spot)) / Math.max(0.5, logSpan)))
    const lockRatio = 0.02 + (targetLock - 0.02) * Math.min(1, Math.max(0.05, frac * 0.7 + adoptProgress * 0.3))
    const lockedXel = circulating * lockRatio

    const anchorLog = macroAnchorLog(day)
    const deviation = logPrice - anchorLog // > 0 means overextended above fair value!
    const extensionVsEma20 = prevClose / Math.max(0.001, rollingEma20)

    // Determine daily regime & realistic profit-taking triggers
    let regime: DailyCandle['regime'] = 'consolidation'
    let dailyDrift = (anchorLog - logPrice) * 0.024 // gentle mean reversion toward evolving anchor
    let event: DailyCandle['event']

    // Milestone events & catalysts
    if (day === 78) {
      event = {
        id: 'v20-testnet',
        tag: 'Q1 2027',
        title: 'XELIS 1.26 & LaunchDEX v2',
        detail: 'Core v20 testnet & LaunchDEX v2 security hardening live.',
        tone: 'neutral',
      }
      momentum += 0.015
    } else if (day === 182) {
      // June–July 2027 Core v20 Mainnet Launch!
      event = {
        id: 'core-ignition',
        tag: 'Jun–Jul 2027',
        title: 'Core v20 Mainnet Ignition',
        detail: 'xUSD, VLT, StakedOracle v3.1 & VaultChat launch — breakout wave starts.',
        tone: 'bull',
      }
      momentum += 0.032
      sigma = Math.max(sigma, 0.068)
    } else if (day === 248) {
      // Realistic post-launch profit-taking flush!
      event = {
        id: 'post-launch-flush',
        tag: 'Profit-Taking',
        title: 'Early Holders Take Profits',
        detail: 'Sharp -30% shakeout after initial euphoria before xUSD TVL resumes climbing.',
        tone: 'flush',
      }
      flushDaysLeft = 9
      flushIntensity = 0.052
    } else if (day === 465) {
      event = {
        id: 'xusd-flywheel',
        tag: '2028 Peak',
        title: 'xUSD Vault Lockup Surge',
        detail: 'Heavy XEL collateral locked in VaultEngine; followed by mid-cycle reset.',
        tone: 'bull',
      }
      flushDaysLeft = 14
      flushIntensity = 0.038
    } else if (day === 650) {
      event = {
        id: 'mid-cycle-bottom',
        tag: 'Mid-Cycle Reset',
        title: 'Capitulation & Accumulation',
        detail: 'Multi-month -45% macro shakeout clears leverage; long-term lockers accumulate.',
        tone: 'flush',
      }
      consolidationDaysLeft = 22
    } else if (day === 965) {
      event = {
        id: 'privacy-breakout',
        tag: '2029 Breakout',
        title: 'Confidential DeFi Standard',
        detail: 'DAO autonomy + institutional privacy demand break prior cycle highs.',
        tone: 'bull',
      }
      momentum += 0.028
      sigma = Math.max(sigma, 0.062)
    } else if (day === 1310) {
      event = {
        id: 'supply-squeeze',
        tag: '18.4M Squeeze',
        title: 'Hard-Cap Float Compression',
        detail: 'Thin orderbooks against 18.4M cap trigger rapid expansion & sharp profit sweeps.',
        tone: 'bull',
      }
    }

    // Endogenous trader profit-taking: whenever price surges +38% above 20d EMA or
    // overshoots macro anchor, whales start dumping into retail bids!
    if (flushDaysLeft === 0 && (extensionVsEma20 > 1.36 || deviation > 0.42)) {
      if (rand() < 0.24) {
        flushDaysLeft = 4 + Math.floor(rand() * 8) // 4 to 11 days of real selling pressure
        flushIntensity = 0.032 + rand() * 0.036
      }
    }

    // Spontaneous healthy pullbacks & sideways chops (real markets breathe!)
    if (flushDaysLeft === 0 && consolidationDaysLeft === 0 && rand() < 0.016) {
      consolidationDaysLeft = 10 + Math.floor(rand() * 18)
    }

    // Spontaneous breakout bursts when coiled in low volatility near support
    if (flushDaysLeft === 0 && deviation < -0.22 && rand() < 0.055) {
      momentum += 0.018 + rand() * 0.024
      sigma = Math.min(0.095, sigma + 0.016)
    }

    // Apply regime dynamics
    let ret: number
    const z = gaussian(rand)

    if (flushDaysLeft > 0) {
      regime = 'profit-taking'
      flushDaysLeft--
      // Violent red candles punctuated by dead-cat bounce green candles!
      const isDeadCatBounce = rand() < 0.24
      const shock = isDeadCatBounce
        ? Math.abs(z) * sigma * 0.95
        : -flushIntensity * (0.65 + rand() * 0.95) - Math.abs(z) * sigma * 0.55
      ret = shock
      momentum *= 0.4
      sigma = Math.min(0.115, sigma * 0.86 + Math.abs(ret) * 0.35)
    } else if (consolidationDaysLeft > 0) {
      regime = 'consolidation'
      consolidationDaysLeft--
      sigma = Math.max(0.021, sigma * 0.94 + 0.024 * 0.06)
      ret = dailyDrift * 0.35 + z * sigma * 0.72
      momentum *= 0.78
    } else {
      // Normal / trending / breakout regime with fat-tail occasional wicks
      const isBreakout = momentum > 0.012 || (day > 175 && day < 250) || (day > 930 && day < 1050)
      regime = day < 175 ? 'accumulation' : isBreakout ? 'breakout' : day > 1180 ? 'super-wave' : 'consolidation'

      // Occasional sudden liquidation candle (-9% to -16% in a single day) even inside bull trends!
      const suddenFlush = rand() < 0.022 ? -(0.075 + rand() * 0.09) : 0
      // Occasional short-squeeze green impulse (+9% to +18%)
      const suddenPump = suddenFlush === 0 && rand() < 0.026 ? 0.07 + rand() * 0.1 : 0

      ret = dailyDrift + momentum + z * sigma + suddenFlush + suddenPump
      momentum = momentum * 0.84 + ret * 0.09
      // GARCH(1,1)-style volatility clustering
      sigma = Math.min(
        0.105,
        Math.max(0.022, Math.sqrt(0.00018 + 0.84 * sigma * sigma + 0.14 * ret * ret)),
      )
    }

    // Clamp extreme single-day moves to realistic crypto daily limits (-24% to +34%)
    ret = Math.max(-0.26, Math.min(0.34, ret))

    const open = prevClose
    logPrice = Math.max(Math.log(spot * 0.42), logPrice + ret)
    const close = Math.exp(logPrice)
    recentPeak = Math.max(recentPeak, close)

    // Realistic daily High / Low wicks!
    // - Big red profit-taking candles often print long LOWER buy-the-dip wicks
    // - Extended green breakout candles often print upper rejection wicks where sellers stepped in
    const bodyHigh = Math.max(open, close)
    const bodyLow = Math.min(open, close)
    const bodyPct = Math.abs(close - open) / Math.max(0.0001, open)
    const isBull = close >= open

    const upperWickPct =
      (isBull && extensionVsEma20 > 1.2 ? 0.022 : 0.009) +
      Math.abs(gaussian(rand)) * sigma * (isBull ? 0.72 : 0.52)
    const lowerWickPct =
      (!isBull && regime === 'profit-taking' ? 0.026 : 0.009) +
      Math.abs(gaussian(rand)) * sigma * (!isBull ? 0.85 : 0.55)

    const high = bodyHigh * (1 + Math.min(0.18, upperWickPct))
    const low = Math.max(spot * 0.35, bodyLow * (1 - Math.min(0.18, lowerWickPct)))

    ema50 = ema50 + (2 / 51) * (close - ema50)
    rollingEma20 = rollingEma20 + (2 / 21) * (close - rollingEma20)

    // Realistic daily trading volume: spikes massively on breakouts AND profit-taking red dumps!
    const structuralVol =
      baseVol + (targetDailyVolUsd - baseVol) * Math.pow(Math.min(1, frac * 0.65 + adoptProgress * 0.35), 1.35)
    const activityMult =
      0.55 +
      Math.min(5.0, bodyPct * 34) +
      (regime === 'profit-taking' ? 1.45 : 0) +
      (regime === 'breakout' ? 1.25 : 0) +
      rand() * 0.65

    candles.push({
      t,
      dateStr: formatDate(d),
      year: yr,
      month: mo,
      open,
      high,
      low,
      close,
      volumeUsd: structuralVol * activityMult,
      ema50,
      isFuture: true,
      circulating,
      lockedXel,
      marketCap: close * circulating,
      regime,
      event,
    })

    prevClose = close
  }

  return { candles, splitIndex }
}

const DEFAULT_MARKET: XelMarketPayload = {
  source: 'Loading XELIS telemetry…',
  live: false,
  spotUsd: 0.12,
  change24h: 2.4,
  volume24hUsd: 420_000,
  marketCapUsd: 0.12 * 3_650_000,
  circulatingSupply: 3_650_000,
  maxSupply: 18_400_000,
  topoheight: null,
  history: Array.from({ length: 120 }, (_, i) => ({
    t: Date.now() - (119 - i) * DAY_MS,
    p: Number((0.12 * (1.25 - i * 0.002 + 0.15 * Math.sin(i * 0.12))).toFixed(5)),
  })),
  updatedAt: Date.now(),
}

const REGIME_LABELS: Record<DailyCandle['regime'], { label: string; color: string }> = {
  history: { label: 'Verified Spot History', color: '#E8EEF3' },
  accumulation: { label: 'Pre-Launch Accumulation', color: '#9CB2C4' },
  breakout: { label: 'Adoption Breakout', color: '#14E8B6' },
  'profit-taking': { label: 'Profit-Taking Flush', color: '#F05D5E' },
  consolidation: { label: 'Range Consolidation', color: '#6CE8EC' },
  'super-wave': { label: '18.4M Supply Squeeze', color: '#D9BF88' },
}

export function XelOutlookPage() {
  const [market, setMarket] = useState<XelMarketPayload>(DEFAULT_MARKET)
  const [scenarioId, setScenarioId] = useState<ScenarioId>('catalyst')
  const [vaultLockPct, setVaultLockPct] = useState(SCENARIOS[1].vaultLockPct)
  const [xusdSupplyM, setXusdSupplyM] = useState(SCENARIOS[1].xusdSupplyM)
  const [dailyVolM, setDailyVolM] = useState(SCENARIOS[1].dailyVolM)
  const [macroMult, setMacroMult] = useState(SCENARIOS[1].macroMult)
  const [seedOffset, setSeedOffset] = useState(0)

  const [logScale, setLogScale] = useState(true)
  const [windowMode, setWindowMode] = useState<ViewportWindow>('ALL')
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<1 | 2 | 4>(2)
  const [visibleCount, setVisibleCount] = useState<number>(2000)
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)
  const [tableOpen, setTableOpen] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastFrameRef = useRef<number>(0)
  const didAutoStartRef = useRef(false)

  const activeScenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[1]

  useEffect(() => {
    let alive = true
    fetch('/api/xel/market')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: XelMarketPayload | null) => {
        if (!alive || !data) return
        setMarket(data)
      })
      .catch(() => {
        /* keep fallback */
      })
    return () => {
      alive = false
    }
  }, [])

  const { candles, splitIndex } = useMemo(
    () =>
      buildDailyCandles(
        market,
        { vaultLockPct, xusdSupplyM, dailyVolM, macroMult },
        seedOffset,
      ),
    [market, vaultLockPct, xusdSupplyM, dailyVolM, macroMult, seedOffset],
  )

  // Start cinematic daily candle playback once on mount (unless reduced motion)
  useEffect(() => {
    if (didAutoStartRef.current || candles.length < 20) return
    didAutoStartRef.current = true
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setVisibleCount(candles.length)
      setPlaying(false)
    } else {
      setVisibleCount(Math.min(candles.length, splitIndex + 12))
      setPlaying(true)
    }
  }, [candles.length, splitIndex])

  const selectScenario = useCallback(
    (sc: ScenarioPreset) => {
      setScenarioId(sc.id)
      setVaultLockPct(sc.vaultLockPct)
      setXusdSupplyM(sc.xusdSupplyM)
      setDailyVolM(sc.dailyVolM)
      setMacroMult(sc.macroMult)
      setHoverIdx(null)
      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reduced) {
        setVisibleCount(Math.min(candles.length, splitIndex + 5))
        setPlaying(true)
      } else {
        setVisibleCount(candles.length)
      }
    },
    [candles.length, splitIndex],
  )

  const replayFromToday = useCallback(() => {
    setHoverIdx(null)
    setVisibleCount(Math.min(candles.length, splitIndex + 1))
    setPlaying(true)
  }, [candles.length, splitIndex])

  // Keyboard shortcut: Space toggles playback
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement) &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault()
        setPlaying((p) => {
          if (!p && visibleCount >= candles.length) {
            setVisibleCount(splitIndex + 1)
          }
          return !p
        })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visibleCount, candles.length, splitIndex])

  // Smooth daily candle-by-candle playback engine
  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = 0
      return
    }
    let alive = true
    const tick = (now: number) => {
      if (!alive) return
      if (!lastFrameRef.current) lastFrameRef.current = now
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000)
      lastFrameRef.current = now

      // Advance ~75 daily candles/sec at 1x, 150 at 2x, 300 at 4x
      const step = Math.max(1, Math.round(dt * 85 * speed))
      setVisibleCount((prev) => {
        const next = prev + step
        if (next >= candles.length) {
          setPlaying(false)
          return candles.length
        }
        return next
      })

      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
    return () => {
      alive = false
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [playing, speed, candles.length])

  const clampedVisible = Math.min(candles.length, Math.max(2, visibleCount))

  // Compute slice of candles currently framed by the viewport window (180D, 1Y, 2Y, ALL)
  const { startIdx, endIdx } = useMemo(() => {
    const end = clampedVisible - 1
    if (windowMode === 'ALL') return { startIdx: 0, endIdx: end }
    const span = windowMode === '180D' ? 180 : windowMode === '1Y' ? 365 : 730
    return { startIdx: Math.max(0, end - span), endIdx: end }
  }, [clampedVisible, windowMode])

  const headCandle = candles[endIdx] ?? candles[candles.length - 1]
  const inspectedCandle =
    hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : headCandle
  const finalCandle = candles[candles.length - 1]
  const dayChangePct =
    inspectedCandle.open > 0
      ? ((inspectedCandle.close - inspectedCandle.open) / inspectedCandle.open) * 100
      : 0
  const multipleVsSpot = inspectedCandle.close / Math.max(0.005, market.spotUsd)
  const liquidFloat = Math.max(0, inspectedCandle.circulating - inspectedCandle.lockedXel)
  const regimeInfo = REGIME_LABELS[inspectedCandle.regime]

  // Compute max drawdown from running ATH in the simulated future (to prove realistic pullbacks!)
  const maxDrawdownPct = useMemo(() => {
    let ath = market.spotUsd
    let worst = 0
    for (let i = splitIndex + 1; i <= endIdx; i++) {
      const c = candles[i]
      if (!c) continue
      if (c.high > ath) ath = c.high
      const dd = (c.low - ath) / ath
      if (dd < worst) worst = dd
    }
    return worst * 100
  }, [candles, splitIndex, endIdx, market.spotUsd])

  const eventCandles = useMemo(
    () =>
      candles
        .map((c, idx) => ({ candle: c, idx }))
        .filter((x) => Boolean(x.candle.event)),
    [candles],
  )

  // Accessible numerical summary table across all 4 scenarios
  const scenarioTableRows = useMemo(() => {
    const years = [2027, 2028, 2029, 2030]
    return SCENARIOS.map((sc) => {
      const { candles: scCandles } = buildDailyCandles(
        market,
        {
          vaultLockPct: sc.vaultLockPct,
          xusdSupplyM: sc.xusdSupplyM,
          dailyVolM: sc.dailyVolM,
          macroMult: sc.macroMult,
        },
        seedOffset,
      )
      const byYear = years.map((yr) => {
        const match = [...scCandles].reverse().find((c) => c.year === yr)
        return match ?? scCandles[scCandles.length - 1]
      })
      return { scenario: sc, byYear }
    })
  }, [market, seedOffset])

  // High-DPI TradingView-grade Daily Candlestick + Volume + EMA-50 Renderer
  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = containerRef.current
    if (!canvas || !wrap || endIdx <= startIdx) return

    const draw = () => {
      const rect = wrap.getBoundingClientRect()
      const w = Math.max(320, Math.floor(rect.width))
      const h = Math.max(360, Math.floor(rect.height))
      const dpr = Math.min(2, window.devicePixelRatio || 1)

      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
      }

      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.save()
      ctx.scale(dpr, dpr)

      // Deep matte obsidian chart surface
      ctx.fillStyle = '#080B10'
      ctx.fillRect(0, 0, w, h)

      const padL = 14
      const padR = w < 540 ? 60 : 78
      const padT = 36
      const padB = 38
      const plotW = w - padL - padR
      const totalPlotH = h - padT - padB
      const priceH = totalPlotH * 0.78
      const volTop = padT + priceH + 10
      const volH = totalPlotH - priceH - 10

      const sliceLen = Math.max(1, endIdx - startIdx + 1)
      // Reserve small breathing space on the right like real trading terminals
      const rightPadSlots = Math.max(3, Math.round(sliceLen * 0.03))
      const totalSlots = sliceLen + rightPadSlots
      const slotW = plotW / totalSlots
      const bodyW = Math.max(1.2, Math.min(9, slotW * 0.68))

      // Price & Volume domains strictly for currently visible candles (dynamic auto-scaling!)
      let minP = Infinity
      let maxP = 0
      let maxVol = 1
      for (let i = startIdx; i <= endIdx; i++) {
        const c = candles[i]
        if (c.low < minP) minP = c.low
        if (c.high > maxP) maxP = c.high
        if (c.volumeUsd > maxVol) maxVol = c.volumeUsd
      }
      minP = Math.max(0.005, minP * 0.88)
      maxP = Math.max(minP * 1.2, maxP * 1.1)

      const xOf = (idx: number) => padL + (idx - startIdx + 0.5) * slotW
      const yOf = (price: number) => {
        const clamped = Math.max(minP, Math.min(maxP, price))
        const frac = logScale
          ? (Math.log(clamped) - Math.log(minP)) / (Math.log(maxP) - Math.log(minP))
          : (clamped - minP) / (maxP - minP)
        return padT + priceH - frac * priceH
      }

      // Horizontal price grid + right-side TradingView-style price axis
      const ticks = 6
      ctx.font = '11px "JetBrains Mono", ui-monospace, monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      for (let i = 0; i <= ticks; i++) {
        const frac = i / ticks
        const val = logScale
          ? Math.exp(Math.log(minP) + frac * (Math.log(maxP) - Math.log(minP)))
          : minP + frac * (maxP - minP)
        const y = padT + priceH - frac * priceH

        ctx.strokeStyle = 'rgba(241, 244, 247, 0.055)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(padL, y)
        ctx.lineTo(w - padR, y)
        ctx.stroke()

        ctx.fillStyle = 'rgba(166, 177, 189, 0.82)'
        ctx.fillText(formatPrice(val), w - padR + 8, y)
      }

      // Subtle separator between price pane & volume histogram pane
      ctx.strokeStyle = 'rgba(241, 244, 247, 0.09)'
      ctx.beginPath()
      ctx.moveTo(padL, volTop - 4)
      ctx.lineTo(w - padR, volTop - 4)
      ctx.stroke()

      // Bottom time axis labels (adaptive spacing)
      const labelEvery = Math.max(20, Math.floor(sliceLen / (w < 600 ? 4 : 8)))
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillStyle = 'rgba(166, 177, 189, 0.72)'
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
      for (let i = startIdx; i <= endIdx; i += labelEvery) {
        const c = candles[i]
        const x = xOf(i)
        ctx.strokeStyle = 'rgba(241, 244, 247, 0.04)'
        ctx.beginPath()
        ctx.moveTo(x, padT)
        ctx.lineTo(x, padT + totalPlotH)
        ctx.stroke()
        ctx.fillText(`${MONTHS[c.month]} '${String(c.year).slice(-2)}`, x, padT + totalPlotH + 10)
      }

      // "TODAY · SPOT" Meridian vertical divider
      if (splitIndex >= startIdx && splitIndex <= endIdx) {
        const todayX = xOf(splitIndex)
        ctx.save()
        ctx.setLineDash([4, 4])
        ctx.strokeStyle = 'rgba(241, 244, 247, 0.36)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(todayX, padT - 4)
        ctx.lineTo(todayX, padT + totalPlotH)
        ctx.stroke()
        ctx.restore()

        ctx.fillStyle = '#F1F4F7'
        ctx.font = '10px "JetBrains Mono", ui-monospace, monospace'
        ctx.textAlign = 'center'
        ctx.fillText('TODAY · 1D SPOT', todayX, padT - 18)
      }

      // 1) Draw Daily Volume Bars (bottom pane)
      for (let i = startIdx; i <= endIdx; i++) {
        const c = candles[i]
        const x = xOf(i)
        const isBull = c.close >= c.open
        const vh = Math.max(1.5, (c.volumeUsd / maxVol) * (volH - 4))
        const vy = volTop + volH - vh
        if (!c.isFuture) {
          ctx.fillStyle = isBull ? 'rgba(232, 238, 243, 0.25)' : 'rgba(240, 93, 94, 0.28)'
        } else {
          ctx.fillStyle = isBull ? 'rgba(20, 232, 182, 0.30)' : 'rgba(240, 93, 94, 0.36)'
        }
        ctx.fillRect(x - bodyW / 2, vy, bodyW, vh)
      }

      // 2) Draw Daily OHLC Candlesticks (1 candle = 1 day!)
      for (let i = startIdx; i <= endIdx; i++) {
        const c = candles[i]
        const x = xOf(i)
        const yO = yOf(c.open)
        const yC = yOf(c.close)
        const yH = yOf(c.high)
        const yL = yOf(c.low)
        const isBull = c.close >= c.open

        const bullColor = c.isFuture ? '#14E8B6' : '#C9D6E2'
        const bearColor = c.isFuture ? '#F05D5E' : '#C75860'
        const wickColor = isBull
          ? c.isFuture
            ? 'rgba(20, 232, 182, 0.85)'
            : 'rgba(201, 214, 226, 0.72)'
          : c.isFuture
            ? 'rgba(240, 93, 94, 0.88)'
            : 'rgba(199, 88, 96, 0.75)'

        // High–Low wick
        ctx.strokeStyle = wickColor
        ctx.lineWidth = Math.max(1, Math.min(1.4, bodyW * 0.22))
        ctx.beginPath()
        ctx.moveTo(x, yH)
        ctx.lineTo(x, yL)
        ctx.stroke()

        // Open–Close body
        const top = Math.min(yO, yC)
        const bodyHeight = Math.max(1.2, Math.abs(yC - yO))
        ctx.fillStyle = isBull ? bullColor : bearColor
        ctx.fillRect(x - bodyW / 2, top, bodyW, bodyHeight)
      }

      // 3) Smooth 50-Day Exponential Moving Average (EMA-50)
      ctx.beginPath()
      for (let i = startIdx; i <= endIdx; i++) {
        const x = xOf(i)
        const y = yOf(candles[i].ema50)
        if (i === startIdx) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = 'rgba(217, 191, 136, 0.72)'
      ctx.lineWidth = 1.45
      ctx.stroke()

      // 4) Milestone & Profit-Taking Event Markers directly on chart
      for (let i = startIdx; i <= endIdx; i++) {
        const c = candles[i]
        if (!c.event) continue
        const x = xOf(i)
        const isFlush = c.event.tone === 'flush'
        const markerY = isFlush ? yOf(c.high) - 12 : yOf(c.low) + 14
        const color = isFlush ? '#F05D5E' : c.event.tone === 'bull' ? activeScenario.accent : '#9CB2C4'

        // Subtle vertical event pin
        ctx.strokeStyle = isFlush ? 'rgba(240, 93, 94, 0.3)' : 'rgba(20, 232, 182, 0.26)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(x, isFlush ? yOf(c.high) - 3 : yOf(c.low) + 3)
        ctx.lineTo(x, markerY)
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(x, isFlush ? yOf(c.high) - 3 : yOf(c.low) + 3, 2.8, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()

        if (w >= 640 || c.event.id === 'core-ignition' || c.event.id === 'post-launch-flush') {
          ctx.font = '9.5px "JetBrains Mono", ui-monospace, monospace'
          ctx.textAlign = x > w - padR - 70 ? 'right' : x < padL + 55 ? 'left' : 'center'
          ctx.textBaseline = isFlush ? 'bottom' : 'top'
          ctx.fillStyle = color
          ctx.fillText(c.event.tag, x, isFlush ? Math.max(padT + 10, markerY - 2) : Math.min(padT + priceH - 12, markerY + 2))
        }
      }

      // 5) Live Price Tag on Right Axis for Current Head Candle
      const liveY = yOf(headCandle.close)
      const isHeadBull = headCandle.close >= headCandle.open
      const tagColor = isHeadBull ? '#14E8B6' : '#F05D5E'
      ctx.save()
      ctx.setLineDash([2, 3])
      ctx.strokeStyle = isHeadBull ? 'rgba(20, 232, 182, 0.45)' : 'rgba(240, 93, 94, 0.45)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(xOf(endIdx), liveY)
      ctx.lineTo(w - padR, liveY)
      ctx.stroke()
      ctx.restore()

      ctx.fillStyle = tagColor
      ctx.fillRect(w - padR + 2, liveY - 9, padR - 4, 18)
      ctx.fillStyle = '#06090D'
      ctx.font = 'bold 10.5px "JetBrains Mono", ui-monospace, monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(formatPrice(headCandle.close), w - padR + 6, liveY + 0.5)

      // 6) Interactive Crosshair when hovering any daily candle
      if (hoverIdx !== null && hoverIdx >= startIdx && hoverIdx <= endIdx) {
        const hc = candles[hoverIdx]
        const cx = xOf(hoverIdx)
        const cy = yOf(hc.close)

        ctx.save()
        ctx.setLineDash([3, 3])
        ctx.strokeStyle = 'rgba(241, 244, 247, 0.35)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cx, padT)
        ctx.lineTo(cx, padT + totalPlotH)
        ctx.moveTo(padL, cy)
        ctx.lineTo(w - padR, cy)
        ctx.stroke()
        ctx.restore()

        ctx.fillStyle = '#F1F4F7'
        ctx.fillRect(w - padR + 2, cy - 9, padR - 4, 18)
        ctx.fillStyle = '#06090D'
        ctx.font = 'bold 10px "JetBrains Mono", ui-monospace, monospace'
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(formatPrice(hc.close), w - padR + 6, cy + 0.5)
      }

      ctx.restore()
    }

    draw()
    const obs = new ResizeObserver(() => draw())
    obs.observe(wrap)
    return () => obs.disconnect()
  }, [candles, startIdx, endIdx, splitIndex, logScale, hoverIdx, activeScenario, headCandle])

  const handlePointer = useCallback(
    (clientX: number) => {
      const wrap = containerRef.current
      if (!wrap || endIdx <= startIdx) return
      const rect = wrap.getBoundingClientRect()
      const padL = 14
      const padR = rect.width < 540 ? 60 : 78
      const sliceLen = endIdx - startIdx + 1
      const totalSlots = sliceLen + Math.max(3, Math.round(sliceLen * 0.03))
      const slotW = (rect.width - padL - padR) / totalSlots
      const relIdx = Math.floor((clientX - rect.left - padL) / Math.max(0.5, slotW))
      const clamped = Math.max(startIdx, Math.min(endIdx, startIdx + relIdx))
      setHoverIdx(clamped)
    },
    [startIdx, endIdx],
  )

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <Nav />

      <main id="main-content" className="flex-1 pt-28 md:pt-32 pb-20 px-5 md:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Top breadcrumb + source status */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-border">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground hover:text-vault transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                Back to XELIS Vault
              </Link>
              <span className="text-foreground/20">/</span>
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-vault">
                λ XEL/USD · 1D Candle Simulator
              </span>
            </div>

            <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
              <span
                className={`inline-block h-1.5 w-1.5 rounded-full ${market.live ? 'bg-vault' : 'bg-vlt'}`}
                aria-hidden="true"
              />
              <span>{market.source}</span>
              {market.topoheight && (
                <>
                  <span className="text-foreground/20">·</span>
                  <span className="tabular-nums">#{market.topoheight.toLocaleString('en-US')}</span>
                </>
              )}
            </div>
          </div>

          {/* Title + Official Logos */}
          <div className="mt-7 grid lg:grid-cols-[1.2fr_0.8fr] gap-8 items-end">
            <div>
              <div className="flex items-center gap-3">
                <img
                  src="/images/xel-token-logo.png"
                  alt="Official XEL logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-full ring-1 ring-vault/40"
                />
                <img
                  src="/images/xelisvault-logo.png"
                  alt="Official XELIS Vault Φ logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-[3px] ring-1 ring-foreground/25 bg-black"
                />
                <img
                  src="/images/xusd-mark.png"
                  alt="Official xUSD logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 rounded-[3px] ring-1 ring-xusd/35 bg-[#040509] object-contain"
                />
              </div>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                XEL / USD Daily Market Model,
                <span className="block italic font-light text-vault">
                  volatility, profit-taking &amp; supply shock.
                </span>
              </h1>
            </div>

            <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
              Real daily XEL/USD history transitioning into a stochastic{' '}
              <strong className="text-foreground">1D OHLC candlestick simulation</strong> — with
              genuine breakout rallies, sharp profit-taking flushes (-25% to -45%), liquidation
              wicks, EMA-50 retests, and collateral lockup against the hard{' '}
              <strong className="text-foreground">18.4M XEL cap</strong>.
            </p>
          </div>

          {/* Live HUD Metrics */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-5 border border-border bg-card divide-y lg:divide-y-0 lg:divide-x divide-border">
            <div className="p-4 sm:p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Live XEL Spot
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-foreground tabular-nums">
                {formatPrice(market.spotUsd)}
              </div>
              <div
                className={`mt-1 font-mono text-xs tabular-nums ${
                  (market.change24h ?? 0) >= 0 ? 'text-vault' : 'text-destructive'
                }`}
              >
                {market.change24h != null
                  ? `${market.change24h >= 0 ? '+' : ''}${market.change24h.toFixed(2)}% (24h)`
                  : 'Spot reference'}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {inspectedCandle.isFuture ? `1D Sim · ${inspectedCandle.dateStr}` : `1D Hist · ${inspectedCandle.dateStr}`}
              </div>
              <div
                className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold tabular-nums"
                style={{ color: dayChangePct >= 0 ? '#14E8B6' : '#F05D5E' }}
              >
                {formatPrice(inspectedCandle.close)}
              </div>
              <div className="mt-1 font-mono text-xs tabular-nums flex items-center gap-2">
                <span className={dayChangePct >= 0 ? 'text-vault' : 'text-destructive'}>
                  {dayChangePct >= 0 ? '+' : ''}
                  {dayChangePct.toFixed(2)}% 1D
                </span>
                <span className="text-muted-foreground">
                  ({multipleVsSpot.toFixed(1)}×)
                </span>
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Implied Market Cap
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-foreground tabular-nums">
                {formatCompactUsd(inspectedCandle.marketCap)}
              </div>
              <div className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                24h Vol: {formatCompactUsd(inspectedCandle.volumeUsd)}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Liquid Float / Max DD
              </div>
              <div className="mt-1.5 font-display text-2xl sm:text-3xl font-semibold text-xusd tabular-nums">
                {formatSupply(liquidFloat)}
              </div>
              <div className="mt-1 font-mono text-xs text-destructive tabular-nums">
                Max pullback: {maxDrawdownPct.toFixed(1)}%
              </div>
            </div>

            <div className="p-4 sm:p-5 col-span-2 lg:col-span-1">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                Market Regime
              </div>
              <div
                className="mt-1.5 font-display text-xl sm:text-2xl font-semibold leading-tight"
                style={{ color: regimeInfo.color }}
              >
                {regimeInfo.label}
              </div>
              <div className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
                2030 Close: {formatPrice(finalCandle.close)}
              </div>
            </div>
          </div>

          {/* Scenario selector cards */}
          <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {SCENARIOS.map((sc) => {
              const selected = sc.id === scenarioId
              return (
                <button
                  key={sc.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectScenario(sc)}
                  className={`text-left border p-4 transition-colors ${
                    selected
                      ? 'bg-card border-foreground/50'
                      : 'bg-card/40 border-border hover:border-foreground/30'
                  }`}
                  style={selected ? { borderColor: sc.accent } : undefined}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-base font-semibold text-foreground">
                      {sc.name}
                    </span>
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: sc.accent }}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed">
                    {sc.tagline}
                  </p>
                </button>
              )
            })}
          </div>

          {/* Main TradingView-Style Daily Candlestick Stage */}
          <div className="mt-5 border border-border bg-[#080B10] shadow-maison-lg">
            {/* Transport & Chart Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-border bg-card/55">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!playing && visibleCount >= candles.length) {
                      replayFromToday()
                    } else {
                      setPlaying((p) => !p)
                    }
                  }}
                  className="btn-maison-primary inline-flex h-9 items-center gap-2 rounded-[2px] px-4 text-xs font-mono font-semibold uppercase tracking-[0.14em]"
                >
                  {playing ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      {visibleCount >= candles.length ? 'Replay 1D' : 'Play 1D'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={replayFromToday}
                  className="inline-flex h-9 w-9 items-center justify-center border border-border text-muted-foreground hover:text-foreground hover:border-foreground/35 transition-colors"
                  aria-label="Replay daily candles from Today"
                  title="Replay from Today"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                  className="inline-flex h-9 items-center px-3 border border-border font-mono text-xs text-muted-foreground hover:text-foreground transition-colors tabular-nums"
                  title="Playback speed"
                >
                  {speed}×
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSeedOffset((n) => n + 1)
                    setVisibleCount(Math.min(candles.length, splitIndex + 5))
                    setPlaying(true)
                  }}
                  className="inline-flex h-9 items-center gap-1.5 px-3 border border-border font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground hover:text-vault hover:border-vault/50 transition-colors"
                  title="Generate a fresh stochastic market path (new pullbacks & volatility sequence)"
                >
                  <Dices className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">New Path</span>
                </button>
              </div>

              {/* Viewport Zoom + Log/Linear Scale */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex border border-border" role="group" aria-label="Chart zoom window">
                  {(['180D', '1Y', '2Y', 'ALL'] as ViewportWindow[]).map((win) => (
                    <button
                      key={win}
                      type="button"
                      aria-pressed={windowMode === win}
                      onClick={() => setWindowMode(win)}
                      className={`px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider border-l first:border-l-0 border-border transition-colors ${
                        windowMode === win
                          ? 'bg-vault/15 text-vault'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {win}
                    </button>
                  ))}
                </div>

                <div className="inline-flex border border-border" role="group" aria-label="Price scale">
                  <button
                    type="button"
                    aria-pressed={logScale}
                    onClick={() => setLogScale(true)}
                    className={`px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                      logScale ? 'bg-vault/15 text-vault' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Log
                  </button>
                  <button
                    type="button"
                    aria-pressed={!logScale}
                    onClick={() => setLogScale(false)}
                    className={`px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider border-l border-border transition-colors ${
                      !logScale ? 'bg-vault/15 text-vault' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    Linear
                  </button>
                </div>
              </div>
            </div>

            {/* Live OHLC Ticker Ribbon (TradingView-style top-left legend) */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 border-b border-border/60 bg-[#0A0E14] font-mono text-[11px] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-semibold text-foreground">XEL / USD · 1D</span>
                <span className="text-muted-foreground">{inspectedCandle.dateStr}</span>
                <span>
                  <span className="text-muted-foreground">O </span>
                  <span className="text-foreground">{formatPrice(inspectedCandle.open)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">H </span>
                  <span className="text-vault">{formatPrice(inspectedCandle.high)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">L </span>
                  <span className="text-destructive">{formatPrice(inspectedCandle.low)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">C </span>
                  <span className={dayChangePct >= 0 ? 'text-vault' : 'text-destructive'}>
                    {formatPrice(inspectedCandle.close)}
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.12em]">
                <span className="inline-flex items-center gap-1.5 text-vlt">
                  <span className="w-3 h-0.5 bg-vlt" />
                  EMA 50
                </span>
                <span className="text-muted-foreground">
                  Vol {formatCompactUsd(inspectedCandle.volumeUsd)}
                </span>
              </div>
            </div>

            {/* Canvas Stage */}
            <div
              ref={containerRef}
              className="relative h-[400px] sm:h-[490px] w-full select-none cursor-crosshair"
              onMouseMove={(e) => handlePointer(e.clientX)}
              onMouseLeave={() => setHoverIdx(null)}
              onTouchMove={(e) => {
                if (e.touches[0]) handlePointer(e.touches[0].clientX)
              }}
              onTouchEnd={() => setHoverIdx(null)}
            >
              <canvas
                ref={canvasRef}
                className="block w-full h-full"
                role="img"
                aria-label={`Daily OHLC candlestick simulation for XEL/USD under ${activeScenario.name}, with pullbacks, volume histogram, and 50-day EMA`}
              />
            </div>

            {/* Timeline Scrubber & Catalyst / Flush Beacons */}
            <div className="border-t border-border px-4 sm:px-5 py-4 bg-card/45">
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground shrink-0">
                  Day {Math.max(0, clampedVisible - splitIndex)} / {candles.length - splitIndex}
                </span>
                <input
                  type="range"
                  aria-label="Scrub daily candle timeline"
                  min={Math.max(10, splitIndex)}
                  max={candles.length}
                  value={clampedVisible}
                  onChange={(e) => {
                    setPlaying(false)
                    setHoverIdx(null)
                    setVisibleCount(Number(e.target.value))
                  }}
                  className="w-full accent-[#14E8B6] cursor-pointer"
                />
                <span className="font-mono text-xs text-foreground tabular-nums shrink-0 w-24 text-right">
                  {headCandle.dateStr}
                </span>
              </div>

              <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2">
                {eventCandles.map(({ candle, idx }) => {
                  const ev = candle.event!
                  const reached = endIdx >= idx
                  const isFlush = ev.tone === 'flush'
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        setPlaying(false)
                        setVisibleCount(Math.min(candles.length, idx + 15))
                        setHoverIdx(idx)
                      }}
                      className={`text-left border p-2.5 transition-colors ${
                        reached
                          ? isFlush
                            ? 'border-destructive/50 bg-destructive/5'
                            : 'border-vault/45 bg-card'
                          : 'border-border/60 bg-background/40 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`font-mono text-[9.5px] uppercase tracking-[0.12em] ${
                            isFlush ? 'text-destructive' : 'text-vault'
                          }`}
                        >
                          {ev.tag}
                        </span>
                        <span className="font-mono text-[10.5px] font-semibold text-foreground tabular-nums">
                          {formatPrice(candle.close)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] font-medium text-foreground leading-tight">
                        {ev.title}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Interactive Econometric Sliders */}
          <div className="mt-7 border border-border bg-card/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <SlidersHorizontal className="w-4 h-4 text-vault" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-foreground">
                  Supply-Shock &amp; Adoption Parameters
                </h2>
              </div>
              <span className="font-mono text-[11px] text-muted-foreground">
                Every slider re-simulates the 1,460 daily candles live
              </span>
            </div>

            <div className="mt-6 grid md:grid-cols-2 gap-x-10 gap-y-6">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-lock" className="text-sm font-medium text-foreground">
                    XEL Locked in xUSD Vaults &amp; Mixer
                  </label>
                  <output htmlFor="slider-lock" className="font-mono text-sm text-vault tabular-nums">
                    {vaultLockPct}% of float
                  </output>
                </div>
                <input
                  id="slider-lock"
                  type="range"
                  min={5}
                  max={65}
                  step={1}
                  value={vaultLockPct}
                  onChange={(e) => setVaultLockPct(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#14E8B6] cursor-pointer"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Higher collateral lockup thins exchange orderbooks and amplifies both breakouts and liquidations.
                </p>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-xusd" className="text-sm font-medium text-foreground">
                    xUSD Stablecoin Supply Minted (2030)
                  </label>
                  <output htmlFor="slider-xusd" className="font-mono text-sm text-xusd tabular-nums">
                    {xusdSupplyM >= 1000
                      ? `$${(xusdSupplyM / 1000).toFixed(2)}B`
                      : `$${xusdSupplyM}M`}
                  </output>
                </div>
                <input
                  id="slider-xusd"
                  type="range"
                  min={10}
                  max={1500}
                  step={10}
                  value={xusdSupplyM}
                  onChange={(e) => setXusdSupplyM(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#6CE8EC] cursor-pointer"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  At ≥ 200% MCR, every $1 of xUSD requires at least $2 of native XEL backing on-chain.
                </p>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-vol" className="text-sm font-medium text-foreground">
                    PrivacyMixer &amp; LaunchDEX v2 Daily Volume
                  </label>
                  <output htmlFor="slider-vol" className="font-mono text-sm text-vlt tabular-nums">
                    ${dailyVolM}M / day
                  </output>
                </div>
                <input
                  id="slider-vol"
                  type="range"
                  min={1}
                  max={200}
                  step={1}
                  value={dailyVolM}
                  onChange={(e) => setDailyVolM(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#D9BF88] cursor-pointer"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Drives FeeRouter v1.1 real yield (45% VLT / 25% Stability Pool / 15% Burn).
                </p>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="slider-macro" className="text-sm font-medium text-foreground">
                    Macro Privacy L1 Cycle Multiplier
                  </label>
                  <output htmlFor="slider-macro" className="font-mono text-sm text-foreground tabular-nums">
                    {macroMult.toFixed(2)}×
                  </output>
                </div>
                <input
                  id="slider-macro"
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.05}
                  value={macroMult}
                  onChange={(e) => setMacroMult(Number(e.target.value))}
                  className="mt-2.5 w-full accent-[#14E8B6] cursor-pointer"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Scales structural market demand for Layer-1 native confidential assets.
                </p>
              </div>
            </div>
          </div>

          {/* Accessible Data Table Alternative */}
          <div className="mt-6 border border-border bg-card/50">
            <button
              type="button"
              onClick={() => setTableOpen((o) => !o)}
              aria-expanded={tableOpen}
              className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-card transition-colors"
            >
              <div>
                <div className="font-display text-lg font-semibold text-foreground">
                  Scenario Comparison Matrix (2027 – 2030)
                </div>
                <div className="font-mono text-xs text-muted-foreground mt-0.5">
                  Year-end closing figures &amp; implied market caps across all four scenarios
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-muted-foreground transition-transform ${tableOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {tableOpen && (
              <div className="border-t border-border overflow-x-auto">
                <table className="w-full min-w-[620px] text-left font-mono text-xs">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground uppercase tracking-wider">
                      <th scope="col" className="py-3 px-5">Scenario</th>
                      <th scope="col" className="py-3 px-4">Dec 2027</th>
                      <th scope="col" className="py-3 px-4">Dec 2028</th>
                      <th scope="col" className="py-3 px-4">Dec 2029</th>
                      <th scope="col" className="py-3 px-4">Dec 2030</th>
                      <th scope="col" className="py-3 px-5 text-right">2030 MCap</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {scenarioTableRows.map(({ scenario, byYear }) => (
                      <tr key={scenario.id} className="hover:bg-card/60">
                        <th scope="row" className="py-3.5 px-5 font-sans font-medium text-foreground">
                          <span
                            className="inline-block w-2 h-2 rounded-full mr-2"
                            style={{ backgroundColor: scenario.accent }}
                            aria-hidden="true"
                          />
                          {scenario.name}
                        </th>
                        {byYear.map((c, i) => (
                          <td
                            key={c.year}
                            className={`py-3.5 px-4 tabular-nums ${
                              i === byYear.length - 1 ? 'font-semibold' : 'text-foreground/85'
                            }`}
                            style={i === byYear.length - 1 ? { color: scenario.accent } : undefined}
                          >
                            {formatPrice(c.close)}
                          </td>
                        ))}
                        <td className="py-3.5 px-5 text-right tabular-nums text-muted-foreground">
                          {formatCompactUsd(byYear[byYear.length - 1].marketCap)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Disclaimer */}
          <div className="mt-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-t border-border pt-6">
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              <strong className="text-foreground font-medium">Illustrative stochastic market simulation:</strong>{' '}
              Daily candlesticks after today are generated via a GARCH-clustered volatility &amp;
              profit-taking model exploring XELIS&apos;s 18.4M hard cap and VaultEngine collateral lockup.
              Not financial advice or a price forecast.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/mixer"
                className="btn-maison-primary inline-flex h-10 items-center gap-2 rounded-[2px] px-5 text-xs font-semibold"
              >
                Open PrivacyMixer
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/vault-simulator"
                className="btn-maison-ink inline-flex h-10 items-center gap-1.5 rounded-[2px] px-4 text-xs font-medium"
              >
                Vault LTV Simulator
              </Link>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
