import type { Metadata } from 'next'
import Link from 'next/link'
import { MIXER_UPDATE } from '@/lib/mixer/protocol'

export const metadata: Metadata = {
  title: 'PrivacyMixer — Upcoming upgrade | XELIS Vault',
  description: MIXER_UPDATE,
  alternates: { canonical: '/mixer' },
}

export default function MixerPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-foreground">
      <Link href="/" className="font-display text-xl font-semibold">XELIS<span className="text-vault">Vault</span></Link>
      <h1 className="mt-16 font-display text-4xl font-semibold">PrivacyMixer upgrade</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{MIXER_UPDATE}</p>
    </main>
  )
}
