'use client'

import { ArrowUpRight } from 'lucide-react'
import { Reveal, SectionLabel } from '@/components/site/reveal'

const PEG_DEFENSES = [
  {
    n: '01',
    title: 'Overcollateralized VaultEngine v5.3',
    desc: 'Every CDP-minted xUSD is backed by native XEL at a 200% Minimum Collateral Ratio (150% LCR liquidation threshold, 220% Recovery Mode), with Global Settlement isolated from PSM supply and governed native xUSD handoff.',
  },
  {
    n: '02',
    title: 'Capped PegStabilityModule v1.1',
    desc: 'Governance-whitelisted decentralized reserves (e.g. bridged DAI / LUSD) enable 1:1 peg arbitrage under strict dual debt ceilings (per-asset + VaultEngine cap) with ungated 1:1 exits even if paused.',
  },
  {
    n: '03',
    title: 'Stability Pool & BTreeStore $1 Floor',
    desc: 'Stability Pool depositors absorb undercollateralized debt atomically for discounted XEL + 25% real yield, while anyone can redeem xUSD for $1 of XEL via XELIS 1.26 BTreeStore ordering.',
  },
  {
    n: '04',
    title: 'PrivacyMixerAsset xUSD Pools & V7 CB',
    desc: 'Optional fixed-denomination xUSD privacy pools (10 / 100 / 1,000 / 10,000 xUSD) use Ristretto255 DLEQ LSAG rings with asset-bound Merlin v3 transcripts, protected by StakedOracle v3.2 circuit breakers.',
  },
]

export function Xusd() {
  return (
    <section
      id="xusd"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-ink/40"
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-[1.08fr_0.92fr] gap-12 lg:gap-16 items-center">
          {/* Left: Official xUSD mark + peg architecture */}
          <div>
            <Reveal>
              <SectionLabel className="text-xusd">Confidential Stablecoin · Core v20.2</SectionLabel>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="mt-6 flex items-center gap-4">
                <div className="w-16 h-16 rounded-[4px] overflow-hidden ring-1 ring-xusd/45 bg-[#040509] shrink-0">
                  <img
                    src="/images/xusd-mark.png"
                    alt="Official xUSD confidential stablecoin logo"
                    width={64}
                    height={64}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h2 className="font-display text-5xl md:text-6xl font-semibold tracking-[-0.03em] text-xusd leading-none">
                    xUSD
                  </h2>
                  <div className="mt-1.5 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    USD-Pegged · Encrypted Transfers · Dual-Track Backing
                  </div>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.12}>
              <p className="mt-7 text-base md:text-lg text-muted-foreground leading-relaxed">
                xUSD is the confidential, overcollateralized stablecoin native to XELIS Vault.
                Every transfer inherits XELIS Layer-1 Twisted ElGamal encryption — amounts and
                balances remain private by default — while four interlocking Core v20.2 defenses
                hold the $1.00 equilibrium even under severe market stress.
              </p>
            </Reveal>

            {/* Dual-track xUSD access */}
            <Reveal delay={0.14}>
              <div className="mt-8 grid sm:grid-cols-2 gap-4">
                <div className="border border-xusd/40 bg-xusd/5 p-5 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                      Track 01 · Everyday Users
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold text-foreground">
                      1-Click Swap &amp; PSM
                    </h3>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                      Buy or exit xUSD in one transaction via LaunchDEX v2 (XEL ↔ xUSD) or the
                      1:1 PegStabilityModule. Zero LTV tracking, zero liquidation risk.
                    </p>
                  </div>
                  <a
                    href="/vault-simulator?tab=swap"
                    className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-xusd hover:underline underline-offset-4"
                  >
                    Simulate 1-Click Swap <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>

                <div className="border border-vault/40 bg-vault/5 p-5 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                      Track 02 · XEL Holders &amp; Borrowers
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold text-foreground">
                      VaultEngine v5.3 CDP
                    </h3>
                    <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                      Lock native XEL at ≥ 201% safe CR to mint xUSD without selling spot exposure,
                      or deposit into the Stability Pool for liquidation XEL + real yield.
                    </p>
                  </div>
                  <a
                    href="/vault-simulator?tab=cdp"
                    className="mt-4 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-vault hover:underline underline-offset-4"
                  >
                    Simulate CDP Vault <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </Reveal>

            <div className="mt-10 divide-y divide-border border-t border-border">
              {PEG_DEFENSES.map((m, i) => (
                <Reveal key={m.n} delay={0.08 + i * 0.05}>
                  <div className="py-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="font-display font-semibold text-lg text-foreground">{m.title}</h3>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd shrink-0">
                        {m.n}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{m.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="/solvency"
                className="btn-maison-primary inline-flex h-10 items-center gap-2 rounded-[2px] px-5 text-xs font-mono uppercase tracking-[0.14em]"
              >
                Live Proof of Solvency <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a
                href="/compare"
                className="btn-maison-ink inline-flex h-10 items-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em]"
              >
                Compare vs Zano fUSD <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Realistic Leica optical prism studio photograph */}
          <Reveal delay={0.14}>
            <div className="relative max-w-[440px] mx-auto lg:ml-auto">
              <div className="relative aspect-[3/4] overflow-hidden border border-border bg-ink shadow-maison-lg">
                <img
                  src="/images/privacy/encrypted-transfer.jpg"
                  alt="Optical crown glass prism and matte black anodized counterweight resting on honed dark slate with a refracted mint-cyan beam"
                  width={864}
                  height={1152}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                      Plate 03 · Peg Equilibrium
                    </div>
                    <div className="mt-1 font-display italic text-sm text-foreground/95">
                      Backed by native XEL. Defended by math.
                    </div>
                  </div>
                  <img
                    src="/images/xusd-mark.png"
                    alt="xUSD mark"
                    width={32}
                    height={32}
                    className="w-8 h-8 rounded-[2px] ring-1 ring-xusd/35 shrink-0 bg-[#040509] object-contain"
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Key parameters strip */}
        <Reveal delay={0.14}>
          <div className="mt-16 grid grid-cols-2 md:grid-cols-4 border-y border-border divide-y md:divide-y-0 md:divide-x divide-border">
            {[
              { value: '$1.00', label: 'Target Equilibrium', sub: 'BTreeStore + Capped PSM', color: 'text-xusd' },
              { value: '200%', label: 'Min Collateral Ratio', sub: '150% LCR · 220% Recovery', color: 'text-vault' },
              { value: '10–10k', label: 'xUSD Privacy Pools', sub: 'Ristretto255 DLEQ LSAG', color: 'text-vlt' },
              { value: '100%', label: 'On-Chain Solvency', sub: 'Verify live at /solvency', color: 'text-foreground' },
            ].map((s) => (
              <div key={s.label} className="py-6 px-5">
                <div className={`font-display text-3xl font-semibold tabular-nums ${s.color}`}>
                  {s.value}
                </div>
                <div className="mt-2 text-sm font-medium text-foreground">{s.label}</div>
                <div className="text-xs text-muted-foreground font-mono mt-1">{s.sub}</div>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  )
}
