'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'

/**
 * Live XELIS Mainnet telemetry bar for the hero.
 * Reuses the deduplicated fetchMixerStats cache shared with MixerSection.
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
        // stay quiet if public node is rate-limited
      }
    }
    void load()
    const id = setInterval(() => void load(), 20_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/80 pt-5 text-[11px] font-mono text-muted-foreground">
      <Link
        href="/mixer"
        className="inline-flex items-center gap-2 text-foreground hover:text-vault transition-colors"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-vault" aria-hidden="true" />
        <span className="uppercase tracking-[0.16em]">Mainnet</span>
        {stats && stats.topoheight > 0 && (
          <span className="tabular-nums text-vault">
            #{stats.topoheight.toLocaleString('en-US')}
          </span>
        )}
      </Link>

      <span className="text-foreground/20 hidden sm:inline">/</span>

      <span className="uppercase tracking-[0.14em]">
        BlockDAG <span className="text-foreground">5s</span>
      </span>

      <span className="text-foreground/20 hidden sm:inline">/</span>

      <Link
        href="/explorer"
        className="uppercase tracking-[0.14em] hover:text-vault transition-colors underline underline-offset-4 decoration-border hover:decoration-vault"
      >
        The Observatory Explorer
      </Link>
    </div>
  )
}
