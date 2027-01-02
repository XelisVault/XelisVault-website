'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, LogOut, Monitor, QrCode, RefreshCw, X } from 'lucide-react'
import { initCoreWalletSync, useCoreWallet } from '@/lib/xelis/core-wallet'
import { formatAtomic } from '@/lib/xelis/core-v20'

type WalletTab = 'desktop' | 'relay'

const WALLET_TABS: { id: WalletTab; label: string }[] = [
  { id: 'desktop', label: 'Desktop wallet' },
  { id: 'relay', label: 'Web & mobile' },
]

export function CoreWalletModal() {
  const {
    modalOpen,
    closeModal,
    state,
    mode,
    network,
    address,
    balances,
    balanceDenied,
    error,
    statusMessage,
    clearError,
    connectDesktop,
    connectRelay,
    refreshBalances,
    disconnect,
  } = useCoreWallet()

  const dialogRef = useRef<HTMLDialogElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const [activeTab, setActiveTab] = useState<WalletTab>('desktop')
  const [busy, setBusy] = useState(false)
  const [qrUrl, setQrUrl] = useState<string | null>(null)
  const [qrJson, setQrJson] = useState<string | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedAddr, setCopiedAddr] = useState(false)

  useEffect(() => {
    initCoreWalletSync()
  }, [])

  const cancelRelay = () => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    setQrUrl(null)
    setQrJson(null)
    setSecondsLeft(null)
    setCopiedCode(false)
  }

  // Open/close native top-layer <dialog>
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (modalOpen) {
      setActiveTab('desktop')
      setCopiedAddr(false)
      setCopiedCode(false)
      clearError()
      if (!dialog.open) dialog.showModal()
    } else {
      cancelRelay()
      setBusy(false)
      if (dialog.open) dialog.close()
    }
  }, [modalOpen, clearError])

  // closedby="any" + pointer-bounds backdrop close fallback
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.setAttribute('closedby', 'any')
    if ('closedBy' in HTMLDialogElement.prototype) return

    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let pressedOutside = false
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = outside(e)
    }
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close()
    }
    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort()
    }
  }, [])

  useEffect(() => {
    if (secondsLeft == null || secondsLeft <= 0) return
    const timer = setTimeout(() => setSecondsLeft((s) => (s ?? 1) - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft])

  const handleCloseEvent = () => {
    const dialog = dialogRef.current
    if (dialog) dialog.returnValue = ''
    cancelRelay()
    setBusy(false)
    if (useCoreWallet.getState().modalOpen) closeModal()
  }

  const switchTab = (next: WalletTab, focusTab = false) => {
    if (next !== activeTab) {
      cancelRelay()
      setBusy(false)
      clearError()
      setActiveTab(next)
    }
    if (focusTab) {
      const idx = WALLET_TABS.findIndex((t) => t.id === next)
      tabRefs.current[idx]?.focus()
    }
  }

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % WALLET_TABS.length
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + WALLET_TABS.length) % WALLET_TABS.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = WALLET_TABS.length - 1
    if (nextIdx != null) {
      e.preventDefault()
      switchTab(WALLET_TABS[nextIdx].id, true)
    }
  }

  const handleDesktopConnect = async () => {
    setBusy(true)
    try {
      await connectDesktop(network)
      dialogRef.current?.close()
    } catch {
      // Surfaced via store error state
    } finally {
      setBusy(false)
    }
  }

  const handleRelayConnect = async () => {
    cancelRelay()
    const controller = new AbortController()
    abortRef.current = controller
    setBusy(true)
    clearError()
    try {
      await connectRelay(
        async (qr, info) => {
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
              width: 240,
              margin: 2,
              color: { dark: '#07090c', light: '#ffffff' },
            })
            if (!controller.signal.aborted) setQrUrl(url)
          } catch {
            // Pairing code copy button remains usable
          }
        },
        controller.signal,
        network,
      )
      if (!controller.signal.aborted && useCoreWallet.getState().state === 'connected') {
        dialogRef.current?.close()
      }
    } catch {
      // Surfaced via store error state
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setBusy(false)
    }
  }

  const copyValue = async (text: string, which: 'code' | 'addr') => {
    try {
      await navigator.clipboard.writeText(text)
      if (which === 'code') {
        setCopiedCode(true)
        setTimeout(() => setCopiedCode(false), 2000)
      } else {
        setCopiedAddr(true)
        setTimeout(() => setCopiedAddr(false), 2000)
      }
    } catch {
      /* ignore */
    }
  }

  const connected = state === 'connected' && Boolean(address)
  const netLabel = network === 'mainnet' ? 'XELIS Mainnet' : 'XELIS 1.26 Testnet'

  return (
    <dialog
      ref={dialogRef}
      id="xv-core-wallet-dialog"
      aria-labelledby="xv-core-wallet-title"
      onClose={handleCloseEvent}
      className="xv-dialog"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Core v20.2 · XSWD Wallet
            </p>
            <h2
              id="xv-core-wallet-title"
              className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground"
            >
              {connected ? `${netLabel} connected` : `Connect · ${netLabel}`}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close wallet dialog"
            onClick={() => dialogRef.current?.close()}
            className="inline-flex size-10 shrink-0 items-center justify-center border border-border text-muted-foreground transition-colors hover:border-vault hover:text-vault"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {connected && address ? (
          <div className="mt-5 space-y-4">
            <div className="border border-vault/35 bg-vault/10 p-4 text-sm">
              <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-vault">
                <span className="size-2 rounded-full bg-vault" aria-hidden="true" />
                {netLabel} · {mode === 'relay' ? 'Web & Mobile Relay (E2E)' : 'Desktop XSWD'}
              </div>
              <p className="mt-2 break-all font-mono text-xs text-foreground/90">{address}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void copyValue(address, 'addr')}
                  className="inline-flex min-h-10 items-center gap-1.5 border border-border bg-ink px-3 py-1.5 text-xs font-mono hover:border-vault hover:text-vault"
                >
                  {copiedAddr ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  {copiedAddr ? 'Address copied' : 'Copy address'}
                </button>
                <button
                  type="button"
                  onClick={() => void refreshBalances()}
                  className="inline-flex min-h-10 items-center gap-1.5 border border-border bg-ink px-3 py-1.5 text-xs font-mono hover:border-vault hover:text-vault"
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  Refresh balances
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono">
              {[
                { label: 'XEL', val: balances.xel, color: 'text-foreground' },
                { label: 'VLT', val: balances.vlt, color: 'text-vlt' },
                { label: 'xUSD', val: balances.xusd, color: 'text-xusd' },
                { label: 'XVLT', val: balances.xvlt, color: 'text-vault' },
              ].map((row) => (
                <div key={row.label} className="border border-border bg-ink/70 px-3.5 py-2.5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    {row.label} balance
                  </div>
                  <div className={`mt-1 text-sm font-semibold tabular-nums ${row.color}`}>
                    {row.val != null
                      ? formatAtomic(row.val, 4)
                      : balanceDenied
                        ? 'Permission denied'
                        : '—'}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  disconnect()
                  dialogRef.current?.close()
                }}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 border border-destructive/60 px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] text-destructive transition-colors hover:bg-destructive/15"
              >
                <LogOut size={15} aria-hidden="true" />
                Disconnect
              </button>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center rounded-[2px] px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div
              role="tablist"
              aria-label="Wallet connection methods"
              className="xv-tablist border-b border-border"
            >
              {WALLET_TABS.map((t, idx) => {
                const Icon = t.id === 'desktop' ? Monitor : QrCode
                const selected = activeTab === t.id
                return (
                  <button
                    key={t.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el
                    }}
                    id={`xv-wallet-tab-${t.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => switchTab(t.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`flex min-h-12 flex-1 items-center justify-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                      selected ? 'text-vault' : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon size={16} aria-hidden="true" />
                    {t.label}
                  </button>
                )
              })}
            </div>

            <div
              role="tabpanel"
              aria-labelledby="xv-wallet-tab-desktop"
              hidden={activeTab !== 'desktop'}
            >
              <div className="space-y-4 pt-4">
                <div className="border border-border bg-ink/60 p-4 text-sm leading-relaxed text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Genesix or xelis_wallet on {netLabel}
                  </p>
                  <ol className="mt-2 list-inside list-decimal space-y-1 font-mono text-xs">
                    <li>Open Genesix synced to {netLabel}</li>
                    <li>Enable Settings → XSWD (ws://127.0.0.1:44325)</li>
                    <li>Approve the XelisVault Core v20 prompt</li>
                  </ol>
                  <p className="mt-3 text-xs">
                    Every contract call is reviewed and signed locally inside your wallet. Private keys never leave your device.
                  </p>
                </div>

                {statusMessage && (busy || state === 'awaiting-approval') && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="border border-vault/40 bg-vault/10 p-3 font-mono text-xs text-vault"
                  >
                    {statusMessage}
                  </p>
                )}

                {error && activeTab === 'desktop' && (
                  <div
                    role="alert"
                    className="border border-destructive/50 bg-destructive/10 p-3 text-xs leading-relaxed text-foreground/90"
                  >
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={() => switchTab('relay', true)}
                      className="mt-2.5 inline-flex min-h-9 items-center gap-1 border border-vault/60 bg-vault/15 px-3 py-1 font-mono text-[11px] font-semibold text-vault hover:bg-vault hover:text-primary-foreground"
                    >
                      Try Web &amp; mobile relay (QR) →
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    autoFocus
                    disabled={busy}
                    onClick={() => void handleDesktopConnect()}
                    className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[2px] px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] font-semibold disabled:opacity-60"
                  >
                    {busy ? 'Connecting…' : 'Connect Genesix'}
                  </button>
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="btn-maison-ink inline-flex min-h-12 items-center justify-center px-4 py-2 text-xs font-mono uppercase tracking-[0.14em]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>

            <div
              role="tabpanel"
              aria-labelledby="xv-wallet-tab-relay"
              hidden={activeTab !== 'relay'}
            >
              <div className="space-y-4 pt-4">
                <div className="border border-border bg-ink/60 p-4 text-sm leading-relaxed text-muted-foreground">
                  <p className="font-medium text-foreground">
                    Genesix Web (wallet.xelis.io) or Mobile
                  </p>
                  <ol className="mt-2 list-inside list-decimal space-y-1 font-mono text-xs">
                    <li>Open your XELIS wallet on {netLabel}</li>
                    <li>Click “Show connection code” below</li>
                    <li>Scan the QR (or paste the code) and approve</li>
                  </ol>
                  <p className="mt-3 text-xs">
                    Routed through the official XSWD relay with end-to-end AES-256-GCM encryption.
                  </p>
                </div>

                {error && activeTab === 'relay' && (
                  <p
                    role="alert"
                    className="border border-destructive/50 bg-destructive/10 p-3 text-xs leading-relaxed text-foreground/90"
                  >
                    {error}
                  </p>
                )}

                {qrJson ? (
                  <div className="flex flex-col items-center gap-3 border border-border bg-ink/70 p-4">
                    {qrUrl ? (
                      <img
                        src={qrUrl}
                        alt="XSWD relay wallet pairing QR code"
                        width={224}
                        height={224}
                        className="size-56 bg-white p-2"
                        draggable={false}
                      />
                    ) : (
                      <div className="flex size-56 items-center justify-center border border-border font-mono text-xs text-muted-foreground">
                        Generating QR…
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyValue(qrJson, 'code')}
                        className="inline-flex min-h-10 items-center gap-1.5 border border-vault/60 px-3 py-1.5 text-xs font-mono text-vault hover:bg-vault/10"
                      >
                        {copiedCode ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                        {copiedCode ? 'Code copied' : 'Copy pairing code'}
                      </button>
                      {secondsLeft != null && secondsLeft > 0 && (
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          Expires in {Math.floor(secondsLeft / 60)}:
                          {String(secondsLeft % 60).padStart(2, '0')}
                        </span>
                      )}
                    </div>
                    <p
                      role="status"
                      aria-live="polite"
                      className="text-center font-mono text-[11px] leading-relaxed text-muted-foreground"
                    >
                      In Genesix web or mobile: Connect a dApp → scan or paste this code.
                    </p>
                  </div>
                ) : statusMessage && busy ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className="border border-vault/40 bg-vault/10 p-3 font-mono text-xs text-vault"
                  >
                    {statusMessage}
                  </p>
                ) : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  {busy && qrJson ? (
                    <button
                      type="button"
                      onClick={() => {
                        cancelRelay()
                        setBusy(false)
                      }}
                      className="btn-maison-ink inline-flex min-h-12 flex-1 items-center justify-center px-4 py-2 text-xs font-mono uppercase tracking-[0.14em]"
                    >
                      Cancel pairing
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRelayConnect()}
                      className="btn-maison-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-[2px] px-4 py-2 text-xs font-mono uppercase tracking-[0.14em] font-semibold disabled:opacity-60"
                    >
                      {busy ? 'Opening relay…' : 'Show connection code'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => dialogRef.current?.close()}
                    className="btn-maison-ink inline-flex min-h-12 items-center justify-center px-4 py-2 text-xs font-mono uppercase tracking-[0.14em]"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
