'use client'

import { useState } from 'react'
import { ArrowUpRight, Search } from 'lucide-react'
import { Reveal, SectionLabel } from '@/components/site/reveal'

interface ContractItem {
  name: string
  version: string
  status: 'mainnet' | 'hardening' | 'core-v20'
  file: string
  desc: string
  highlights: string
}

const CONTRACTS: ContractItem[] = [
  {
    name: 'PrivacyMixerV62',
    version: 'v6.2.1',
    status: 'mainnet',
    file: 'releases/mixer-v6.2/PrivacyMixerV62.slx',
    desc: 'Fixed-base DLEQ linkable ring signatures over Ristretto255 with Merlin v3 transcripts. Four fixed pools (1 / 10 / 100 / 1,000 XEL), uniform cooldown, and on-chain solvency accounting.',
    highlights: 'Live on XELIS Mainnet · 1ad2e6be…d37d',
  },
  {
    name: 'LaunchDEX',
    version: 'v2 (Hardening)',
    status: 'hardening',
    file: 'contracts/dex/LaunchDEX.slx',
    desc: 'Constant-product permanent-liquidity AMM for graduated launches. Undergoing full LP-accounting security remediation, invariant fuzzing, and external audit preparation.',
    highlights: 'Security upgrade before v2 redeployment',
  },
  {
    name: 'VaultLaunch',
    version: 'v4+ (Hardening)',
    status: 'hardening',
    file: 'contracts/launchpad/VaultLaunch.slx',
    desc: 'Community-validated token launchpad with native confidential asset creation, bonding curves, and atomic graduation into LaunchDEX v2.',
    highlights: 'Paired with LaunchDEX v2 audit track',
  },
  {
    name: 'VaultEngine',
    version: 'v5.3 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/vault/VaultEngine.slx',
    desc: 'Overcollateralized XEL → xUSD CDP engine with 200% MCR, 150% LCR, 220% Recovery Mode, Stability Pool liquidations, BTreeStore $1 redemptions, V7 circuit-breaker listeners, and governed native xUSD handoff.',
    highlights: 'XELIS 1.26 · 600k CB gas · governed migration',
  },
  {
    name: 'PegStabilityModule',
    version: 'v1.1 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/psm/PegStabilityModule.slx',
    desc: '1:1 xUSD Peg Stability Module backed by governance-whitelisted decentralized reserve assets under strict dual debt ceilings, routing 0.10% fees to FeeRouter with governed engine re-pointing & ungated exits.',
    highlights: '1:1 reserve · dual caps · ungated exit',
  },
  {
    name: 'PrivacyMixerAsset',
    version: 'v1.0 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/mixer/PrivacyMixerAsset.slx',
    desc: 'Self-contained fixed-denomination privacy pools for xUSD (10 / 100 / 1,000 / 10,000 xUSD) using Ristretto255 DLEQ LSAG rings and asset-bound Merlin v3 transcripts.',
    highlights: '0 cross-calls · asset-bound transcripts',
  },
  {
    name: 'StakedOracle',
    version: 'v3.2 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/oracle/StakedOracle.slx',
    desc: 'Permissionless stake-secured price consensus using native XELIS 1.26 Hash::sha256 commit-reveal rounds, trimmed median aggregation, outlier slashing, V7 auto-pause events, and governed migration.',
    highlights: 'SHA-256 commit-reveal · V7 auto-pause',
  },
  {
    name: 'VLTAsset',
    version: 'v1.2 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/token/VLTAsset.slx',
    desc: 'Native 10,000,000 hard-capped VLT governance and real-yield token contract with MaxSupplyMode::Fixed enforcement, governed migration, and permanent burn sinks.',
    highlights: '10M fixed cap · deflationary burn',
  },
  {
    name: 'XVLTConverter',
    version: 'v1.0 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/token/XVLTConverter.slx',
    desc: 'Immutable 2-week burn-to-claim pro-rata converter (180,000 VLT pool) for legacy XVLT holders with anti-sniping min_denom guard, permanent native burn, ungated claim(), and zero admin withdraw switch.',
    highlights: '2-week burn window · zero rug switch',
  },
  {
    name: 'FeeRouter',
    version: 'v1.2 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/revenue/FeeRouter.slx',
    desc: 'Autonomous V7 block-end protocol fee router (1.5M listener gas cap): 45% veVLT stakers, 25% Stability/Buffer, 15% Oracle reporters, and 15% DAO Treasury & buyback-and-burn.',
    highlights: '45 / 25 / 15 / 15 · V7 autonomous flush',
  },
  {
    name: 'Governance',
    version: 'v3.2 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/governance/Governance.slx',
    desc: 'Vote-escrowed veVLT staking (1w–100y lock, 2.0× boost cap at 1y) with XEL + xUSD real-yield claims, checkpointed voting, 48h timelock, typed cross-contract upgrades, and irreversible DAO lock.',
    highlights: '100y lock · 2× cap · 48h timelock',
  },
  {
    name: 'VaultChat',
    version: 'v2.1 · Core v20.2',
    status: 'core-v20',
    file: 'contracts/chat/VaultChat.slx',
    desc: 'End-to-end encrypted wallet-to-wallet messaging and sealed dead-drop registry using X25519 key exchange and ChaCha20-Poly1305 authenticated ciphertexts.',
    highlights: 'X25519 · ChaCha20-Poly1305 · Merkle anchored',
  },
]

