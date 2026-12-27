import { exchange } from '@/lib/server/mixer-operator'
export const runtime='nodejs'
export const preferredRegion='iad1'
export const maxDuration=60

export async function POST(req: Request) {
  const signature=req.headers.get('x-operator-signature')
  if (!signature || Number(req.headers.get('content-length'))>1500) return new Response(null,{status:403})
  try {
    const raw=await req.text()
    const reply=raw.length<=1500 && await exchange(raw,signature)
    if (!reply) return new Response(null,{status:403})
    return Response.json(reply,{headers:{'Cache-Control':'private, no-store'}})
  } catch {
    return new Response(null,{status:503})
  }
}
