import { ipAddress } from '@vercel/functions'
import { calendar, publish, solve } from '@/lib/server/giveaway'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 90
const fail = () => Response.json({ error: 'Quest service unavailable. Please retry.' }, { status: 503 })
export async function GET(req: Request) {
  try {
    return await calendar(new URL(req.url).searchParams.get('trail'))
  } catch {
    return fail()
  }
}
export async function POST(req: Request) {
  const signature = req.headers.get('x-quest-signature')
  const limit = signature ? 110000 : 1024
  if (Number(req.headers.get('content-length')) > limit) return new Response(null, { status: 413 })
  try {
    const body = await req.text()
    if (body.length > limit) return new Response(null, { status: 413 })
    if (signature) return await publish(body, signature)
    const ip = ipAddress(req)
    if (!ip && process.env.VERCEL) return fail()
    return await solve(JSON.parse(body), ip || 'local')
  } catch {
    return fail()
  }
}
