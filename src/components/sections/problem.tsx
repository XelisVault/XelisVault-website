'use client'

import { Reveal, SectionLabel } from '@/components/site/reveal'

const EXPOSED_ROWS = [
  { label: 'Collateral Position', value: '142.7 XEL', sub: '$1,847.32 · public' },
  { label: 'Borrowed Debt', value: '920.0 USD', sub: 'LTV 49.8% · visible' },
  { label: 'Liquidation Price', value: '$9.64 / XEL', sub: 'MEV target' },
  { label: 'Counterparty Graph', value: '38 linked wallets', sub: 'Indexed permanently' },
]

const CONFIDENTIAL_ROWS = [
  { label: 'Wallet Balances', value: 'C = m·G + r·H', tag: 'Twisted ElGamal' },
  { label: 'Ring Transfers', value: 'I = x·Hp(P) · k=4–32', tag: 'Ristretto255 LSAG' },
  { label: 'Range & Solvency', value: 'Verified on L1 VM', tag: 'Zero-Knowledge' },
  { label: 'Peer Messaging', value: 'X25519 + ChaCha20', tag: 'E2E Sealed' },
]

export function Problem() {
  return (
    <section id="vision" className="relative py-20 md:py-28 px-5 md:px-8 bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-3xl">
          <Reveal>
            <SectionLabel>Why Native Privacy</SectionLabel>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
              Transparent ledgers expose
              <span className="block italic font-light text-muted-foreground">
                every balance, strategy, and counterparty.
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-7 text-base md:text-lg text-muted-foreground leading-relaxed max-w-2xl">
              On public account chains, every swap, loan, treasury movement, and payroll
              stream is broadcast in cleartext forever. Searchers hunt liquidation lines,
              analytics firms cluster wallets, and financial sovereignty collapses. XELIS
              fixes the base layer itself — homomorphic encryption by default.
            </p>
          </Reveal>
        </div>

        {/* Side-by-side ledger comparison */}
        <div className="mt-14 grid md:grid-cols-2 gap-6 lg:gap-8">
          {/* Exposed ledger */}
          <Reveal>
            <div className="h-full border border-border bg-card/55 p-6 md:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <span className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Standard Transparent DeFi
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-destructive border border-destructive/35 bg-destructive/10 px-2 py-0.5">
                    Cleartext
                  </span>
                </div>

                <div className="mt-2 divide-y divide-border/70">
                  {EXPOSED_ROWS.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 py-4">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                          {row.label}
                        </div>
                        <div className="mt-1 text-sm font-mono text-foreground/85 tabular-nums">
                          {row.value}
                        </div>
                      </div>
                      <span className="font-mono text-xs text-muted-foreground tabular-nums text-right">
                        {row.sub}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-border font-mono text-xs text-destructive">
                MEV front-runners, chain trackers &amp; liquidation hunters read everything.
              </div>
            </div>
          </Reveal>

          {/* Native XELIS confidential ledger */}
          <Reveal delay={0.08}>
            <div className="relative h-full border border-vault/40 bg-card p-6 md:p-8 flex flex-col justify-between shadow-maison">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-border">
                  <span className="font-mono text-xs uppercase tracking-[0.18em] text-vault">
                    XELIS Vault · Native Layer 1
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-vault border border-vault/40 bg-vault/10 px-2 py-0.5">
                    Confidential
                  </span>
                </div>

                <div className="mt-2 divide-y divide-border/70">
                  {CONFIDENTIAL_ROWS.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 py-4">
                      <div>
                        <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-vault/85">
                          {row.label}
                        </div>
                        <div className="mt-1 text-sm font-mono text-foreground tabular-nums">
                          {row.value}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-xusd text-right">
                        {row.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-border font-mono text-xs text-vault">
                Cryptographically verified state transitions · zero balance disclosure.
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
