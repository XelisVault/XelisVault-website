'use client'

import { ArrowUpRight } from 'lucide-react'
import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'
import { GENESIS_ALLOCATION } from '@/lib/xelis/core-v20'

const FEE_SPLIT = [
  {
    label: 'VLT Stakers (veVLT)',
    pct: 45,
    note: 'Real yield in XEL & xUSD streamed pro-rata to lockers via Governance v3.2',
    color: 'var(--vault)',
  },
  {
    label: 'Stability Pool & Buffer',
    pct: 25,
    note: 'Boosts liquidation absorption depth & surplus protection for xUSD peg defense',
    color: 'var(--xusd)',
  },
  {
    label: 'StakedOracle Reporters',
    pct: 15,
    note: 'Sustains permissionless SHA-256 commit-reveal price feeds on XELIS 1.26',
    color: 'var(--vlt)',
  },
  {
    label: 'DAO Treasury & Burn',
    pct: 15,
    note: 'Audits, ecosystem growth & permanent buyback-and-burn under 48h timelock',
    color: 'oklch(0.65 0.015 235)',
  },
]

const VLT_PILLARS = [
  {
    title: 'VLTAsset v1.2 · 10M Hard Cap',
    desc: '10,000,000 VLT hard maximum supply enforced at the XELIS native asset layer (MaxSupplyMode::Fixed). Includes 1.5M founder 10y veVLT lock, 800k 6-address MultiSig airdrop, 800k MultiSig VaultChat reserve, and 180k XVLTConverter pool.',
  },
  {
    title: 'FeeRouter v1.2 · Autonomous Yield',
    desc: 'Every VaultEngine, PSM, PrivacyMixer, and LaunchDEX v2 fee routes autonomously through V7 block-end listeners (45% veVLT Stakers · 25% Stability/Buffer · 15% Oracles · 15% Treasury/Burn).',
  },
  {
    title: 'Governance v3.2 · 100y Lock, 2× Cap',
    desc: 'Lock VLT freely from 1 week up to 100 years while voting & real-yield boost stays strictly capped at 2.0× at 1 year — enabling 10-year founder commitment with zero community dilution and irreversible DAO lock.',
  },
]

