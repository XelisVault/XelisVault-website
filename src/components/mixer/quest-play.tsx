'use client'
import { useEffect, useState } from 'react'
import { ArrowUpRight, Copy } from 'lucide-react'
import { normalize, solveAt, isoDay, drawHours, days, type Quest, type Edition } from '@/lib/mixer/season'
import { MIXER_GIVEAWAYS, type GiveawayChallenge } from '@/data/mixer-giveaways'

export function schedule(data: Edition): GiveawayChallenge[] {
  const open = data.quests.map((q) => ({
    day: q.day,
    id: 'season-' + q.day,
    date: isoDay(q.day),
    pool: 0 as const,
    category: q.category,
    difficulty: 'Medium' as const,
    prompt: q.prompt,
    title: q.title,
    hint: q.hint,
    spentKey: q.spentKey,
    noteFilename: 'xelisvault-day-' + q.day + '.xv62',
    noteBase64: q.file,
    quest: q,
    status: 'live' as const,
  }))
  return [...open, ...MIXER_GIVEAWAYS]
}

export function Future({ list, now }: { list: GiveawayChallenge[]; now: number }) {
  const pending = days.filter((d) => !list.some((c) => c.day === d))
  if (!pending.length) return null
  return (
    <section className="mx-panel p-5 sm:p-6">
      <h3 className="font-display text-xl font-semibold">Upcoming quests</h3>
      <p className="mt-1 mb-4 text-sm text-muted-foreground">
        First clue at 18:00 UTC · Final clue at 18:20 · Extra hint at 18:30
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {pending.map((d) => (
          <div key={d} className="rounded-lg border border-border px-3 py-3 text-xs">
            <p className="text-sm font-semibold">
              Day {String(d).padStart(2, '0')} · {isoDay(d)}
            </p>
            <p className="mt-1 text-vault">
              {now >= solveAt(d)
                ? 'Awaiting publication'
                : drawHours[d]
                  ? drawHours[d] + 'h prize draw'
                  : 'Speed challenge'}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

const utc = (n: number) => new Date(n).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const button = 'mx-gold min-h-11 rounded-md px-4 text-sm font-semibold disabled:opacity-50'
const field = 'w-full rounded-md border border-border bg-black/30 px-3 py-3 font-mono text-base'
const secret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, '0')).join('')

export function QuestPlay({
  quest: q,
  now,
  unlock,
  spent,
  busy,
  unlocked,
}: {
  quest: Quest
  now: number
  unlock: (pass: string) => Promise<void>
  spent: boolean
  busy: boolean
  unlocked: boolean
}) {
  const id = 'xv-s1-' + q.day
  const [answer, setAnswer] = useState('')
  const [working, setWorking] = useState(false)
  const [message, setMessage] = useState('')
  const [pass, setPass] = useState('')
  const [ticket, setTicket] = useState('')
  const [recovery, setRecovery] = useState('')
  const [restore, setRestore] = useState('')
  const [proof, setProof] = useState('')
  const closed = !!q.end && now >= q.end
  const [empty, setEmpty] = useState(false)
  useEffect(() => {
    try {
      setTicket(localStorage.getItem(id + '-ticket') || '')
      setRecovery(localStorage.getItem(id) || '')
    } catch {}
  }, [id])
  async function submit() {
    if (working || busy) return
    setWorking(true)
    setMessage('')
    try {
      const token = recovery || secret()
      if (q.end) {
        localStorage.setItem(id, token)
        setRecovery(token)
      }
      const res = await fetch('/api/mixer/quests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day: q.day, answer, token }),
        signal: AbortSignal.timeout(20000),
      })
      const data = await res.json()
      if (data.empty) {
        setEmpty(true)
        setMessage('No entries. The first successful withdrawal now wins.')
        return
      }
      if (!res.ok) throw Error(data.error || 'Try again later.')
      if (data.ticket) {
        localStorage.setItem(id + '-ticket', data.ticket)
        setTicket(data.ticket)
        setAnswer('')
        setMessage('Entry confirmed. Keep the private recovery code and return after the draw.')
      }
      if (data.winner) {
        setProof(
          JSON.stringify(
            { commitment: q.commitment, seed: data.seed, tickets: data.ids, winner: data.winner },
            null,
            2,
          ),
        )
        if (!data.password) setMessage('Winning ticket · ' + data.winner)
      }
      if (data.password) {
        setPass(data.password)
        setAnswer('')
        await unlock(data.password)
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Try again later.')
    } finally {
      setWorking(false)
    }
  }
  return (
    <div className="space-y-4 text-sm">
      {!!q.paths.length && (
        <div className="flex flex-wrap gap-3">
          {q.paths.map((path) => (
            <a
              key={path}
              href={'/' + path + '#quest-trail'}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 capitalize text-vault underline"
            >
              {path}
              <ArrowUpRight size={14} />
            </a>
          ))}
        </div>
      )}
      <p className="whitespace-pre-line break-words rounded-lg border border-vault/30 bg-vault/5 p-4 leading-relaxed text-vault">
        {q.final || 'Final clue unlocks at ' + utc(solveAt(q.day))}
      </p>
      <p>
        {q.end && !empty
          ? 'Prize draw · ' +
            utc(q.end) +
            '. One ticket per public IP and per day. Only the winner unlocks this note. Return on this browser to check the result.'
          : 'Speed challenge · First successful withdrawal wins. A correct answer does not reserve the prize.'}
      </p>
      {q.commitment && (
        <details className="!px-0">
          <summary className="!py-2 !text-sm">How the draw works</summary>
          <p>
            Correct entries are equal. When the window closes, the lowest SHA-256 digest of the seed, a colon
            and the public ticket ID wins. Values are lowercase hex strings joined as text. If nobody entered,
            the quest becomes a race. A shared network can only earn one ticket. Save the private recovery
            code before changing devices. The server stores prize passwords and verifies entries.
          </p>
          <p className="mt-2 break-all font-mono text-xs">SHA-256 of seed · {q.commitment}</p>
          {proof && <pre className="max-h-52 overflow-auto text-xs">{proof}</pre>}
        </details>
      )}
      {ticket && (
        <p className="break-all font-mono text-xs text-emerald-300">Your public ticket · {ticket}</p>
      )}
      {q.end && (
        <details className="!px-0">
          <summary className="!py-2 !text-sm">Private ticket recovery</summary>
          {recovery && (
            <p className="mb-3 break-all font-mono text-xs">
              Save privately. Anyone with this code can use your ticket. {recovery}
            </p>
          )}
          <input
            className={field}
            aria-label="Private ticket code"
            autoComplete="off"
            type="password"
            placeholder="Private recovery code"
            value={restore}
            onChange={(e) => setRestore(e.target.value.trim())}
          />
          <button
            className="mt-2 underline"
            disabled={!/^[a-f0-9]{64}$/.test(restore)}
            onClick={() => {
              localStorage.removeItem(id + '-ticket')
              localStorage.setItem(id, restore)
              setTicket('')
              setRecovery(restore)
              setRestore('')
              setMessage('Code restored. Check the result when the draw closes.')
            }}
          >
            Restore code
          </button>
        </details>
      )}
      {q.final && !pass && ((closed && !empty) || (!spent && !ticket)) && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          {(!closed || empty) && (
            <>
              <label className="block font-semibold">
                Answer format · {q.example}
                <input
                  className={field + ' mt-2'}
                  value={answer}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={120}
                  required
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Enter your solution"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Case, spaces and hyphens are ignored. The site checks your answer and fills the exact
                password. Never enter wallet secrets here.
              </p>
              {answer && <p className="break-all font-mono text-sm">Read as {normalize(answer)}</p>}
            </>
          )}
          <button disabled={busy || working} className={button}>
            {working
              ? 'Checking…'
              : closed && !empty
                ? 'Check draw result'
                : q.end && !empty
                  ? 'Enter draw'
                  : 'Check answer & unlock'}
          </button>
        </form>
      )}
      {message && (
        <p role="status" className="break-all text-vault">
          {message}
        </p>
      )}
      {pass && (
        <div className="space-y-2">
          <p>Exact note password</p>
          <code className="block break-all select-all text-vault">{pass}</code>
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(pass)
                setMessage('Password copied.')
              } catch {
                setMessage('Select the password above to copy it.')
              }
            }}
            className="inline-flex items-center gap-2 underline"
          >
            <Copy size={14} />
            Copy password
          </button>
          {!unlocked && !spent && (
            <button className="ml-3 underline" disabled={busy} onClick={() => void unlock(pass)}>
              Reopen note
            </button>
          )}
        </div>
      )}
    </div>
  )
}
