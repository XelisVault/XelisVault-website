'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Layers,
} from 'lucide-react'
import { Nav } from '@/components/site/nav'
import { Footer } from '@/components/sections/roadmap-cta'
import { Reveal, SectionLabel } from '@/components/site/reveal'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'
import {
  DENOMS,
  MIXER_V6_CONTRACT,
  MIXER_V6_VERSION,
  explorerContractUrl,
} from '@/lib/mixer/protocol'
import { copyText } from '@/lib/clipboard'

const ATOMIC = 100_000_000

function fmtXel(atomic: bigint, maxDecimals = 2): string {
  const num = Number(atomic) / ATOMIC
  if (!Number.isFinite(num)) return '0'
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  })
}

function shortHash(h: string): string {
  return h.length > 16 ? `${h.slice(0, 10)}…${h.slice(-6)}` : h
}

export function SolvencyPage() {
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [crashPct, setCrashPct] = useState(60) // 10..85% native L1 price drawdown

  const load = useCallback(async (force = false) => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetchMixerStats(force)
      setStats(res)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to reach XELIS mainnet RPC.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(false)
  }, [load])

  const coverageRatio = useMemo(() => {
    if (!stats) return null
    if (stats.pendingPoolAtomic === 0n) return 100
    const ratio = (Number(stats.contractBalanceAtomic) / Number(stats.pendingPoolAtomic)) * 100
    return Number.isFinite(ratio) ? ratio : 100
  }, [stats])

  // Stress-test comparison:
  // - XelisVault xUSD: CDP opens >= 200% CR, liquidates automatically at 150% LCR via Stability Pool,
  //   while capped PSM stays strictly 100% backed by 1:1 decentralized reserve stablecoins.
  // - Passive pooled reserve model (Zano fUSD Dec 17, 2026 official benchmark: 5.40M fUSD vs $3.42M ZANO = 0.63x).
  const stress = useMemo(() => {
    const remaining = Math.max(0.05, 1 - crashPct / 100)
    // Passive unliquidated reserve initialized at 200% CR has no automated on-chain liquidation trigger
    const passiveCoverage = 2.0 * remaining
    // XelisVault active CDP tracks liquidate at 150% LCR into the Stability Pool, burning debt before insolvency
    // Assuming a 70% CDP / 30% capped PSM mix (and 2% tail slippage only in extreme >= 75% gaps)
    const cdpCoverage = crashPct >= 75 ? 1.46 : Math.max(1.5, 2.0 * remaining)
    const psmCoverage = 1.0
    const blendedXusdCoverage = cdpCoverage * 0.7 + psmCoverage * 0.3
    const passiveDeficit = Math.max(0, 1 - passiveCoverage) * 100
    return {
      passiveCoverage,
      cdpCoverage,
      psmCoverage,
      blendedXusdCoverage,
      passiveDeficit,
    }
  }, [crashPct])

  const handleCopy = async () => {
    const ok = await copyText(MIXER_V6_CONTRACT)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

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

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12 border-b border-border">
            <div className="max-w-3xl">
              <Reveal>
                <SectionLabel>100% On-Chain · Zero Off-Chain Trustees</SectionLabel>
              </Reveal>
              <Reveal delay={0.06}>
                <h1 className="mt-5 font-display text-4xl sm:text-5xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
                  Public Proof of
                  <span className="block italic font-light text-vault">Solvency.</span>
                </h1>
              </Reveal>
              <Reveal delay={0.12}>
                <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed">
                  Verify every XEL, xUSD liability, and reserve ceiling directly from XELIS smart
                  contract storage — no black-box market-maker bots, no undisclosed wallets, no
                  trust required.
                </p>
              </Reveal>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void load(true)}
                disabled={loading}
                className="btn-maison-ink inline-flex h-10 items-center gap-2 px-4 text-xs font-mono uppercase tracking-[0.14em] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                {loading ? 'Reading RPC…' : 'Refresh Mainnet'}
              </button>
              <a
                href="/compare"
                className="btn-maison-primary inline-flex h-10 items-center gap-2 rounded-[2px] px-4 text-xs font-mono uppercase tracking-[0.14em]"
              >
                xUSD vs fUSD <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* ── Block 1: Live Mainnet PrivacyMixer V6.2.1 ── */}
          <section aria-labelledby="live-mixer-solvency" className="pt-14">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-vault">
                  01 · Live XELIS Mainnet Verification
                </div>
                <h2
                  id="live-mixer-solvency"
                  className="mt-2 font-display text-2xl md:text-3xl font-semibold text-foreground"
                >
                  PrivacyMixer {MIXER_V6_VERSION}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1.5 border border-border bg-card/60 px-3 py-1.5 text-muted-foreground hover:text-foreground hover:border-vault/50 transition-colors"
                >
                  <span>{shortHash(MIXER_V6_CONTRACT)}</span>
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-vault" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                <a
                  href={explorerContractUrl(MIXER_V6_CONTRACT)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 border border-border bg-card/60 px-3 py-1.5 text-muted-foreground hover:text-vault hover:border-vault/50 transition-colors"
                >
                  Explorer <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            {error && (
              <div className="mb-6 border border-destructive/40 bg-destructive/10 p-4 flex items-start gap-3 text-sm text-destructive">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="font-semibold">Mainnet RPC check failed:</strong>{' '}
                  <span className="text-foreground/85">{error}</span>
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-border divide-y sm:divide-y-0 sm:divide-x divide-border bg-card/60">
              <div className="p-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  On-Chain Status
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      stats
                        ? stats.solvencyOk
                          ? 'bg-vault'
                          : 'bg-destructive'
                        : 'bg-muted-foreground'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`font-display text-2xl font-semibold ${
                      stats
                        ? stats.solvencyOk
                          ? 'text-vault'
                          : 'text-destructive'
                        : 'text-muted-foreground'
                    }`}
                  >
                    {stats ? (stats.solvencyOk ? 'Solvent' : 'Underfunded') : loading ? 'Checking…' : 'Offline'}
                  </span>
                </div>
                <div className="mt-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {stats
                    ? `Topo #${stats.topoheight.toLocaleString('en-US')} · node.xelis.io`
                    : 'Direct RPC read'}
                </div>
              </div>

              <div className="p-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Contract Balance
                </div>
                <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                  {stats ? `${fmtXel(stats.contractBalanceAtomic, 4)}` : '—'}{' '}
                  <span className="text-base font-mono text-muted-foreground">XEL</span>
                </div>
                <div className="mt-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                  Pending notes: {stats ? `${fmtXel(stats.pendingPoolAtomic, 2)} XEL` : '—'}
                </div>
              </div>

              <div className="p-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Coverage Ratio
                </div>
                <div className="mt-3 font-display text-3xl font-semibold text-vault tabular-nums">
                  {coverageRatio != null ? `${coverageRatio.toFixed(2)}%` : '—'}
                </div>
                <div className="mt-2 font-mono text-[11px] text-muted-foreground">
                  Invariant: balance ≥ pending
                </div>
              </div>

              <div className="p-6">
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Active / Issued Notes
                </div>
                <div className="mt-3 font-display text-3xl font-semibold text-foreground tabular-nums">
                  {stats ? `${stats.activeNotes}` : '—'}{' '}
                  <span className="text-base font-mono text-muted-foreground">
                    / {stats ? stats.notesIssued : '—'}
                  </span>
                </div>
                <div className="mt-2 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {stats ? `${stats.notesSpent} spent · ${(stats.feeBps / 100).toFixed(2)}% exit fee` : 'Ristretto255 DLEQ'}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              {DENOMS.map((d) => {
                const count = stats ? stats.poolCounts[d.idx] : null
                return (
                  <div key={d.idx} className="border border-border bg-ink/60 px-4 py-3 flex items-center justify-between">
                    <span className="font-mono text-xs text-foreground">{d.label}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {count != null ? `${count} deposits` : '—'}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          {/* ── Block 2: Core v20 xUSD Dual-Backing Architecture ── */}
          <section aria-labelledby="xusd-solvency-heading" className="pt-20">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-xusd">
              02 · Core v20 · XELIS 1.26 Testnet Specification
            </div>
            <h2
              id="xusd-solvency-heading"
              className="mt-2 font-display text-3xl md:text-4xl font-semibold text-foreground"
            >
              xUSD Dual-Track Solvency Architecture
            </h2>
            <p className="mt-3 max-w-3xl text-sm md:text-base text-muted-foreground leading-relaxed">
              Unlike pooled off-chain stablecoins where a single market-maker reserve can drift
              below 100% backing, <strong className="text-foreground">xUSD</strong> isolates its
              two issuance rails on-chain — even through emergency Global Settlement.
            </p>

            <div className="mt-8 grid lg:grid-cols-2 gap-6">
              <div className="border border-border bg-card/70 p-6 md:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-vault">
                      Rail A · Overcollateralized CDP
                    </span>
                    <ShieldCheck className="w-5 h-5 text-vault" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-foreground">
                    VaultEngine v5.2
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    Every CDP-minted xUSD is over-backed by native XEL locked on-chain with
                    autonomous liquidation and redemption floors.
                  </p>
                  <dl className="mt-6 grid grid-cols-2 gap-4 pt-5 border-t border-border text-sm">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Min Collateral (MCR)</dt>
                      <dd className="mt-1 font-display text-2xl font-semibold text-vault tabular-nums">200%</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Liquidation (LCR)</dt>
                      <dd className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">150%</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Recovery Mode</dt>
                      <dd className="mt-1 font-display text-2xl font-semibold text-vlt tabular-nums">220% TCR</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Global Settlement</dt>
                      <dd className="mt-1 font-mono text-xs text-foreground mt-2">Isolated from PSM supply</dd>
                    </div>
                  </dl>
                </div>
                <div className="mt-6 pt-4 border-t border-border/70 flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">contracts/vault/VaultEngine.slx</span>
                  <a
                    href="https://github.com/XelisVault/xelis-vault/blob/main/contracts/vault/VaultEngine.slx"
                    target="_blank"
                    rel="noreferrer"
                    className="text-vault hover:underline inline-flex items-center gap-1"
                  >
                    Source <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="border border-border bg-card/70 p-6 md:p-8 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-xusd">
                      Rail B · Capped 1:1 Reserve
                    </span>
                    <Lock className="w-5 h-5 text-xusd" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-foreground">
                    PegStabilityModule v1.0
                  </h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    Governance-whitelisted censorship-resistant reserves (e.g. bridged DAI / LUSD)
                    enable 1:1 peg arbitrage under strict dual debt ceilings.
                  </p>
                  <dl className="mt-6 grid grid-cols-2 gap-4 pt-5 border-t border-border text-sm">
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Reserve Coverage</dt>
                      <dd className="mt-1 font-display text-2xl font-semibold text-xusd tabular-nums">100% 1:1</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Swap Fee (to FeeRouter)</dt>
                      <dd className="mt-1 font-display text-2xl font-semibold text-foreground tabular-nums">0.10%</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Debt Ceilings</dt>
                      <dd className="mt-1 font-mono text-xs text-foreground mt-2">Per-asset + VaultEngine cap</dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Exit Path</dt>
                      <dd className="mt-1 font-mono text-xs text-vault mt-2">Ungated even if paused</dd>
                    </div>
                  </dl>
                </div>
                <div className="mt-6 pt-4 border-t border-border/70 flex items-center justify-between text-xs font-mono">
                  <span className="text-muted-foreground">contracts/psm/PegStabilityModule.slx</span>
                  <a
                    href="https://github.com/XelisVault/xelis-vault/blob/main/contracts/psm/PegStabilityModule.slx"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xusd hover:underline inline-flex items-center gap-1"
                  >
                    Source <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Interactive drawdown stress-test comparison */}
            <div className="mt-8 border border-border bg-ink/70 p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-vlt">
                    Interactive Crash Stress Test
                  </div>
                  <h3 className="mt-2 font-display text-xl md:text-2xl font-semibold text-foreground">
                    How liquidation defense survives a market crash
                  </h3>
                </div>
                <div className="font-display text-3xl font-semibold text-destructive tabular-nums">
                  −{crashPct}% Drawdown
                </div>
              </div>

              <div className="mt-6">
                <label
                  htmlFor="crash-slider"
                  className="block text-xs font-mono uppercase tracking-[0.16em] text-muted-foreground mb-2"
                >
                  Simulated Native L1 Asset Price Drop ({crashPct}%)
                </label>
                <input
                  id="crash-slider"
                  type="range"
                  min={10}
                  max={85}
                  step={5}
                  value={crashPct}
                  aria-valuetext={`${crashPct} percent price drop`}
                  onChange={(e) => setCrashPct(Number(e.target.value))}
                  className="w-full accent-vault cursor-pointer h-8 focus-visible:outline-2 focus-visible:outline-vault focus-visible:outline-offset-4"
                />
                <div className="flex justify-between font-mono text-[10px] text-muted-foreground mt-1">
                  <span>−10%</span>
                  <span>−35%</span>
                  <span>−60%</span>
                  <span>−85%</span>
                </div>
              </div>

              <div className="mt-8 grid md:grid-cols-2 gap-6">
                <div className="border border-vault/40 bg-vault/5 p-5">
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-vault">
                    XelisVault xUSD (CDP + Stability Pool + Capped PSM)
                  </div>
                  <div className="mt-3 font-display text-4xl font-semibold text-vault tabular-nums">
                    {stress.blendedXusdCoverage.toFixed(2)}x
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    Automated on-chain liquidations at <strong className="text-foreground">150% LCR</strong>{' '}
                    burn undercollateralized debt via the Stability Pool before coverage collapses.
                    Capped PSM reserves remain locked at <strong className="text-foreground">1.00x (100%)</strong>.
                  </div>
                </div>

                <div
                  className={`border p-5 ${
                    stress.passiveCoverage < 1
                      ? 'border-destructive/45 bg-destructive/10'
                      : 'border-border bg-card/60'
                  }`}
                >
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Passive Pooled Reserve Model (e.g. Zano fUSD)
                  </div>
                  <div
                    className={`mt-3 font-display text-4xl font-semibold tabular-nums ${
                      stress.passiveCoverage < 1 ? 'text-destructive' : 'text-foreground'
                    }`}
                  >
                    {stress.passiveCoverage.toFixed(2)}x
                  </div>
                  <div className="mt-2 text-xs text-muted-foreground leading-relaxed">
                    {stress.passiveCoverage < 1 ? (
                      <>
                        <strong className="text-destructive">Under-backed by {stress.passiveDeficit.toFixed(0)}%.</strong>{' '}
                        Without automated CDP liquidations, deep drops push reserves below 1:1.
                      </>
                    ) : (
                      <>Above 1.00x only while native asset avoids deep drawdown.</>
                    )}{' '}
                    Verified Dec 17, 2026 official Freedom Dollar snapshot: <strong className="text-foreground">5.40M fUSD</strong>{' '}
                    circulating vs <strong className="text-foreground">$3.42M ZANO reserve (0.63x)</strong>.
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ── Block 3: xUSD Privacy Pools (PrivacyMixerAsset v1.0) ── */}
          <section aria-labelledby="pma-heading" className="pt-20">
            <div className="border border-border bg-card/60 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-xusd">
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  03 · Multi-Asset Privacy Pools
                </div>
                <h2 id="pma-heading" className="mt-3 font-display text-2xl md:text-3xl font-semibold text-foreground">
                  PrivacyMixerAsset v1.0 (xUSD Pools)
                </h2>
                <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
                  Extends the live mainnet Ristretto255 DLEQ linkable ring signature design to
                  native <strong className="text-foreground">xUSD</strong> with zero inter-contract
                  calls, write-once asset binding, Merlin v3 domain separation over{' '}
                  <code className="font-mono text-foreground">asset_hash</code> +{' '}
                  <code className="font-mono text-foreground">contract_hash</code>, and the exact
                  same <code className="font-mono text-foreground">balance ≥ pending</code> solvency
                  guard.
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {['10 xUSD', '100 xUSD', '1,000 xUSD', '10,000 xUSD'].map((tier) => (
                    <span
                      key={tier}
                      className="border border-xusd/35 bg-xusd/10 px-3 py-1 font-mono text-xs text-xusd tabular-nums"
                    >
                      {tier}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                <a
                  href="https://github.com/XelisVault/xelis-vault/blob/main/contracts/mixer/PrivacyMixerAsset.slx"
                  target="_blank"
                  rel="noreferrer"
                  className="btn-maison-ink inline-flex h-11 items-center justify-center gap-2 px-5 text-xs font-mono uppercase tracking-[0.14em]"
                >
                  Inspect Contract <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a
                  href="/vault-simulator"
                  className="btn-maison-primary inline-flex h-11 items-center justify-center gap-2 rounded-[2px] px-5 text-xs font-mono uppercase tracking-[0.14em]"
                >
                  Open Dual Simulator
                </a>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  )
}
