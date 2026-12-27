'use client'

import { RelaySize } from './relay-size'
import { useEffect, useRef, useState } from 'react'
import { ContractData, Overview, Totals } from './dashboard'
import { MixerHeader } from './mixer-header'
import { Download, Upload, Layers, ArrowUpRight, LockKeyhole, RefreshCw, Eye, EyeOff, Wallet } from 'lucide-react'
import { DENOMS, V6_READ_ONLY, explorerTxUrl, formatXel, gasForRing, minRelayerFeeForRing } from '@/lib/mixer/protocol'
import { openNote, sealNote, type Note, type Pool } from '@/lib/mixer/backup'
import { keygen, isValidXelisAddress } from '@/lib/mixer/crypto'
import { fetchMixerStats, type MixerStats } from '@/lib/mixer/reader'
import { invoke, execution, fetchRelayerHealth, submitViaRelayer, type RelayerHealth, type RelayPayload } from '@/lib/mixer/tx'
import { buildProof, plan, verifySubmission } from '@/lib/mixer/withdraw'
import { useMixerWallet } from '@/lib/mixer/wallet'
import { consumeHandoffNote } from '@/lib/mixer/handoff'

const primary = 'inline-flex min-h-11 items-center justify-center gap-2 mx-gold font-display px-4 py-2 text-base font-semibold disabled:opacity-55 enabled:cursor-pointer'
const field = 'mt-2 block min-w-0 w-full rounded-md border border-foreground/25 bg-background px-3 py-3 text-base focus:outline-vault file:mr-3 file:font-semibold'
const icons = [Download, Upload, Layers]
const tabs = ['Deposit', 'Withdraw', 'Run a relay'] as const
const tabIds = ['deposit', 'withdraw', 'relay'] as const
const label = (n: bigint) => formatXel(n, 8) + ' XEL'
const payout = (pool: number, fee: number) => label(DENOMS[pool].atomic * 997n / 1000n - BigInt(fee))

