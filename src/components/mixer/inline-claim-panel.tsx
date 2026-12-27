'use client'

import { RelaySize } from './relay-size'
import { useEffect, useId, useRef, useState } from 'react'
import { ArrowUpRight, Download, RefreshCw, Send, Wallet, FileJson } from 'lucide-react'
import type { Note } from '@/lib/mixer/backup'
import { isValidXelisAddress, spentKeyOf } from '@/lib/mixer/crypto'
import {
  DENOMS,
  V6_READ_ONLY,
  explorerTxUrl,
  formatXel,
  minRelayerFeeForRing,
} from '@/lib/mixer/protocol'
import type { MixerStats } from '@/lib/mixer/reader'
import {
  execution,
  invoke,
  submitViaRelayer,
  type RelayerHealth,
} from '@/lib/mixer/tx'
import { useMixerWallet } from '@/lib/mixer/wallet'
import { buildProof, plan } from '@/lib/mixer/withdraw'

const primaryBtn =
  'inline-flex min-h-11 w-full items-center justify-center gap-2 mx-gold font-display px-4 py-2 text-sm font-semibold disabled:opacity-55 enabled:cursor-pointer sm:text-base'
const secondaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border border-foreground/25 px-3 py-1.5 text-xs font-medium transition-colors hover:border-vault hover:text-vault disabled:opacity-55'
const inputCls =
  'mt-2 block min-h-12 min-w-0 w-full rounded-md border border-foreground/25 bg-background px-3 py-3 text-base focus:outline-vault'

type ClaimMethod = 'relay' | 'self' | 'export'

const labelXel = (n: bigint) => formatXel(n, 8) + ' XEL'

