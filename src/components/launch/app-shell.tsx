// VaultLaunch app shell — the live MAINNET terminal.
//
// One shell, six views:
//   • Launchpad     — every project, every status, community validation
//   • Create        — propose a coin (the real 526+ XEL transaction)
//   • Curve Trading — bonding-curve pairs, real buy/sell
//   • LaunchDEX     — migrated pools, swaps, liquidity provision
//   • Portfolio     — the connected wallet's real holdings & LP positions
//   • Guide         — the full on-site documentation
//
// The data layer is the mainnet store (chain = backend): the shell only
// boots the poller and renders. The wallet is XSWD-only (Genesix /
// xelis_wallet on mainnet) — there is no demo mode anymore.

'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { useMainnet } from '@/lib/launch/mainnet-store'
import { useCommunity } from '@/lib/launch/community-store'
import { useLaunchWallet, initLaunchWalletSync } from '@/lib/launch/wallet'
import { useConnectModal } from '@/lib/launch/connect-modal'
import { TOPO_SECONDS } from '@/lib/launch/protocol'
import { isUnlistedTicker } from '@/lib/launch/official'
import { LaunchpadView, type AppView } from './launchpad-view'
import { TradingView } from './trading-view'
import { DexView } from './dex-view'
import { PortfolioView } from './portfolio-view'
import { ProposeView } from './propose-view'
import { GuideView } from './guide-view'
import { CommunityView } from './community-view'
import { CoinLaunchView } from './coin-launch-view'
import { isFreshLaunch } from './community-rail'
import { BracketButton, SquareDot, pad2 } from './shared'
import { ProjectLogo } from './logos'

// ── Navigation ───────────────────────────────────────────────────────

const NAV: { id: AppView; label: string; group: string }[] = [
  { id: 'launchpad', label: 'Launchpad', group: 'Market' },
  { id: 'trading', label: 'Curve Trading', group: 'Market' },
  { id: 'dex', label: 'LaunchDEX', group: 'Market' },
  { id: 'community', label: 'Community Coins', group: 'Community' },
  { id: 'create', label: 'Create a Project', group: 'Create' },
  { id: 'coin-launch', label: 'Launch a Coin', group: 'Create' },
  { id: 'portfolio', label: 'Portfolio', group: 'Account' },
  { id: 'guide', label: 'Guide & Docs', group: 'Learn' },
]

const VIEW_TITLES: Record<AppView, { title: string; desc: string }> = {
  launchpad: {
    title: 'Launchpad',
    desc: 'Every project on the XELIS mainnet — validation, bonding curves and migrated pools, straight from the contracts.',
  },
  trading: {
    title: 'Curve Trading',
    desc: 'Bonding-curve pairs — buy and sell against the curve, 0.50% fee, graduation at 2× the seed.',
  },
  dex: {
    title: 'LaunchDEX',
    desc: 'Permanent-liquidity pools for graduated tokens — swaps at 0.30%, providers earn 50% of the fees.',
  },
  community: {
    title: 'Community Coins',
    desc: 'The pump.fun track — anyone launches a real XELIS asset for ~2 XEL, no validation. Bonding curves, demand-proof graduation, permissionless migration.',
  },
  coin: {
    title: 'Token Terminal',
    desc: 'One token, the full terminal — live chart, exact integer quotes and the on-chain record. Straight from the contracts.',
  },
  create: {
    title: 'Create a Project',
    desc: 'Propose to the community — 526 XEL minimum, validation in ~1 hour, direct listing at 2 000 XEL. The serious track.',
  },
  'coin-launch': {
    title: 'Launch a Coin',
    desc: 'The community track — one transaction, ~2 XEL, no vote. Born as a real XELIS asset, priced on a bonding curve from the first block.',
  },
  portfolio: {
    title: 'Portfolio',
    desc: 'Your real mainnet wallet — XEL, launched tokens and liquidity-provider positions.',
  },
  guide: {
    title: 'Guide & Docs',
    desc: 'How the launchpad works, how to verify every address yourself, fees, liquidity, FAQ.',
  },
}

