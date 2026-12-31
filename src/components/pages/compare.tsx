'use client'

import { ArrowLeft, ArrowUpRight, AlertCircle, FileText } from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import { Reveal, SectionLabel } from '@/components/site/reveal'

interface Row {
  feature: string
  xelis: string
  zano: string
  aztec: string
  railgun: string
  secret: string
  xelisHighlight?: boolean
}

const ROWS: Row[] = [
  {
    feature: 'Type',
    xelis: 'L1 BlockDAG',
    zano: 'L1 CryptoNote + Zarcanum PoS',
    aztec: 'L2 zk-rollup (Ethereum)',
    railgun: 'Privacy overlay (ETH/BNB/POL)',
    secret: 'L1 (Cosmos SDK)',
  },
  {
    feature: 'Privacy mechanism',
    xelis: 'Native Twisted ElGamal',
    zano: 'RingCT + Zarcanum Confidential Assets',
    aztec: 'zk-SNARKs (client proving)',
    railgun: 'zk-SNARKs (client proving)',
    secret: 'Intel SGX enclave',
    xelisHighlight: true,
  },
  {
    feature: 'Smart contracts',
    xelis: 'Silex (xelis-vm v2.0.0, native)',
    zano: 'Limited Ionic Swap / asset logic',
    aztec: 'Noir (zk-circuits)',
    railgun: 'Solidity / zk-circuits',
    secret: 'CosmWasm (Rust)',
  },
  {
    feature: 'Confidential stablecoin',
    xelis: 'xUSD (VaultEngine v5.2 + PSM v1.0)',
    zano: 'fUSD (Freedom Dollar)',
    aztec: 'No native',
    railgun: 'No native',
    secret: 'No native',
    xelisHighlight: true,
  },
  {
    feature: 'Stablecoin solvency model',
    xelis: 'On-chain 200% MCR / 150% LCR + capped 1:1 PSM',
    zano: 'Off-chain BOT_ADDRESS reserve (0.63x Dec 2026)',
    aztec: 'N/A',
    railgun: 'N/A',
    secret: 'N/A',
    xelisHighlight: true,
  },
  {
    feature: 'DEX / AMM',
    xelis: 'LaunchDEX v2 (permanent seed floor)',
    zano: 'Ionic Swaps (off-chain orderbook)',
    aztec: 'L2 venues',
    railgun: 'Host chain AMMs',
    secret: 'Third-party DEXs',
  },
  {
    feature: 'Decentralized oracle',
    xelis: 'StakedOracle v3.1 (SHA-256 commit-reveal)',
    zano: 'External / market-maker feed',
    aztec: 'External',
    railgun: 'External',
    secret: 'Band Protocol',
    xelisHighlight: true,
  },
  {
    feature: 'Privacy mixer pools',
    xelis: 'PrivacyMixer V6.2.1 (XEL) + Asset v1.0 (xUSD)',
    zano: 'Native RingCT only',
    aztec: 'Shielded L2 state',
    railgun: 'Shielded pools',
    secret: 'No native mixer',
    xelisHighlight: true,
  },
  {
    feature: 'Encrypted messaging',
    xelis: 'VaultChat v2.1 (X25519 + ChaCha20-Poly1305)',
    zano: 'No native protocol',
    aztec: 'No',
    railgun: 'No',
    secret: 'No',
  },
  {
    feature: 'Governance',
    xelis: 've-VLT v3.1 + 48h timelock',
    zano: 'Foundation / team stewards',
    aztec: 'Off-chain / DAO',
    railgun: 'DAO voting',
    secret: 'SCRT staking',
  },
  {
    feature: 'Open source license',
    xelis: 'MIT',
    zano: 'MIT / open-source',
    aztec: 'BSL / Apache',
    railgun: 'BSL / open-source',
    secret: 'MIT',
  },
]

interface StableRow {
  dim: string
  xusd: string
  fusd: string
}

