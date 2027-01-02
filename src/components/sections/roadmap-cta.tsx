'use client'

import { Github, Twitter, MessageCircle, ArrowUpRight, ArrowUp } from 'lucide-react'
import { Reveal, RevealStagger, RevealItem, SectionLabel } from '@/components/site/reveal'
import { useDemo } from '@/lib/demo-store'
import { QuestLogoTrigger } from '@/components/quest/quest-logo-trigger'
import { useLaunchStatus } from '@/components/app/launch-gate'

const MILESTONES = [
  {
    phase: 'Complete',
    status: 'done' as const,
    date: 'Q1–Q3 2026',
    title: 'Cryptographic Foundations & R&D',
    items: [
      'Initial Silex protocol research, XSWD wallet integration & native Twisted ElGamal validation',
      'PrivacyMixer V4 → V5 architecture iterations, threat modeling & Merlin transcript design',
      'Launch of The Observatory — real-time XELIS mainnet BlockDAG explorer',
      'Full open-source MIT repository, reproducible SDK tooling & CI verification harness',
    ],
  },
  {
    phase: 'Live on Mainnet',
    status: 'live' as const,
    date: 'Dec 2026',
    title: 'PrivacyMixer V6.2.1 & Daily 1 XEL Giveaway',
    items: [
      'Deployed live on XELIS mainnet (contract 1ad2e6be…d37d) with Ristretto255 DLEQ ring signatures (k = 4–32)',
      'Merlin v3 Fiat-Shamir transcripts binding contract, denomination, recipient, fee & ring members',
      'Four fixed anonymity pools (1 / 10 / 100 / 1,000 XEL), uniform cooldown & zero deposit fee',
      'Genesix Desktop XSWD + Web/Mobile E2E QR Relay wallet support & Daily 1 XEL cryptographic challenge',
    ],
  },
  {
    phase: 'In Progress',
    status: 'active' as const,
    date: 'Q1 2027',
    title: 'LaunchDEX v2 Hardening & Core v20.2 (XELIS 1.26) Testnet',
    items: [
      'LaunchDEX v2 & VaultLaunch security overhaul: hardened LP share accounting, invariant proofs & fuzz suite',
      'Full Core v20.2 suite compiled & verified 263/263 PASS on XELIS 1.26 (xelis-vm v2.0.0 / BlockVersion::V7)',
      'Verified VaultEngine v5.3, PegStabilityModule v1.1, StakedOracle v3.2, FeeRouter v1.2 & governed native xUSD handoff',
      'Verified Governance v3.2 (1w–100y locks, 2× boost cap at 1y, 1.5M founder 10y lock) & XVLTConverter v1.0.0 (2-week burn pool)',
    ],
  },
  {
    phase: 'Planned',
    status: 'pending' as const,
    date: 'Q2 2027',
    title: 'Independent External Security Audit',
    items: [
      'Independent third-party review covering LaunchDEX v2, VaultLaunch, VaultEngine v5.3, PSM v1.1 & StakedOracle v3.2',
      'Public audit report publication & full remediation verification prior to mainnet deployment',
      'Incentivized public testnet stress-test campaign for oracle reporters, Stability Pool liquidators & veVLT voters',
      'Bug bounty program & final mainnet parameter calibration',
    ],
  },
  {
    phase: 'Target Release',
    status: 'target' as const,
    date: 'Jun–Jul 2027',
    title: 'Official Full Mainnet Expansion',
    items: [
      'Mainnet launch of xUSD vaults (VaultEngine v5.3), PegStabilityModule v1.1, Stability Pool & BTreeStore $1 floor',
      'Mainnet activation of VLT (10M cap), 1.5M founder 10y lock, 800k 6-address MultiSig airdrop & 2-week 180k XVLTConverter',
      'FeeRouter v1.2 (45/25/15/15 real yield in XEL + xUSD), Governance v3.2 & StakedOracle v3.2 live on mainnet',
      'Audited LaunchDEX v2 & VaultLaunch redeployment with permanent locked liquidity floors + VaultChat v2.1',
    ],
  },
  {
    phase: 'Horizon',
    status: 'pending' as const,
    date: 'H2 2027+',
    title: 'Autonomous DAO & Ecosystem Expansion',
    items: [
      'Irreversible lock_governance() transition to full veVLT holder control with 48h timelock & governed VM migrations',
      'Multi-collateral vault support & community-governed oracle feed expansion',
      'Optional zero-knowledge selective disclosure compliance modules for institutional users',
      'Ecosystem SDKs for third-party confidential dApps built atop xUSD & XELIS BlockDAG',
    ],
  },
]

