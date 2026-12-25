'use client'

import { useEffect, useState } from 'react'
import { useMainnet } from '@/lib/launch/mainnet-store'
import { useLaunchWallet } from '@/lib/launch/wallet'
import { useConnectModal } from '@/lib/launch/connect-modal'
import { cn } from '@/lib/utils'
import { ConnectModal, MainnetProvider } from './app-shell'
import { DexView } from './dex-view'
import type { AppView } from './launchpad-view'

export function HiddenDeskClient() {
  const connectOpen = useConnectModal((s) => s.open)
  const openConnect = useConnectModal((s) => s.show)
  const closeConnect = useConnectModal((s) => s.hide)
  const wallet = useLaunchWallet()
  const nodeStatus = useMainnet((s) => s.status)
  const topoheight = useMainnet((s) => s.topoheight)
  const lastSyncMs = useMainnet((s) => s.lastSyncMs)
  const refresh = useMainnet((s) => s.refresh)
  const [, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 5000)
    return () => clearInterval(t)
  }, [])

  const syncedAgo = lastSyncMs ? Math.max(0, Math.round((Date.now() - lastSyncMs) / 1000)) : null
  const connected = wallet.state === 'connected'
  const address = wallet.address
  const xelBalance = wallet.xelBalance

  const handleNavigate = (v: AppView, id?: string) => {
    const params = new URLSearchParams()
    if (v !== 'launchpad') params.set('view', v)
    if (id) params.set('focus', id)
    const qs = params.toString()
    window.location.assign(qs ? `/launch?${qs}` : '/launch')
  }

  return (
    <MainnetProvider>
      <div className="app-dark flex min-h-screen flex-col bg-background text-foreground">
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

        <header className="flex h-14 items-center justify-between gap-3 border-b border-border px-3 sm:px-4">
          <div className="min-w-0">
            <h1 className="truncate font-mono text-sm font-bold uppercase tracking-[0.14em] text-foreground">
              Vault Desk
            </h1>
            <p className="hidden truncate text-[10px] text-muted-foreground sm:block">
              Direct LaunchDEX swap and liquidity interface
            </p>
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
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-4 lg:p-6">
          <DexView setView={handleNavigate} focusId="XVLT" allowUnlisted />
        </main>

        <ConnectModal open={connectOpen} onClose={closeConnect} />
      </div>
    </MainnetProvider>
  )
}