const STABLE_ROWS: StableRow[] = [
  {
    dim: 'Issuance & backing',
    xusd: 'Dual-track: XEL CDP (200% MCR / 150% LCR) + strictly capped 1:1 non-freezable PSM reserves',
    fusd: 'Market-maker reserve pool via BOT_ADDRESS + DAI bridge (no autonomous on-chain CDP liquidations)',
  },
  {
    dim: 'Observed solvency proof',
    xusd: '100% contract storage verifiable at /solvency; Global Settlement isolates CDP vs PSM',
    fusd: 'Public dashboard (Dec 17, 2026: 5.40M circulating fUSD vs $3.42M ZANO reserve = 0.63x coverage)',
  },
  {
    dim: 'Peg arbitrage venue',
    xusd: 'On-chain BTreeStore $1 redemptions + LaunchDEX v2 + capped 1:1 PSM',
    fusd: 'Off-chain Ionic Swap / market-maker API routing',
  },
  {
    dim: 'Crash resilience',
    xusd: 'Stability Pool absorbs debt at 150% LCR instantly; Recovery Mode activates at 220% TCR',
    fusd: 'Unliquidated reserve loses dollar ratio 1:1 with ZANO price drawdowns',
  },
  {
    dim: 'Censorship resistance',
    xusd: 'Immutable Silex code, ungated PSM exit, zero admin reserve rescue switch',
    fusd: 'Includes centralized Gateway Address control (Oct 2026 rollback incident disclosed)',
  },
  {
    dim: 'Everyday user UX',
    xusd: '1-click Swap/PSM (no LTV needed) + optional VaultEngine CDP track',
    fusd: 'Simple 1-click buy/swap (strong UX benchmark adopted by XelisVault)',
  },
  {
    dim: 'Additional privacy layer',
    xusd: 'L1 Twisted ElGamal + optional PrivacyMixerAsset xUSD pools (10–10,000 xUSD)',
    fusd: 'L1 Zarcanum Confidential Assets + RingCT',
  },
]

