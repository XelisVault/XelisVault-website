'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Reveal, SectionLabel } from '@/components/site/reveal'

const SEED = 500
const TARGET = SEED * 2
const FEE_BPS = 50

function mulberry32(seed: number) {
  let a = seed >>> 0
  return function () {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type DemoPhase = 'idle' | 'running' | 'graduating' | 'migrated'

function CurveDemo() {
  const wrapRef = useRef<HTMLDivElement>(null)
  const inView = useInView(wrapRef, { once: true, margin: '-120px' })

  const [phase, setPhase] = useState<DemoPhase>('idle')
  const [reserves, setReserves] = useState(640)
  const [history, setHistory] = useState<number[]>(() => {
    const rnd = mulberry32(2026)
    let r = 640
    const pts: number[] = []
    for (let i = 0; i < 26; i++) {
      const net = (18 + rnd() * 34) * (1 - FEE_BPS / 10_000)
      r += net
      const c = 25_000 - i * 26
      pts.push(r / c)
    }
    return pts
  })

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const migratedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!inView || phase !== 'idle') return
    setPhase('running')
  }, [inView, phase])

  useEffect(() => {
    if (phase !== 'running') return
    const rnd = mulberry32(Date.now() % 100_000)
    timerRef.current = setInterval(() => {
      setReserves((r) => {
        const isBuy = rnd() < 0.82
        const xelIn = isBuy ? 26 + rnd() * 74 : -(10 + rnd() * 26)
        const next = Math.max(560, r + xelIn)
        const circulating = Math.max(21_000, 25_000 - (next - 640) * 1.05)
        setHistory((h) => [...h, next / circulating].slice(-80))
        if (next >= TARGET) {
          if (timerRef.current) clearInterval(timerRef.current)
          setPhase('graduating')
          migratedTimeout.current = setTimeout(() => setPhase('migrated'), 3000)
        }
        return next
      })
    }, 300)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [phase])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (migratedTimeout.current) clearTimeout(migratedTimeout.current)
    }
  }, [])

  function replay() {
    if (timerRef.current) clearInterval(timerRef.current)
    setReserves(640)
    setHistory((h) => h.slice(0, 26))
    setPhase('running')
  }

  const width = 640
  const height = 200
  const min = history.length ? Math.min(...history) : 0
  const max = history.length ? Math.max(...history) : 1
  const lo = min - (max - min) * 0.15
  const hi = max + (max - min) * 0.15
  const pts = history.map((v, i) => ({
    x: (i / Math.max(1, history.length - 1)) * (width - 8) + 4,
    y: height - ((v - lo) / (hi - lo)) * height,
  }))
  const line = pts.length
    ? `M ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`
    : ''
  const area =
    pts.length > 1
      ? `${line} L ${pts[pts.length - 1].x.toFixed(1)},${height} L ${pts[0].x.toFixed(1)},${height} Z`
      : ''
  const head = pts[pts.length - 1]
  const price = history[history.length - 1] ?? 0
  const first = history[0] ?? price
  const change = first > 0 ? ((price - first) / first) * 100 : 0
  const progress = Math.min(1, reserves / TARGET)

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative border border-border bg-card shadow-maison">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <div className="text-sm font-semibold tracking-tight text-foreground">
              NOVA <span className="font-mono text-[10px] font-normal text-muted-foreground">simulated bonding curve</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground mt-0.5">
              {phase === 'migrated' ? 'LaunchDEX v2 · XEL / NOVA' : 'Bonding curve · 0.50% fee'}
            </div>
          </div>
          <div className="text-right">
            <div className="font-display text-xl font-semibold tabular-nums text-foreground">
              {price < 1 ? price.toFixed(4) : price.toFixed(3)}{' '}
              <span className="font-mono text-[10px] font-normal text-muted-foreground">XEL</span>
            </div>
            <div className={`font-mono text-[10px] tabular-nums ${change >= 0 ? 'text-vault' : 'text-destructive'}`}>
              {change >= 0 ? '+' : ''}
              {change.toFixed(1)}% · curve sim
            </div>
          </div>
        </div>

        <div className="relative px-2 pt-3">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-[200px] w-full"
            role="img"
            aria-label="Simulated bonding curve graduation into LaunchDEX v2"
          >
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={0}
                x2={width}
                y1={height * f}
                y2={height * f}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray="2 6"
                strokeWidth={1}
              />
            ))}
            {area && <path d={area} fill="rgba(20,232,182,0.09)" />}
            <path
              d={line}
              fill="none"
              stroke={phase === 'migrated' ? '#6ce8ec' : '#14e8b6'}
              strokeWidth={2}
              strokeLinecap="round"
            />
            {head && phase !== 'migrated' && (
              <circle cx={head.x} cy={head.y} r={3.5} fill="#14e8b6" />
            )}
          </svg>

          {phase === 'graduating' && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink/85 backdrop-blur-sm">
              <div className="border border-vault/50 bg-card px-7 py-5 text-center">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-vault">
                  2× Reserves Reached
                </div>
                <div className="mt-2 font-display text-2xl font-semibold text-foreground">
                  Atomic Graduation
                </div>
                <div className="mt-2 font-mono text-[11px] text-muted-foreground">
                  Seeding permanent pool · Locking seed floor
                </div>
              </div>
            </div>
          )}

          {phase === 'migrated' && (
            <div className="absolute inset-0 flex items-center justify-center bg-ink/85 backdrop-blur-sm">
              <div className="border border-xusd/45 bg-card px-7 py-5 text-center">
                <div className="font-mono text-[10px] uppercase tracking-[0.25em] text-xusd">
                  Migration Complete
                </div>
                <div className="mt-2 font-display text-2xl font-semibold text-foreground">
                  Locked on LaunchDEX v2
                </div>
                <p className="mt-2 max-w-xs font-mono text-[11px] leading-relaxed text-muted-foreground">
                  Seed floor locked permanently · Hardened LP invariant checks
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border px-5 py-4">
          {phase !== 'migrated' ? (
            <>
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-muted-foreground">
                  Graduation at {TARGET.toLocaleString()} XEL{' '}
                  <span className="text-foreground">· {Math.round(reserves).toLocaleString()} XEL</span>
                </span>
                <span className="font-semibold text-vault tabular-nums">
                  {(progress * 100).toFixed(1)}%
                </span>
              </div>
              <div className="mt-2 h-[3px] w-full bg-border">
                <motion.div
                  className="h-full bg-vault"
                  animate={{ width: `${progress * 100}%` }}
                  transition={{ type: 'spring', stiffness: 55, damping: 18 }}
                />
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] text-vault">
                Seed floor locked · {Math.round(reserves * 0.995).toLocaleString()} XEL permanent depth
              </span>
              <button
                type="button"
                onClick={replay}
                className="border border-border px-4 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:border-vault hover:text-vault transition-colors"
              >
                ↻ Replay Curve
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const STEPS = [
  {
    n: '01',
    title: 'Propose & Vote',
    body: 'Builders declare supply and vesting on-chain. Community approval gates curated launches, while the permissionless track launches on a bonding curve.',
    stat: '80%',
  },
  {
    n: '02',
    title: 'Bonding Curve',
    body: 'Native confidential XELIS asset minted at launch. Integer-exact curve math with ungated sells from block one.',
    stat: '0.50%',
  },
  {
    n: '03',
    title: 'Atomic Graduation',
    body: 'Crossing the reserve threshold triggers permissionless atomic migration into a dedicated LaunchDEX v2 pool.',
    stat: '2×',
  },
  {
    n: '04',
    title: 'Hardened LP Accounting',
    body: 'LaunchDEX v2 enforces strict pool share invariants, permanent protocol-locked seed floors, and fee-growth protection ahead of independent external audit.',
    stat: 'v2',
  },
]

export function VaultLaunchSection() {
  return (
    <section
      id="vaultlaunch"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-ink/40"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-12 items-start">
          <div>
            <Reveal>
              <SectionLabel className="text-vlt">Security Upgrade Track · LaunchDEX v2</SectionLabel>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="mt-6 font-display text-4xl md:text-5xl lg:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                VaultLaunch &amp; LaunchDEX v2,
                <span className="block italic font-light text-vlt">
                  rebuilt for permanent security.
                </span>
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed">
                Community-validated token launches paired with permanent-liquidity AMM pools.
                Following our internal security review of v1 pool accounting,{' '}
                <strong className="text-foreground font-medium">LaunchDEX v2 and VaultLaunch</strong>{' '}
                are undergoing a dedicated LP-accounting hardening upgrade and external audit
                preparation before full Core v20 redeployment.
              </p>
            </Reveal>

            <Reveal delay={0.18}>
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <a
                  href="/launch"
                  className="btn-maison-ink inline-flex h-11 items-center gap-2 rounded-[2px] px-6 text-sm font-medium"
                >
                  Inspect Launchpad Interface
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="/security"
                  className="inline-flex h-11 items-center px-3 font-mono text-xs uppercase tracking-[0.14em] text-vlt hover:underline underline-offset-4"
                >
                  Security &amp; Audit Posture →
                </a>
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12}>
            <CurveDemo />
          </Reveal>
        </div>

        <div className="mt-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STEPS.map((step) => (
            <div key={step.n} className="border border-border bg-card/70 p-6">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs text-muted-foreground">{step.n}</span>
                <span className="font-display text-2xl font-semibold text-vlt tabular-nums">
                  {step.stat}
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
