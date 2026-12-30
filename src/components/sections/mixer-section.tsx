'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Check, Copy, ExternalLink, Gift, Lock, ShieldCheck } from 'lucide-react'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { RingVisualizer } from '@/components/mixer/ring-visualizer'
import {
  DENOMS,
  V6_READ_ONLY,
  MIXER_UPDATE,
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
    <section id="mixer" className="border-y border-border px-6 py-16 bg-background">
      <div className="mx-auto max-w-4xl">
        <h2 className="font-display text-3xl font-semibold">PrivacyMixer V6.2.1</h2>
        <p className="my-4 max-w-2xl leading-relaxed text-muted-foreground">{MIXER_UPDATE}</p>
        <Link className="text-vault underline underline-offset-4" href="/mixer">
          View update →
        </Link>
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
      className="relative border-b border-border bg-ink/55 py-20 md:py-28 px-5 md:px-8"
    >
      <div className="relative mx-auto max-w-7xl">
        <Reveal>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SectionLabel>Live on Mainnet · Flagship Primitive</SectionLabel>
            <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-vault">
              PrivacyMixer {MIXER_V6_VERSION} · Ring Dead-Drop
            </span>
          </div>
        </Reveal>

        <div className="mt-8 grid gap-12 lg:grid-cols-[1.06fr_0.94fr] lg:items-center">
          {/* LEFT: Editorial briefing + live 4-pool depth */}
          <div>
            <Reveal delay={0.06}>
              <h2 className="font-display text-4xl font-medium tracking-[-0.025em] leading-[1.03] sm:text-5xl md:text-[54px] text-foreground">
                Four XEL anonymity pools,
                <span className="block italic font-light text-vault">live on mainnet.</span>
              </h2>
            </Reveal>

            <Reveal delay={0.12}>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">
                Fixed-base DLEQ linkable ring signatures over{' '}
                <span className="text-foreground">Ristretto255</span> and{' '}
                <span className="text-foreground">Merlin v3</span> transcripts — verified natively
                by XELIS VM opcodes with zero trusted setup. Deposit into fixed{' '}
                <span className="font-mono text-foreground">1 / 10 / 100 / 1,000 XEL</span> pools,
                export your encrypted note, and withdraw directly via XSWD or an optional relay.
              </p>
            </Reveal>

            {/* Live 4-pool depth grid */}
            <Reveal delay={0.18}>
              <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {DENOMS.map((d) => {
                  const count = stats?.poolCounts[d.idx] ?? 0
                  const ready = count >= MIN_RING_SIZE
                  return (
                    <Link
                      key={d.idx}
                      href="/mixer"
                      className="card-editorial group border border-border p-3.5 transition-colors hover:border-vault/60"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-base font-semibold text-foreground">
                          {d.label}
                        </span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${ready ? 'bg-vault' : 'bg-vlt/70'}`}
                          aria-hidden="true"
                        />
                      </div>
                      <div className="mt-2 font-mono text-xs text-foreground/85 tabular-nums">
                        {stats ? `${count} notes` : '—'}
                      </div>
                      <div
                        className={`mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
                          ready ? 'text-vault' : 'text-vlt'
                        }`}
                      >
                        {stats ? (ready ? 'Ring ready' : `Seed ${count}/${MIN_RING_SIZE}`) : 'Syncing'}
                      </div>
                    </Link>
                  )
                })}
              </div>
            </Reveal>

            {/* Cryptographic invariants */}
            <Reveal delay={0.22}>
              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-vault" aria-hidden="true" />
                  Ring k = 4–32 · Merlin v3
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-vault" aria-hidden="true" />
                  {stats ? `${(stats.feeBps / 100).toFixed(2)}%` : '0.30%'} withdraw · 0% deposit
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-xusd" aria-hidden="true" />
                  {stats ? `~${formatDurationTopos(stats.cooldownTopos)}` : '~10m'} uniform cooldown
                </span>
              </div>
            </Reveal>

            {/* Primary actions + Daily Giveaway */}
            <Reveal delay={0.26}>
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/mixer"
                  className="btn-maison-primary inline-flex h-12 items-center gap-2 rounded-[2px] px-7 text-sm font-semibold"
                >
                  Open PrivacyMixer
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/mixer/giveaway"
                  className="btn-maison-ink inline-flex h-12 items-center gap-2 rounded-[2px] px-6 text-sm font-medium border-vlt/40 hover:border-vlt"
                >
                  <Gift className="h-4 w-4 text-vlt" aria-hidden="true" />
                  Daily 1 XEL Giveaway
                </Link>
                <a
                  href={explorerContractUrl(MIXER_V6_CONTRACT)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-12 items-center gap-1.5 px-2 font-mono text-xs text-muted-foreground hover:text-vault transition-colors"
                >
                  Verify on Explorer
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </Reveal>
          </div>

          {/* RIGHT: Live Mainnet Ring Telemetry Card */}
          <Reveal delay={0.16}>
            <div className="relative overflow-hidden border border-border bg-card p-5 sm:p-6 shadow-maison-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
                <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                  <span className="h-1.5 w-1.5 rounded-full bg-vault" aria-hidden="true" />
                  Mainnet Live Telemetry
                </div>
                <button
                  type="button"
                  onClick={() => void copyHash()}
                  className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground hover:text-vault transition-colors"
                  aria-label="Copy PrivacyMixer contract hash"
                >
                  <span>
                    {MIXER_V6_CONTRACT.slice(0, 8)}…{MIXER_V6_CONTRACT.slice(-6)}
                  </span>
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-vault" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              <div className="py-3">
                <RingVisualizer
                  theme="dark"
                  ringSize={Math.max(4, Math.min(12, totalNotes || 4))}
                  poolCount={4}
                />
              </div>

              <div className="grid grid-cols-3 divide-x divide-border border-t border-border pt-4 text-center">
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-vault">
                    {stats ? formatXel(stats.pendingPoolAtomic, 2) : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Pool TVL (XEL)
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-foreground">
                    {stats ? formatXel(stats.totalDepositedAtomic, 2) : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Total Mixed
                  </div>
                </div>
                <div className="px-2">
                  <div className="font-display text-lg sm:text-xl font-semibold tabular-nums text-xusd">
                    {stats ? (stats.solvencyOk ? `${stats.activeNotes} / OK` : 'CHECK') : '—'}
                  </div>
                  <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                    Active / Solvency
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