function downloadProof(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function InlineClaimPanel({
  note,
  stats,
  health,
  initialReview = null,
  publicPrize = false,
  onSpent,
  onDownload,
  onClose,
}: {
  note: Note
  stats: MixerStats | null
  health: RelayerHealth
  publicPrize?: boolean
  initialReview?: Awaited<ReturnType<typeof plan>> | null
  onSpent?: (nullifier: string) => void
  onDownload?: () => void
  onClose?: () => void
}) {
  const uid = useId()
  const recipientRef = useRef<HTMLInputElement>(null)
  const { address: wallet, openModal, refreshBalance } = useMixerWallet()

  const canRelay = health.online && !stats?.emode
  const relayStatus = canRelay
    ? `${health.relayCount ?? 1} online`
    : health.states?.includes('retired-v61')
      ? 'V6.1 provider · use manual relay'
      : health.states?.some((s) => s === 'wrong-deployment' || s === 'incompatible')
        ? 'Incompatible deployment'
        : health.configured
          ? 'Unavailable'
          : 'No automatic relay'

  const [review, setReview] = useState<Awaited<ReturnType<typeof plan>> | null>(initialReview)
  const [reviewBusy, setReviewBusy] = useState(!initialReview)
  const [reviewError, setReviewError] = useState('')
  const [recipient, setRecipient] = useState('')
  const [recipientError, setRecipientError] = useState('')
  const [ringLimit, setRingLimit] = useState<number | null>(publicPrize ? 4 : null)
  const [method, setMethod] = useState<ClaimMethod>(canRelay ? 'relay' : 'self')
  const [race, setRace] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [hash, setHash] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const checkPlan = async () => {
    setReviewBusy(true)
    setReviewError('')
    setAccepted(false)
    try {
      const planned = await plan(note)
      setReview(planned)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to check note eligibility on mainnet.'
      setReviewError(msg)
      if (msg.toLowerCase().includes('already been spent')) {
        onSpent?.(spentKeyOf(note.key.kiHex))
      }
    } finally {
      setReviewBusy(false)
    }
  }

  useEffect(() => {
    if (initialReview) {
      setReview(initialReview)
      setReviewBusy(false)
      return
    }
    void checkPlan()
  }, [note.key.kiHex])

  useEffect(() => {
    if (!canRelay && method === 'relay') {
      setMethod('self')
      setAccepted(false)
      setRace(false)
    }
  }, [canRelay, method])

  const blocked = !stats || !stats.solvencyOk || V6_READ_ONLY
  const available = review?.size ?? 0
  const size = method === 'self' ? available : Math.min(available, ringLimit ?? available)
  const fee = method === 'self' ? 0 : Number(minRelayerFeeForRing(size))
  const protocolFeeAtomic = (DENOMS[note.pool].atomic * 3n) / 1000n
  const payoutAtomic = DENOMS[note.pool].atomic - protocolFeeAtomic - BigInt(fee)
  const payoutText = labelXel(payoutAtomic > 0n ? payoutAtomic : 0n)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!review || review.reason || blocked) return
    const cleanAddr = recipient.trim()
    if (!isValidXelisAddress(cleanAddr) || cleanAddr !== cleanAddr.toLowerCase()) {
      setRecipientError('Enter a valid lowercase XELIS mainnet address (xel:…).')
      recipientRef.current?.focus()
      return
    }
    if (method === 'self' && !wallet) {
      openModal()
      return
    }
    if (!accepted) return

    setError('')
    setMessage('')
    setBusy(
      method === 'relay'
        ? 'Building proof & submitting to relay provider…'
        : method === 'export'
          ? 'Building signed proof…'
          : 'Building proof — confirm in your wallet…',
    )

    try {
      const payload = await buildProof(note, cleanAddr, fee, size, review.stats.emode)
      if (method === 'export') {
        downloadProof(
          new Blob([JSON.stringify(payload)], { type: 'application/json' }),
          'xelis-relay-proof.json',
        )
        setMessage(
          'Proof exported. Anyone with this file can submit the signed payout. Check the note before retrying.',
        )
      } else if (method === 'relay') {
        const res = await submitViaRelayer(payload, race && (health.relayCount ?? 0) > 1)
        setMessage(res.message)
        if (res.hash) {
          setHash(res.hash)
          setSubmitted(true)
        }
        if (res.confirmed) {
          onSpent?.(spentKeyOf(note.key.kiHex))
        }
      } else {
        const tx = await invoke(wallet!, payload)
        setHash(tx)
        setSubmitted(true)
        setBusy('Submitted. Checking execution on mainnet…')
        const result = await execution(tx)
        setMessage(
          result === 'executed'
            ? 'Contract executed successfully. Wait for finality before relying on this result.'
            : result === 'failed'
              ? 'Contract execution failed. Keep the note backup and check your wallet.'
              : 'Execution pending or unknown. Check the transaction before trying again.',
        )
        void refreshBalance()
        if (result === 'executed') {
          onSpent?.(spentKeyOf(note.key.kiHex))
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Withdrawal failed. Check note status before retrying.',
      )
    } finally {
      setBusy('')
    }
  }

  const recipientId = `${uid}-recipient`
  const recipientErrId = `${uid}-recipient-err`

  return (
    <div className="space-y-4 rounded-lg border border-emerald-400/40 bg-emerald-400/[0.06] p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-emerald-300">
            Note unlocked locally
          </p>
          <p className="mt-0.5 font-display text-lg font-semibold">
            {DENOMS[note.pool].label}
            {review ? ` · ${size} eligible ring member${size === 1 ? '' : 's'}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onDownload && (
            <button type="button" onClick={onDownload} className={secondaryBtn}>
              <Download size={13} aria-hidden /> .xv62
            </button>
          )}
          <button
            type="button"
            disabled={reviewBusy || !!busy}
            onClick={() => void checkPlan()}
            className={secondaryBtn}
          >
            <RefreshCw size={13} className={reviewBusy ? 'motion-safe:animate-spin' : ''} aria-hidden />
            Recheck
          </button>
          {onClose && (
            <button type="button" disabled={!!busy} onClick={onClose} className={secondaryBtn}>
              Hide
            </button>
          )}
        </div>
      </div>

      {reviewBusy && !review ? (
        <p role="status" className="font-mono text-xs text-muted-foreground">
          Checking pool eligibility on XELIS mainnet…
        </p>
      ) : reviewError ? (
        <p role="alert" className="text-sm text-red-300">
          {reviewError}
        </p>
      ) : review?.reason ? (
        <p className="text-sm text-vault">{review.reason}</p>
      ) : review ? (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          {V6_READ_ONLY && <p className="text-amber-200">Transactions are temporarily disabled.</p>}
          {stats?.emode && (
            <p role="alert" className="text-amber-200">
              Emergency mode. Use direct withdrawal only. Small rings can reveal your deposit.
            </p>
          )}
          {stats && !stats.solvencyOk && (
            <p role="alert" className="text-red-300">
              Reserve shortfall. Keep your note. Withdrawals are blocked.
            </p>
          )}

          <fieldset disabled={!!busy || submitted} className="min-w-0 space-y-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={recipientId} className="block text-sm font-medium">
                  Recipient address
                </label>
                {wallet && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecipient(wallet)
                      setRecipientError('')
                      setAccepted(false)
                    }}
                    className="text-xs text-vault underline underline-offset-4 hover:text-vault/80"
                  >
                    Use connected wallet
                  </button>
                )}
              </div>
              <input
                ref={recipientRef}
                id={recipientId}
                name="recipient"
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={recipient}
                placeholder="xel:…"
                aria-invalid={recipientError ? 'true' : undefined}
                aria-describedby={recipientError ? recipientErrId : undefined}
                onChange={(e) => {
                  setRecipient(e.target.value.trim())
                  if (recipientError) setRecipientError('')
                  setAccepted(false)
                }}
                className={inputCls}
              />
              {recipientError && (
                <p id={recipientErrId} role="alert" className="mt-1.5 text-xs text-red-300">
                  {recipientError}
                </p>
              )}
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Claim method</legend>

              <label
                className={
                  'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ' +
                  (method === 'relay'
                    ? 'border-vault bg-vault/10'
                    : canRelay
                      ? 'border-border hover:border-foreground/50'
                      : 'cursor-not-allowed border-border/50 opacity-55')
                }
              >
                <input
                  type="radio"
                  name={`${uid}-method`}
                  value="relay"
                  checked={method === 'relay'}
                  disabled={!canRelay}
                  onChange={() => {
                    setMethod('relay')
                    setAccepted(false)
                    setError('')
                  }}
                  className="mt-1 size-4 shrink-0 accent-vault"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <Send size={14} aria-hidden className="text-vault" />
                    Automatic relay (provider)
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {relayStatus} · No wallet needed, relayer pays gas and takes its reward from the note.
                  </span>
                </span>
              </label>

              <label
                className={
                  'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ' +
                  (method === 'self'
                    ? 'border-vault bg-vault/10'
                    : 'border-border hover:border-foreground/50')
                }
              >
                <input
                  type="radio"
                  name={`${uid}-method`}
                  value="self"
                  checked={method === 'self'}
                  onChange={() => {
                    setMethod('self')
                    setRace(false)
                    setAccepted(false)
                    setError('')
                  }}
                  className="mt-1 size-4 shrink-0 accent-vault"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <Wallet size={14} aria-hidden className="text-vault" />
                    Direct · sign with your wallet
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Genesix desktop (XSWD) or web / mobile (QR relay) · 0 relay reward, you pay network fees.
                  </span>
                </span>
              </label>

              <label
                className={
                  'flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors ' +
                  (method === 'export'
                    ? 'border-vault bg-vault/10'
                    : stats?.emode
                      ? 'cursor-not-allowed border-border/50 opacity-55'
                      : 'border-border hover:border-foreground/50')
                }
              >
                <input
                  type="radio"
                  name={`${uid}-method`}
                  value="export"
                  checked={method === 'export'}
                  disabled={!!stats?.emode}
                  onChange={() => {
                    setMethod('export')
                    setRace(false)
                    setAccepted(false)
                    setError('')
                  }}
                  className="mt-1 size-4 shrink-0 accent-vault"
                />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 font-medium text-foreground">
                    <FileJson size={14} aria-hidden className="text-vault" />
                    Export signed proof (.json)
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Hand the signed proof file to any manual relay operator.
                  </span>
                </span>
              </label>
            </fieldset>

            {method !== 'self' && (
              <RelaySize available={available} size={size} onChange={(n) => { setRingLimit(n); setAccepted(false) }} />
            )}
            {method === 'relay' && (health.relayCount ?? 0) > 1 && (
              <label className="flex items-center gap-2 text-xs text-foreground/90">
                <input
                  type="checkbox"
                  className="size-4 accent-vault"
                  checked={race}
                  onChange={(e) => setRace(e.target.checked)}
                />
                Share with all available relay operators
              </label>
            )}

            <div className="space-y-1 border-t border-border/70 pt-3">
              <p className="text-xs text-muted-foreground">
                Protocol fee {labelXel(protocolFeeAtomic)} · Relay reward {labelXel(BigInt(fee))}
              </p>
              <p className="font-display text-xl font-semibold">
                Recipient gets {payoutText}
              </p>
            </div>

            {size < 4 && (
              <p role="alert" className="text-xs text-amber-200">
                Small ring. A single member identifies the original deposit.
              </p>
            )}

            <label className="flex items-start gap-3 text-xs leading-relaxed text-foreground/90">
              <input
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 accent-vault"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              {method === 'self'
                ? 'I checked the recipient address and understand my submitting wallet is public.'
                : 'I checked the recipient address and fee. Anyone who receives this proof can submit it.'}
            </label>

            {method === 'self' && !wallet ? (
              <button type="button" onClick={openModal} className={primaryBtn}>
                <Wallet size={16} aria-hidden />
                Connect wallet to continue
              </button>
            ) : (
              <button
                type="submit"
                disabled={blocked || !accepted || (method === 'relay' && !canRelay)}
                className={primaryBtn}
              >
                {method === 'export'
                  ? 'Export signed proof'
                  : method === 'relay'
                    ? 'Claim via relay provider'
                    : 'Sign & claim with wallet'}
              </button>
            )}
          </fieldset>

          {(busy || message || error || hash) && (
            <div aria-live="polite" className="space-y-2 break-words text-xs">
              {busy && <p className="font-mono text-vault">{busy}</p>}
              {error && <p role="alert" className="text-red-300">{error}</p>}
              {message && <p className="text-emerald-100">{message}</p>}
              {hash && (
                <a
                  href={explorerTxUrl(hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-vault underline underline-offset-4"
                >
                  Check transaction <ArrowUpRight size={13} aria-hidden />
                </a>
              )}
            </div>
          )}
        </form>
      ) : null}
    </div>
  )
}