// ── Boot: start the mainnet poller + wallet sync (client only) ──────

export function MainnetProvider({ children }: { children: React.ReactNode }) {
  const start = useMainnet((s) => s.start)
  const startCommunity = useCommunity((s) => s.start)
  useEffect(() => {
    start()
    startCommunity()
    initLaunchWalletSync()
  }, [start, startCommunity])
  return <>{children}</>
}

// ── Community nav badge — the live count on the coin board tab ──────

/** Count badge for the Community Coins nav item: how many coins exist,
 *  pulsing bordeaux while one is less than an hour old. Official tokens
 *  don't count — they are project-side assets. */
function CommunityNavMark({ expanded, compact }: { expanded?: boolean; compact?: boolean }) {
  const allCoins = useCommunity((s) => s.coins)
  const topoheight = useMainnet((s) => s.topoheight)
  const coins = allCoins.filter((c) => !c.official && !isUnlistedTicker(c.ticker))
  if (coins.length === 0) return null
  const fresh = coins.some((c) => isFreshLaunch(c, topoheight))
  if (compact) {
    // collapsed sidebar / tight layouts: a pulsing bordeaux dot only
    return fresh ? (
      <span className="absolute right-1 top-1/2 -translate-y-1/2">
        <span className="relative block h-1.5 w-1.5 bg-vlt">
          <span className="absolute inset-0 animate-ping bg-vlt opacity-60" />
        </span>
      </span>
    ) : (
      <span className="absolute right-1 top-1/2 h-1 w-1 -translate-y-1/2 bg-vlt/50" />
    )
  }
  return (
    <span
      className={cn(
        'ml-auto shrink-0 border px-1.5 py-px font-mono text-[9px] font-semibold tabular-nums',
        fresh
          ? 'animate-pulse border-vlt/60 bg-vlt/15 text-vlt'
          : expanded ? 'border-border text-muted-foreground/70' : 'border-vlt/40 text-vlt/80',
      )}
    >
      {coins.length}
    </span>
  )
}

/** Toasts a community coin launch the moment the chain shows it — even
 *  if the user is deep in another view. First load just records the
 *  existing coins (no toast storm on arrival). */
function CommunityLaunchWatcher() {
  const coins = useCommunity((s) => s.coins)
  const { toast } = useToast()
  const known = useRef<Set<number> | null>(null)
  useEffect(() => {
    if (coins.length === 0) return
    if (known.current == null) {
      known.current = new Set(coins.map((c) => c.cid))
      return
    }
    const fresh = coins.filter((c) => !known.current!.has(c.cid) && !isUnlistedTicker(c.ticker))
    for (const c of fresh) {
      known.current.add(c.cid)
      toast({
        title: `$${c.ticker} just launched`,
        description: `${c.name} — community track, no validation. The curve is live, trade it now.`,
      })
    }
  }, [coins, toast])
  return null
}

// ── Smart sidebar (proximity rail, desktop) ─────────────────────────

