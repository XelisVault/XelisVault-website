'use client'

import { motion, useInView, animate, useReducedMotion } from 'framer-motion'
import { useRef, useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { useDemo } from '@/lib/demo-store'
import { LiveNetworkStrip } from '@/components/site/live-network-strip'

function Figure({
  value,
  prefix = '',
  suffix = '',
  label,
  sub,
  delay = 0,
}: {
  value: number
  prefix?: string
  suffix?: string
  label: string
  sub: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-30px' })
  const prefersReduced = useReducedMotion()
  const [display, setDisplay] = useState(value.toLocaleString('en-US'))

  useEffect(() => {
    if (!inView || prefersReduced) return
    const controls = animate(0, value, {
      duration: 0.75,
      delay,
      ease: [0.21, 0.47, 0.32, 0.98],
      onUpdate: (v) => setDisplay(Math.round(v).toLocaleString('en-US')),
    })
    return () => controls.stop()
  }, [inView, value, delay, prefersReduced])

  return (
    <div ref={ref} className="px-4 py-6 md:py-7">
      <div className="font-display text-3xl md:text-4xl font-semibold text-foreground tabular-nums tracking-[-0.02em]">
        {prefix}
        {display}
        <span className="text-vault">{suffix}</span>
      </div>
      <div className="mt-2 text-sm font-medium text-foreground/95 tracking-[-0.01em]">{label}</div>
      <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mt-1">
        {sub}
      </div>
    </div>
  )
}

export function Hero() {
  const openApp = useDemo((s) => s.openApp)

  return (
    <section
      id="top"
      className="relative min-h-[90dvh] flex flex-col justify-center bg-background pt-32 md:pt-36 pb-14"
    >
      {/* Subtle architectural mint-obsidian light falloff behind right plate */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[8%] top-[16%] w-[540px] h-[540px] glow-vault"
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 md:px-8">
        <div className="grid lg:grid-cols-[1.12fr_0.88fr] gap-12 lg:gap-16 items-center">
          {/* LEFT: Sovereign editorial manifesto */}
          <div className="flex flex-col items-start">
            <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-vault">
              <img
                src="/images/xelis-logo.svg"
                alt=""
                aria-hidden="true"
                width={14}
                height={14}
                className="w-3.5 h-3.5 opacity-90"
              />
              <span>Native to XELIS BlockDAG · Open-Source MIT</span>
            </div>

            <h1 className="mt-6 font-display font-medium tracking-[-0.025em] leading-[1.01] text-[42px] sm:text-6xl lg:text-[68px] text-foreground">
              Confidential finance,
              <span className="block mt-1.5 italic font-light text-vault">
                built into the chain.
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-base md:text-[17px] text-muted-foreground leading-relaxed">
              Every transfer on XELIS is homomorphically encrypted at Layer 1 with
              Twisted ElGamal. XELIS Vault builds the native financial stack on top:
              <strong className="text-foreground font-medium"> PrivacyMixer V6.2.1</strong> is live on
              mainnet with Ristretto255 ring signatures, while{' '}
              <strong className="text-foreground font-medium">Core v20.2</strong> (xUSD, veVLT,
              XVLTConverter, StakedOracle, VaultChat) and{' '}
              <strong className="text-foreground font-medium">LaunchDEX v2</strong> advance
              toward full mainnet expansion in June–July 2027.
            </p>

            {/* Primary & secondary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="/mixer"
                className="btn-maison-primary inline-flex h-12 items-center gap-2.5 rounded-[2px] px-7 text-sm font-semibold"
              >
                <span>Open PrivacyMixer V6.2.1</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href="/mixer/giveaway"
                className="btn-maison-ink inline-flex h-12 items-center gap-2.5 rounded-[2px] px-6 text-sm font-medium"
              >
                <span>Daily 1 XEL Giveaway</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vlt">
                  Challenge
                </span>
              </a>

              <button
                type="button"
                onClick={() => openApp()}
                className="inline-flex h-12 items-center px-3 text-xs font-mono uppercase tracking-[0.16em] text-muted-foreground hover:text-foreground transition-colors underline underline-offset-4 decoration-border hover:decoration-vault"
                title="Interactive testnet preview for upcoming Core modules"
              >
                Testnet Preview
              </button>
            </div>

            {/* Live mainnet telemetry strip */}
            <div className="mt-9 w-full max-w-xl">
              <LiveNetworkStrip />
            </div>
          </div>

          {/* RIGHT: Architectural Meridian Monolith Plate echoing official Φ mark */}
          <div className="relative">
            <div className="relative max-w-[440px] mx-auto lg:ml-auto">
              {/* Thin precision architectural corner hairlines */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 -left-2.5 h-5 w-5 border-t border-l border-vault/55"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 -right-2.5 h-5 w-5 border-t border-r border-foreground/25"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2.5 -left-2.5 h-5 w-5 border-b border-l border-foreground/25"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-2.5 -right-2.5 h-5 w-5 border-b border-r border-vault/55"
              />

              <div className="relative aspect-[3/4] overflow-hidden border border-border bg-ink shadow-maison-lg">
                <img
                  src="/images/privacy/hero-privacy.jpg"
                  alt="Architectural dark obsidian chamber framing a luminous circular meridian ring bisected by a vertical axis over black mirror water"
                  width={864}
                  height={1152}
                  fetchPriority="high"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                {/* Subtle architectural plate colophon */}
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-4">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                      Plate 01 · Meridian Seal
                    </div>
                    <div className="mt-1 font-display italic text-sm text-foreground/95">
                      Ristretto255 · Twisted ElGamal · BlockDAG V7
                    </div>
                  </div>
                  <img
                    src="/images/xelisvault-logo.png"
                    alt="Official XELIS Vault Φ logo"
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-[2px] ring-1 ring-foreground/20 shrink-0 bg-black"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Key figures ledger */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.15 }}
          className="mt-16 md:mt-20 border-y border-border grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-border"
        >
          <Figure value={4} label="Anonymity Pools" sub="1 · 10 · 100 · 1,000 XEL" />
          <Figure value={32} label="Max Ring Size" sub="DLEQ · Merlin v3" delay={0.04} />
          <Figure value={5} suffix="s" label="Block Finality" sub="XELIS BlockDAG PoW" delay={0.08} />
          <Figure value={200} suffix="%" label="Vault Min CR" sub="Core v20 xUSD engine" delay={0.12} />
          <Figure value={0} label="Cleartext Balances" sub="Encrypted by default" delay={0.16} />
        </motion.div>
      </div>
    </section>
  )
}
