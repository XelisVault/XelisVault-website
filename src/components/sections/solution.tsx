'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'

const PILLARS = [
  {
    title: 'PrivacyMixer V6.2.1',
    desc: 'Fixed-base DLEQ linkable ring signatures over Ristretto255 and Merlin v3 transcripts. Four fixed pools (1 / 10 / 100 / 1,000 XEL), uniform cooldown, zero trusted setup, and review the withdrawal conditions before depositing.',
    tag: 'Ristretto255 · Merlin v3',
    live: true,
    href: '/mixer',
  },
  {
    title: 'VaultLaunch + LaunchDEX v2',
    desc: 'Community-validated launches, bonding curves, atomic graduation, and permanent-liquidity AMM pools with protocol-locked seed floors. Providers earn 50% of swap fees with zero rug geometry.',
    tag: 'Permanent Liquidity AMM',
    live: true,
    href: '/launch',
  },
  {
    title: 'Confidential Lending',
    desc: 'Deposit XEL collateral and borrow xUSD without revealing your position, LTV, or liquidation threshold. Powered by XELIS v1.25.0 native Twisted ElGamal homomorphic encryption.',
    tag: 'VaultEngine v4',
    live: false,
  },
  {
    title: 'Private Stablecoin & Oracle',
    desc: 'xUSD maintains a $1 peg via the Peg Stability Module and overcollateralized vaults, priced by StakedOracle v2 — a stake-secured trimmed median feed with progressive slashing.',
    tag: 'xUSD + StakedOracle v2',
    live: false,
  },
  {
    title: 'Encrypted Messaging',
    desc: 'VaultChat v2 delivers true end-to-end encrypted wallet-to-wallet messaging using X25519 key exchange and ChaCha20-Poly1305, batch-anchored on-chain via Merkle roots.',
    tag: 'VaultChat v2 · E2E',
    live: false,
  },
  {
    title: 'On-Chain Governance',
    desc: 'VLT holders govern protocol parameters with private stake-weighted ballots, a 48h timelock on execution, and a Guardian multisig for emergency circuit breaking.',
    tag: 'Governance v2 · VLT',
    live: false,
  },
]

export function Solution() {
  return (
    <section
      id="protocol"
      className="relative py-20 md:py-28 px-5 md:px-8 bg-background overflow-hidden"
    >
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-25" />
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[820px] h-[420px] glow-vault" />

      <div className="relative max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-end">
          <div className="max-w-3xl">
            <Reveal>
              <SectionLabel>The Protocol</SectionLabel>
            </Reveal>
            <Reveal delay={0.08}>
              <h2 className="mt-6 font-display text-4xl md:text-6xl lg:text-7xl font-medium tracking-[-0.02em] leading-[1.02]">
                Six pillars of a{' '}
                <span className="italic font-light text-gradient-vault">truly private</span>{' '}
                financial stack
              </h2>
            </Reveal>
            <Reveal delay={0.14}>
              <p className="mt-8 text-lg text-muted-foreground leading-relaxed">
                Two suites are already live on XELIS mainnet today — PrivacyMixer V6.2.1
                and VaultLaunch + LaunchDEX. The remaining v1.25.0 engines are built,
                hardened, and scheduled for the June–July 2027 full-protocol drop.
              </p>
            </Reveal>
          </div>

          <Reveal delay={0.18} className="hidden lg:block">
            <div className="relative max-w-[300px] ml-auto">
              <div className="absolute -inset-2.5 rounded-[6px] border border-vault/30 pointer-events-none" />
              <div className="relative aspect-[3/4] overflow-hidden rounded-[4px] ring-1 ring-foreground/15 shadow-maison">
                <img
                  src="/images/privacy/crypto-layers.jpg"
                  alt="Data-center corridor representing layered confidential protocol architecture"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-ink-foreground">
                  <div className="font-display italic text-sm">Engineered in layers.</div>
                  <div className="text-[9px] font-mono uppercase tracking-[0.18em] opacity-90 mt-0.5 text-emerald-300">
                    PrivacyMixer V6.2.1 + VaultLaunch LIVE
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Six pillars numbered index */}
        <div className="mt-16 md:mt-20">
          <Reveal>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-muted-foreground/70 pb-3 border-b border-foreground/10">
              The pillars, in order of consequence
            </div>
          </Reveal>
          <RevealStagger>
            {PILLARS.map((p, i) => (
              <RevealItem key={p.title}>
                <div className="group grid md:grid-cols-[110px_1fr] gap-x-10 border-b border-foreground/10 py-8 md:py-9 transition-all duration-200 hover:bg-vault/[0.025] hover:px-3 -mx-0 md:hover:-mx-3">
                  <div className="font-display text-5xl md:text-6xl font-light text-vault/45 group-hover:text-vault/85 transition-colors tabular-nums">
                    0{i + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <h3 className="font-display text-2xl md:text-3xl font-semibold tracking-tight transition-transform duration-200 group-hover:translate-x-0.5">
                        {p.title}
                      </h3>
                      {p.live && (
                        <span className="inline-flex items-center gap-1.5 border border-emerald-700/25 bg-emerald-50 px-2.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-emerald-800">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          Live on Mainnet
                        </span>
                      )}
                      <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-vault/70 group-hover:text-vault transition-colors">
                        {p.tag}
                      </span>
                      {p.href && (
                        <Link
                          href={p.href}
                          className="ml-auto hidden sm:inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-vault hover:underline underline-offset-4"
                        >
                          Open <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                    <p className="mt-3 text-sm md:text-[15px] text-muted-foreground leading-relaxed max-w-2xl">
                      {p.desc}
                    </p>
                  </div>
                </div>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>

        {/* Protocol figures band */}
        <Reveal delay={0.12}>
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 border-t border-b border-foreground/12">
            {[
              { value: '4', label: 'Mainnet Contracts Live', sub: 'Mixer V6.2.1 · Launch · DEX · Community' },
              { value: '4', label: 'Anonymity Pools', sub: '1 · 10 · 100 · 1,000 XEL' },
              { value: '5s', label: 'Block Finality', sub: 'XELIS BlockDAG' },
              { value: '10M', label: 'VLT Fixed Supply', sub: 'Deflationary · MIT' },
            ].map((s) => (
              <div key={s.label} className="py-6 md:py-8 px-5 md:px-6 md:border-l md:first:border-l-0 border-foreground/10">
                <div className="font-display text-3xl md:text-4xl font-semibold text-gradient-vault">
                  {s.value}
                </div>
                <div className="mt-2 text-sm font-medium">{s.label}</div>
                <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider mt-0.5">
                  {s.sub}
                </div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
