'use client'

import { motion } from 'framer-motion'
import { Reveal, SectionLabel } from '@/components/site/reveal'

export function Problem() {
  return (
    <section
      id="vision"
      className="relative py-20 md:py-28 px-5 md:px-8 bg-background overflow-hidden"
    >
      {/* Zero-blur ambient glow */}
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" />
      <div className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 w-[520px] h-[520px] glow-vault" />
      <div className="pointer-events-none absolute top-1/2 right-0 -translate-y-1/2 w-[520px] h-[520px] glow-xusd" />

      <div className="relative max-w-7xl mx-auto">
        <div className="max-w-3xl">
          <Reveal>
            <SectionLabel>The Problem</SectionLabel>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 className="mt-6 font-display text-4xl md:text-6xl lg:text-7xl font-semibold tracking-[-0.03em] leading-[1]">
              Every DeFi platform
              <br />
              <span className="text-muted-foreground">operates on a</span>
              <br />
              <span className="italic font-light">fully transparent ledger.</span>
            </h2>
          </Reveal>
          <Reveal delay={0.14}>
            <p className="mt-8 text-lg md:text-xl text-muted-foreground leading-relaxed max-w-2xl">
              Your positions, your strategies, your holdings — all broadcast in cleartext.
              Bots front-run you. Competitors copy you. Watchers profile your wallets.
              Privacy in finance isn&apos;t an add-on anymore; it is foundational infrastructure.
            </p>
          </Reveal>
        </div>

        {/* Two crisp elevated ledgers */}
        <div className="mt-16 grid md:grid-cols-2 gap-8 md:gap-10">
          {/* Open ledger */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5 }}
            className="card-editorial border border-foreground/12 bg-card p-6 md:p-8"
          >
            <div className="flex items-baseline justify-between pb-4 border-b border-foreground/10">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-foreground/75 font-semibold">
                The open ledger
              </span>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-destructive border border-destructive/25 bg-destructive/5 px-2 py-0.5">
                Exposed
              </span>
            </div>

            <div className="mt-2">
              {[
                { label: 'Collateral', value: '142.7 XEL', sub: '$1,847.32' },
                { label: 'Borrowed', value: '920.0 xUSD', sub: 'LTV 49.8%' },
                { label: 'Health Factor', value: '1.42', sub: 'Liquidation target' },
                { label: 'Wallet Balance', value: '$8,420.10', sub: '4 assets linked' },
              ].map((row, i) => (
                <div
                  key={row.label}
                  className={`flex items-baseline justify-between py-4 ${i < 3 ? 'border-b border-foreground/10' : ''}`}
                >
                  <div>
                    <div className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider">{row.label}</div>
                    <div className="text-sm font-medium mt-1 tabular-nums">{row.value}</div>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono tabular-nums">{row.sub}</div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2.5 pt-4 border-t border-foreground/10">
              <span className="w-1.5 h-1.5 rounded-full bg-destructive animate-pulse" />
              <span className="text-xs text-destructive font-mono">
                Front-running bots &amp; graph trackers watching every move
              </span>
            </div>
          </motion.div>

          {/* Confidential ledger with subtle GPU scan beam */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="app-dark relative overflow-hidden border border-vault/35 bg-background p-6 md:p-8 shadow-maison-lg"
          >
            {/* Subtle transform-only scan beam */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-vault/10 to-transparent"
              animate={{ y: ['-100%', '720%'] }}
              transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-vault/70 to-transparent" />

            <div className="relative flex items-baseline justify-between pb-4 border-b border-border/80">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-vault font-semibold">
                The confidential ledger
              </span>
              <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-emerald-300 border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5">
                Only you see
              </span>
            </div>

            <div className="relative mt-2">
              {[
                { label: 'Collateral', value: '••••••••••••', tag: 'ElGamal' },
                { label: 'Borrowed', value: '••••••••••••', tag: 'Encrypted' },
                { label: 'Ring Transfer', value: 'I = x·H (k=4–32)', tag: 'Ring signature' },
                { label: 'Health Factor', value: '✓ Proven solvent', tag: 'ZK Proof' },
              ].map((row, i) => (
                <div
                  key={row.label}
                  className={`flex items-baseline justify-between py-4 ${i < 3 ? 'border-b border-border/60' : ''}`}
                >
                  <div>
                    <div className="text-[10px] text-vault/80 font-mono uppercase tracking-wider">{row.label}</div>
                    <div className="text-sm font-mono mt-1 tracking-[0.12em] text-foreground">{row.value}</div>
                  </div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-emerald-300/90">
                    {row.tag}
                  </span>
                </div>
              ))}
            </div>

            <div className="relative mt-5 flex items-center gap-2.5 pt-4 border-t border-border/80">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs text-emerald-300 font-mono">
                Mathematically verified solvency · zero data leaked
              </span>
            </div>
          </motion.div>
        </div>

        {/* Closing line */}
        <Reveal delay={0.12}>
          <div className="mt-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="font-mono text-xs uppercase tracking-[0.25em] text-vault mb-3">
                The XELIS Vault Way
              </div>
              <h3 className="font-display text-3xl md:text-5xl font-semibold tracking-[-0.02em] leading-[1.06]">
                Native{' '}
                <span className="text-gradient-vault">Ristretto255 &amp; Twisted ElGamal</span>{' '}
                encryption — built into the chain itself.
              </h3>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
