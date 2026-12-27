'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileKey2,
  Gift,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
} from 'lucide-react'
import { MixerHeader } from './mixer-header'
import { InlineClaimPanel } from './inline-claim-panel'
import {days, startOf, solveAt, closeAt} from '@/lib/mixer/season'
import { Future, QuestPlay, schedule } from './quest-play'
import { MIXER_GIVEAWAYS, type GiveawayChallenge } from '@/data/mixer-giveaways'
import { base64ToBytes, openNote, type Note } from '@/lib/mixer/backup'
import { spentKeyOf } from '@/lib/mixer/crypto'
import { DENOMS, MIXER_V6_CONTRACT, explorerContractUrl, formatXel } from '@/lib/mixer/protocol'
import {
  checkKeyImageSpent,
  checkSpentKeysBatch,
  fetchMixerStats,
  normalizeSpentKey,
  type MixerStats,
  type SpentStatus,
} from '@/lib/mixer/reader'
import { fetchRelayerHealth, type RelayerHealth } from '@/lib/mixer/tx'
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
        Unspent · {poolXel} XEL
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
  now,
  challenge,
  spentStatus,
  stats,
  health,
  loading,
  onStatusUpdate,
  onRefresh,
}: {
  now: number
  challenge: GiveawayChallenge
  spentStatus: SpentStatus | undefined
  stats: MixerStats | null
  health: RelayerHealth
  loading: boolean
  onStatusUpdate: (normKey: string, status: SpentStatus) => void
  onRefresh: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const [spentFeedback, setSpentFeedback] = useState('')
  const [unlocked, setUnlocked] = useState<{
    note: Note
    review: Awaited<ReturnType<typeof plan>> | null
  } | null>(null)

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

  const unlock = async (password: string) => {
    if (!password.trim()) {
      setError('Enter the password from today’s challenge.')
      inputRef.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    setSpentFeedback('')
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
      setPassword('')
      setShowPassword(false)
      if (spent) {
        setSpentFeedback('Password verified — however this note has already been spent on-chain.')
        return
      }
      const planned = await plan(note).catch(() => null)
      setUnlocked({ note, review: planned })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not unlock this note.')
      inputRef.current?.focus()
    } finally {
      setBusy(false)
    }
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

      <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-line break-words">{challenge.prompt}</p>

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
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex min-h-10 items-center gap-1.5 text-xs underline hover:text-vault"
              >
                <RefreshCw size={13} aria-hidden /> Retry status check
              </button>
            )}
          </div>

          {challenge.quest && <QuestPlay quest={challenge.quest} now={now} unlock={unlock} spent={spentStatus==='spent'} busy={busy} unlocked={!!unlocked}/>}
          {challenge.quest && (error||spentFeedback) && <p role="alert">{error||spentFeedback}</p>}
          {!unlocked && !challenge.quest && (
            <form onSubmit={(e) => {e.preventDefault(); void unlock(password)}} noValidate className="space-y-3">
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
                    aria-describedby={
                      [challenge.passwordFormat ? fmtId : '', error ? errId : '']
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    placeholder="Enter the password directly to decrypt & claim"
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
                {busy ? 'Decrypting & checking mainnet…' : 'Decrypt & claim note'}
              </button>

              {error && (
                <p id={errId} role="alert" aria-live="polite" className="text-sm text-red-300">
                  {error}
                </p>
              )}

              {spentFeedback && (
                <p
                  role="status"
                  aria-live="polite"
                  className="rounded-lg border border-white/25 bg-white/5 p-3 text-sm text-muted-foreground"
                >
                  {spentFeedback}
                </p>
              )}
            </form>
          )}
          {unlocked && (
            <InlineClaimPanel
              publicPrize
              note={unlocked.note}
              stats={stats}
              health={health}
              initialReview={unlocked.review}
              onDownload={() => void handleDownload()}
              onClose={() => setUnlocked(null)}
              onSpent={(nullifier) => {
                onStatusUpdate(nullifier, 'spent')
                onRefresh()
              }}
            />
          )}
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
  prizes,
  stats,
  health,
  onStatusUpdate,
  onRefresh,
}: {
  prizes: GiveawayChallenge[]
  stats: MixerStats | null
  health: RelayerHealth
  onStatusUpdate: (normKey: string, status: SpentStatus) => void
  onRefresh: () => void
}) {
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
    review: Awaited<ReturnType<typeof plan>> | null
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
      const planned = !spent ? await plan(note).catch(() => null) : null
      setFileRes({ note, spent, nullifier, review: planned })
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
          Got a .xv62 file or a public spent key from Discord or X? Verify live on XELIS mainnet whether it has already been claimed — and claim it directly here if still unspent.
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
        </form>

        <div role="status" aria-live="polite" className="mt-4">
          {fileRes && fileRes.spent && (
            <div className="rounded-lg border border-white/25 bg-white/5 p-4 text-sm text-muted-foreground">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  Already spent · {DENOMS[fileRes.note.pool].label}
                </span>
                <span className="font-mono text-xs opacity-80">{shortKey(fileRes.nullifier)}</span>
              </div>
            </div>
          )}
          {fileRes && !fileRes.spent && (
            <InlineClaimPanel
              key={fileRes.nullifier}
              publicPrize={prizes.some(c => c.spentKey === fileRes.nullifier)}
              note={fileRes.note}
              stats={stats}
              health={health}
              initialReview={fileRes.review}
              onClose={() => setFileRes(null)}
              onSpent={(nullifier) => {
                onStatusUpdate(nullifier, 'spent')
                setFileRes((prev) => (prev ? { ...prev, spent: true } : null))
                onRefresh()
              }}
            />
          )}
        </div>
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

export function GiveawayApp() {
  const [challenges,setChallenges]=useState<GiveawayChallenge[]>([...MIXER_GIVEAWAYS])
  const current=useRef(challenges)
  const [now,setNow]=useState(0)
  const [loadFailed,setLoadFailed]=useState(false)
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [health, setHealth] = useState<RelayerHealth>({ configured: false, online: false })
  const [statuses, setStatuses] = useState<Record<string, SpentStatus>>({})
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<FilterId>('all')
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const req = ++latest.current
    setLoading(true)
    let list = current.current
    try {
      const response = await fetch('/api/mixer/quests', {cache:'no-store',signal:AbortSignal.timeout(10000)})
      if(!response.ok) throw Error()
      const data = await response.json()
      if(req !== latest.current) return
      list = schedule(data)
      current.current = list
      setChallenges(list)
      setNow(data.now)
      setLoadFailed(false)
    } catch { if(req === latest.current) setLoadFailed(true) }
    const keys = list.filter(isChallengeLive)
      .map((c) => c.spentKey)
      .filter((k): k is string => Boolean(k))
    const [statsRes, healthRes, spentRes] = await Promise.all([
      fetchMixerStats(true).catch(() => null),
      fetchRelayerHealth(),
      keys.length > 0 ? checkSpentKeysBatch(keys) : Promise.resolve({} as Record<string, SpentStatus>),
    ])
    if (req === latest.current) {
      if (statsRes) setStats(statsRes)
      setHealth(healthRes)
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

  useEffect(() => {
    if (!now) return
    const next = days.flatMap(day => [startOf(day), solveAt(day), solveAt(day)+600000, closeAt(day)]).filter(t=>t>now)
    const delay = Math.min(...next)-now
    if(delay>30000)return
    const timer=setTimeout(()=>void refresh(),delay+100)
    return ()=>clearTimeout(timer)
  }, [now,refresh])

  const handleStatusUpdate = useCallback((normKey: string, status: SpentStatus) => {
    setStatuses((prev) => ({ ...prev, [normKey]: status }))
  }, [])

  const summary = useMemo(() => {
    let available = 0
    let found = 0
    let upcoming = 30 - challenges.length
    for (const c of challenges) {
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
  }, [statuses,challenges])

  const filtered = useMemo(() => {
    return challenges.filter((c) => {
      const live = isChallengeLive(c)
      const norm = c.spentKey ? normalizeSpentKey(c.spentKey) : null
      const st = norm ? statuses[norm] : undefined
      if (filter === 'available') return live && st === 'unspent'
      if (filter === 'found') return live && st === 'spent'
      if (filter === 'upcoming') return !live
      return true
    })
  }, [filter, statuses,challenges])

  const liveCount = challenges.filter(isChallengeLive).length

  const filters: { id: FilterId; label: string }[] = [
    { id: 'all', label: `All (${30})` },
    { id: 'available', label: `Unspent (${summary.available})` },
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
              30 days, 30 encrypted notes. First successful withdrawal wins on speed days. Days 7, 14, 21, 28 and 30 are prize draws among correct entries.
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
              <dt className="text-xs text-muted-foreground sm:text-sm">Unspent notes</dt>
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
            <RefreshCw
              aria-hidden
              strokeWidth={1.4}
              className={'hidden size-8 shrink-0 text-vault sm:block ' + (loading ? 'motion-safe:animate-spin' : '')}
            />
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
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">01 · Solve the quest</p>
          <p className="font-display text-lg font-semibold">Follow the clues</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            From day 2, submit only your puzzle answer. The server checks it and fills the note password automatically for eligible players. You can also download the .xv62 file.
          </p>
        </div>
        <div className="space-y-1 sm:border-l sm:border-border sm:pl-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">02 · Decrypt locally</p>
          <p className="font-display text-lg font-semibold">Verified in your browser</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The password unlocks the 1 XEL note locally via Web Crypto + scrypt and checks mainnet spent status live.
          </p>
        </div>
        <div className="space-y-1 sm:border-l sm:border-border sm:pl-5">
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-vault">03 · Claim on the spot</p>
          <p className="font-display text-lg font-semibold">Provider, wallet, or export</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Withdraw directly through the automatic relay provider, sign with your wallet, or export a signed proof ({formatXel((DENOMS[0].atomic * 997n) / 1000n, 4)} XEL before any relay reward).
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

        {loadFailed && <p role="alert">Quest schedule unavailable. Retrying automatically.</p>}
        {filtered.length === 0 && !(summary.upcoming && filter==='upcoming') ? (
          <div className="mx-panel p-6 text-sm text-muted-foreground">
            No challenges match this filter yet.
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {filtered.map((challenge) => {
              const norm = challenge.spentKey ? normalizeSpentKey(challenge.spentKey) : null
              return (
                <ChallengeCard
                  key={challenge.id} now={now}
                  challenge={challenge}
                  spentStatus={norm ? statuses[norm] : undefined}
                  stats={stats}
                  health={health}
                  loading={loading}
                  onStatusUpdate={handleStatusUpdate}
                  onRefresh={() => void refresh()}
                />
              )
            })}
          </div>
        )}
        {(filter==='all'||filter==='upcoming') && <Future list={challenges} now={now}/>}
      </section>

      <NoteVerifierPanel
        prizes={challenges}
        stats={stats}
        health={health}
        onStatusUpdate={handleStatusUpdate}
        onRefresh={() => void refresh()}
      />
    </>
  )
}