export function Vlt() {
  return (
    <section
      id="vlt"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-background"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.12fr_0.88fr] gap-12 items-center">
          <div>
            <Reveal>
              <SectionLabel className="text-vlt">Governance &amp; Real Yield · Core v20.2</SectionLabel>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="mt-6 flex items-center gap-4">
                <div className="w-14 h-14 rounded-[4px] overflow-hidden ring-1 ring-foreground/25 bg-black shrink-0">
                  <img
                    src="/images/xelisvault-logo.png"
                    alt="Official VLT / XELIS Vault Φ logo"
                    width={56}
                    height={56}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h2 className="font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.02] text-foreground">
                    VLT, fixed supply,
                    <span className="block italic font-light text-vlt">engineered to accrue real yield.</span>
                  </h2>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.12}>
              <p className="mt-7 text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl">
                Capped permanently at <strong className="text-foreground font-medium">10,000,000 VLT</strong>.
                Instead of empty emissions, FeeRouter v1.2 channels protocol cash flows directly
                to veVLT lockers, xUSD Stability Pool defenders, and oracle reporters — backed by
                a 10-year on-chain founder lock and a 2-week burn-to-claim legacy XVLT converter.
              </p>
            </Reveal>

            <Reveal delay={0.15}>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="/governance"
                  className="btn-maison-primary inline-flex h-11 items-center gap-2 rounded-[2px] px-5 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
                >
                  Open veVLT &amp; Governance <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href="/convert"
                  className="btn-maison-ink inline-flex h-11 items-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em] border-vlt/45 hover:border-vlt"
                >
                  XVLT → VLT Converter (180k) <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </Reveal>
          </div>

          {/* Realistic obsidian scarcity monolith studio photograph */}
          <Reveal delay={0.14}>
            <div className="relative max-w-[420px] mx-auto lg:ml-auto">
              <div className="relative aspect-[4/3] overflow-hidden border border-border bg-ink shadow-maison">
                <img
                  src="/images/privacy/private-governance.jpg"
                  alt="Faceted black volcanic obsidian hexagonal prism engraved with fine platinum and champagne geometric lines on dark slate"
                  width={1152}
                  height={864}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/90 to-transparent" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                    Plate 04 · Hard Scarcity
                  </span>
                  <span className="font-mono text-[10px] text-foreground/80">
                    10,000,000 VLT Cap
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Canonical 10M VLT Genesis Allocation */}
        <Reveal delay={0.1}>
          <div className="mt-16 border-t border-border pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display text-2xl font-semibold text-foreground">
                  10,000,000 VLT Genesis Allocation
                </h3>
                <p className="text-xs font-mono text-muted-foreground mt-1">
                  Native fixed-cap issuance · 1.5M Founder 10y lock · 800k MultiSig airdrop · 800k MultiSig VaultChat reserve · 180k XVLT converter
                </p>
              </div>
              <a
                href="/governance?tab=genesis"
                className="font-mono text-xs uppercase tracking-[0.14em] text-vlt hover:underline inline-flex items-center gap-1"
              >
                Full Ledger <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div
              className="flex h-9 w-full overflow-hidden border border-border"
              role="img"
              aria-label="10 million VLT genesis allocation: 27% Ecosystem, 20% DAO Treasury, 15% DEX Seed, 15% Founder 10y Lock, 8% MultiSig Airdrop, 8% MultiSig VaultChat Reserve, 5.2% Oracles, 1.8% XVLT Converter"
            >
              {GENESIS_ALLOCATION.map((seg) => (
                <div
                  key={seg.id}
                  style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  title={`${seg.label}: ${seg.amountVlt.toLocaleString('en-US')} VLT (${seg.pct}%)`}
                  className="flex items-center justify-center font-mono text-[10px] font-bold text-black/90 border-r border-black/30 last:border-r-0 overflow-hidden"
                >
                  {seg.pct >= 8 ? `${seg.pct}%` : ''}
                </div>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {GENESIS_ALLOCATION.map((seg) => (
                <div key={seg.id} className="border border-border/80 bg-card/50 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-medium text-foreground">
                      <span
                        className="h-2 w-2 shrink-0"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      {seg.label}
                    </span>
                    <span className="font-mono text-vlt font-semibold tabular-nums">{seg.pct}%</span>
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                    {seg.amountVlt.toLocaleString('en-US')} VLT · {seg.custody}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        {/* FeeRouter 45 / 25 / 15 / 15 Allocation Bar */}
        <Reveal delay={0.12}>
          <div className="mt-14 border-t border-border pt-8">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display text-2xl font-semibold text-foreground">
                  FeeRouter v1.2 Revenue Architecture
                </h3>
                <p className="text-xs font-mono text-muted-foreground mt-1">
                  Deterministic on-chain split across VaultEngine v5.3, PSM v1.1, PrivacyMixer &amp; LaunchDEX v2 fees
                </p>
              </div>
              <div className="font-mono text-xs uppercase tracking-[0.16em] text-vlt">
                45 / 25 / 15 / 15 Split
              </div>
            </div>

            <div
              className="flex h-10 w-full overflow-hidden border border-border"
              role="img"
              aria-label="FeeRouter split: 45% VLT Stakers, 25% Stability Pool & Buffer, 15% Oracle Reporters, 15% Treasury & Burn"
            >
              {FEE_SPLIT.map((seg) => (
                <div
                  key={seg.label}
                  style={{ width: `${seg.pct}%`, backgroundColor: seg.color }}
                  className="flex items-center justify-center font-mono text-xs font-bold text-black/90 border-r border-black/30 last:border-r-0"
                >
                  {seg.pct}%
                </div>
              ))}
            </div>

            <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {FEE_SPLIT.map((seg) => (
                <div key={seg.label} className="border-t border-border/80 pt-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-foreground">{seg.label}</span>
                  </div>
                  <div className="mt-1.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                    {seg.pct}%
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{seg.note}</p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        {/* Three tokenomics pillars */}
        <RevealStagger className="mt-14 grid md:grid-cols-3 gap-x-10 gap-y-8">
          {VLT_PILLARS.map((item, i) => (
            <RevealItem key={item.title}>
              <div className="border-t border-border pt-6 h-full">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-foreground">{item.title}</h3>
                  <span className="font-mono text-[10px] text-vlt">0{i + 1}</span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  )
}
