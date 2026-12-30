'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Gift, Shield, Wallet } from 'lucide-react'
import { initMixerWalletSync, useMixerWallet } from '@/lib/mixer/wallet'
import { formatXel } from '@/lib/mixer/protocol'
import { MixerWalletModal } from './wallet-modal'

const short = (s: string) => s.slice(0, 8) + '…' + s.slice(-4)

export function MixerHeader({
  active,
  topoheight,
  loading,
  activeGiveawayCount = 0,
  disabled = false,
}: {
  active: 'mixer' | 'giveaway'
  topoheight: number | null
  loading: boolean
  activeGiveawayCount?: number
  disabled?: boolean
}) {
  const { state, address, xelBalance, openModal } = useMixerWallet()

  useEffect(() => {
    initMixerWalletSync()
  }, [])

  const connected = state === 'connected' && Boolean(address)

  return (
    <>
      <header className="flex min-h-18 flex-wrap items-center justify-between gap-3 border-b border-border py-3">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <img
              src="/images/xelisvault-logo.png"
              alt="XELIS Vault official Φ mark"
              width={32}
              height={32}
              className="w-8 h-8 rounded-[3px] ring-1 ring-white/20 group-hover:ring-vault/60 transition-colors bg-black"
            />
            <span className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
              XELIS<em className="text-vault not-italic font-normal">Vault</em>
            </span>
          </Link>

          <nav aria-label="PrivacyMixer sections" className="flex items-center gap-1 rounded-lg border border-border bg-background/50 p-1">
            <Link
              href="/mixer"
              aria-current={active === 'mixer' ? 'page' : undefined}
              className={
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ' +
                (active === 'mixer'
                  ? 'bg-vault/15 text-vault ring-1 ring-vault/50'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              <Shield size={14} aria-hidden />
              Mixer
            </Link>
            <Link
              href="/mixer/giveaway"
              aria-current={active === 'giveaway' ? 'page' : undefined}
              className={
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ' +
                (active === 'giveaway'
                  ? 'bg-vault/15 text-vault ring-1 ring-vault/50'
                  : 'text-muted-foreground hover:text-foreground')
              }
            >
              <Gift size={14} aria-hidden />
              <span>Daily Giveaway</span>
              <span className="hidden rounded border border-vault/40 bg-vault/10 px-1.5 py-0.5 font-mono text-[10px] text-vault sm:inline">
                1 XEL
              </span>
              {activeGiveawayCount > 0 && (
                <span
                  aria-label={`${activeGiveawayCount} unspent giveaway ${activeGiveawayCount === 1 ? 'note' : 'notes'}`}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                >
                  <span className="size-1.5 rounded-full bg-emerald-300" aria-hidden />
                  {activeGiveawayCount}
                </span>
              )}
            </Link>
          </nav>
        </div>

        <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-end">
          <div className="flex items-center gap-2 text-xs sm:border-r sm:border-border sm:pr-4 sm:text-sm">
            <span className={'size-2 rounded-full ' + (topoheight != null ? 'bg-emerald-300' : 'bg-vault')} aria-hidden />
            <span className="tabular-nums">
              Mainnet · {topoheight != null ? '#' + topoheight.toLocaleString('en-US') : loading ? 'Checking node' : 'Unavailable'}
            </span>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={openModal}
            className={
              connected
                ? 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-vault/50 bg-vault/10 px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:border-vault hover:bg-vault/15 disabled:opacity-55 sm:text-sm'
                : 'mx-gold inline-flex min-h-11 items-center justify-center gap-2 px-4 py-2 font-display text-sm font-semibold disabled:opacity-55 sm:text-base'
            }
          >
            {connected && address ? (
              <>
                <span className="size-2 rounded-full bg-emerald-300" aria-hidden />
                {xelBalance != null && (
                  <span className="hidden font-mono tabular-nums text-foreground sm:inline">
                    {formatXel(BigInt(Math.round(xelBalance * 1e8)), 2)} XEL ·
                  </span>
                )}
                <span className="font-mono text-vault">{short(address)}</span>
              </>
            ) : (
              <>
                <Wallet size={16} aria-hidden />
                Connect wallet
              </>
            )}
          </button>
        </div>
      </header>
      <MixerWalletModal />
    </>
  )
}
