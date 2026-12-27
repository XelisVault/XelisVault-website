import { createHash, createPublicKey, verify, timingSafeEqual } from 'node:crypto'
import type { NeonQueryFunction } from '@neondatabase/serverless'
import { db } from './db'
import pub from './giveaway-publisher.json'
import {
  days,
  normalize,
  cluePages,
  startOf,
  solveAt,
  closeAt,
  drawHours,
  type Quest,
} from '@/lib/mixer/season'
import { checkSpentKeysBatch, fetchMixerStats, fetchPoolNotes } from '@/lib/mixer/reader'

type Sql = NeonQueryFunction<false, false>
type Secret = Omit<Quest, 'paths'> & {
  answer: string
  password: string
  seed: string
  clues: Record<string, string>
  pk: string
}
const hash = (raw: string) => createHash('sha256').update(raw).digest('hex')
const hex = /^[a-f0-9]{64}$/
const publisher = createPublicKey({ key: pub, format: 'jwk' })
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const error = (msg: string, status = 400) => reply({ error: msg }, status)

let initialized = false
async function store() {
  const q = db() as Sql | null
  if (!q) throw Error('Storage unavailable')
  if (!initialized) {
    await q`CREATE TABLE IF NOT EXISTS giveaway_s1(
      day smallint PRIMARY KEY CHECK(day BETWEEN 2 AND 30), spent text UNIQUE NOT NULL,
      details jsonb NOT NULL, salt text NOT NULL DEFAULT gen_random_uuid()::text, answer_hash text NOT NULL, pass text NOT NULL, seed text NOT NULL)`
    await q`CREATE TABLE IF NOT EXISTS giveaway_s1_tickets(
      day smallint NOT NULL, ticket text NOT NULL, source text NOT NULL, PRIMARY KEY(day,ticket), UNIQUE(day,source))`
    await q`CREATE TABLE IF NOT EXISTS giveaway_s1_limits(
      day smallint NOT NULL, source text NOT NULL, until_at timestamptz NOT NULL, attempts integer NOT NULL,
      PRIMARY KEY(day,source))`
    initialized = true
  }
  return q
}

// Allow only organizer-signed entries. No private note, solution or password in the web build.
export async function publish(raw: string, signature: string) {
  if (
    !/^[\w-]{86}$/.test(signature) ||
    !verify(null, Buffer.from('XVGIVEAWAY-S1\n' + raw), publisher, Buffer.from(signature, 'base64url'))
  )
    return error('Invalid signature', 403)
  if (raw === 'status') {
    const q = await store()
    return reply({ entries: await q`SELECT day,spent FROM giveaway_s1 ORDER BY day` })
  }
  const batch: Secret[] = JSON.parse(raw)
  if (!Array.isArray(batch) || !batch.length || batch.length > 29) return error('Invalid batch')
  const s = await fetchMixerStats(true)
  const [pool, spent] = await Promise.all([
    fetchPoolNotes(0, s.poolCounts[0]),
    checkSpentKeysBatch(batch.map((e) => e.spentKey)),
  ])
  if (!s.solvencyOk || s.emode) return error('Mainnet unavailable', 409)
  const rows: Record<string, unknown>[] = []
  for (const e of batch) {
    const {
      day,
      spentKey,
      title,
      prompt,
      category,
      final,
      hint,
      example,
      clues,
      file,
      password,
      seed,
      answer,
      pk,
    } = e
    const deposit = pool.find((n) => n.pkHex === pk)
    if (
      !days.includes(day) ||
      !deposit ||
      deposit.unlockTopo > s.topoheight ||
      spent[spentKey] !== 'unspent' ||
      pool.filter((p) => p.unlockTopo <= s.topoheight).length < 4 ||
      !/^ki:[0-9a-f]{64}$/.test(spentKey) ||
      !hex.test(seed) ||
      !/^([ACDEFHJKMNPRTVWX]{5}-){5}[ACDEFHJKMNPRTVWX]{5}$/.test(password) ||
      !/^[A-Z0-9]{2,64}$/.test(normalize(answer)) ||
      !Object.keys(clues).every((k) => cluePages.includes(k)) ||
      ![title, prompt, category, final, hint, example].every(
        (x) => typeof x === 'string' && x.length > 0 && x.length <= 1600,
      ) ||
      Buffer.from(file, 'base64').length !== 201 ||
      Buffer.from(file, 'base64').subarray(0, 10).toString() !== 'XV621NOTE1'
    )
      return error('Invalid or locked entry on day ' + day, 409)
    const details = { title, prompt, category, final, hint, example, clues, file }
    rows.push({
      day,
      spent: spentKey,
      details,
      answer_hash: hash(seed + ':answer:' + normalize(answer)),
      pass: password,
      seed,
    })
  }
  const q = await store()
  const added = await q`INSERT INTO giveaway_s1(day,spent,details,answer_hash,pass,seed)
    SELECT day,spent,details,answer_hash,pass,seed FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
    AS x(day smallint,spent text,details jsonb,answer_hash text,pass text,seed text)
    ON CONFLICT DO NOTHING RETURNING day`
  return reply({ added: added.map((r) => r.day) })
}