function useSmartSidebar() {
  const [expanded, setExpanded] = useState(false)
  const [canHover, setCanHover] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    setCanHover(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setCanHover(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  useEffect(() => {
    if (!canHover) return
    const onMove = (e: MouseEvent) => {
      const x = e.clientX
      if (x <= 96) setExpanded(true)
      else if (x >= 340) setExpanded(false)
    }
    window.addEventListener('mousemove', onMove)
    return () => window.removeEventListener('mousemove', onMove)
  }, [canHover])
  return { expanded, setExpanded, canHover }
}

function SmartSidebar({ view, onSelect }: { view: AppView; onSelect: (v: AppView) => void }) {
  const { expanded, setExpanded, canHover } = useSmartSidebar()
  const activeIndex = NAV.findIndex((n) => n.id === view)
  const groups = [...new Set(NAV.map((n) => n.group))]

  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-background/60 backdrop-blur-sm transition-[width] duration-200 md:flex',
        expanded ? 'w-60' : 'w-[58px]',
      )}
      onMouseLeave={() => canHover && setExpanded(false)}
    >
      {/* brand */}
      <Link href="/" className="flex h-14 items-center gap-2.5 border-b border-border px-3">
        <ProjectLogo ticker="VLT" size="sm" className="h-7 w-7 shrink-0" />
        {expanded && (
          <div className="overflow-hidden">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
              XELIS<span className="text-vault">Vault</span>
            </div>
            <div className="font-mono text-[9px] uppercase tracking-[0.22em] text-muted-foreground">
              VaultLaunch
            </div>
          </div>
        )}
      </Link>

      {/* nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {groups.map((group) => (
          <div key={group} className="mb-5">
            {expanded && (
              <div className="mb-1.5 px-2 font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground/60">
                {group}
              </div>
            )}
            {NAV.filter((n) => n.group === group).map((n) => {
              const idx = NAV.indexOf(n)
              const active = n.id === view
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onSelect(n.id)
                    if (!canHover) setExpanded(false)
                  }}
                  title={n.label}
                  className={cn(
                    'group relative mb-0.5 flex w-full items-center gap-2.5 px-2 py-2 text-left font-mono text-[11px] transition-colors',
                    active
                      ? 'bg-vault/10 text-vault'
                      : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
                    n.id === 'community' && 'pr-5',
                  )}
                >
                  <span className={cn('w-6 shrink-0 text-center text-[9px] tabular-nums', active ? 'text-vault' : 'text-muted-foreground/50')}>
                    {pad2(idx)}
                  </span>
                  {expanded && <span className="truncate">{n.label}</span>}
                  {n.id === 'community' && (expanded
                    ? <CommunityNavMark expanded />
                    : <CommunityNavMark compact />)}
                  {active && <span className="absolute right-0 top-1/2 h-4 w-[2px] -translate-y-1/2 bg-vault" />}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* footer */}
      <div className="border-t border-border p-2">
        <a
          href="https://github.com/XelisVault/xelis-vault"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 px-2 py-2 font-mono text-[10px] text-muted-foreground transition-colors hover:text-foreground"
          title="Protocol source (contracts, docs, runbooks)"
        >
          <span className="w-6 text-center">GH</span>
          {expanded && <span>github.com/XelisVault</span>}
        </a>
        <Link
          href="/#vaultlaunch"
          className="flex items-center gap-2.5 px-2 py-2 font-mono text-[10px] text-muted-foreground transition-colors hover:text-foreground"
          title="Back to xelisvault.xyz"
        >
          <span className="w-6 text-center">←</span>
          {expanded && <span>xelisvault.xyz</span>}
        </Link>
      </div>
    </aside>
  )
}

// ── Wallet connect modal (XSWD · mainnet only) ──────────────────────

