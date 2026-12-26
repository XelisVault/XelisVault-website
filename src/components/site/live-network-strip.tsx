'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'
import { formatXel } from '@/lib/mixer/protocol'

/**
 * Live XELIS Mainnet telemetry strip for the hero.
 * Shares the deduplicated fetchMixerStats cache with MixerSection so arrival
 * triggers only ONE batched mainnet RPC sweep.
 */
export function LiveNetworkStrip() {
  const [stats, setStats] = useState<MixerStats | null>(null)

  useEffect(() => {
    let alive = true
    const load = async () => {
      try {
        const s = await fetchMixerStats()
        if (alive) setStats(s)
      } catch {
        // stay discreet until data arrives
      }
    }
    void load()
    const id = setInterval(() => void load(), 20_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  const parts = [
    stats && stats.topoheight > 0 && { label: 'Topoheight', value: `#${stats.topoheight.toLocaleString('en-US')}` },
    stats && { label: 'Mixer TVL', value: `${formatXel(stats.pendingPoolAtomic, 2)} XEL` },
    stats && { label: 'Active notes', value: String(stats.activeNotes) },
    { label: 'Finality', value: '5s' },
  ].filter(Boolean) as { label: string; value: string }[]

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.55 }}
      className="flex flex-col items-center lg:items-start gap-2.5"
    >
      <Link
        href="/mixer"
        className="group flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1.5 max-w-xl"
        aria-label="Open PrivacyMixer V6.1 mainnet telemetry"
      >
        <span className="flex items-center gap-2 shrink-0">
          <span className="relative flex w-1.5 h-1.5">
            <span className="absolute inline-flex w-full h-full rounded-full bg-emerald-500 opacity-60 animate-ping" />
            <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-emerald-600" />
          </span>
          <span className="text-[9px] font-mono font-semibold uppercase tracking-[0.18em] text-emerald-800">
            Live mainnet
          </span>
        </span>
        {parts.map((p, i) => (
          <span key={p.label} className="flex items-center gap-3">
            {i > 0 && <span className="w-px h-3 bg-foreground/15 hidden sm:block" />}
            <span className="flex items-baseline gap-1.5">
              <span className="text-[9px] font-mono uppercase tracking-[0.14em] text-muted-foreground/80 hidden sm:inline">
                {p.label}
              </span>
              <span className="text-[11px] font-mono font-semibold text-foreground/90 tabular-nums group-hover:text-vault transition-colors">
                {p.value}
              </span>
            </span>
          </span>
        ))}
      </Link>

      <Link
        href="/explorer"
        className="group/obs inline-flex items-baseline gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground/80 hover:text-vault transition-colors"
      >
        <span className="border-b border-foreground/15 group-hover/obs:border-vault/60 pb-0.5 transition-colors">
          The Observatory · live mainnet BlockDAG explorer
        </span>
      </Link>
    </motion.div>
  )
}
