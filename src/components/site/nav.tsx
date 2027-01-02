'use client'

import { motion, AnimatePresence, useScroll, useMotionValueEvent } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Menu, X, Github, ChevronDown, ArrowUpRight } from 'lucide-react'
import { useDemo } from '@/lib/demo-store'
import { useCountdownState } from '@/lib/countdown'
import { SoundToggle } from '@/components/site/launch-audio'

const MOBILE_LINKS = [
  { label: 'PrivacyMixer V6.2.1', href: '/mixer', badge: 'Live' },
  { label: 'veVLT & Governance', href: '/governance', badge: 'v3.2' },
  { label: 'XVLT → VLT Converter', href: '/convert', badge: '180k VLT' },
  { label: 'Proof of Solvency', href: '/solvency', badge: 'Verify' },
  { label: 'Daily 1 XEL Giveaway', href: '/mixer/giveaway', badge: 'Daily' },
  { label: 'The Observatory Explorer', href: '/explorer' },
  { label: 'Launchpad & DEX', href: '/launch' },
  { label: 'Architecture & Pillars', href: '/#protocol' },
  { label: 'xUSD Stablecoin', href: '/#xusd' },
  { label: 'VLT Economics', href: '/#vlt' },
  { label: 'StakedOracle v3.2', href: '/#oracle' },
  { label: 'Core v20.2 Contracts', href: '/#contracts' },
  { label: 'VaultChat v2.1', href: '/#vaultchat' },
  { label: 'Roadmap · 2027', href: '/#roadmap' },
]

const PROTOCOL_MENU = [
  { label: 'veVLT & Governance v3.2', href: '/governance', desc: '1w–100y locks · 2× cap · XEL + xUSD yield' },
  { label: 'XVLT → VLT Converter', href: '/convert', desc: '2-week 180k VLT burn-to-claim pool' },
  { label: 'Proof of Solvency', href: '/solvency', desc: 'Live mainnet & Core v20.2 verifier' },
  { label: 'xUSD Stablecoin', href: '/#xusd', desc: 'Dual-track: 1-click swap/PSM v1.1 & CDP v5.3' },
  { label: 'Core v20.2 Architecture', href: '/#protocol', desc: 'Six pillars verified on XELIS 1.26' },
  { label: 'StakedOracle v3.2', href: '/#oracle', desc: 'Commit-reveal SHA-256 median consensus' },
  { label: 'VaultChat v2.1', href: '/#vaultchat', desc: 'X25519 E2E encrypted dead-drop messaging' },
  { label: 'Contract Registry (12)', href: '/#contracts', desc: 'Mainnet & Core v20.2 Silex source code' },
]

const RESOURCES = [
  { label: 'Documentation', href: '/docs', desc: 'Protocol guides, specs & references' },
  { label: 'Proof of Solvency', href: '/solvency', desc: 'Live balance & stress-test verifier' },
  { label: 'Dual xUSD Simulator', href: '/vault-simulator', desc: '1-click swap/PSM & 201% safe CDP' },
  { label: 'veVLT & Genesis Ledger', href: '/governance?tab=genesis', desc: '10M VLT distribution & 10y founder lock' },
  { label: 'Security & Audits', href: '/security', desc: 'Threat model, hardening & bounties' },
  { label: 'Developers', href: '/developers', desc: 'XSWD wallet protocol & Silex examples' },
  { label: 'Compare Protocols', href: '/compare', desc: 'vs Zano fUSD, Aztec, Railgun & Secret' },
  { label: 'Mainnet HQ · 2027', href: '/mainnet', desc: 'Upcoming full-suite release overview' },
]

