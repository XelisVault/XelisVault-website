'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileKey2,
  Gift,
  KeyRound,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Wrench,
} from 'lucide-react'
import { MixerHeader } from './mixer-header'
import { MIXER_GIVEAWAYS, type GiveawayChallenge } from '@/data/mixer-giveaways'
import {
  base64ToBytes,
  bytesToBase64,
  openNote,
  sealGiveawayNote,
  type Note,
  type Pool,
} from '@/lib/mixer/backup'
import { spentKeyOf } from '@/lib/mixer/crypto'
import { setHandoffNote } from '@/lib/mixer/handoff'
import {
  DENOMS,
  MIXER_V6_CONTRACT,
  explorerContractUrl,
  formatXel,
} from '@/lib/mixer/protocol'
import {
  checkKeyImageSpent,
  checkSpentKeysBatch,
  fetchMixerStats,
  normalizeSpentKey,
  type MixerStats,
  type SpentStatus,
} from '@/lib/mixer/reader'
import { plan } from '@/lib/mixer/withdraw'

const primary =
  'inline-flex min-h-11 items-center justify-center gap-2 mx-gold font-display px-4 py-2 text-sm font-semibold disabled:opacity-55 enabled:cursor-pointer sm:text-base'
const secondary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-foreground/25 px-4 py-2 text-sm font-medium transition-colors hover:border-vault hover:text-vault disabled:opacity-55'
const inputCls =
  'block min-h-12 min-w-0 w-full rounded-md border border-foreground/25 bg-background px-3 py-3 text-base focus:outline-vault file:mr-3 file:font-semibold'

type FilterId = 'all' | 'available' | 'found' | 'upcoming'
type CheckerTab = 'file' | 'nullifier'

function isChallengeLive(c: GiveawayChallenge): boolean {
  return c.status !== 'upcoming' && Boolean(c.noteBase64 || c.noteUrl || c.spentKey)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

async function loadChallengeBlob(c: GiveawayChallenge): Promise<Blob> {
  if (c.noteBase64) {
    return new Blob([new Uint8Array(base64ToBytes(c.noteBase64))], {
      type: 'application/octet-stream',
    })
  }
  if (c.noteUrl) {
    const res = await fetch(c.noteUrl, { cache: 'no-store' })
    if (!res.ok) throw Error(`Could not download note file (HTTP ${res.status}).`)
    return await res.blob()
  }
  throw Error('No note file is attached to this challenge yet.')
}

function shortKey(key: string): string {
  return key.length > 22 ? `${key.slice(0, 12)}…${key.slice(-8)}` : key
}

function formatSnippet(entry: GiveawayChallenge): string {
  const lines = [
    '{',
    `  id: ${JSON.stringify(entry.id)},`,
    `  day: ${entry.day},`,
    `  date: ${JSON.stringify(entry.date)},`,
    `  title: ${JSON.stringify(entry.title)},`,
    `  pool: ${entry.pool},`,
    `  category: ${JSON.stringify(entry.category)},`,
    `  difficulty: ${JSON.stringify(entry.difficulty)},`,
    `  prompt: ${JSON.stringify(entry.prompt)},`,
  ]
  if (entry.passwordFormat) lines.push(`  passwordFormat: ${JSON.stringify(entry.passwordFormat)},`)
  if (entry.hint) lines.push(`  hint: ${JSON.stringify(entry.hint)},`)
  if (entry.clueUrl) lines.push(`  clueUrl: ${JSON.stringify(entry.clueUrl)},`)
  if (entry.clueLabel) lines.push(`  clueLabel: ${JSON.stringify(entry.clueLabel)},`)
  if (entry.spentKey) lines.push(`  spentKey: ${JSON.stringify(entry.spentKey)},`)
  if (entry.noteBase64) lines.push(`  noteBase64: ${JSON.stringify(entry.noteBase64)},`)
  lines.push(`  noteFilename: ${JSON.stringify(entry.noteFilename)},`)
  lines.push(`  status: 'live',`)
  lines.push('},')
  return lines.join('\n')
}

function StatusBadge({
  live,
  status,
  poolXel,
  loading,
}: {
  live: boolean
  status: SpentStatus | undefined
  poolXel: number
  loading: boolean
}) {
  if (!live) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-vault/50 bg-vault/10 px-3 py-1 font-mono text-xs text-vault">
        <Clock size={13} aria-hidden />
        Upcoming
      </span>
    )
  }
  if (loading && !status) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/5 px-3 py-1 font-mono text-xs text-muted-foreground">
        <RefreshCw size={13} className="motion-safe:animate-spin" aria-hidden />
        Checking mainnet…
      </span>
    )
  }
  if (status === 'unspent') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-400/15 px-3 py-1 font-mono text-xs font-medium text-emerald-300">
        <CheckCircle2 size={13} aria-hidden />
        Available · {poolXel} XEL
      </span>
    )
  }
  if (status === 'spent') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/8 px-3 py-1 font-mono text-xs text-muted-foreground">
        <Lock size={13} aria-hidden />
        Already found
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/10 px-3 py-1 font-mono text-xs text-amber-200">
      <AlertTriangle size={13} aria-hidden />
      Status unavailable
    </span>
  )
}