const STATUS_STYLE = {
  done: { dot: 'bg-muted-foreground', text: 'text-muted-foreground' },
  live: { dot: 'bg-vault', text: 'text-vault' },
  active: { dot: 'bg-vlt', text: 'text-vlt' },
  target: { dot: 'bg-xusd', text: 'text-xusd' },
  pending: { dot: 'bg-foreground/30', text: 'text-muted-foreground' },
}

export function Roadmap() {
  return (
    <section
      id="roadmap"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-ink/40"
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-3xl">
          <Reveal>
            <SectionLabel>Roadmap · 2026 – 2027</SectionLabel>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
              PrivacyMixer live today.
              <span className="block italic font-light text-vault">
                Audited full suite in June–July 2027.
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed">
              Security before speed. Every upcoming Core v20.2 contract and LaunchDEX v2 upgrade
              moves through public XELIS 1.26 testnet validation and independent external audit
              ahead of official mainnet expansion.
            </p>
          </Reveal>
        </div>

        <div className="mt-14">
          <RevealStagger>
            {MILESTONES.map((m) => {
              const s = STATUS_STYLE[m.status]
              return (
                <RevealItem key={m.title}>
                  <div className="border-t border-border py-8 md:py-9">
                    <div className="grid md:grid-cols-[190px_1fr] gap-x-10 gap-y-4">
                      <div className="flex items-baseline gap-3 md:block">
                        <div className="font-mono text-sm font-medium text-foreground tabular-nums">
                          {m.date}
                        </div>
                        <div
                          className={`mt-1.5 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] ${s.text}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
                          {m.phase}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-xl md:text-2xl font-semibold tracking-tight text-foreground">
                          {m.title}
                        </h3>
                        <ul className="mt-4 grid md:grid-cols-2 gap-x-10 gap-y-2.5">
                          {m.items.map((item, j) => (
                            <li
                              key={j}
                              className="flex items-baseline gap-3 text-sm text-muted-foreground leading-relaxed"
                            >
                              <span className="font-mono text-[10px] text-vault/70 shrink-0 tabular-nums">
                                0{j + 1}
                              </span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </RevealItem>
              )
            })}
          </RevealStagger>
        </div>
      </div>
    </section>
  )
}

export function CTA() {
  const openApp = useDemo((s) => s.openApp)
  const { isLaunched } = useLaunchStatus()

  return (
    <section
      id="cta"
      className="relative py-24 md:py-32 px-5 md:px-8 border-t border-border bg-ink overflow-hidden"
    >
      {/* Bespoke architectural colonnade backdrop */}
      <div className="absolute inset-0 opacity-35" aria-hidden="true">
        <img
          src="/images/privacy/cipher-texture.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-center"
        />
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-ink/85 via-ink/60 to-ink"
      />

      <div className="relative max-w-4xl mx-auto text-center">
        <Reveal>
          <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-vault">
            PrivacyMixer V6.2.1 Live · Core v20.2 Verified on XELIS 1.26
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <h2 className="mt-6 font-display text-4xl sm:text-6xl md:text-7xl font-medium tracking-[-0.025em] leading-[1.02] text-foreground">
            Privacy in finance
            <span className="block italic font-light text-vault mt-1">
              should never be optional.
            </span>
          </h2>
        </Reveal>

        <Reveal delay={0.14}>
          <p className="mt-7 max-w-2xl mx-auto text-base md:text-lg text-muted-foreground leading-relaxed">
            Use PrivacyMixer V6.2.1 on XELIS mainnet today, preview the veVLT governance portal
            and XVLT → VLT converter, or inspect the open-source Core v20.2 Silex contracts ahead
            of the June–July 2027 mainnet expansion.
          </p>
        </Reveal>

        <Reveal delay={0.2}>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
            <a
              href="/mixer"
              className="btn-maison-primary inline-flex h-12 items-center gap-2 rounded-[2px] px-7 text-sm font-semibold"
            >
              Open PrivacyMixer V6.2.1
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/governance"
              className="btn-maison-ink inline-flex h-12 items-center gap-2 rounded-[2px] px-6 text-sm font-medium border-vlt/40 hover:border-vlt"
            >
              veVLT &amp; Governance
            </a>
            <a
              href="/convert"
              className="btn-maison-ink inline-flex h-12 items-center gap-2 rounded-[2px] px-6 text-sm font-medium"
            >
              XVLT → VLT Converter
            </a>
            {isLaunched && (
              <button
                type="button"
                onClick={() => openApp()}
                className="btn-maison-ink inline-flex h-12 items-center rounded-[2px] px-6 text-sm font-medium"
              >
                Testnet App
              </button>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function Footer() {
  const columns = [
    {
      title: 'Protocol',
      links: [
        { label: 'PrivacyMixer V6.2.1', href: '/mixer' },
        { label: 'veVLT & Governance', href: '/governance' },
        { label: 'XVLT → VLT Converter', href: '/convert' },
        { label: 'Proof of Solvency', href: '/solvency' },
        { label: 'Daily 1 XEL Giveaway', href: '/mixer/giveaway' },
        { label: 'Launchpad & DEX v2', href: '/launch' },
        { label: 'xUSD Stablecoin', href: '/#xusd' },
        { label: 'StakedOracle v3.2', href: '/#oracle' },
        { label: 'Core v20.2 Contracts', href: '/#contracts' },
      ],
    },
    {
      title: 'Resources',
      links: [
        { label: 'The Observatory Explorer', href: '/explorer' },
        { label: 'Documentation', href: '/docs' },
        { label: 'Security & Audits', href: '/security' },
        { label: 'Dual xUSD Simulator', href: '/vault-simulator' },
        { label: 'Developers', href: '/developers' },
        { label: 'Learn Cryptography', href: '/learn' },
        { label: 'Compare Protocols', href: '/compare' },
      ],
    },
    {
      title: 'Community',
      links: [
        { label: 'Community Hub', href: '/community' },
        { label: 'Mainnet HQ · 2027', href: '/mainnet' },
        { label: 'About', href: '/about' },
        { label: 'Hall of Fame', href: '/contributors' },
        { label: 'Discord', href: 'https://discord.gg/UHpYAWbG', ext: true },
        { label: 'Twitter / X', href: 'https://x.com/xelisvault', ext: true },
        { label: 'GitHub', href: 'https://github.com/XelisVault/xelis-vault', ext: true },
      ],
    },
    {
      title: 'References',
      links: [
        { label: 'Whitepaper', href: 'https://github.com/XelisVault/xelis-vault/blob/main/legacy/docs/WHITEPAPER.md', ext: true },
        { label: 'Security Policy', href: 'https://github.com/XelisVault/xelis-vault/blob/main/docs/SECURITY.md', ext: true },
        { label: 'XELIS Docs', href: 'https://docs.xelis.io', ext: true },
        { label: 'XSWD Protocol', href: 'https://docs.xelis.io/features/wallet/xswd', ext: true },
        { label: 'Silex Language', href: 'https://docs.xelis.io/features/smart-contracts/silex', ext: true },
      ],
    },
  ]

  return (
    <footer className="relative bg-ink border-t border-border">
      <div className="max-w-7xl mx-auto px-5 md:px-8 pt-16 pb-8">
        <div className="grid grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] gap-10">
          {/* Official Φ brand mark + Quest trigger preserved */}
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2.5">
              <QuestLogoTrigger />
              <span className="font-display font-semibold text-lg tracking-[-0.015em] text-foreground">
                XELIS<span className="text-vault font-normal">Vault</span>
              </span>
            </div>
            <p className="mt-5 text-sm text-muted-foreground leading-relaxed max-w-xs">
              Sovereign confidential finance native to the XELIS BlockDAG. Encrypted by
              default, open-source under MIT, verifiable on-chain.
            </p>
            <div className="mt-6 flex items-center gap-2.5">
              {[
                { icon: Github, href: 'https://github.com/XelisVault/xelis-vault', label: 'GitHub' },
                { icon: Twitter, href: 'https://x.com/xelisvault', label: 'Twitter' },
                { icon: MessageCircle, href: 'https://discord.gg/UHpYAWbG', label: 'Discord' },
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="w-9 h-9 border border-border hover:border-vault flex items-center justify-center text-muted-foreground hover:text-vault transition-colors"
                >
                  <s.icon className="w-4 h-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {col.title}
              </div>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <a
                      href={l.href}
                      target={l.ext ? '_blank' : undefined}
                      rel={l.ext ? 'noreferrer' : undefined}
                      className="inline-flex items-center gap-1 text-sm text-foreground/80 hover:text-vault transition-colors"
                    >
                      {l.label}
                      {l.ext && <ArrowUpRight className="w-3 h-3 opacity-55" aria-hidden="true" />}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex justify-center">
          <a
            href="/#top"
            className="group inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground hover:text-vault transition-colors"
            aria-label="Back to top"
          >
            <ArrowUp className="w-3.5 h-3.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
            Back to top
          </a>
        </div>

        {/* Bottom bar with subtle, low-profile entry to the XEL Price Trajectory Simulator */}
        <div className="mt-6 pt-6 border-t border-border/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-[11px] font-mono text-muted-foreground">
          <div>
            © 2026–2027 XELIS Vault · MIT License · Native Confidential Finance on XELIS BlockDAG
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>Full Core v20.2 Mainnet Target: Jun–Jul 2027</span>
            <span className="text-foreground/20">·</span>
            <a
              href="/outlook"
              className="text-muted-foreground/80 hover:text-vault transition-colors"
              title="Interactive XEL multi-year adoption & supply-shock simulator"
            >
              λ XEL Trajectory
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