export function ConnectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const wallet = useLaunchWallet()
  const { toast } = useToast()
  const [connecting, setConnecting] = useState(false)
  // relay (web & mobile) state
  const [mode, setMode] = useState<'desktop' | 'relay'>('desktop')
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [qrJson, setQrJson] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)

  useEffect(() => {
    if (open && wallet.state === 'connected') onClose()
  }, [open, wallet.state, onClose])

  // fresh state every time the modal opens
  useEffect(() => {
    if (open) {
      setMode('desktop')
      setQrUrl(null)
      setQrJson(null)
      setCopied(false)
      setSecondsLeft(null)
      setConnecting(false)
    }
  }, [open])

  // QR countdown
  useEffect(() => {
    if (secondsLeft == null || secondsLeft <= 0) return
    const t = setTimeout(() => setSecondsLeft((s) => (s ?? 1) - 1), 1000)
    return () => clearTimeout(t)
  }, [secondsLeft])

  const connect = async () => {
    setConnecting(true)
    try {
      await wallet.connect()
      toast({
        title: 'Wallet connected',
        description: wallet.isMainnet === false
          ? 'Connected — but the wallet is NOT on mainnet. Switch your daemon to the XELIS mainnet.'
          : 'Live on the XELIS mainnet. Real funds, real transactions.',
      })
      onClose()
    } catch {
      // the store holds the error message
    } finally {
      setConnecting(false)
    }
  }

  const connectRelay = async () => {
    setConnecting(true)
    setQrUrl(null)
    setQrJson(null)
    setCopied(false)
    try {
      await wallet.connectRelay(async (qr, info) => {
        if (!qr) {
          setQrUrl(null)
          setQrJson(null)
          setSecondsLeft(null)
          return
        }
        setQrJson(qr)
        setSecondsLeft(info?.timeoutSeconds ?? 180)
        try {
          const QR = (await import('qrcode')).default
          const url = await QR.toDataURL(qr, {
            width: 440,
            margin: 1,
            color: { dark: '#000000', light: '#FFFFFF' },
          })
          setQrUrl(url)
        } catch {
          // QR render failure — the copyable code below is the fallback
        }
      })
      toast({
        title: 'Wallet connected',
        description: wallet.isMainnet === false
          ? 'Connected — but the wallet is NOT on mainnet. Switch it to the XELIS mainnet.'
          : 'Connected through the XSWD relay. Live on the XELIS mainnet — real funds, real transactions.',
      })
      onClose()
    } catch {
      // the store holds the error message
    } finally {
      setConnecting(false)
      setQrUrl(null)
      setQrJson(null)
      setSecondsLeft(null)
    }
  }

  const copyCode = async () => {
    if (!qrJson) return
    try {
      await navigator.clipboard.writeText(qrJson)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch { /* clipboard blocked */ }
  }

  if (!open) return null

  const busy = connecting || wallet.state === 'connecting' || wallet.state === 'awaiting-approval'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-md border border-border bg-background p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
          Connect wallet
        </div>
        <h3 className="mb-4 text-lg font-semibold text-foreground">XSWD · XELIS mainnet</h3>

        {/* mode tabs */}
        <div className="mb-4 grid grid-cols-2 gap-1 border border-border bg-foreground/[0.02] p-1">
          {(['desktop', 'relay'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={
                'px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors '
                + (mode === m
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              {m === 'desktop' ? 'desktop wallet' : 'web & mobile'}
            </button>
          ))}
        </div>

        {mode === 'desktop' ? (
          <>
            <div className="mb-5 border border-border bg-foreground/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
              <p className="mb-2 text-foreground">Genesix (or xelis_wallet) on mainnet</p>
              <ol className="list-inside list-decimal space-y-1 font-mono text-[11px]">
                <li>Open Genesix with a mainnet daemon</li>
                <li>Settings → XSWD → enabled (ws://127.0.0.1:44325)</li>
                <li>Accept the VaultLaunch connection popup</li>
              </ol>
              <p className="mt-2 text-[11px]">
                Every action is a real mainnet transaction signed by your wallet. The site never sees your keys.
              </p>
              <p className="mt-2 text-[10px] text-muted-foreground/70">
                No desktop wallet? Use the <span className="text-foreground">web &amp; mobile</span> tab — it works with Genesix in the browser.
              </p>
            </div>

            {wallet.state === 'error' && wallet.message && (
              <div className="mb-4 border border-destructive/40 bg-destructive/10 p-3 font-mono text-[11px] leading-relaxed text-destructive">
                <p>{wallet.message}</p>
                <button
                  type="button"
                  onClick={() => setMode('relay')}
                  className="mt-2 inline-flex items-center gap-1 border border-vault/50 bg-vault/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-vault hover:bg-vault hover:text-primary-foreground transition-colors"
                >
                  Try Web &amp; Mobile Relay (QR) →
                </button>
              </div>
            )}
            {wallet.state === 'awaiting-approval' && (
              <p className="mb-4 border border-vault/40 bg-vault/10 p-3 font-mono text-[11px] text-vault">
                Waiting for approval in the wallet…
              </p>
            )}
            {wallet.isMainnet === false && (
              <p className="mb-4 border border-destructive/40 bg-destructive/10 p-3 font-mono text-[11px] text-destructive">
                Your wallet daemon is on {wallet.network ?? 'an unknown network'} — VaultLaunch needs the MAINNET.
              </p>
            )}

            <div className="flex gap-2">
              <BracketButton variant="strong" onClick={connect} disabled={busy}>
                {busy ? 'connecting…' : 'connect genesix'}
              </BracketButton>
              <BracketButton variant="quiet" onClick={onClose}>
                close
              </BracketButton>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4 border border-border bg-foreground/[0.03] p-4 text-sm leading-relaxed text-muted-foreground">
              <p className="mb-2 text-foreground">Genesix web (wallet.xelis.io) or mobile</p>
              <ol className="list-inside list-decimal space-y-1 font-mono text-[11px]">
                <li>Open your wallet on the XELIS mainnet</li>
                <li>Show the connection code below (scan or paste)</li>
                <li>Approve VaultLaunch in the wallet</li>
              </ol>
              <p className="mt-2 text-[11px]">
                Routed through the official XSWD relay, encrypted end-to-end (AES-256-GCM) — the relay
                only ever sees ciphertext, and the site never sees your keys.
              </p>
            </div>

            {wallet.state === 'error' && wallet.message && (
              <p className="mb-4 border border-destructive/40 bg-destructive/10 p-3 font-mono text-[11px] leading-relaxed text-destructive">
                {wallet.message}
              </p>
            )}

            {qrJson ? (
              <div className="mb-4 flex flex-col items-center gap-2 border border-border bg-foreground/[0.03] p-4">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="Wallet connection QR code"
                    className="h-48 w-48 bg-white p-1.5"
                    draggable={false}
                  />
                ) : (
                  <div className="flex h-48 w-48 items-center justify-center font-mono text-[10px] text-muted-foreground">
                    rendering code…
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <BracketButton variant="quiet" onClick={copyCode} disabled={copied}>
                    {copied ? 'copied ✓' : 'copy code'}
                  </BracketButton>
                  {secondsLeft != null && secondsLeft > 0 && (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      expires in {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
                    </span>
                  )}
                </div>
                <p className="text-center font-mono text-[10px] leading-relaxed text-muted-foreground">
                  In Genesix web / mobile: connect a dApp → scan this QR (or paste the code).
                  Waiting for the wallet…
                </p>
              </div>
            ) : busy ? (
              <p className="mb-4 border border-vault/40 bg-vault/10 p-3 font-mono text-[11px] text-vault">
                {wallet.message ?? 'Opening a relay channel…'}
              </p>
            ) : null}

            {wallet.isMainnet === false && (
              <p className="mb-4 border border-destructive/40 bg-destructive/10 p-3 font-mono text-[11px] text-destructive">
                Your wallet daemon is on {wallet.network ?? 'an unknown network'} — VaultLaunch needs the MAINNET.
              </p>
            )}

            <div className="flex gap-2">
              <BracketButton variant="strong" onClick={connectRelay} disabled={busy}>
                {busy ? 'waiting for wallet…' : 'show connection code'}
              </BracketButton>
              <BracketButton variant="quiet" onClick={onClose}>
                close
              </BracketButton>
            </div>
          </>
        )}
      </motion.div>
    </div>
  )
}

// ── The shell ────────────────────────────────────────────────────────

export function LaunchAppShell({ initialView, initialFocus }: { initialView?: AppView; initialFocus?: string }) {
  const [view, setViewRaw] = useState<AppView>(initialView ?? 'launchpad')
  const [focus, setFocus] = useState<string | null>(initialFocus ?? null)
  const connectOpen = useConnectModal((s) => s.open)
  const openConnect = useConnectModal((s) => s.show)
  const closeConnect = useConnectModal((s) => s.hide)
  const contentRef = useRef<HTMLDivElement>(null)

  // deep links arrive after mount (the URL only exists client-side) —
  // sync once when the parsed params land.
  useEffect(() => {
    if (initialView) {
      setViewRaw(initialView)
      setFocus(initialFocus ?? null)
    }
  }, [initialView, initialFocus])

  const wallet = useLaunchWallet()
  const nodeStatus = useMainnet((s) => s.status)
  const topoheight = useMainnet((s) => s.topoheight)
  const lastSyncMs = useMainnet((s) => s.lastSyncMs)
  const refresh = useMainnet((s) => s.refresh)
  const [, setTick] = useState(0)

  // the June-2027 announcement strip — dismissible, once per session
  const [hqOpen, setHqOpen] = useState(true)
  useEffect(() => {
    try { setHqOpen(sessionStorage.getItem('xv-hq-strip') !== '1') } catch { /* noop */ }
  }, [])
  const dismissHq = () => {
    setHqOpen(false)
    try { sessionStorage.setItem('xv-hq-strip', '1') } catch { /* noop */ }
  }

  // "synced Xs ago" label
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 5000)
    return () => clearInterval(t)
  }, [])
  const syncedAgo = lastSyncMs ? Math.max(0, Math.round((Date.now() - lastSyncMs) / 1000)) : null

  const setView = (v: AppView, id?: string) => {
    setViewRaw(v)
    setFocus(id || null)
    if (typeof window !== 'undefined') {
      // the URL IS the share link — it reopens this exact page
      const params = new URLSearchParams()
      if (v !== 'launchpad') params.set('view', v)
      if (id) params.set('focus', id)
      const qs = params.toString()
      window.history.replaceState({}, '', qs ? `/launch?${qs}` : '/launch')
    }
    contentRef.current?.scrollTo({ top: 0 })
  }

  const activeIndex = NAV.findIndex((n) => n.id === view)
  const title = VIEW_TITLES[view]
  // connected = the XSWD session is live (the app was approved). The
  // address is a best-effort enrichment — trading signs through the
  // wallet and never needs it.
  const connected = wallet.state === 'connected'
  const address = wallet.address
  const xelBalance = wallet.xelBalance

  return (
    <MainnetProvider>
      <div className="app-dark flex min-h-screen flex-col bg-background text-foreground">
        {/* ── status line: MAINNET LIVE ── */}
        <div className="flex h-7 items-center justify-between gap-3 border-b border-border bg-foreground/[0.02] px-3 font-mono text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className={cn('inline-block h-1.5 w-1.5 rounded-full', nodeStatus === 'live' ? 'animate-pulse bg-emerald-400' : nodeStatus === 'offline' ? 'bg-destructive' : 'bg-vault')} />
            <span className="text-foreground">Mainnet</span>
            <span className="text-muted-foreground/60">·</span>
            <span className="truncate">
              {nodeStatus === 'live'
                ? `live · topo ${topoheight.toLocaleString('en-US')}${syncedAgo != null ? ` · synced ${syncedAgo}s ago` : ''}`
                : nodeStatus === 'offline'
                  ? 'node unreachable · retrying'
                  : 'connecting to node.xelis.io…'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refresh(true)}
            className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
            title="Force a full rescan of both contracts"
          >
            resync
          </button>
        </div>

        {/* ── mainnet-2027 strip: the announcement, slim + dismissible ── */}
        {hqOpen && (
          <div className="flex items-center justify-center gap-2 border-b border-vault/25 bg-vault/[0.06] px-3 py-1.5 font-mono text-[10px] tracking-wide">
            <span className="text-vault" aria-hidden>◆</span>
            <span className="truncate text-muted-foreground">
              the <span className="text-foreground">full protocol</span> lands on mainnet —{' '}
              <span className="text-vault">June 2027</span> · see every level of what&apos;s coming
            </span>
            <a
              href="/mainnet"
              className="shrink-0 font-semibold uppercase tracking-[0.14em] text-vault transition-colors hover:text-vault/80"
            >
              mainnet hq →
            </a>
            <button
              type="button"
              onClick={dismissHq}
              aria-label="dismiss"
              className="ml-1 shrink-0 text-muted-foreground/60 transition-colors hover:text-foreground"
            >
              ✕
            </button>
          </div>
        )}

        <div className="flex flex-1 overflow-hidden">
          <SmartSidebar view={view} onSelect={(v) => setView(v)} />

          <div className="flex min-w-0 flex-1 flex-col">
            {/* ── topbar ── */}
            <div className="flex h-14 items-center justify-between gap-3 border-b border-border px-3 sm:px-4">
              <div className="flex min-w-0 items-center gap-3">
                {/* mobile brand */}
                <div className="md:hidden">
                  <ProjectLogo ticker="VLT" size="sm" className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {activeIndex >= 0 && <span className="hidden font-mono text-[9px] text-muted-foreground/50 md:inline">{pad2(activeIndex)}</span>}
                    <h1 className="truncate font-mono text-sm font-bold uppercase tracking-[0.14em] text-foreground">
                      {title.title}
                    </h1>
                  </div>
                  <p className="hidden truncate text-[10px] text-muted-foreground lg:block">{title.desc}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {nodeStatus === 'offline' && (
                  <span className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-destructive sm:inline">
                    offline
                  </span>
                )}
                {connected && wallet.isMainnet === false && (
                  <span className="hidden font-mono text-[9px] uppercase tracking-[0.14em] text-destructive sm:inline">
                    wrong network
                  </span>
                )}
                <button
                  type="button"
                  onClick={openConnect}
                  className="flex items-center gap-2 border border-border bg-foreground/[0.03] px-2.5 py-1.5 font-mono text-[10px] transition-colors hover:border-vault/50"
                >
                  <span className={cn('inline-block h-1.5 w-1.5 rounded-full', connected ? 'bg-emerald-400' : 'bg-vault')} />
                  {connected ? (
                    address ? (
                      <>
                        <span className="tabular-nums text-foreground">
                          {xelBalance != null ? `${xelBalance.toLocaleString('en-US', { maximumFractionDigits: 2 })} XEL` : '…'}
                        </span>
                        <span className="text-muted-foreground">
                          {address.slice(0, 8)}…{address.slice(-4)}
                        </span>
                      </>
                    ) : (
                      <span className="text-emerald-400">connected</span>
                    )
                  ) : (
                    <span className="text-vault">connect wallet</span>
                  )}
                </button>
              </div>
            </div>

            {/* ── mobile nav ── */}
            <div className="flex gap-1 overflow-x-auto border-b border-border px-2 py-1.5 md:hidden">
              {NAV.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setView(n.id)}
                  className={cn(
                    'relative flex shrink-0 items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors',
                    n.id === view
                      ? 'border-vault/60 bg-vault/10 text-vault'
                      : 'border-border text-muted-foreground',
                  )}
                >
                  {n.label}
                  {n.id === 'community' && <CommunityNavMark />}
                </button>
              ))}
            </div>

            {/* ── content ── */}
            <div ref={contentRef} className="flex-1 overflow-y-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={view + (focus ?? '')}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mx-auto w-full max-w-7xl p-3 sm:p-4 lg:p-6"
                >
                  {view === 'launchpad' && <LaunchpadView setView={setView} />}
                  {view === 'trading' && <TradingView setView={setView} focusId={focus} />}
                  {view === 'dex' && <DexView setView={setView} focusId={focus} />}
                  {(view === 'community' || view === 'coin') && <CommunityView setView={setView} focusId={focus} />}
                  {view === 'create' && <ProposeView setView={setView} />}
                  {view === 'coin-launch' && <CoinLaunchView setView={setView} />}
                  {view === 'portfolio' && <PortfolioView setView={setView} />}
                  {view === 'guide' && <GuideView setView={setView} />}
                </motion.div>
              </AnimatePresence>

              {/* footer */}
              <footer className="border-t border-border px-4 py-4 text-center font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground/60">
                VaultLaunch · XELIS mainnet · live since 23.09.2026 · {TOPO_SECONDS}s topoheights ·
                specs frozen in LAUNCHPAD.md and DEX.md · internal audits + CI only, no external audit yet
              </footer>
            </div>
          </div>
        </div>

        <ConnectModal open={connectOpen} onClose={closeConnect} />
        <CommunityLaunchWatcher />
      </div>
    </MainnetProvider>
  )
}
