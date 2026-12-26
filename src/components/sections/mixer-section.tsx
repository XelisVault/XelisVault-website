'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, Copy, ExternalLink, Lock, ShieldCheck } from 'lucide-react'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { RingVisualizer } from '@/components/mixer/ring-visualizer'
import {
  DENOMS,
  V6_READ_ONLY,
  V6_WARNING,
  MIN_RING_SIZE,
  MIXER_V6_CONTRACT,
  MIXER_V6_VERSION,
  explorerContractUrl,
  formatDurationTopos,
  formatXel,
} from '@/lib/mixer/protocol'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'

export function MixerSection() {
  if (!V6_READ_ONLY) return <PoolSection />
  return (
    <section id="mixer" className="border-y border-foreground/10 px-6 py-16">
      <div className="mx-auto max-w-4xl">
        <h2 className="font-display text-3xl font-semibold">PrivacyMixer V6.1 · Migration in progress</h2>
        <p className="my-4 max-w-2xl leading-relaxed">{V6_WARNING}</p>
        <Link className="text-vault underline underline-offset-4" href="/mixer">View contract status →</Link>
      </div>
    </section>
  )
}

function PoolSection() {
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const s = await fetchMixerStats()
        if (alive) setStats(s)
      } catch {
        // keep previous
      }
    }
    void load()
    const id = setInterval(() => void load(), 20_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(MIXER_V6_CONTRACT)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // ignore
    }
  }

  const totalNotes = stats ? stats.poolCounts.reduce((a, b) => a + b, 0) : 0

  return (
    <section
      id="mixer"
      className="relative overflow-hidden border-y border-foreground/10 bg-background py-20 md:py-28 px-5 md:px-8"
    >
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-30" />
      <div className="pointer-events-none absolute -top-24 right-0 h-[520px] w-[520px] glow-vault" />

      <div className="relative mx-auto max-w-7xl">
        {/* Announcement pill */}
        <Reveal>
          <div className="flex flex-wrap items-center gap-3">
            <SectionLabel>Flagship Launch · Mainnet</SectionLabel>
            <span className="inline-flex items-center gap-2 border border-emerald-700/25 bg-emerald-50 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-800">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
              </span>
              NEW · PrivacyMixer {MIXER_V6_VERSION} is LIVE on Mainnet
            </span>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          {/* LEFT: Editorial announcement + live 4-pool grid */}
          <div>
            <Reveal delay={0.08}>
              <h2 className="font-display text-4xl font-medium tracking-[-0.02em] leading-[1.03] sm:text-5xl md:text-6xl">
                Unlinkable XEL privacy,
                <br />
                <span className="italic font-light text-gradient-vault">live on mainnet.</span>
              </h2>
            </Reveal>

            <Reveal delay={0.14}>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">
                Meet <strong className="text-foreground">PrivacyMixer {MIXER_V6_VERSION} &ldquo;Ring Dead-Drop&rdquo;</strong> — powered natively by
                XELIS v1.25.0 Ristretto255 opcodes and Merlin v3 transcripts. Zero trusted setup, zero sender link,
                fixed <span className="font-mono text-foreground">1 / 10 / 100 / 1,000 XEL</span> pools, uniform cooldown,
                and permissionless gasless relayers.
              </p>
            </Reveal>

            {/* Live 4-pool depth grid */}
            <Reveal delay={0.2}>
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DENOMS.map((d) => {
                  const count = stats?.poolCounts[d.idx] ?? 0
                  const ready = count >= MIN_RING_SIZE
                  return (
                    <Link
                      key={d.idx}
                      href="/mixer"
                      className="card-editorial group border border-foreground/12 bg-card p-3.5 transition-all hover:border-vault/45"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-base font-semibold">{d.label}</span>
                        <span className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-emerald-500' : 'bg-vault/70'}`} />
                      </div>
                      <div className="mt-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                        {stats ? `${count} notes` : '—'}
                      </div>
                      <div className={`mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${ready ? 'text-emerald-700' : 'text-vault'}`}>
                        {stats ? (ready ? 'Ring ready' : `Seed ${count}/${MIN_RING_SIZE}`) : 'Loading'}
                      </div>
                    </Link>
                  )
                })}
              </div>
            </Reveal>

            {/* Feature guarantees */}
            <Reveal delay={0.24}>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-vault" />
                  Ring size 4–32 · Merlin v3
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-vault" />
                  {stats ? `${(stats.feeBps / 100).toFixed(2)}%` : '0.30%'} withdraw fee · 0% deposit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-xusd" />
                  {stats ? `~${formatDurationTopos(stats.cooldownTopos)}` : '~10m'} uniform cooldown
                </span>
              </div>
            </Reveal>

            {/* CTAs */}
            <Reveal delay={0.28}>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/mixer"
                  className="btn-maison-primary inline-flex h-12 items-center gap-2.5 px-7 text-sm font-semibold"
                >
                  Open PrivacyMixer V6
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
                <a
                  href={explorerContractUrl(MIXER_V6_CONTRACT)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-maison-ink inline-flex h-12 items-center gap-2 px-6 text-sm font-medium"
                >
                  Verify Contract
                  <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                </a>
              </div>
            </Reveal>
          </div>

          {/* RIGHT: Dark luxury live terminal card */}
          <Reveal delay={0.18}>
            <div className="app-dark relative overflow-hidden border border-foreground/15 bg-background p-5 sm:p-6 shadow-maison-lg">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-vault/60 to-transparent" />

              {/* Card top strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-4">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Mainnet Live Telemetry
                </div>
                <button
                  type="button"
                  onClick={() => void copyHash()}
                  className="inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground hover:text-vault transition-colors"
                >
                  <span>{MIXER_V6_CONTRACT.slice(0, 8)}…{MIXER_V6_CONTRACT.slice(-6)}</span>
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>

              {/* Ring visualizer */}
              <div className="py-3">
                <RingVisualizer theme="dark" ringSize={Math.max(4, Math.min(12, totalNotes || 4))} poolCount={4} />
              </div>

              {/* Live stats grid */}
              <div className="grid grid-cols-3 divide-x divide-border/70 border-t border-border/80 pt-4 text-center">
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-vault">
                    {stats ? `${formatXel(stats.pendingPoolAtomic, 2)}` : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Pool TVL (XEL)
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-foreground">
                    {stats ? `${formatXel(stats.totalDepositedAtomic, 2)}` : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Total Mixed
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-emerald-300">
                    {stats ? (stats.solvencyOk ? `${stats.activeNotes} / OK` : 'CHECK') : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Notes / Solvency
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
