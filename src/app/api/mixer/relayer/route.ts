// PrivacyMixer V6.1 relayer proxy API route.
//
// Proxies health checks and zero-trust signed ring-proof submissions to a
// configured permissionless PrivacyMixerV6 HTTP relayer backend (e.g., the
// founder's 24/7 Mac mini relayer behind a Cloudflare Tunnel).
//
// Security:
//   • This proxy NEVER holds keys or sees private scalars (`sk`).
//   • Proofs submitted to POST /api/mixer/relayer are already signed and bound
//     to recipient, relayer_fee, contract_hash, and not_before_topo inside the
//     Merlin v3 transcript; the relayer cannot alter or redirect payouts.

import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function getUpstreamUrl(): string {
  const configured = process.env.MIXER_RELAYER_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')
  if (process.env.NODE_ENV === 'development') return 'http://127.0.0.1:8765'
  return ''
}

export async function GET() {
  const upstream = getUpstreamUrl()
  if (!upstream) {
    return NextResponse.json({ configured: false, online: false }, { status: 200 })
  }

  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 5000)
  try {
    const res = await fetch(`${upstream}/health`, {
      method: 'GET',
      headers: { 'ngrok-skip-browser-warning': '1' },
      cache: 'no-store',
      signal: ctl.signal,
    })
    if (!res.ok) {
      return NextResponse.json(
        { configured: true, online: false, error: `Relayer HTTP ${res.status}` },
        { status: 200 },
      )
    }
    const data = (await res.json()) as Record<string, unknown>
    return NextResponse.json(
      { configured: true, online: data.status === 'ok', ...data },
      { status: 200 },
    )
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        online: false,
        error: err instanceof Error ? err.message : 'Relayer unreachable',
      },
      { status: 200 },
    )
  } finally {
    clearTimeout(timer)
  }
}

function isValidRelayPayload(body: unknown): body is Record<string, unknown> {
  if (!body || typeof body !== 'object') return false
  const p = body as Record<string, unknown>
  if (typeof p.denom_idx !== 'number' || p.denom_idx < 0 || p.denom_idx > 3) return false
  if (!Array.isArray(p.ring_indices) || p.ring_indices.length < 1 || p.ring_indices.length > 32) return false
  if (!Array.isArray(p.responses) || p.responses.length !== p.ring_indices.length) return false
  if (typeof p.key_image !== 'string' || !/^[0-9a-fA-F]{64}$/.test(p.key_image)) return false
  if (typeof p.c0 !== 'string' || !/^[0-9a-fA-F]{64}$/.test(p.c0)) return false
  if (typeof p.recipient !== 'string' || !p.recipient.startsWith('xel:')) return false
  if (typeof p.relayer_fee !== 'number' && typeof p.relayer_fee !== 'string') return false
  if (typeof p.not_before_topo !== 'number' && typeof p.not_before_topo !== 'string') return false
  return p.responses.every((r) => typeof r === 'string' && /^[0-9a-fA-F]{64}$/.test(r))
}

export async function POST(req: NextRequest) {
  const upstream = getUpstreamUrl()
  if (!upstream) {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Relayer endpoint not configured yet. Use Self-Release via XSWD (0 XEL relayer fee) or export the signed proof JSON for any permissionless relayer.',
      },
      { status: 503 },
    )
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 })
  }

  if (!isValidRelayPayload(body)) {
    return NextResponse.json({ ok: false, error: 'Invalid signed proof payload' }, { status: 400 })
  }

  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 55_000)
  try {
    const res = await fetch(`${upstream}/relay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': '1',
      },
      body: JSON.stringify(body),
      signal: ctl.signal,
    })
    const data = await res.json().catch(() => ({ ok: false, error: `Upstream HTTP ${res.status}` }))
    return NextResponse.json(data, { status: res.status })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return NextResponse.json(
        {
          ok: false,
          error: 'Relayer timed out — your note is still unspent. Please retry in a few seconds.',
        },
        { status: 504 },
      )
    }
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to reach relayer backend',
      },
      { status: 502 },
    )
  } finally {
    clearTimeout(timer)
  }
}