const UTILITY_LINKS = [
  { label: 'Whitepaper', href: 'https://github.com/XelisVault/xelis-vault/blob/main/legacy/docs/WHITEPAPER.md' },
  { label: 'GitHub', href: 'https://github.com/XelisVault/xelis-vault' },
  { label: 'Discord', href: 'https://discord.gg/UHpYAWbG' },
]

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [activeMenu, setActiveMenu] = useState<'protocol' | 'resources' | null>(null)
  const [spotPrice, setSpotPrice] = useState<number | null>(null)
  const [change24h, setChange24h] = useState<number | null>(null)
  const { scrollY } = useScroll()
  const openApp = useDemo((s) => s.openApp)
  const { isLaunched } = useCountdownState()

  useMotionValueEvent(scrollY, 'change', (v) => {
    setScrolled(v > 24)
  })

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  // Quietly load live XEL spot price for the discreet utility bar link to /outlook
  useEffect(() => {
    let alive = true
    fetch('/api/xel/market')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!alive || !data || typeof data.spotUsd !== 'number') return
        setSpotPrice(data.spotUsd)
        if (typeof data.change24h === 'number') setChange24h(data.change24h)
      })
      .catch(() => {
        /* keep silent */
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-50">
        {/* ── Quiet obsidian telemetry bar ── */}
        <div className="bg-ink border-b border-border/80 text-[11px]">
          <div className="mx-auto max-w-7xl px-5 md:px-8 h-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground min-w-0">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-vault shrink-0" aria-hidden="true" />
              <a href="/mixer" className="text-foreground/90 hover:text-vault transition-colors truncate">
                PrivacyMixer V6.2.1 · Mainnet
              </a>
              <span className="hidden md:inline text-foreground/20">/</span>
              <a href="/governance" className="hidden md:inline text-muted-foreground hover:text-vlt transition-colors truncate">
                Core v20.2 · XELIS 1.26 Verified
              </a>
              {/* Subtle, low-profile entry to the XEL Price Trajectory Simulator */}
              <span className="hidden lg:inline text-foreground/20">/</span>
              <a
                href="/outlook"
                title="XEL Market Telemetry & Multi-Year Adoption Model"
                className="hidden lg:inline-flex items-center gap-1.5 text-muted-foreground/85 hover:text-vault transition-colors tabular-nums"
              >
                <span>XEL</span>
                <span className="text-foreground/90">
                  {spotPrice != null ? `$${spotPrice.toFixed(spotPrice >= 10 ? 2 : 3)}` : 'λ'}
                </span>
                {change24h != null && (
                  <span className={change24h >= 0 ? 'text-vault' : 'text-destructive'}>
                    {change24h >= 0 ? '+' : ''}
                    {change24h.toFixed(1)}%
                  </span>
                )}
              </a>
            </div>

            <nav className="flex items-center gap-4 shrink-0" aria-label="Utility links">
              {UTILITY_LINKS.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="hidden sm:inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground transition-colors"
                >
                  {l.label}
                  <ArrowUpRight className="w-2.5 h-2.5 opacity-60" aria-hidden="true" />
                </a>
              ))}
              <a
                href="https://github.com/XelisVault/xelis-vault"
                target="_blank"
                rel="noreferrer"
                className="sm:hidden font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
              >
                GitHub
              </a>
            </nav>
          </div>
        </div>

        {/* ── Primary navigation bar ── */}
        <div
          className={`transition-colors duration-200 ${
            scrolled
              ? 'glass-nav py-2.5'
              : 'bg-background/75 backdrop-blur-md border-b border-border/40 py-3.5'
          }`}
        >
          <div className="mx-auto max-w-7xl px-5 md:px-8 flex items-center justify-between gap-4">
            {/* Official Φ logo mark — preserved intact */}
            <a href="/" className="flex items-center gap-3 group shrink-0">
              <div className="relative w-9 h-9 rounded-[3px] overflow-hidden ring-1 ring-foreground/20 group-hover:ring-vault/60 transition-colors bg-black">
                <img
                  src="/images/xelisvault-logo.png"
                  alt="XELIS Vault official meridian mark"
                  width={36}
                  height={36}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex flex-col leading-none">
                <span className="font-display font-semibold text-[17px] tracking-[-0.015em] text-foreground">
                  XELIS<span className="text-vault font-normal">Vault</span>
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground mt-0.5 hidden sm:block">
                  BlockDAG Privacy
                </span>
              </div>
            </a>

            {/* Focused desktop navigation */}
            <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
              <a
                href="/mixer"
                className="px-3 py-1.5 text-[13px] font-medium text-foreground hover:text-vault transition-colors"
              >
                PrivacyMixer
              </a>
              <a
                href="/mixer/giveaway"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-foreground/80 hover:text-vlt transition-colors"
              >
                <span>Giveaway</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] border border-vlt/40 text-vlt px-1.5 py-0.5 rounded-[2px]">
                  1 XEL
                </span>
              </a>
              <a
                href="/explorer"
                className="px-3 py-1.5 text-[13px] font-medium text-foreground/80 hover:text-foreground transition-colors"
              >
                Explorer
              </a>
              <a
                href="/launch"
                className="px-3 py-1.5 text-[13px] font-medium text-foreground/80 hover:text-foreground transition-colors"
              >
                Launchpad
              </a>

              {/* Protocol dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setActiveMenu('protocol')}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <button
                  type="button"
                  onClick={() => setActiveMenu(activeMenu === 'protocol' ? null : 'protocol')}
                  aria-expanded={activeMenu === 'protocol'}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    activeMenu === 'protocol' ? 'text-vault' : 'text-foreground/80 hover:text-foreground'
                  }`}
                >
                  Protocol
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${activeMenu === 'protocol' ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence>
                  {activeMenu === 'protocol' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.14 }}
                      className="absolute top-full left-0 pt-2.5 w-[440px]"
                    >
                      <div className="glass-panel-solid p-2.5 grid grid-cols-2 gap-1">
                        {PROTOCOL_MENU.map((item) => (
                          <a
                            key={item.href}
                            href={item.href}
                            onClick={() => setActiveMenu(null)}
                            className="group block px-3 py-2.5 hover:bg-foreground/5 transition-colors"
                          >
                            <div className="text-[13px] font-medium text-foreground group-hover:text-vault transition-colors">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                              {item.desc}
                            </div>
                          </a>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Resources dropdown */}
              <div
                className="relative"
                onMouseEnter={() => setActiveMenu('resources')}
                onMouseLeave={() => setActiveMenu(null)}
              >
                <button
                  type="button"
                  onClick={() => setActiveMenu(activeMenu === 'resources' ? null : 'resources')}
                  aria-expanded={activeMenu === 'resources'}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    activeMenu === 'resources' ? 'text-vault' : 'text-foreground/80 hover:text-foreground'
                  }`}
                >
                  Resources
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${activeMenu === 'resources' ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <AnimatePresence>
                  {activeMenu === 'resources' && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.14 }}
                      className="absolute top-full right-0 pt-2.5 w-[460px]"
                    >
                      <div className="glass-panel-solid p-2.5">
                        <div className="grid grid-cols-2 gap-1">
                          {RESOURCES.map((r) => (
                            <a
                              key={r.href}
                              href={r.href}
                              onClick={() => setActiveMenu(null)}
                              className="group block px-3 py-2.5 hover:bg-foreground/5 transition-colors"
                            >
                              <div className="text-[13px] font-medium text-foreground group-hover:text-vault transition-colors">
                                {r.label}
                              </div>
                              <div className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                                {r.desc}
                              </div>
                            </a>
                          ))}
                        </div>
                        <div className="mt-2 pt-2 border-t border-border flex items-center justify-between px-3 pb-1">
                          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                            MIT Open-Source Protocol
                          </span>
                          <a
                            href="/docs"
                            className="inline-flex items-center gap-1 text-[11px] font-mono text-vault hover:underline underline-offset-4"
                          >
                            All docs <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </nav>

            {/* Right actions — restrained, clear hierarchy */}
            <div className="flex items-center gap-2 shrink-0">
              <SoundToggle />
              <button
                type="button"
                onClick={() => openApp()}
                disabled={!isLaunched}
                className="hidden md:inline-flex h-9 items-center px-3.5 text-[12px] font-mono uppercase tracking-[0.12em] text-muted-foreground border border-border hover:text-foreground hover:border-foreground/30 transition-colors disabled:opacity-50"
                title="Open interactive testnet protocol preview"
              >
                Testnet App
              </button>
              <a
                href="https://github.com/XelisVault/xelis-vault"
                target="_blank"
                rel="noreferrer"
                className="hidden md:inline-flex h-9 w-9 items-center justify-center border border-border bg-card/70 hover:border-vault/50 text-foreground/80 hover:text-vault transition-colors"
                aria-label="XELIS Vault GitHub repository"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="/mixer"
                className="btn-maison-primary inline-flex h-9 items-center gap-2 rounded-[2px] px-4 text-[13px] font-semibold"
              >
                <span>Open Mixer</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setOpen(true)}
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center border border-border hover:border-foreground/30"
                aria-label="Open navigation menu"
              >
                <Menu className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* ── Mobile drawer ── */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] lg:hidden bg-background/98 backdrop-blur-xl overflow-y-auto"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <div className="flex items-center gap-2.5">
                <img
                  src="/images/xelisvault-logo.png"
                  alt="XELIS Vault"
                  width={28}
                  height={28}
                  className="w-7 h-7 rounded-[2px] ring-1 ring-foreground/20"
                />
                <span className="font-display font-semibold text-base">XELISVault</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center border border-border"
                aria-label="Close navigation menu"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <nav className="flex flex-col px-5 py-6" aria-label="Mobile navigation">
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-2">
                Applications &amp; Protocol
              </div>
              {MOBILE_LINKS.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="py-3 text-lg font-display font-medium border-b border-border/60 flex items-center justify-between gap-2 text-foreground hover:text-vault transition-colors"
                >
                  <span>{l.label}</span>
                  {l.badge && (
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-vault border border-vault/35 px-2 py-0.5">
                      {l.badge}
                    </span>
                  )}
                </a>
              ))}

              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-2 mt-7">
                Resources
              </div>
              {RESOURCES.map((r) => (
                <a
                  key={r.href}
                  href={r.href}
                  onClick={() => setOpen(false)}
                  className="py-2.5 border-b border-border/50 flex items-baseline justify-between gap-4"
                >
                  <span className="text-base font-display text-foreground">{r.label}</span>
                  <span className="text-xs text-muted-foreground text-right">{r.desc}</span>
                </a>
              ))}

              <div className="flex flex-col gap-3 mt-8 pb-10">
                <a
                  href="/mixer"
                  onClick={() => setOpen(false)}
                  className="btn-maison-primary inline-flex h-12 items-center justify-center gap-2 rounded-[2px] text-sm font-semibold"
                >
                  Open PrivacyMixer V6.2.1
                </a>
                <a
                  href="/mixer/giveaway"
                  onClick={() => setOpen(false)}
                  className="btn-maison-ink inline-flex h-12 items-center justify-center gap-2 rounded-[2px] text-sm font-medium"
                >
                  Daily 1 XEL Giveaway
                </a>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (isLaunched) {
                        openApp()
                        setOpen(false)
                      }
                    }}
                    disabled={!isLaunched}
                    className="inline-flex h-11 items-center justify-center border border-border font-mono text-xs uppercase tracking-wider text-muted-foreground"
                  >
                    Testnet App
                  </button>
                  <a
                    href="/outlook"
                    onClick={() => setOpen(false)}
                    className="inline-flex h-11 items-center justify-center border border-border font-mono text-xs uppercase tracking-wider text-muted-foreground"
                  >
                    λ XEL Model
                  </a>
                </div>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