export function ComparePage() {
  return (
    <div className="relative min-h-screen flex flex-col bg-background">
      <Nav />

      <main className="flex-1 relative pt-32 md:pt-36">
        <div className="relative max-w-7xl mx-auto px-5 md:px-8 pb-24">
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-vault transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to home
          </a>

          <Reveal>
            <SectionLabel>Ecosystem &amp; Stablecoin Comparison</SectionLabel>
          </Reveal>
          <Reveal delay={0.06}>
            <h1 className="mt-5 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.02]">
              XELIS Vault Core v20
              <span className="block italic font-light text-vault">vs the alternatives.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed max-w-3xl">
              XELIS Vault is a DeFi protocol suite built on the <strong className="text-foreground">XELIS BlockDAG</strong>{' '}
              (L1 native Twisted ElGamal encryption). Below is an honest technical comparison
              against <strong className="text-foreground">Zano (fUSD)</strong>, Aztec, Railgun, and
              Secret Network.
            </p>
          </Reveal>

          {/* Main ecosystem matrix */}
          <Reveal delay={0.16}>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="ecosystem-compare-caption"
              className="mt-10 border border-border bg-card/60 overflow-x-auto focus-visible:outline-2 focus-visible:outline-vault"
            >
              <table className="w-full min-w-[920px] border-separate border-spacing-0 text-left">
                <caption
                  id="ecosystem-compare-caption"
                  className="px-5 py-3.5 text-left font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground border-b border-border bg-ink/80"
                >
                  Protocol Architecture Matrix · Core v20 (XELIS 1.26)
                </caption>
                <thead>
                  <tr className="bg-ink">
                    <th scope="col" className="sticky left-0 z-10 bg-ink px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Feature
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-vault bg-vault/8 border-b border-border">
                      XELIS Vault (v20)
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-xusd border-b border-border">
                      Zano (fUSD)
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Aztec
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Railgun
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Secret Network
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row, i) => {
                    const rowBg = i % 2 === 1 ? 'bg-ink/40' : 'bg-card/40'
                    return (
                      <tr key={row.feature} className={rowBg}>
                        <th
                          scope="row"
                          className={`sticky left-0 z-10 px-4 py-3.5 text-sm font-medium text-foreground border-b border-border/70 ${
                            i % 2 === 1 ? 'bg-ink' : 'bg-card'
                          }`}
                        >
                          {row.feature}
                        </th>
                        <td
                          className={`px-4 py-3.5 text-sm border-b border-border/70 bg-vault/5 ${
                            row.xelisHighlight ? 'text-vault font-medium' : 'text-foreground/90'
                          }`}
                        >
                          {row.xelis}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-foreground/85 border-b border-border/70">
                          {row.zano}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-muted-foreground border-b border-border/70">
                          {row.aztec}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-muted-foreground border-b border-border/70">
                          {row.railgun}
                        </td>
                        <td className="px-4 py-3.5 text-sm text-muted-foreground border-b border-border/70">
                          {row.secret}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Reveal>

          {/* Dedicated xUSD vs Zano fUSD deep dive */}
          <Reveal delay={0.2}>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="stablecoin-compare-caption"
              className="mt-14 border border-border bg-card/60 overflow-x-auto focus-visible:outline-2 focus-visible:outline-vault"
            >
              <table className="w-full min-w-[700px] border-separate border-spacing-0 text-left">
                <caption
                  id="stablecoin-compare-caption"
                  className="px-5 py-3.5 text-left font-mono text-[10px] uppercase tracking-[0.2em] text-xusd border-b border-border bg-ink/80"
                >
                  Confidential Stablecoin Deep Dive · xUSD vs Zano fUSD
                </caption>
                <thead>
                  <tr className="bg-ink">
                    <th scope="col" className="sticky left-0 z-10 bg-ink px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Dimension
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-vault bg-vault/8 border-b border-border">
                      XelisVault xUSD (Core v20)
                    </th>
                    <th scope="col" className="px-4 py-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground border-b border-border">
                      Zano fUSD (Freedom Dollar)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {STABLE_ROWS.map((row, i) => (
                    <tr key={row.dim} className={i % 2 === 1 ? 'bg-ink/40' : 'bg-card/40'}>
                      <th
                        scope="row"
                        className={`sticky left-0 z-10 px-4 py-3.5 text-sm font-medium text-foreground border-b border-border/70 ${
                          i % 2 === 1 ? 'bg-ink' : 'bg-card'
                        }`}
                      >
                        {row.dim}
                      </th>
                      <td className="px-4 py-3.5 text-sm text-foreground/95 bg-vault/5 border-b border-border/70">
                        {row.xusd}
                      </td>
                      <td className="px-4 py-3.5 text-sm text-muted-foreground border-b border-border/70">
                        {row.fusd}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>

          <Reveal delay={0.24}>
            <div className="mt-8 border border-border bg-ink/60 p-5 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-vault shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs text-muted-foreground leading-relaxed">
                <strong className="text-foreground">A note on fairness.</strong> Zano, Aztec,
                Railgun, and Secret Network each pioneered important privacy tradeoffs. Freedom
                Dollar (fUSD) proved strong demand for frictionless 1-click confidential dollars —
                a UX insight XelisVault adopted directly via LaunchDEX v2 and PegStabilityModule
                v1.0. XelisVault pairs that simple user track with fully on-chain CDP liquidations
                and transparent proof of solvency rather than off-chain pooled bots. Zano fUSD
                coverage figure (5.40M circulating vs $3.42M ZANO reserve = 0.63x) reflects the
                official Freedom Dollar dashboard snapshot from December 17, 2026.
              </div>
            </div>
          </Reveal>

          <Reveal delay={0.28}>
            <div className="mt-12 border border-border bg-card/70 p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-foreground">
                  Inspect live solvency math yourself
                </h2>
                <p className="mt-2 text-sm text-muted-foreground max-w-xl">
                  Stress-test drawdowns up to −85% and read live XELIS mainnet PrivacyMixer V6.2.1
                  storage directly on our Proof of Solvency dashboard.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <a
                  href="/solvency"
                  className="btn-maison-primary inline-flex h-11 items-center gap-2 rounded-[2px] px-5 text-xs font-mono uppercase tracking-[0.14em]"
                >
                  Open /solvency <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href="https://github.com/XelisVault/xelis-vault/blob/main/docs/PSM.md"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-maison-ink inline-flex h-11 items-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em]"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Read PSM Spec
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </main>

      <Footer />
    </div>
  )
}