export async function calendar(path: string | null) {
  const q = await store(),
    now = Date.now()
  const cutoff = days.filter((d) => startOf(d) <= now).at(-1) ?? 1
  const rows = await q`SELECT day,spent,details,seed FROM giveaway_s1 WHERE day<=${cutoff} ORDER BY day DESC`
  if (path) {
    if (!cluePages.includes(path)) return error('Unknown trail', 404)
    return reply({
      clues: rows
        .filter((r) => r.details.clues[path])
        .map((r) => ({ day: r.day, text: r.details.clues[path] })),
    })
  }
  const quests = rows.map(({ day, spent, details, seed }) => {
    const released = now >= solveAt(day)
    const { title, prompt, final, hint, example, category, clues, file } = details
    return {
      day,
      title,
      prompt,
      category,
      example,
      paths: Object.keys(clues),
      file,
      spentKey: spent,
      final: released ? final : '',
      hint: now >= solveAt(day) + 600000 ? hint : '',
      ...(drawHours[day] ? { commitment: hash(seed), end: closeAt(day) } : {}),
    }
  })
  return reply({ now, quests })
}

export async function solve(input: { day: number; answer: string; token: string }, ip: string) {
  const { day, answer, token } = input
  if (!days.includes(day) || typeof answer !== 'string' || answer.length > 120 || !hex.test(token))
    return error('Invalid entry')
  if (Date.now() < solveAt(day)) return error('Wait for the final clue.', 409)
  const q = await store()
  const [row] = await q`SELECT salt,seed,pass,answer_hash FROM giveaway_s1 WHERE day=${day}`
  if (!row) return error('This drop is not open yet.', 409)
  const ticket = hash(token),
    source = hash(row.salt + ':network:' + ip)
  const end = closeAt(day),
    draw = !!drawHours[day]
  if (draw && Date.now() >= end) {
    const entrants = await q`SELECT ticket FROM giveaway_s1_tickets WHERE day=${day} ORDER BY ticket`
    if (entrants.length) {
      const ids = entrants.map((r) => r.ticket as string)
      const winner = ids.reduce((a, b) => (hash(row.seed + ':' + a) < hash(row.seed + ':' + b) ? a : b))
      return reply({ winner, seed: row.seed, ids, ...(ticket === winner ? { password: row.pass } : {}) })
    }
    if (!answer) return reply({ empty: true })
  }
  if (draw) {
    const [existing] = await q`SELECT ticket FROM giveaway_s1_tickets WHERE day=${day} AND ticket=${ticket}`
    if (existing) return reply({ ticket })
  }
  const [limit] = await q`INSERT INTO giveaway_s1_limits(day,source,until_at,attempts)
    VALUES(${day},${source},now()+interval '10 minutes',1) ON CONFLICT(day,source)
    DO UPDATE SET attempts=CASE WHEN giveaway_s1_limits.until_at<=now() THEN 1 ELSE giveaway_s1_limits.attempts+1 END,
    until_at=CASE WHEN giveaway_s1_limits.until_at<=now() THEN now()+interval '10 minutes' ELSE giveaway_s1_limits.until_at END
    RETURNING attempts`
  if (limit.attempts > 10) return error('Too many tries on this network. Wait 10 minutes.', 429)
  if (
    !timingSafeEqual(
      Buffer.from(row.answer_hash, 'hex'),
      Buffer.from(hash(row.seed + ':answer:' + normalize(answer)), 'hex'),
    )
  )
    return error('That answer does not match. Check the order and the clue.', 422)
  if (!draw) return reply({ password: row.pass })
  if (Date.now() >= end) {
    const [any] = await q`SELECT ticket FROM giveaway_s1_tickets WHERE day=${day} LIMIT 1`
    return any ? error('The draw closed. Check the result.', 409) : reply({ password: row.pass })
  }
  const [added] = await q`INSERT INTO giveaway_s1_tickets(day,ticket,source)
    SELECT ${day}::smallint,${ticket}::text,${source}::text WHERE clock_timestamp()<to_timestamp(${end / 1000})
    ON CONFLICT DO NOTHING RETURNING ticket`
  return added ? reply({ ticket }) : error('Entry closed or this network already has a ticket.', 409)
}
