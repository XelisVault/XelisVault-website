'use client'

import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'

const ORACLE_STAGES = [
  {
    n: '01',
    title: 'Stake Bond & Register',
    desc: 'Independent reporters stake VLT bond on-chain to join the active set. Zero permissioned whitelist — anyone with verifiable market feeds can participate and earn oracle rewards.',
  },
  {
    n: '02',
    title: 'SHA-256 Commit Phase',
    desc: 'Using XELIS 1.26 native Hash::sha256, each reporter submits a blinded commitment H(price ‖ salt ‖ round) before prices become visible — eliminating free-riding and copycat reporting.',
  },
  {
    n: '03',
    title: 'Reveal & Trimmed Median',
    desc: 'Reporters reveal their preimages in the reveal window. StakedOracle v3.2 verifies every hash on-chain, discards extreme tails, and publishes the stake-weighted trimmed median price.',
  },
  {
    n: '04',
    title: 'Slashing & Autonomous Breaker',
    desc: 'Outliers deviating beyond tolerance lose reputation and suffer progressive bond slashing (with a permanent burn share). Single-round jumps or stale rounds trip the V7 circuit breaker automatically.',
  },
]

const ORACLE_METRICS = [
  { label: 'Commit Primitive', value: 'SHA-256', unit: 'Native XELIS 1.26' },
  { label: 'Aggregation', value: 'Trimmed', unit: 'Median consensus' },
  { label: 'Safety Rail', value: 'Breaker', unit: 'V7 auto-pause' },
  { label: 'Attack Penalty', value: 'Slashed', unit: 'Bond burned on-chain' },
]

export function Oracle() {
  return (
    <section
      id="oracle"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-ink/40"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.12fr_0.88fr] gap-12 items-center">
          <div>
            <Reveal>
              <SectionLabel>Decentralized Price Consensus · Core v20.2</SectionLabel>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                StakedOracle v3.2,
                <span className="block italic font-light text-vault">
                  commit-reveal truth on-chain.
                </span>
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-7 text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl">
                No centralized API multisigs. No blind price copying. Built for XELIS 1.26,
                StakedOracle v3.2 pairs native <code className="font-mono text-vault">Hash::sha256</code>{' '}
                commit-reveal rounds with economic slashing and V7 event listeners so VaultEngine v5.3
                always prices XEL collateral with manipulation-resistant precision.
              </p>
            </Reveal>
          </div>

          {/* Minimalist dark titanium meridian instrument */}
          <Reveal delay={0.14}>
            <div className="relative max-w-[380px] mx-auto lg:ml-auto">
              <div className="relative aspect-[3/4] overflow-hidden border border-border bg-ink shadow-maison">
                <img
                  src="/images/privacy/oracle-precision.jpg"
                  alt="Matte black brushed titanium meridian calibration instrument aligned to a vertical luminous needle with fine mint graduation ticks"
                  width={864}
                  height={1152}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 to-transparent" />
                <div className="absolute bottom-3.5 left-4 right-4 flex items-baseline justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                    Plate 05 · Meridian Oracle
                  </span>
                  <span className="font-mono text-[10px] text-foreground/80">
                    Commit → Reveal
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div className="mt-14 grid grid-cols-2 md:grid-cols-4 border-y border-border divide-y md:divide-y-0 md:divide-x divide-border">
            {ORACLE_METRICS.map((s) => (
              <div key={s.label} className="py-6 px-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {s.label}
                </div>
                <div className="mt-2 font-display text-2xl md:text-3xl font-semibold text-vault">
                  {s.value}
                </div>
                <div className="mt-1 font-mono text-xs text-muted-foreground">{s.unit}</div>
              </div>
            ))}
          </div>
        </Reveal>

        <RevealStagger className="mt-14 grid md:grid-cols-2 gap-x-14">
          {ORACLE_STAGES.map((step) => (
            <RevealItem key={step.n}>
              <div className="border-t border-border py-7">
                <div className="flex items-baseline justify-between">
                  <span className="font-display text-3xl font-light text-vault/70 tabular-nums">
                    {step.n}
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    Stage {step.n} / 04
                  </span>
                </div>
                <h3 className="mt-3 font-display text-xl font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
              </div>
            </RevealItem>
          ))}
        </RevealStagger>
      </div>
    </section>
  )
}
