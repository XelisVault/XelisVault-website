'use client'

import { motion, useInView, animate } from 'framer-motion'
import { useRef, useEffect, useState } from 'react'
import { useDemo } from '@/lib/demo-store'
import { LiveNetworkStrip } from '@/components/site/live-network-strip'

function Figure({ value, suffix = '', label, sub, delay = 0 }: {
  value: number
  suffix?: string
  label: string
  sub: string
  delay?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-30px' })
  const [display, setDisplay] = useState(String(value))

  useEffect(() => {
    if (!inView) return
    const controls = animate(0, value, {
      duration: 0.9,
      delay,
      ease: [0.21, 0.47, 0.32, 0.98],
      onUpdate: (v) => setDisplay(Math.round(v).toLocaleString('en-US')),
    })
    return () => controls.stop()
  }, [inView, value, delay])

  return (
    <div ref={ref} className="px-4 py-6 md:py-8 text-center md:text-left">
      <div className="font-display text-3xl md:text-4xl font-semibold text-gradient-vault tabular-nums tracking-[-0.02em]">
        {display}
        {suffix}
      </div>
      <div className="mt-2.5 text-sm font-semibold tracking-[-0.01em]">{label}</div>
      <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground mt-1">{sub}</div>
    </div>
  )
}

export function Hero() {
  const openApp = useDemo((s) => s.openApp)

  return (
    <section
      id="top"
      className="relative min-h-[92vh] flex flex-col items-center justify-center overflow-hidden bg-background pt-32 md:pt-36 pb-10"
    >
      {/* Zero-blur ambient background layers */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-35" />
      <div className="pointer-events-none absolute inset-0 bg-paper" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-[920px] h-[680px] glow-vault" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-5 md:px-8">
        <div className="grid lg:grid-cols-[1.04fr_0.96fr] gap-12 lg:gap-16 items-center">
          {/* LEFT: the statement */}
          <div className="text-center lg:text-left flex flex-col items-center lg:items-start">
            <motion.a
              href="/mixer"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 }}
              className="inline-flex items-center gap-2.5 border border-emerald-700/20 bg-emerald-50/85 px-4 py-1.5 text-[11px] font-mono uppercase tracking-[0.16em] mb-7 text-emerald-800 hover:border-emerald-700/40 transition-colors"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75 animate-ping" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600" />
              </span>
              PrivacyMixer V6.2.1 + VaultLaunch · LIVE on Mainnet
            </motion.a>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12, ease: [0.21, 0.47, 0.32, 0.98] }}
              className="font-display font-medium tracking-[-0.015em] leading-[1.02] text-[42px] sm:text-6xl md:text-7xl lg:text-[74px]"
            >
              <span className="block text-ink">Confidential finance,</span>
              <span className="block mt-2 italic font-light text-gradient-vault">
                held to a private-banking standard.
              </span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease: [0.21, 0.47, 0.32, 0.98] }}
              className="mt-7 max-w-xl text-base md:text-lg text-muted-foreground leading-relaxed"
            >
              The confidential financial suite native to the XELIS BlockDAG.
              Mix XEL privately with Ristretto255 ring signatures, launch tokens
              with locked permanent liquidity, borrow xUSD privately, and message
              end-to-end — every balance encrypted, every contract verifiable.
            </motion.p>

            {/* Primary & secondary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.32 }}
              className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-3.5"
            >
              <a
                href="/mixer"
                className="btn-maison-primary group relative inline-flex h-12 items-center gap-3 rounded-[2px] px-7 text-sm font-semibold overflow-hidden"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-primary-foreground/15 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-primary-foreground/90 opacity-80 animate-ping" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-primary-foreground" />
                </span>
                <span>View PrivacyMixer V6.2.1</span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.18em] bg-primary-foreground/20 px-1.5 py-[3px] rounded-[2px]">
                  New · Mainnet
                </span>
                <span className="font-mono transition-transform group-hover:translate-x-1">→</span>
              </a>
              <a
                href="/launch"
                className="btn-maison-ink group inline-flex h-12 items-center gap-2.5 rounded-[2px] px-6 text-sm font-semibold"
              >
                <span>Open the Launchpad</span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] bg-emerald-400/20 text-emerald-300 px-1.5 py-[3px] rounded-[2px]">
                  Live
                </span>
              </a>
              <a
                href="#mixer"
                className="group inline-flex items-center gap-2 text-sm font-medium text-foreground hover:text-vault transition-colors px-1"
              >
                <span className="border-b border-foreground/35 group-hover:border-vault transition-colors pb-0.5">
                  Explore live stats
                </span>
              </a>
              <button
                type="button"
                onClick={() => openApp()}
                className="group inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.12em] text-foreground/55 hover:text-foreground transition-colors"
                title="Protocol preview modules — full suite lands June–July 2027"
              >
                <span className="border-b border-foreground/20 group-hover:border-foreground transition-colors pb-0.5">
                  Testnet preview
                </span>
              </button>
            </motion.div>

            {/* Live mainnet telemetry strip */}
            <div className="mt-7 lg:text-left flex justify-center lg:justify-start">
              <LiveNetworkStrip />
            </div>
          </div>

          {/* RIGHT: framed vault visual with smooth rotating concentric SVG rings */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.18, ease: [0.21, 0.47, 0.32, 0.98] }}
            className="relative mt-4 lg:mt-0"
          >
            {/* Lightweight SVG cryptographic rings (pure transform rotation, zero blur) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 560 560"
              className="pointer-events-none absolute left-1/2 top-1/2 h-[116%] w-[116%] -translate-x-1/2 -translate-y-1/2 opacity-50"
            >
              <g style={{ transformOrigin: '280px 280px', animation: 'antumbra-spin 90s linear infinite' }}>
                <circle cx="280" cy="280" r="245" fill="none" stroke="oklch(0.52 0.09 70 / 0.25)" strokeWidth="1" strokeDasharray="6 14" />
              </g>
              <g style={{ transformOrigin: '280px 280px', animation: 'antumbra-spin 65s linear infinite reverse' }}>
                <circle cx="280" cy="280" r="218" fill="none" stroke="oklch(0.47 0.07 210 / 0.20)" strokeWidth="1" strokeDasharray="2 10" />
              </g>
            </svg>

            <div className="relative max-w-[340px] sm:max-w-[420px] md:max-w-[500px] mx-auto">
              {/* offset gold frame */}
              <div className="absolute -inset-3 rounded-[6px] border border-vault/35 pointer-events-none" />
              <div className="absolute -inset-3 translate-x-2.5 translate-y-2.5 rounded-[6px] border border-foreground/10 pointer-events-none" />

              <div className="relative aspect-[4/5] overflow-hidden rounded-[4px] ring-1 ring-foreground/15 shadow-maison-lg">
                <img
                  src="/images/privacy/hero-privacy.jpg"
                  alt="Gold bullion stacked inside a private vault: institutional confidentiality on XELIS"
                  className="w-full h-full object-cover"
                />
                {/* Soft ink gradient */}
                <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />

                {/* Top-right floating live badge (no heavy backdrop blur) */}
                <div className="absolute top-4 right-4 border border-white/15 bg-black/75 px-3 py-2 text-right">
                  <div className="flex items-center justify-end gap-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    PrivacyMixer V6.2.1 · Read-only
                  </div>
                  <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/75">
                    Ristretto255 · Twisted ElGamal
                  </div>
                </div>

                <div className="absolute bottom-4 left-4 right-4 text-ink-foreground">
                  <div className="font-display italic text-base opacity-95">
                    Privacy, engineered.
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-[0.18em] opacity-90 mt-1">
                    XELIS Mainnet · 5-second finality
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Key figures band */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.45 }}
          className="mt-16 md:mt-20 border-t border-b border-foreground/12 grid grid-cols-2 md:grid-cols-5 md:divide-x md:divide-foreground/10"
        >
          <Figure value={4} label="Mainnet Contracts Live" sub="Mixer V6.2.1 + Launch suite" />
          <Figure value={4} label="Anonymity Pools" sub="1 · 10 · 100 · 1,000 XEL" delay={0.04} />
          <Figure value={32} label="Max Ring Size" sub="Ristretto255 · Merlin v3" delay={0.08} />
          <Figure value={5} suffix="s" label="Block Finality" sub="XELIS BlockDAG" delay={0.12} />
          <Figure value={0} label="Linkable Data Points" sub="Encrypted by default" delay={0.16} />
        </motion.div>
      </div>
    </section>
  )
}