function download(data: Blob, filename: string) {
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function MixerApp({ children }: { children: React.ReactNode }) {
  const { address: wallet, openModal, refreshBalance } = useMixerWallet()
  const [loading, setLoading] = useState(true)
  const latest = useRef(0)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [tab, setTab] = useState<typeof tabs[number]>('Deposit')
  const [stats, setStats] = useState<MixerStats | null>(null)
  const [health, setHealth] = useState<RelayerHealth>({ configured: false, online: false })
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [hash, setHash] = useState('')
  const working = useRef(false)
  const [pool, setPool] = useState<Pool>(0)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [repeat, setRepeat] = useState('')
  const [draft, setDraft] = useState<{ blob: Blob; pk: string } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [restored, setRestored] = useState<Note | null>(null)
  const [review, setReview] = useState<Awaited<ReturnType<typeof plan>> | null>(null)
  const [recipient, setRecipient] = useState('')
  const [ringLimit, setRingLimit] = useState<number | null>(null)
  const [method, setMethod] = useState('self')
  const [race, setRace] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [proof, setProof] = useState<RelayPayload | null>(null)
  const [submitted, setSubmitted] = useState(false)
  const [reset, setReset] = useState(0)

  async function refresh() {
    const request = ++latest.current
    setLoading(true)
    const update = fetchMixerStats(true).catch(() => null).then((data) => {
      if (request === latest.current) setStats(data)
    })
    const check = fetchRelayerHealth().then((data) => {
      if (request === latest.current) setHealth(data)
    })
    await Promise.allSettled([update, check])
    if (request === latest.current) setLoading(false)
  }

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 30000)

    const handoff = consumeHandoffNote()
    if (handoff) {
      setTab('Withdraw')
      setRestored(handoff)
      setPool(handoff.pool)
      void run('Checking giveaway note on mainnet…', async () => {
        const planned = await plan(handoff)
        setReview(planned)
        setAccepted(false)
        setMessage(
          planned.reason
            ? 'Giveaway note unlocked. ' + planned.reason
            : 'Giveaway note unlocked. Choose your recipient address and submission method to claim your 1 XEL.',
        )
      })
    } else if (typeof window !== 'undefined') {
      const qTab = new URLSearchParams(window.location.search).get('tab')
      if (qTab === 'withdraw') setTab('Withdraw')
      else if (qTab === 'relay') setTab('Run a relay')
    }

    return () => {
      clearInterval(timer)
    }
  }, [])

  function clear() {
    setMessage(''); setHash(''); setDraft(null); setPassword(''); setRepeat(''); setRestored(null)
    setShowPassword(false)
    setFile(null); setRingLimit(null); setReview(null); setAccepted(false); setProof(null); setSubmitted(false)
    setRecipient(''); setMethod('self'); setRace(false); setReset((n) => n + 1)
  }

  async function run(status: string, action: () => Promise<void>) {
    if (working.current) return
    working.current = true
    setBusy(status); setMessage('')
    try { await action() }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Request failed. Check wallet history before retrying.') }
    finally { working.current = false; setBusy('') }
  }

  async function prepare() {
    if (password !== repeat) throw Error('Passwords do not match.')
    const key = keygen()
    const blob = new Blob([await sealNote({ key, pool }, password)], { type: 'application/octet-stream' })
    setPassword(''); setRepeat(''); setShowPassword(false); setDraft({ blob, pk: key.pkHex })
  }

  async function restore() {
    if (!file) return
    const note = await openNote(file, password)
    if (tab === 'Deposit') {
      if (note.pool !== pool || note.key.pkHex !== draft?.pk) throw Error('Choose the exact file you just saved.')
      setMessage('Backup verified. Keep the file and password in separate safe places.')
    } else {
      setReview(await plan(note))
      setAccepted(false)
    }
    setRestored(note); setPassword(''); setShowPassword(false)
  }

  async function readProof() {
    if (!file || file.size > 8192) throw Error('Choose a proof JSON file smaller than 8 KB.')
    let data: RelayPayload
    try { data = JSON.parse(await file.text()) } catch { throw Error('Select a signed proof JSON file. Never use a private note here.') }
    await verifySubmission(data)
    setProof(data); setAccepted(false)
  }

  async function send(action: Parameters<typeof invoke>[1]) {
    if (!wallet) {
      openModal()
      return
    }
    const tx = await invoke(wallet, action)
    setHash(tx); setSubmitted(true)
    setBusy('Submitted. Checking execution…')
    const result = await execution(tx)
    setMessage(
      result === 'executed' ? 'Contract executed successfully. Wait for finality before relying on this result.'
        : result === 'failed' ? 'Contract execution failed. Keep the backup and check your wallet.'
          : 'Execution pending or unknown. Check the transaction before trying again.',
    )
    void refreshBalance()
    await refresh()
  }

  const switchTab = (next: typeof tabs[number], focusTab = false) => {
    if (next !== tab) {
      clear()
      setTab(next)
    }
    if (focusTab) {
      tabRefs.current[tabs.indexOf(next)]?.focus()
    }
  }

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = tabs.length - 1
    if (nextIdx != null) {
      e.preventDefault()
      switchTab(tabs[nextIdx], true)
    }
  }

  const available = review?.size ?? 0
  const size = method === 'self' ? available : Math.min(available, ringLimit ?? available)
  const fee = method === 'self' ? 0 : Number(minRelayerFeeForRing(size))

  async function withdraw() {
    if (!restored || !review || review.reason || !accepted) return
    const payload = await buildProof(restored, recipient, fee, size, review.stats.emode)
    if (method === 'export') {
      download(new Blob([JSON.stringify(payload)], { type: 'application/json' }), 'xelis-relay-proof.json')
      setMessage('Proof exported. Anyone with this file can submit the signed payout. Check the note before retrying.')
    } else if (method === 'relay') {
      const res = await submitViaRelayer(payload, race && (health.relayCount ?? 0) > 1)
      setMessage(res.message)
      if (res.hash) { setHash(res.hash); setSubmitted(true) }
      await refresh()
    } else await send(payload)
  }

  const fileInput = (relay = false) => (
    <label className="block text-sm font-medium">
      {relay ? 'Signed proof (.json)' : 'Encrypted note (.xv62)'}
      <input
        key={reset}
        className={field}
        type="file"
        accept={relay ? '.json' : '.xv62'}
        onChange={(e) => {
          setRingLimit(null); setFile(e.target.files?.[0] ?? null); setRestored(null); setReview(null); setProof(null); setAccepted(false); setMessage('')
        }}
      />
    </label>
  )

  const passwordPlaceholder = tab === 'Withdraw' ? 'Note password (or giveaway answer)' : 'At least 16 characters'
  const passwordInput = (
    <div className="block text-sm font-medium">
      <label htmlFor="mx-note-password">Note password</label>
      <div className="relative mt-2">
        <input
          id="mx-note-password"
          className="block min-h-12 min-w-0 w-full rounded-md border border-foreground/25 bg-background py-3 pl-3 pr-12 text-base focus:outline-vault"
          type={showPassword ? 'text' : 'password'}
          autoComplete={tab === 'Deposit' && !draft ? 'new-password' : 'off'}
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          value={password}
          placeholder={passwordPlaceholder}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button
          type="button"
          aria-pressed={showPassword}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          aria-describedby="mx-note-password-toggle-warn"
          onClick={() => setShowPassword((v) => !v)}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-vault"
        >
          {showPassword ? <EyeOff size={17} aria-hidden /> : <Eye size={17} aria-hidden />}
        </button>
        <span id="mx-note-password-toggle-warn" className="mx-visually-hidden">
          Warning: this will display your note password on the screen.
        </span>
      </div>
    </div>
  )

  const consent = (text: string) => (
    <label className="flex items-start gap-3 text-sm leading-relaxed">
      <input type="checkbox" className="mt-1 size-4 shrink-0 accent-vault" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
      {text}
    </label>
  )

  const blocked = !stats || !stats.solvencyOk || V6_READ_ONLY
  const canDeposit = !blocked && !stats?.paused && !stats?.emode
  const canRelay = health.online && !stats?.emode
  const relayStatus = canRelay ? health.relayCount + ' online' : health.states?.includes('retired-v61') ? 'V6.1 provider · use manual relay'
    : health.states?.some((s) => s === 'wrong-deployment' || s === 'incompatible') ? 'Incompatible deployment' : health.configured ? 'Unavailable' : 'No automatic relay'

  const activeIdx = tabs.indexOf(tab)

  return (
    <>
      <div>
        <MixerHeader active="mixer" topoheight={stats?.topoheight ?? null} loading={loading} disabled={!!busy} />
        {children}
        <Totals data={stats} />
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-[1.55fr_1fr]">
        <section className="mx-panel min-w-0 px-4 sm:px-6">
          <div role="tablist" aria-label="PrivacyMixer actions" className="mx-tablist border-b border-border">
            {tabs.map((t, i) => {
              const Icon = icons[i]
              const selected = tab === t
              return (
                <button
                  key={t}
                  ref={(el) => { tabRefs.current[i] = el }}
                  id={`mx-tab-${tabIds[i]}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  disabled={!!busy}
                  className={
                    'flex min-h-16 items-center justify-center gap-1 px-3 text-xs transition-colors sm:min-h-18 sm:gap-3 sm:text-lg ' +
                    (selected ? 'text-vault font-semibold' : 'text-foreground/85 hover:text-vault')
                  }
                  onClick={() => switchTab(t)}
                  onKeyDown={(e) => handleTabKeyDown(e, i)}
                >
                  <Icon className="hidden size-6 sm:block" strokeWidth={1.5} aria-hidden />
                  {t}
                </button>
              )
            })}
          </div>
          <div
            role="tabpanel"
            aria-labelledby={`mx-tab-${tabIds[activeIdx]}`}
            className="space-y-5 py-5 sm:py-6"
          >
            {!stats && (
              <button type="button" className="flex items-center gap-2 text-sm underline" onClick={() => void refresh()}>
                <RefreshCw size={14} aria-hidden /> Verify mainnet status again
              </button>
            )}
            {V6_READ_ONLY && <p>Transactions are temporarily disabled.</p>}
            {stats?.emode && <p role="alert">Emergency mode. Use direct withdrawal only. Small rings can reveal your deposit.</p>}
            {stats && !stats.solvencyOk && <p role="alert">Reserve shortfall. Keep your note. Transactions are blocked.</p>}
            <fieldset disabled={!!busy || submitted} className="min-w-0 space-y-5">
              {tab === 'Deposit' && (
                <>
                  <h2 className="font-display text-2xl font-semibold">Select a pool</h2>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {DENOMS.map((d) => (
                      <button
                        key={d.idx}
                        type="button"
                        disabled={!!draft}
                        aria-pressed={pool === d.idx}
                        onClick={() => { clear(); setPool(d.idx) }}
                        className={'rounded-lg border px-1 py-4 text-center ' + (pool === d.idx ? 'border-vault bg-vault/10 ring-1 ring-vault' : 'border-foreground/25 hover:border-vault/70')}
                      >
                        <span className="block font-display text-lg font-semibold lg:text-xl">{d.label}</span>
                        <span className="text-xs text-muted-foreground">{stats?.poolCounts[d.idx] ?? '—'} notes issued</span>
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 items-center gap-4 border-b border-border pb-5 text-sm sm:grid-cols-[1fr_1fr_1.7fr]">
                    <div>Protocol fee<strong className="mt-1 block font-display text-lg">{label(DENOMS[pool].atomic * 3n / 1000n)}</strong></div>
                    <div className="border-l border-border pl-4">Net withdrawal<strong className="mt-1 block font-display text-lg">{payout(pool, 0)}</strong></div>
                    <p className="col-span-2 text-vault sm:col-span-1 sm:border-l sm:border-border sm:pl-4">Four eligible notes are needed for normal withdrawals. Smaller pools may take about 30 days.</p>
                    <p className="col-span-full text-xs text-muted-foreground">Net amount excludes network fees and any relay reward.</p>
                  </div>
                  {!draft ? (
                    <>
                      <h2 className="font-display text-xl font-semibold">1. Protect your note</h2>
                      <p className="text-sm">Use a unique password. Never enter your wallet password or recovery phrase here. Losing the file or password can permanently lock your funds.</p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {passwordInput}
                        <label className="block text-sm font-medium">
                          Repeat note password
                          <input
                            className={field}
                            type={showPassword ? 'text' : 'password'}
                            autoComplete="new-password"
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            value={repeat}
                            onChange={(e) => setRepeat(e.target.value)}
                          />
                        </label>
                      </div>
                      <button type="button" className={primary} disabled={!canDeposit || !password || !repeat} onClick={() => run('Encrypting locally…', prepare)}>
                        <LockKeyhole size={15} aria-hidden /> Create encrypted backup
                      </button>
                    </>
                  ) : (
                    <>
                      <h2 className="font-display text-xl font-semibold">2. Save and reopen the backup</h2>
                      <button type="button" className={primary} onClick={() => download(draft.blob, 'xelis-' + DENOMS[pool].xel + '-' + draft.pk.slice(0, 10) + '.xv62')}>
                        Download .xv62
                      </button>
                      {!restored && (
                        <>
                          {fileInput()}
                          {passwordInput}
                          <button type="button" className={primary} disabled={!file || !password} onClick={() => run('Verifying your saved copy…', restore)}>
                            Verify backup
                          </button>
                        </>
                      )}
                      {restored && (
                        <>
                          {consent('I have saved the note and its password. I understand the owner can move the reserve, the contract has no independent audit and withdrawals may be delayed.')}
                          {!wallet ? (
                            <button type="button" className={primary} onClick={openModal}>
                              <Wallet size={16} aria-hidden /> Connect wallet to continue
                            </button>
                          ) : (
                            <button type="button" className={primary} disabled={!canDeposit || !accepted} onClick={() => run('Review the deposit in your wallet…', () => send({ pool, publicKey: draft.pk }))}>
                              Deposit {DENOMS[pool].label}
                            </button>
                          )}
                        </>
                      )}
                    </>
                  )}
                  {stats?.paused && <p>Deposits are closed.</p>}
                </>
              )}
              {tab === 'Withdraw' && (
                <>
                  {!review || !restored ? (
                    <>
                      <h2 className="font-display text-xl font-semibold">Open a V6.2.1 note</h2>
                      <p className="text-sm">The file is decrypted locally. Your password and secret never go to the relay.</p>
                      {fileInput()}
                      {passwordInput}
                      <button type="button" className={primary} disabled={!file || !password} onClick={() => run('Checking the note…', restore)}>
                        Check note
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="font-display text-xl">{DENOMS[restored.pool].label} · {size} eligible ring members selected</p>
                      {review.reason ? <p>{review.reason}</p> : (
                        <>
                          <label className="block text-sm">
                            Recipient address
                            <input
                              className={field}
                              value={recipient}
                              placeholder="xel:…"
                              autoCorrect="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              onChange={(e) => { setRecipient(e.target.value.trim()); setAccepted(false) }}
                            />
                          </label>
                          <label className="block text-sm">
                            Submission method
                            <select className={field} value={method} onChange={(e) => { setMethod(e.target.value); setAccepted(false); setRace(false) }}>
                              <option value="self">Direct · pay network fees with XSWD</option>
                              <option disabled={!canRelay} value="relay">Automatic relay · {relayStatus}</option>
                              <option disabled={stats?.emode} value="export">Export signed proof for an operator</option>
                            </select>
                          </label>
                          {method !== 'self' && (
                            <RelaySize available={available} size={size} onChange={(n) => { setRingLimit(n); setAccepted(false) }} />
                          )}
                          {method === 'relay' && (health.relayCount ?? 0) > 1 && (
                            <label className="flex items-center gap-2 text-sm">
                              <input type="checkbox" className="size-4 accent-vault" checked={race} onChange={(e) => setRace(e.target.checked)} />
                              Share with all available operators
                            </label>
                          )}
                          <p className="text-sm">Protocol fee {label(DENOMS[restored.pool].atomic * 3n / 1000n)} · Relay reward {label(BigInt(fee))}</p>
                          <p className="font-display text-2xl">Recipient gets {payout(restored.pool, fee)}</p>
                          {size < 4 && <p role="alert">Small ring. A single member identifies your deposit.</p>}
                          {consent(method === 'self' ? 'I checked the recipient and understand my submitting wallet is public.' : 'I checked the recipient and fee. Anyone who receives this proof can submit it.')}
                          {method === 'self' && !wallet ? (
                            <button type="button" className={primary} onClick={openModal}>
                              <Wallet size={16} aria-hidden /> Connect wallet to continue
                            </button>
                          ) : (
                            <button
                              type="button"
                              className={primary}
                              disabled={blocked || !accepted || !isValidXelisAddress(recipient) || (method === 'relay' && !canRelay)}
                              onClick={() => run('Verifying the withdrawal…', withdraw)}
                            >
                              {method === 'export' ? 'Export signed proof' : 'Submit withdrawal'}
                            </button>
                          )}
                        </>
                      )}
                      <button type="button" className="block text-sm underline" onClick={() => run('Refreshing…', async () => { setAccepted(false); setReview(await plan(restored)) })}>
                        Recheck note
                      </button>
                    </>
                  )}
                </>
              )}
              {tab === 'Run a relay' && (
                <>
                  <h2 className="font-display text-xl font-semibold">Submit a signed withdrawal</h2>
                  <p className="text-sm leading-relaxed">Ask the holder for the exported proof JSON only. Connect a funded mainnet wallet. The first successful eligible caller receives the signed reward. A competing transaction can cost fees even if it loses.</p>
                  {fileInput(true)}
                  {!proof ? (
                    <button type="button" className={primary} disabled={!file || blocked} onClick={() => run('Checking proof against mainnet…', readProof)}>
                      Verify proof
                    </button>
                  ) : (
                    <>
                      <p className="break-all text-sm">Recipient · {proof.recipient}</p>
                      <p className="text-sm">Payout {payout(proof.denom_idx, proof.relayer_fee)} · Gas limit {label(BigInt(gasForRing(proof.ring_indices.length)))}</p>
                      <p className="font-display text-2xl">Relay reward {label(BigInt(proof.relayer_fee))}</p>
                      {consent('I accept the gas and network fee risk. My wallet is different from the recipient.')}
                      {!wallet ? (
                        <button type="button" className={primary} onClick={openModal}>
                          <Wallet size={16} aria-hidden /> Connect wallet to continue
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={primary}
                          disabled={blocked || !accepted || wallet === proof.recipient || stats?.emode}
                          onClick={() => run('Rechecking before submission…', async () => { await verifySubmission(proof); await send(proof) })}
                        >
                          Submit as operator
                        </button>
                      )}
                    </>
                  )}
                  <a className="block text-sm underline" href="https://github.com/XelisVault/xelis-vault/blob/main/releases/mixer-v6.2/RELAIS.md" target="_blank" rel="noopener noreferrer">
                    Automatic relay setup ↗
                  </a>
                </>
              )}
            </fieldset>
            <div aria-live="polite" className="break-words text-sm">
              {busy || message}
              {hash && (
                <a className="mt-2 flex items-center gap-1 underline" href={explorerTxUrl(hash)} target="_blank" rel="noopener noreferrer">
                  Check transaction <ArrowUpRight size={14} aria-hidden />
                </a>
              )}
            </div>
            {(draft || file || hash || restored) && (
              <button type="button" className="text-sm underline" disabled={!!busy} onClick={clear}>
                Clear session
              </button>
            )}
            {!wallet && (
              <p className="text-xs text-muted-foreground">
                Direct transactions work with Genesix desktop (local XSWD) or Genesix web / mobile via the encrypted QR relay. Click Connect wallet to choose your option.
              </p>
            )}
          </div>
        </section>
        <Overview data={stats} relay={relayStatus} loading={loading} refresh={() => void refresh()} />
      </div>
      <ContractData data={stats} />
    </>
  )
}
