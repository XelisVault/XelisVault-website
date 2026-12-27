import { NextRequest, NextResponse } from 'next/server'
import { MIXER_V6_CONTRACT, RETIRED_V61_CONTRACT, V6_READ_ONLY, V6_WARNING } from '@/lib/mixer/protocol'
import { endpoints, healthState, ready, submit, validProof } from '@/lib/mixer/relay-pool'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function configured() {
  const fallback = process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:8765' : ''
  return endpoints(process.env.MIXER_RELAYER_URLS || process.env.MIXER_RELAYER_URL || fallback)
}

async function healthy(urls: string[]) {
  const states = await Promise.all(urls.map(url => ready(url, MIXER_V6_CONTRACT)))
  return urls.filter((_,i) => states[i])
}

export async function GET() {
  try {
    const urls = configured()
    const states = await Promise.all(urls.map(url => healthState(url, MIXER_V6_CONTRACT, RETIRED_V61_CONTRACT)))
    const relayCount = states.filter(s => s === 'ready').length
    return NextResponse.json({ configured: urls.length > 0, online: !V6_READ_ONLY && relayCount > 0,
      relayCount, states, readOnly: V6_READ_ONLY }, {headers:{'Cache-Control':'no-store'}})
  } catch {
    return NextResponse.json({ configured: false, online: false, relayCount: 0, error: 'Invalid relay configuration' })
  }
}

export async function POST(req: NextRequest) {
  const error = (message:string,status:number) => NextResponse.json({ok:false,error:message},{status})
  if (V6_READ_ONLY) return error(V6_WARNING, 410)
  let proof: unknown
  try {
    const body = await req.text()
    if (body.length > 8192) return error('Payload too large',413)
    proof = JSON.parse(body)
  } catch { return error('Invalid JSON',400) }
  if (!validProof(proof)) return error('Invalid signed proof',400)
  const active = await healthy(configured())
  if (!active.length) return error('No synchronized relayer available',503)
  try {
    const hash = await submit(active,proof,req.nextUrl.searchParams.get('race') === '1')
    return NextResponse.json({ok:true,status:'submitted',tx_hash:hash})
  } catch {
    return error('Submission uncertain. Check note status before retrying.',502)
  }
}
