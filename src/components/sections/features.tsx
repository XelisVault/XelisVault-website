'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'

export function Features() {
  return (
    <section className="relative py-24 md:py-32 px-5 md:px-8 bg-background overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[720px] h-[720px] glow-vault" />

      <div className="relative max-w-7xl mx-auto">
        <div className="max-w-3xl mb-14">
          <Reveal>
            <SectionLabel>Beyond Lending</SectionLabel>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 className="mt-6 font-display text-4xl md:text-6xl font-semibold tracking-[-0.03em] leading-[1]">
              A complete{' '}
              <span className="text-gradient-vault">confidential ecosystem</span>
              <br />on a single BlockDAG.
            </h2>
          </Reveal>
        </div>

        {/* VaultChat v2 feature spread */}
        <Reveal>
          <div className="border-t border-foreground/12 pt-10 md:pt-14 pb-8 grid lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-20 items-start">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-vlt">
                VaultChat v2 · XELIS v1.25.0
              </div>
              <h3 className="mt-4 font-display text-3xl md:text-4xl font-semibold tracking-tight">
                VaultChat
              </h3>
              <p className="mt-4 text-base md:text-lg text-muted-foreground leading-relaxed max-w-xl">
                End-to-end encrypted wallet-to-wallet messaging with X25519 key agreement,
                ChaCha20-Poly1305 authenticated encryption, and hourly on-chain Merkle anchoring.{' '}
                <strong className="text-foreground">One anchor transaction per hour, zero gas per message.</strong>
              </p>
              <div className="mt-5 text-xs font-mono text-muted-foreground">
                X25519 · ChaCha20-Poly1305 · Merkle-anchored
              </div>
            </div>

            <div className="relative max-w-md w-full mx-auto lg:mr-0">
              <div className="absolute -inset-2.5 rounded-[6px] border border-vlt/25 pointer-events-none" />
              <div className="relative rounded-[4px] ring-1 ring-foreground/15 bg-card p-6 shadow-maison">
                <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.18em] text-muted-foreground/75 border-b border-foreground/10 pb-3">
                  <span>Conversation · E2E encrypted</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <div className="mt-5 space-y-2.5">
                  {[
                    { from: 'them', text: '0x4f9a…c2b1 [sealed]', time: '14:01' },
                    { from: 'me', text: '•••••••••••• [X25519]', time: '14:01' },
                    { from: 'them', text: '0x9d3e…1f7a [anchored]', time: '14:02' },
                  ].map((m, i) => (
                    <motion.div
                      key={`feat-chat-${i}`}
                      initial={{ opacity: 0, x: m.from === 'me' ? 14 : -14 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ duration: 0.35, delay: 0.1 + i * 0.08 }}
                      className={`flex ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`max-w-[80%] rounded-[2px] px-3.5 py-2 text-xs font-mono ${
                        m.from === 'me'
                          ? 'bg-vlt/12 border border-vlt/30 text-vlt'
                          : 'bg-muted/70 border border-border text-foreground/85'
                      }`}>
                        <div>{m.text}</div>
                        <div className="text-[9px] opacity-55 mt-0.5">{m.time}</div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Four ecosystem modules */}
        <RevealStagger className="grid md:grid-cols-2 gap-x-16">
          {[
            {
              title: 'PrivacyMixer V6.2.1',
              tag: 'LIVE · Ring 4–32 · XEL',
              desc: 'Fixed-base DLEQ linkable ring signatures over Ristretto255 with Merlin v3 transcripts. Four fixed pools (1 / 10 / 100 / 1,000 XEL), zero trusted setup, Self-Release or optional paid relays.',
              href: '/mixer',
              cta: 'View /mixer',
              live: true,
            },
            {
              title: 'ComplianceModule',
              tag: 'ZK · MiCA · MiFID',
              desc: 'ZK-based selective disclosure verification. Prove regulatory eligibility or solvency without revealing your identity or positions to the network.',
            },
            {
              title: 'Flash Loans',
              tag: 'Atomic · 0 collateral',
              desc: 'Uncollateralized atomic borrows with reentrancy guard. Arbitrage, liquidations, and refinancing settled cleanly within a single block.',
            },
            {
              title: 'Sealed-Bid Auctions',
              tag: 'Commit → reveal',
              desc: 'Confidential commit-reveal liquidations. No front-running, no sniping, no bid stalking — fair price discovery by construction.',
            },
          ].map((f) => (
            <RevealItem key={f.title}>
              <div className="group border-t border-foreground/12 py-8 md:py-10 transition-colors hover:border-vault/40">
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <h3 className="font-display text-xl md:text-2xl font-semibold tracking-tight flex items-center gap-2.5">
                    {f.title}
                    {f.live && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
                  </h3>
                  <span className={`text-[10px] font-mono uppercase tracking-[0.18em] shrink-0 ${f.live ? 'text-emerald-700 font-semibold' : 'text-muted-foreground/75 group-hover:text-vault transition-colors'}`}>
                    {f.tag}
                  </span>
                </div>
                <p className="mt-3 text-sm md:text-[15px] text-muted-foreground leading-relaxed max-w-xl">
                  {f.desc}
                </p>
                {f.href && (
                  <Link
                    href={f.href}
                    className="mt-4 inline-flex items-center gap-1 font-mono text-xs font-semibold text-vault hover:underline underline-offset-4"
                  >
                    {f.cta} <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  )
}
