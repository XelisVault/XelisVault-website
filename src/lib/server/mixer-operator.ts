import type { NeonQueryFunction } from '@neondatabase/serverless'
import { createHash, randomUUID, verify, createPublicKey } from 'node:crypto'
import { getCache } from '@vercel/functions'
import { CompactEncrypt, importJWK } from 'jose'
import { MIXER_V6_CONTRACT, V6_READ_ONLY } from '@/lib/mixer/protocol'
import { db } from './db'
import keys from './operator-public.json'

const auth = createPublicKey({ format: 'jwk', key: keys.auth })
const namespace = 'xv621-' + keys.auth.x
const cache = () => getCache({ namespace })
const hex = /^[0-9a-f]{64}$/

// Only the encrypted envelope lives in the queue. A single slot bounds work
// per wallet and serializes claims across concurrent Vercel functions.
function sql() {
  const q = db()
  if (!q) throw Error('Queue unavailable')
  return q as NeonQueryFunction<false,false>
}
async function initialize() {
  await sql()`CREATE TABLE IF NOT EXISTS xv621_dispatch (
    operator text PRIMARY KEY, id uuid NOT NULL, envelope text,
    expires timestamptz NOT NULL, result text
  )`
}

export async function operatorReady() {
  if (!db() || V6_READ_ONLY) return false
  const at = await cache().get('heartbeat').catch(() => null)
  return typeof at === 'number' && Math.abs(Date.now()-at)<42000
}

export function authenticate(body:string, signature:string) {
  return /^[\w-]{86}$/.test(signature) &&
    verify(null, Buffer.from('XV621/operator/v1\n'+body), auth, Buffer.from(signature,'base64url'))
}

export async function exchange(raw:string, signature:string) {
  if (!authenticate(raw,signature)) return null
  const msg = JSON.parse(raw)
  if (msg.contract !== MIXER_V6_CONTRACT || !Number.isSafeInteger(msg.at) ||
      Math.abs(Date.now()-msg.at)>20000) return null
  const store = cache()
  if (msg.action === 'result') {
    const result = hex.test(msg.hash) ? msg.hash : 'failed'
    const rows = await sql()`UPDATE xv621_dispatch SET result=${result}
      WHERE operator=${namespace} AND id=${msg.id} AND envelope IS NULL
      AND result IS NULL AND expires>now() RETURNING id`
    return {accepted:rows.length===1}
  }
  if (msg.action === 'probe') {
    await initialize()
    return {result:await dispatch(null)}
  }
  if (msg.action !== 'poll') return null
  if (!msg.ready || V6_READ_ONLY) {
    await store.delete('heartbeat')
    return {job:null}
  }
  if (msg.start) await initialize()
  await store.set('heartbeat',msg.at,{ttl:42})
  const until=await store.get('wake')
  if (typeof until!=='number' || until<Date.now()) return {job:null}
  // Lock the row and consume its contents in one database statement.
  const jobs = await sql()`WITH picked AS (
    SELECT operator, id, envelope FROM xv621_dispatch WHERE operator=${namespace}
    AND envelope IS NOT NULL AND expires>now() FOR UPDATE SKIP LOCKED
  ) UPDATE xv621_dispatch d SET envelope=NULL FROM picked
    WHERE d.operator=picked.operator AND d.id=picked.id
    RETURNING picked.id, picked.envelope`
  return {job:jobs[0]??null}
}

export async function dispatch(proof:unknown) {
  const id=randomUUID()
  const until=Date.now()+26000
  const payload=JSON.stringify({id,until,contract:MIXER_V6_CONTRACT,proof})
  const key=await importJWK(keys.box,'RSA-OAEP-256')
  const envelope=await new CompactEncrypt(new TextEncoder().encode(payload))
    .setProtectedHeader({alg:'RSA-OAEP-256',enc:'A256GCM'}).encrypt(key)
  const q=sql()
  const inserted=await q`INSERT INTO xv621_dispatch(operator,id,envelope,expires)
    VALUES(${namespace},${id},${envelope},now()+interval '55 seconds')
    ON CONFLICT(operator) DO UPDATE SET id=excluded.id,envelope=excluded.envelope,
    expires=excluded.expires,result=NULL WHERE xv621_dispatch.expires<now() RETURNING id`
  if (!inserted.length) throw Error('Operator busy')
  try {
    await cache().set('wake',until,{ttl:27})
    const stop=Date.now()+49000
    while(Date.now()<stop){
      await new Promise(resolve=>setTimeout(resolve,1200))
      const [row]=await q`SELECT result, envelope IS NULL AS claimed FROM xv621_dispatch
        WHERE operator=${namespace} AND id=${id}`
      if (!row || row.result==='failed' || (!row.claimed && Date.now()>until)) break
      if (row.result && hex.test(row.result)) {
        if (proof===null && row.result!==createHash('sha256').update(id).digest('hex')) throw Error('Probe mismatch')
        return row.result as string
      }
    }
    throw Error('No confirmed receipt')
  } finally {
    await q`DELETE FROM xv621_dispatch WHERE operator=${namespace} AND id=${id}`.catch(()=>{})
  }
}
