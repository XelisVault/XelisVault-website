// Server-only. Operators configure endpoints, clients can opt into fan-out.
export function endpoints(raw: string) {
  const urls = new Set<string>()
  for (const item of raw.split(',')) {
    if (!item.trim()) continue
    const u = new URL(item.trim())
    const local = ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)
    if ((u.protocol !== 'https:' && !(local && u.protocol === 'http:')) ||
        u.username || u.password || u.search || u.hash) throw Error('Invalid relay configuration')
    urls.add(u.href.replace(/\/+$/, ''))
  }
  return [...urls].slice(0, 4)
}

const hex = (x: unknown) => typeof x === 'string' && /^[a-f0-9]{64}$/i.test(x)
const uint = (x: unknown) => Number.isSafeInteger(x) && Number(x) >= 0
export function validProof(value: unknown) {
  if (!value || typeof value !== 'object') return false
  const p = value as Record<string, unknown>
  const ring = p.ring_indices
  return Object.keys(p).length === 8 && uint(p.denom_idx) && Number(p.denom_idx) < 4 &&
    Array.isArray(ring) && ring.length >= 1 && ring.length <= 32 &&
    ring.every((n,i) => uint(n) && (!i || n > ring[i-1])) &&
    Array.isArray(p.responses) && p.responses.length === ring.length && p.responses.every(hex) &&
    hex(p.key_image) && hex(p.c0) && typeof p.recipient === 'string' && /^xel:[a-z0-9]{1,128}$/.test(p.recipient) &&
    uint(p.relayer_fee) && Number(p.relayer_fee) <= 100000000 && uint(p.not_before_topo)
}

export async function healthState(url: string, contract: string, retired?: string) {
  try {
    const res = await fetch(url + '/health', {redirect:'error',cache:'no-store',
      headers:{'ngrok-skip-browser-warning':'1'},signal:AbortSignal.timeout(3500)})
    if (!res.ok) return 'unreachable'
    const h = await res.json()
    if (retired && h.contract === retired) return 'retired-v61'
    if (!hex(h.contract) || typeof h.network !== 'string') return 'incompatible'
    if (h.network !== 'mainnet' || h.contract !== contract) return 'wrong-deployment'
    if (h.status !== 'ok' || h.emode !== false || h.wallet_online !== true ||
        !Number.isSafeInteger(h.wallet_lag) || Math.abs(h.wallet_lag) > 40 ||
        !Number.isSafeInteger(h.relayer_balance_atomic) || h.relayer_balance_atomic < 30000000) return 'unavailable'
    return 'ready'
  } catch { return 'unreachable' }
}

export async function ready(url: string, contract: string) {
  return (await healthState(url, contract)) === 'ready'
}

export async function submit(urls: string[], proof: unknown, race: boolean) {
  if (!validProof(proof)) throw Error('Invalid proof')
  return Promise.any((race ? urls : urls.slice(0,1)).map(async url => {
    const res = await fetch(url+'/relay',{method:'POST',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json','ngrok-skip-browser-warning':'1'},
      body:JSON.stringify(proof),signal:AbortSignal.timeout(50000)})
    if (!res.ok) throw Error('Relay rejected request')
    const data = await res.json()
    if (data.status !== 'submitted' || !hex(data.tx_hash)) throw Error('Invalid acknowledgement')
    return data.tx_hash as string
  }))
}
