'use client'

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'

const PILLARS = [
  {
    title: 'PrivacyMixer V6.2.1',
    desc: 'Fixed-base DLEQ linkable ring signatures over Ristretto255 with Merlin v3 transcripts. Four fixed XEL pools (1 / 10 / 100 / 1,000 XEL), uniform cooldown, zero trusted setup, plus the Daily 1 XEL Giveaway.',
    tag: 'Ristretto255 · Merlin v3',
    status: 'Live on Mainnet',
    statusTone: 'live' as const,
    href: '/mixer',
  },
  {
    title: 'LaunchDEX v2 + VaultLaunch',
    desc: 'Community-validated token launches, bonding curves, and permanent-liquidity AMM pools. Currently undergoing a complete LP-accounting security overhaul and audit preparation before v2 deployment.',
    tag: 'Security Upgrade Track',
    status: 'Hardening v2',
    statusTone: 'upgrade' as const,
    href: '/launch',
  },
  {
    title: 'VaultEngine v5.3 + PSM v1.1',
    desc: 'Overcollateralized XEL vaults (200% MCR, 150% LCR, 220% Recovery Mode), 1:1 capped PegStabilityModule, Stability Pool instant debt absorption, BTreeStore redemptions at $1, and governed native xUSD upgrades.',
    tag: 'Core v20.2 · XELIS 1.26',
    status: 'Verified · Jun–Jul 2027',
    statusTone: 'upcoming' as const,
    href: '/solvency',
  },
  {
    title: 'StakedOracle v3.2',
    desc: 'Permissionless two-phase commit-reveal price feeds powered by native XELIS 1.26 Hash::sha256, trimmed median consensus, outlier slashing, and automatic V7 circuit-breaker pause rails.',
    tag: 'SHA-256 Commit-Reveal',
    status: 'Verified · Jun–Jul 2027',
    statusTone: 'upcoming' as const,
    href: '/#oracle',
  },
  {
    title: 'veVLT Governance v3.2 + XVLTConverter',
    desc: 'Fixed 10M VLT supply, 1w–100y locks (2× boost cap at 1y) with 45% FeeRouter v1.2 XEL + xUSD real yield, 1.5M founder 10-year lock, 800k 6-address MultiSig airdrop, and 2-week 180k XVLT converter.',
    tag: 'Real Yield · 10M Fixed Cap',
    status: 'Portal Ready · Jun–Jul 2027',
    statusTone: 'upcoming' as const,
    href: '/governance',
  },
  {
    title: 'VaultChat v2.1',
    desc: 'End-to-end encrypted wallet-to-wallet messaging and sealed dead-drop communication using X25519 key agreement and ChaCha20-Poly1305 authenticated ciphertexts anchored on-chain.',
    tag: 'X25519 · ChaCha20',
    status: 'Testnet · Jun–Jul 2027',
    statusTone: 'upcoming' as const,
    href: '/#vaultchat',
  },
]

const BADGE_CLASS = {
  live: 'border-vault/45 bg-vault/12 text-vault',
  upgrade: 'border-vlt/45 bg-vlt/12 text-vlt',
  upcoming: 'border-border bg-card text-muted-foreground',
}

export function Solution() {
  return (
    <section
      id="protocol"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-background"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-end">
          <div className="max-w-3xl">
            <Reveal>
              <SectionLabel>Protocol Architecture</SectionLabel>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                Six modules of a{' '}
                <span className="italic font-light text-vault">sovereign financial stack.</span>
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-7 text-base md:text-lg text-muted-foreground leading-relaxed">
                Built from first principles in Silex for XELIS BlockDAG. PrivacyMixer V6.2.1
                is live on mainnet today; LaunchDEX v2 is being hardened; and the complete
                Core v20.2 suite for <strong className="text-foreground font-medium">XELIS 1.26 (xelis-vm v2.0.0)</strong>{' '}
                is verified 263/263 PASS on testnet ahead of external audit and official mainnet
                expansion in June–July 2027.
              </p>
            </Reveal>
          </div>

          {/* Bespoke realistic architectural glass & basalt layers plate */}
          <Reveal delay={0.14} className="hidden lg:block">
            <div className="relative max-w-[380px] ml-auto">
              <div className="relative aspect-[4/3] overflow-hidden border border-border bg-ink shadow-maison">
                <img
                  src="/images/privacy/crypto-layers.jpg"
                  alt="Parallel translucent smoked glass slabs and volcanic basalt monoliths bisected by a fine luminous meridian light beam"
                  width={1152}
                  height={864}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                    Plate 02 · Layered Isolation
                  </span>
                  <span className="font-mono text-[10px] text-foreground/80">
                    XELIS 1.26 · V7
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Six numbered protocol pillars */}
        <div className="mt-16">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground pb-3 border-b border-border">
            Modules · Production &amp; Core v20.2 Release Track
          </div>
          <RevealStagger>
            {PILLARS.map((p, i) => (
              <RevealItem key={p.title}>
                <div className="group grid md:grid-cols-[96px_1fr] gap-x-8 border-b border-border py-7 md:py-8 transition-colors hover:bg-card/45 px-2 -mx-2">
                  <div className="font-display text-4xl md:text-5xl font-light text-muted-foreground/50 group-hover:text-vault transition-colors tabular-nums">
                    0{i + 1}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                      <h3 className="font-display text-2xl md:text-[28px] font-semibold tracking-tight text-foreground">
                        {p.title}
                      </h3>
                      <span
                        className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${BADGE_CLASS[p.statusTone]}`}
                      >
                        {p.status}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        {p.tag}
                      </span>
                      {p.href && (
                        <Link
                          href={p.href}
                          className="ml-auto hidden sm:inline-flex items-center gap-1 font-mono text-xs text-vault hover:underline underline-offset-4"
                        >
                          Inspect <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                    <p className="mt-3 text-sm md:text-[15px] text-muted-foreground leading-relaxed max-w-3xl">
                      {p.desc}
                    </p>
                  </div>
                </div>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </div>
    </section>
  )
}