const STATUS_META = {
  mainnet: {
    label: 'Live Mainnet',
    cls: 'border-vault/45 bg-vault/12 text-vault',
  },
  hardening: {
    label: 'v2 Security Upgrade',
    cls: 'border-vlt/45 bg-vlt/12 text-vlt',
  },
  'core-v20': {
    label: 'Core v20.2 · 1.26',
    cls: 'border-xusd/35 bg-xusd/10 text-xusd',
  },
}

const FILTERS = [
  { id: 'all', label: 'All (12)' },
  { id: 'mainnet', label: 'Mainnet Live' },
  { id: 'hardening', label: 'Hardening Track' },
  { id: 'core-v20', label: 'Core v20.2 · 1.26' },
] as const

export function Contracts() {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'mainnet' | 'hardening' | 'core-v20'>('all')

  const visible = CONTRACTS.filter((c) => {
    if (filter !== 'all' && c.status !== filter) return false
    if (!query.trim()) return true
    const q = query.toLowerCase()
    return (
      c.name.toLowerCase().includes(q) ||
      c.desc.toLowerCase().includes(q) ||
      c.highlights.toLowerCase().includes(q)
    )
  })

  return (
    <section
      id="contracts"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-background"
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-3xl">
            <Reveal>
              <SectionLabel>Silex Smart Contracts</SectionLabel>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                Open-source Silex code,
                <span className="block italic font-light text-vault">
                  engineered for XELIS 1.26.
                </span>
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed">
                Every production and Core v20.2 contract is MIT-licensed and verified against
                both Rust <code className="font-mono text-foreground">xelis-vm v2.0.0</code> and
                live public XELIS 1.26 testnet suites (263/263 PASS). Earlier prototype experiments
                remain archived in <code className="font-mono text-muted-foreground">legacy/</code>.
              </p>
            </Reveal>
          </div>

          <a
            href="https://github.com/XelisVault/xelis-vault"
            target="_blank"
            rel="noreferrer"
            className="btn-maison-ink inline-flex h-11 items-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em] shrink-0 self-start lg:self-end"
          >
            Inspect GitHub Repo <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* Search & status filter */}
        <div className="mt-12 flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter contracts by release track">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.14em] border transition-colors ${
                  filter === f.id
                    ? 'border-vault bg-vault/12 text-vault'
                    : 'border-border text-muted-foreground hover:text-foreground hover:border-foreground/30'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Filter contracts by name or capability"
              placeholder="Filter contracts..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full h-10 border border-border bg-card pl-10 pr-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-vault"
            />
          </div>
        </div>

        {/* Contract ledger grid */}
        <div className="mt-8 grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visible.map((c) => {
            const meta = STATUS_META[c.status]
            return (
              <a
                key={c.name}
                href={`https://github.com/XelisVault/xelis-vault/blob/main/${c.file}`}
                target="_blank"
                rel="noreferrer"
                className="group border border-border bg-card/75 hover:border-vault/55 p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-mono text-[15px] font-semibold text-foreground group-hover:text-vault transition-colors break-words">
                        {c.name}.slx
                      </h3>
                      <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                        {c.version}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${meta.cls}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{c.desc}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-border/80 flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                  <span className="truncate">{c.highlights}</span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 shrink-0 text-muted-foreground group-hover:text-vault transition-colors"
                    aria-hidden="true"
                  />
                </div>
              </a>
            )
          })}
        </div>
      </div>
    </section>
  )
}