function ChallengeCard({
  challenge,
  spentStatus,
  loading,
  onStatusUpdate,
  onRefresh,
}: {
  challenge: GiveawayChallenge
  spentStatus: SpentStatus | undefined
  loading: boolean
  onStatusUpdate: (normKey: string, status: SpentStatus) => void
  onRefresh: () => void
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')
  const [unlocked, setUnlocked] = useState<{ note: Note; spent: boolean } | null>(null)

  const live = isChallengeLive(challenge)
  const hasFile = Boolean(challenge.noteBase64 || challenge.noteUrl)
  const normKey = challenge.spentKey ? normalizeSpentKey(challenge.spentKey) : null
  const poolInfo = DENOMS[challenge.pool]
  const inputId = `gw-pw-${challenge.id}`
  const errId = `gw-err-${challenge.id}`
  const warnId = `gw-warn-${challenge.id}`
  const fmtId = `gw-fmt-${challenge.id}`

  const handleDownload = async () => {
    setDownloading(true)
    setError('')
    try {
      const blob = await loadChallengeBlob(challenge)
      downloadBlob(blob, challenge.noteFilename)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.')
    } finally {
      setDownloading(false)
    }
  }

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password.trim()) {
      setError('Enter the password from today’s challenge.')
      inputRef.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    setFeedback('')
    setUnlocked(null)
    try {
      const blob = await loadChallengeBlob(challenge)
      const note = await openNote(blob, password)
      const derivedKey = spentKeyOf(note.key.kiHex)
      if (normKey && derivedKey !== normKey) {
        throw Error('Decrypted note does not match this challenge’s published nullifier.')
      }
      const spent = await checkKeyImageSpent(note.key.kiHex)
      onStatusUpdate(derivedKey, spent ? 'spent' : 'unspent')
      setUnlocked({ note, spent })
      setPassword('')
      setShowPassword(false)
      setFeedback(
        spent
          ? 'Password verified — however this note has already been spent on-chain.'
          : `Unlocked! This ${DENOMS[note.pool].label} note is still unspent on mainnet.`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock this note.')
      inputRef.current?.focus()
    } finally {
      setBusy(false)
    }
  }

  const handleClaim = () => {
    if (!unlocked) return
    setHandoffNote(unlocked.note)
    router.push('/mixer?tab=withdraw')
  }

  return (
    <article className="mx-panel flex flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            <span className="text-vault">Day {String(challenge.day).padStart(2, '0')}</span>
            <span aria-hidden>·</span>
            <span>{challenge.date}</span>
            <span aria-hidden>·</span>
            <span>{challenge.category}</span>
            <span aria-hidden>·</span>
            <span>{challenge.difficulty}</span>
          </div>
          <h3 className="font-display text-2xl font-semibold tracking-tight">{challenge.title}</h3>
        </div>
        <StatusBadge live={live} status={spentStatus} poolXel={poolInfo.xel} loading={loading} />
      </div>

      <p className="text-sm leading-relaxed text-foreground/90">{challenge.prompt}</p>

      {challenge.clueUrl && (
        <a
          href={challenge.clueUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-vault underline underline-offset-4 hover:text-vault/80"
        >
          {challenge.clueLabel || 'Open challenge clue'}
          <ExternalLink size={14} aria-hidden />
        </a>
      )}

      {challenge.hint && (
        <details className="rounded-lg border border-border bg-background/40 !px-4">
          <summary className="!py-3 !text-base !font-medium">Show hint</summary>
          <p className="text-sm leading-relaxed text-muted-foreground">{challenge.hint}</p>
        </details>
      )}

      {live && hasFile && (
        <div className="space-y-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownload()}
              className={secondary}
            >
              <Download size={15} aria-hidden />
              {downloading ? 'Preparing file…' : `Download ${challenge.noteFilename}`}
            </button>
            {spentStatus === 'unknown' && (
              <button type="button" onClick={onRefresh} className="inline-flex min-h-10 items-center gap-1.5 text-xs underline hover:text-vault">
                <RefreshCw size={13} aria-hidden /> Retry status check
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleUnlock(e)} noValidate className="space-y-3">
            <div>
              <label htmlFor={inputId} className="block text-sm font-medium">
                Challenge password
              </label>
              <div className="relative mt-2">
                <input
                  ref={inputRef}
                  id={inputId}
                  name={`password-${challenge.id}`}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={password}
                  aria-invalid={error ? 'true' : undefined}
                  aria-describedby={[challenge.passwordFormat ? fmtId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined}
                  placeholder="Enter today’s answer"
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError('')
                  }}
                  className="block min-h-12 min-w-0 w-full rounded-md border border-foreground/25 bg-background py-3 pl-3 pr-12 text-base focus:outline-vault"
                />
                <button
                  type="button"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-describedby={warnId}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-vault"
                >
                  {showPassword ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
                </button>
                <span id={warnId} className="mx-visually-hidden">
                  Warning: this will display your password on the screen.
                </span>
              </div>
              {challenge.passwordFormat && (
                <p id={fmtId} className="mt-1.5 text-xs text-muted-foreground">
                  Format: {challenge.passwordFormat}
                </p>
              )}
            </div>

            <button type="submit" disabled={busy} className={primary}>
              <Unlock size={16} aria-hidden />
              {busy ? 'Decrypting & checking mainnet…' : 'Unlock & verify note'}
            </button>

            {error && (
              <p id={errId} role="alert" aria-live="polite" className="text-sm text-red-300">
                {error}
              </p>
            )}
          </form>

          <div aria-live="polite" role="status">
            {unlocked && feedback && (
              <div
                className={
                  'space-y-3 rounded-lg border p-4 text-sm ' +
                  (unlocked.spent
                    ? 'border-white/25 bg-white/5 text-muted-foreground'
                    : 'border-emerald-400/45 bg-emerald-400/10 text-emerald-100')
                }
              >
                <p className="font-medium">{feedback}</p>
                {!unlocked.spent && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleClaim} className={primary}>
                      Claim {DENOMS[unlocked.note.pool].label} in Mixer →
                    </button>
                    <button type="button" onClick={() => void handleDownload()} className={secondary}>
                      <Download size={15} aria-hidden /> Download .xv62
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {normKey && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="font-mono break-all">Nullifier: {shortKey(normKey)}</span>
          <a
            href={explorerContractUrl(MIXER_V6_CONTRACT)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-vault"
          >
            Verify on Explorer <ArrowUpRight size={13} aria-hidden />
          </a>
        </div>
      )}
    </article>
  )
}

function NoteVerifierPanel({
  onStatusUpdate,
}: {
  onStatusUpdate: (normKey: string, status: SpentStatus) => void
}) {
  const router = useRouter()
  const [tab, setTab] = useState<CheckerTab>('file')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  // File tab state
  const [file, setFile] = useState<File | null>(null)
  const [pw, setPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [fileBusy, setFileBusy] = useState(false)
  const [fileErr, setFileErr] = useState('')
  const [fileRes, setFileRes] = useState<{
    note: Note
    spent: boolean
    nullifier: string
    reason: string
  } | null>(null)

  // Nullifier tab state
  const [rawKey, setRawKey] = useState('')
  const [keyBusy, setKeyBusy] = useState(false)
  const [keyErr, setKeyErr] = useState('')
  const [keyRes, setKeyRes] = useState<{ key: string; status: SpentStatus } | null>(null)

  const checkerTabs: { id: CheckerTab; label: string }[] = [
    { id: 'file', label: 'Check .xv62 file' },
    { id: 'nullifier', label: 'Check spent key (ki:)' },
  ]

  const switchTab = (next: CheckerTab, focus = false) => {
    setTab(next)
    if (focus) tabRefs.current[next === 'file' ? 0 : 1]?.focus()
  }

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      switchTab(checkerTabs[(idx + 1) % 2].id, true)
    } else if (e.key === 'Home') {
      e.preventDefault()
      switchTab('file', true)
    } else if (e.key === 'End') {
      e.preventDefault()
      switchTab('nullifier', true)
    }
  }

  const verifyFile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setFileErr('Select an encrypted .xv62 note file first.')
      return
    }
    if (!pw) {
      setFileErr('Enter the note password.')
      return
    }
    setFileBusy(true)
    setFileErr('')
    setFileRes(null)
    try {
      const note = await openNote(file, pw)
      const nullifier = spentKeyOf(note.key.kiHex)
      const spent = await checkKeyImageSpent(note.key.kiHex)
      onStatusUpdate(nullifier, spent ? 'spent' : 'unspent')
      let reason = ''
      if (!spent) {
        try {
          const planned = await plan(note)
          reason = planned.reason
        } catch (err) {
          reason = err instanceof Error ? err.message : ''
        }
      }
      setFileRes({ note, spent, nullifier, reason })
      setPw('')
      setShowPw(false)
    } catch (err) {
      setFileErr(err instanceof Error ? err.message : 'Unable to verify note.')
    } finally {
      setFileBusy(false)
    }
  }

  const verifyNullifier = async (e: React.FormEvent) => {
    e.preventDefault()
    const norm = normalizeSpentKey(rawKey)
    if (!norm) {
      setKeyErr('Enter a valid ki:<64-hex> storage key or 64-hex key image.')
      return
    }
    setKeyBusy(true)
    setKeyErr('')
    setKeyRes(null)
    try {
      const map = await checkSpentKeysBatch([norm])
      const status = map[norm] ?? 'unknown'
      onStatusUpdate(norm, status)
      setKeyRes({ key: norm, status })
    } catch {
      setKeyErr('Could not reach the XELIS mainnet node.')
    } finally {
      setKeyBusy(false)
    }
  }

  return (
    <section className="mx-panel p-5 sm:p-6">
      <div className="mb-4 space-y-1">
        <h2 className="font-display text-2xl font-semibold tracking-tight">Check any note or nullifier</h2>
        <p className="text-sm text-muted-foreground">
          Got a .xv62 file or a public spent key from Discord or X? Verify live on XELIS mainnet whether it has already been claimed.
        </p>
      </div>

      <div role="tablist" aria-label="Note verification methods" className="mx-tablist border-b border-border">
        {checkerTabs.map((t, idx) => {
          const Icon = t.id === 'file' ? FileKey2 : Search
          const selected = tab === t.id
          return (
            <button
              key={t.id}
              ref={(el) => { tabRefs.current[idx] = el }}
              id={`gw-check-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => switchTab(t.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className="flex min-h-12 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-vault"
            >
              <Icon size={16} aria-hidden />
              {t.label}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" aria-labelledby="gw-check-tab-file" hidden={tab !== 'file'}>
        <form onSubmit={(e) => void verifyFile(e)} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="gw-check-file" className="block text-sm font-medium">
              Encrypted note (.xv62)
            </label>
            <input
              id="gw-check-file"
              type="file"
              accept=".xv62"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null)
                setFileErr('')
                setFileRes(null)
              }}
              className={inputCls + ' mt-2'}
            />
          </div>

          <div>
            <label htmlFor="gw-check-pw" className="block text-sm font-medium">
              Note password
            </label>
            <div className="relative mt-2">
              <input
                id="gw-check-pw"
                type={showPw ? 'text' : 'password'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={pw}
                placeholder="Password protecting this note"
                onChange={(e) => {
                  setPw(e.target.value)
                  if (fileErr) setFileErr('')
                }}
                className="block min-h-12 min-w-0 w-full rounded-md border border-foreground/25 bg-background py-3 pl-3 pr-12 text-base focus:outline-vault"
              />
              <button
                type="button"
                aria-pressed={showPw}
                aria-label={showPw ? 'Hide password' : 'Show password'}
                aria-describedby="gw-check-pw-warn"
                onClick={() => setShowPw((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-vault"
              >
                {showPw ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
              </button>
              <span id="gw-check-pw-warn" className="mx-visually-hidden">
                Warning: this will display your password on the screen.
              </span>
            </div>
          </div>

          <button type="submit" disabled={fileBusy} className={primary}>
            <ShieldCheck size={16} aria-hidden />
            {fileBusy ? 'Decrypting & checking…' : 'Verify note on mainnet'}
          </button>

          {fileErr && (
            <p role="alert" aria-live="polite" className="text-sm text-red-300">
              {fileErr}
            </p>
          )}

          <div role="status" aria-live="polite">
            {fileRes && (
              <div
                className={
                  'space-y-3 rounded-lg border p-4 text-sm ' +
                  (fileRes.spent
                    ? 'border-white/25 bg-white/5 text-muted-foreground'
                    : 'border-emerald-400/45 bg-emerald-400/10 text-emerald-100')
                }
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {fileRes.spent
                      ? `Already spent · ${DENOMS[fileRes.note.pool].label}`
                      : `Unspent & available · ${DENOMS[fileRes.note.pool].label}`}
                  </span>
                  <span className="font-mono text-xs opacity-80">{shortKey(fileRes.nullifier)}</span>
                </div>
                {fileRes.reason && !fileRes.spent && (
                  <p className="text-xs text-vault">{fileRes.reason}</p>
                )}
                {!fileRes.spent && (
                  <button
                    type="button"
                    onClick={() => {
                      setHandoffNote(fileRes.note)
                      router.push('/mixer?tab=withdraw')
                    }}
                    className={primary}
                  >
                    Claim in Mixer →
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
      </div>

      <div role="tabpanel" aria-labelledby="gw-check-tab-nullifier" hidden={tab !== 'nullifier'}>
        <form onSubmit={(e) => void verifyNullifier(e)} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="gw-nullifier-input" className="block text-sm font-medium">
              Public spent key (<code className="font-mono text-vault">ki:…</code>) or key image hex
            </label>
            <input
              id="gw-nullifier-input"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={rawKey}
              placeholder="ki:0123abcd… or 64-hex key image"
              onChange={(e) => {
                setRawKey(e.target.value)
                if (keyErr) setKeyErr('')
              }}
              className={inputCls + ' mt-2 font-mono text-sm'}
            />
            <p className="mt-1.5 text-xs text-muted-foreground">
              Does not require a password or note secret. Queries PrivacyMixer V6.2.1 directly on XELIS mainnet.
            </p>
          </div>

          <button type="submit" disabled={keyBusy} className={primary}>
            <Search size={16} aria-hidden />
            {keyBusy ? 'Checking mainnet…' : 'Check spent status'}
          </button>

          {keyErr && (
            <p role="alert" aria-live="polite" className="text-sm text-red-300">
              {keyErr}
            </p>
          )}

          <div role="status" aria-live="polite">
            {keyRes && (
              <div
                className={
                  'rounded-lg border p-4 text-sm ' +
                  (keyRes.status === 'unspent'
                    ? 'border-emerald-400/45 bg-emerald-400/10 text-emerald-100'
                    : keyRes.status === 'spent'
                      ? 'border-white/25 bg-white/5 text-muted-foreground'
                      : 'border-amber-400/45 bg-amber-400/10 text-amber-100')
                }
              >
                <p className="font-semibold">
                  {keyRes.status === 'unspent'
                    ? 'Unspent on mainnet — no nullifier found yet.'
                    : keyRes.status === 'spent'
                      ? 'Already spent — this note has been claimed.'
                      : 'Could not determine status. Retry in a moment.'}
                </p>
                <p className="mt-1 break-all font-mono text-xs opacity-80">{keyRes.key}</p>
              </div>
            )}
          </div>
        </form>
      </div>
    </section>
  )
}

function OrganizerStudio({
  nextDay,
}: {
  nextDay: number
}) {
  const [sourceFile, setSourceFile] = useState<File | null>(null)
  const [sourcePw, setSourcePw] = useState('')
  const [challengePw, setChallengePw] = useState('')
  const [showPws, setShowPws] = useState(false)
  const [day, setDay] = useState(String(nextDay))
  const [date, setDate] = useState('')
  const [title, setTitle] = useState('')
  useEffect(() => {
    setDate((prev) => prev || new Date().toISOString().slice(0, 10))
  }, [])
  const [category, setCategory] = useState('Riddle')
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Easy')
  const [prompt, setPrompt] = useState('')
  const [passwordFormat, setPasswordFormat] = useState('')
  const [hint, setHint] = useState('')
  const [clueUrl, setClueUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)
  const [output, setOutput] = useState<{
    blob: Blob
    filename: string
    snippet: string
    spentKey: string
    spent: boolean
    pool: Pool
    warnings: string[]
  } | null>(null)

  const newPwLen = Array.from(challengePw).length

  const buildPackage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sourceFile) {
      setErr('Choose the deposited .xv62 note file to package.')
      return
    }
    if (!sourcePw) {
      setErr('Enter the current password protecting that .xv62 note.')
      return
    }
    setBusy(true)
    setErr('')
    setOutput(null)
    try {
      const note = await openNote(sourceFile, sourcePw)
      const spentKey = spentKeyOf(note.key.kiHex)
      const spent = await checkKeyImageSpent(note.key.kiHex)

      let sealedBytes: Uint8Array
      const warnings: string[] = []
      if (note.pool !== 0) {
        warnings.push(`Note pool is ${DENOMS[note.pool].label} (not 1 XEL).`)
      }
      if (spent) {
        warnings.push('This note is already SPENT on XELIS mainnet!')
      }

      if (challengePw.length > 0) {
        if (Array.from(challengePw).length < 10) {
          warnings.push(
            'Challenge password is shorter than 10 characters. Even with scrypt, use a unique multi-word answer so bots cannot brute-force it offline.',
          )
        }
        sealedBytes = await sealGiveawayNote(note, challengePw)
      } else {
        sealedBytes = new Uint8Array(await sourceFile.arrayBuffer())
      }

      const dayNum = Math.max(1, Number.parseInt(day, 10) || nextDay)
      const padded = String(dayNum).padStart(2, '0')
      const filename = `xelisvault-giveaway-day-${padded}.xv62`
      const entry: GiveawayChallenge = {
        id: `day-${String(dayNum).padStart(3, '0')}`,
        day: dayNum,
        date: date.trim() || new Date().toISOString().slice(0, 10),
        title: title.trim() || `Day ${dayNum} — 1 XEL Challenge`,
        pool: note.pool,
        category: category.trim() || 'Riddle',
        difficulty,
        prompt: prompt.trim() || 'Solve today’s challenge to unlock the 1 XEL note.',
        passwordFormat: passwordFormat.trim() || undefined,
        hint: hint.trim() || undefined,
        clueUrl: clueUrl.trim() || undefined,
        spentKey,
        noteBase64: bytesToBase64(sealedBytes),
        noteFilename: filename,
        status: 'live',
      }

      setOutput({
        blob: new Blob([new Uint8Array(sealedBytes)], { type: 'application/octet-stream' }),
        filename,
        snippet: formatSnippet(entry),
        spentKey,
        spent,
        pool: note.pool,
        warnings,
      })
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Failed to build giveaway package.')
    } finally {
      setBusy(false)
    }
  }

  const copySnippet = async () => {
    if (!output) return
    try {
      await navigator.clipboard.writeText(output.snippet)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard may be unavailable
    }
  }

  return (
    <details className="mx-panel">
      <summary>
        <span className="flex flex-wrap items-center gap-3">
          <Wrench size={18} className="text-vault" aria-hidden />
          <span>Organizer Studio · Prepare a daily drop</span>
          <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[11px] font-normal text-emerald-300">
            100% local in browser
          </span>
        </span>
      </summary>

      <div className="space-y-4 text-sm">
        <p className="text-muted-foreground">
          Load a deposited PrivacyMixer V6.2.1 <code className="font-mono text-foreground">.xv62</code> note, optionally re-encrypt it with today’s riddle password, and export a ready-to-publish snippet for <code className="font-mono text-foreground">src/data/mixer-giveaways.ts</code>. Passwords and secret scalars never leave this device.
        </p>

        <form onSubmit={(e) => void buildPackage(e)} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-file" className="block text-sm font-medium">
                Source encrypted note (.xv62)
              </label>
              <input
                id="org-file"
                type="file"
                accept=".xv62"
                onChange={(e) => {
                  setSourceFile(e.target.files?.[0] ?? null)
                  setErr('')
                }}
                className={inputCls + ' mt-2'}
              />
            </div>

            <div>
              <label htmlFor="org-src-pw" className="block text-sm font-medium">
                Current note password
              </label>
              <input
                id="org-src-pw"
                type={showPws ? 'text' : 'password'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={sourcePw}
                onChange={(e) => setSourcePw(e.target.value)}
                className={inputCls + ' mt-2'}
              />
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="org-new-pw" className="block text-sm font-medium">
                Challenge password (optional — leave blank to keep current password)
              </label>
              <button
                type="button"
                aria-pressed={showPws}
                onClick={() => setShowPws((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-vault underline"
              >
                {showPws ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
                {showPws ? 'Hide passwords' : 'Show passwords'}
              </button>
            </div>
            <input
              id="org-new-pw"
              type={showPws ? 'text' : 'password'}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={challengePw}
              placeholder="e.g. blockdag-genesis-ring"
              onChange={(e) => setChallengePw(e.target.value)}
              className={inputCls + ' mt-2'}
            />
            {challengePw.length > 0 && (
              <p className={'mt-1.5 text-xs ' + (newPwLen < 10 ? 'text-amber-200' : 'text-emerald-300')}>
                {newPwLen} characters
                {newPwLen < 10
                  ? ' — Short passwords can be brute-forced offline against scrypt. Consider a longer phrase or multi-word answer.'
                  : ' — Good length for a challenge password.'}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="org-day" className="block text-sm font-medium">Day #</label>
              <input id="org-day" type="text" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
            <div>
              <label htmlFor="org-date" className="block text-sm font-medium">Date</label>
              <input id="org-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
            <div>
              <label htmlFor="org-cat" className="block text-sm font-medium">Category</label>
              <input id="org-cat" type="text" value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
            <div>
              <label htmlFor="org-diff" className="block text-sm font-medium">Difficulty</label>
              <select
                id="org-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'Easy' | 'Medium' | 'Hard')}
                className={inputCls + ' mt-2'}
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-title" className="block text-sm font-medium">Challenge title</label>
              <input id="org-title" type="text" value={title} placeholder="The First Ring" onChange={(e) => setTitle(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
            <div>
              <label htmlFor="org-fmt" className="block text-sm font-medium">Password format clue (optional)</label>
              <input id="org-fmt" type="text" value={passwordFormat} placeholder="Lowercase, hyphen-separated" onChange={(e) => setPasswordFormat(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
          </div>

          <div>
            <label htmlFor="org-prompt" className="block text-sm font-medium">Challenge prompt / riddle</label>
            <textarea
              id="org-prompt"
              rows={3}
              value={prompt}
              placeholder="Write the daily challenge instructions…"
              onChange={(e) => setPrompt(e.target.value)}
              className={inputCls + ' mt-2'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="org-hint" className="block text-sm font-medium">Hint (optional)</label>
              <input id="org-hint" type="text" value={hint} onChange={(e) => setHint(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
            <div>
              <label htmlFor="org-clue" className="block text-sm font-medium">External clue URL (optional)</label>
              <input id="org-clue" type="url" value={clueUrl} placeholder="https://…" onChange={(e) => setClueUrl(e.target.value)} className={inputCls + ' mt-2'} />
            </div>
          </div>

          <button type="submit" disabled={busy} className={primary}>
            <KeyRound size={16} aria-hidden />
            {busy ? 'Encrypting & verifying on mainnet…' : 'Build giveaway package'}
          </button>

          {err && (
            <p role="alert" aria-live="polite" className="text-sm text-red-300">
              {err}
            </p>
          )}
        </form>

        {output && (
          <div className="space-y-4 rounded-lg border border-vault/45 bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-lg font-semibold">
                Package ready · {DENOMS[output.pool].label} ({output.spent ? 'already spent' : 'unspent on mainnet'})
              </p>
              <span className="font-mono text-xs text-muted-foreground">{shortKey(output.spentKey)}</span>
            </div>

            {output.warnings.map((w) => (
              <p key={w} className="flex items-start gap-2 rounded border border-amber-400/40 bg-amber-400/10 p-2.5 text-xs text-amber-100">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
                <span>{w}</span>
              </p>
            ))}

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => downloadBlob(output.blob, output.filename)} className={primary}>
                <Download size={15} aria-hidden /> Download {output.filename}
              </button>
              <button type="button" onClick={() => void copySnippet()} className={secondary}>
                {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
                {copied ? 'Snippet copied' : 'Copy TypeScript entry'}
              </button>
            </div>

            <pre className="max-h-64 overflow-auto rounded-md border border-border bg-black/50 p-3 font-mono text-xs text-foreground/90">
              {output.snippet}
            </pre>
            <p className="text-xs text-muted-foreground">
              The exported snippet contains only the encrypted <code className="font-mono">.xv62</code> bytes and public nullifier key — never your password or secret scalar.
            </p>
          </div>
        )}
      </div>
    </details>
  )
}

export function GiveawayApp() {
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [statuses, setStatuses] = useState<Record<string, SpentStatus>>({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterId>('all')
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const req = ++latest.current
    setLoading(true)
    const keys = MIXER_GIVEAWAYS.filter(isChallengeLive)
      .map((c) => c.spentKey)
      .filter((k): k is string => Boolean(k))
    const [statsRes, spentRes] = await Promise.all([
      fetchMixerStats(true).catch(() => null),
      keys.length > 0 ? checkSpentKeysBatch(keys) : Promise.resolve({} as Record<string, SpentStatus>),
    ])
    if (req === latest.current) {
      if (statsRes) setStats(statsRes)
      if (Object.keys(spentRes).length > 0) {
        setStatuses((prev) => ({ ...prev, ...spentRes }))
      }
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 30000)
    return () => clearInterval(timer)
  }, [refresh])

  const handleStatusUpdate = useCallback((normKey: string, status: SpentStatus) => {
    setStatuses((prev) => ({ ...prev, [normKey]: status }))
  }, [])

  const summary = useMemo(() => {
    let available = 0
    let found = 0
    let upcoming = 0
    for (const c of MIXER_GIVEAWAYS) {
      if (!isChallengeLive(c)) {
        upcoming++
        continue
      }
      const norm = c.spentKey ? normalizeSpentKey(c.spentKey) : null
      const st = norm ? statuses[norm] : undefined
      if (st === 'unspent') available++
      else if (st === 'spent') found++
    }
    return { available, found, upcoming }
  }, [statuses])

  const filtered = useMemo(() => {
    return MIXER_GIVEAWAYS.filter((c) => {
      const live = isChallengeLive(c)
      const norm = c.spentKey ? normalizeSpentKey(c.spentKey) : null
      const st = norm ? statuses[norm] : undefined
      if (filter === 'available') return live && st === 'unspent'
      if (filter === 'found') return live && st === 'spent'
      if (filter === 'upcoming') return !live
      return true
    })
  }, [filter, statuses])

  const liveCount = MIXER_GIVEAWAYS.filter(isChallengeLive).length
  const nextDay =
    MIXER_GIVEAWAYS.reduce((max, c) => (c.day > max ? c.day : max), 0) + (liveCount > 0 ? 1 : 0)

  const filters: { id: FilterId; label: string }[] = [
    { id: 'all', label: `All (${MIXER_GIVEAWAYS.length})` },
    { id: 'available', label: `Available (${summary.available})` },
    { id: 'found', label: `Already found (${summary.found})` },
    { id: 'upcoming', label: `Upcoming (${summary.upcoming})` },
  ]

  return (
    <>
      <div>
        <MixerHeader
          active="giveaway"
          topoheight={stats?.topoheight ?? null}
          loading={loading}
          activeGiveawayCount={summary.available}
        />

        <div className="mx-hero">
          <svg aria-hidden viewBox="0 0 850 250" fill="none" stroke="currentColor" strokeWidth=".85">
            <defs>
              <linearGradient id="gw-engraving" x2="0" y2="1">
                <stop stopColor="#ebbf7a" />
                <stop offset=".48" stopColor="#ffdc99" />
                <stop offset="1" stopColor="#76522c" />
              </linearGradient>
            </defs>
            {Array.from({ length: 24 }, (_, i) => (
              <path
                key={i}
                opacity=".32"
                d={`M0 ${170 + i * 4} C 290 ${260 - i * 9} 320 ${-30 + i * 14} 610 ${180 - i * 3}`}
              />
            ))}
            <g stroke="url(#gw-engraving)" transform="translate(615 124) rotate(12)">
              {Array.from({ length: 96 }, (_, i) => {
                const t = (i * Math.PI) / 48
                const x = 160 * Math.cos(t)
                const y = 64 * Math.sin(t)
                return (
                  <ellipse
                    key={i}
                    cx={x}
                    cy={y}
                    rx="84"
                    ry="48"
                    opacity={0.7 + Math.sin(t) * 0.2}
                    transform={`rotate(${(i * 360) / 96 + 34} ${x} ${y})`}
                  />
                )
              })}
            </g>
          </svg>
          <div className="relative">
            <div className="flex flex-wrap items-center gap-3 sm:gap-6">
              <h1 className="font-display font-semibold tracking-tight">
                Daily<em className="font-normal text-vault">Giveaway</em>
              </h1>
              <span className="border-l border-foreground/50 pl-3 font-mono text-xs uppercase tracking-[0.18em] sm:pl-6 sm:text-sm">
                1 XEL notes
              </span>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-lg">
              One encrypted PrivacyMixer V6.2.1 note every day. Download the .xv62 file, solve the challenge to unlock the password, and verify live on-chain whether it is still unclaimed.
            </p>
          </div>
        </div>

        <dl className="mx-panel grid grid-cols-2 gap-y-4 py-5 md:grid-cols-4">
          <div className="flex items-center gap-3 px-4 lg:gap-5 lg:px-8">
            <Gift aria-hidden strokeWidth={1.4} className="hidden size-8 shrink-0 text-vault sm:block" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground sm:text-sm">Daily prize</dt>
              <dd className="mt-1 font-display text-lg font-semibold lg:text-2xl">1 XEL</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 border-l border-border px-4 lg:gap-5 lg:px-8">
            <CheckCircle2 aria-hidden strokeWidth={1.4} className="hidden size-8 shrink-0 text-emerald-300 sm:block" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground sm:text-sm">Available now</dt>
              <dd className="mt-1 font-display text-lg font-semibold lg:text-2xl">
                {liveCount === 0 ? 'Launching soon' : summary.available}
              </dd>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4 md:border-l md:border-border lg:gap-5 lg:px-8">
            <Lock aria-hidden strokeWidth={1.4} className="hidden size-8 shrink-0 text-muted-foreground sm:block" />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground sm:text-sm">Already found</dt>
              <dd className="mt-1 font-display text-lg font-semibold lg:text-2xl">{summary.found}</dd>
            </div>
          </div>
          <div className="flex items-center gap-3 border-l border-border px-4 lg:gap-5 lg:px-8">
            <RefreshCw aria-hidden strokeWidth={1.4} className={'hidden size-8 shrink-0 text-vault sm:block ' + (loading ? 'motion-safe:animate-spin' : '')} />
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground sm:text-sm">Mainnet check</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-semibold lg:text-base">
                <span className="tabular-nums">
                  {stats ? '#' + stats.topoheight.toLocaleString('en-US') : loading ? 'Checking…' : '—'}
                </span>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void refresh()}
                  className="rounded border border-vault/50 px-2 py-0.5 text-[11px] font-normal text-vault hover:bg-vault/10 disabled:opacity-50"
                >
                  Refresh
                </button>
              </dd>
            </div>
          </div>
        </dl>
      </div>

      <section className="mx-panel grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
        <div className="space-y-1">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">01 · Download</p>
          <p className="font-display text-lg font-semibold">Grab the encrypted .xv62</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Every drop uses a real PrivacyMixer V6.2.1 1 XEL note encrypted with AES-256-GCM + scrypt.
          </p>
        </div>
        <div className="space-y-1 sm:border-l sm:border-border sm:pl-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">02 · Solve</p>
          <p className="font-display text-lg font-semibold">Crack the daily challenge</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Enter the answer locally in your browser. Nothing is sent to any server while decrypting.
          </p>
        </div>
        <div className="space-y-1 sm:border-l sm:border-border sm:pl-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">03 · Claim</p>
          <p className="font-display text-lg font-semibold">Withdraw 1 XEL privately</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Check live on-chain spent status first, then jump straight into Mixer Withdraw to claim ({formatXel((DENOMS[0].atomic * 997n) / 1000n, 4)} XEL after 0.30% protocol fee).
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">Daily challenges</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter challenges">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={
                  'min-h-10 rounded-full border px-3.5 py-1.5 font-mono text-xs transition-colors ' +
                  (filter === f.id
                    ? 'border-vault bg-vault/15 text-vault'
                    : 'border-border text-muted-foreground hover:border-foreground/50 hover:text-foreground')
                }
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="mx-panel p-6 text-sm text-muted-foreground">
            No challenges match this filter yet.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filtered.map((challenge) => {
              const norm = challenge.spentKey ? normalizeSpentKey(challenge.spentKey) : null
              return (
                <ChallengeCard
                  key={challenge.id}
                  challenge={challenge}
                  spentStatus={norm ? statuses[norm] : undefined}
                  loading={loading}
                  onStatusUpdate={handleStatusUpdate}
                  onRefresh={() => void refresh()}
                />
              )
            })}
          </div>
        )}
      </section>

      <NoteVerifierPanel onStatusUpdate={handleStatusUpdate} />

      <OrganizerStudio nextDay={Math.max(1, nextDay)} />
    </>
  )
}
