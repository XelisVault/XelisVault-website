import type { Metadata } from 'next'
import Link from 'next/link'
import { MIXER_V6_CONTRACT, V6_RESCUE_TX, V6_WARNING, explorerTxUrl, explorerContractUrl } from '@/lib/mixer/protocol'

export const metadata: Metadata = {
  title: 'PrivacyMixer V6.1 — Migration | XELIS Vault',
  description: V6_WARNING,
  alternates: { canonical: '/mixer' },
}

export default function MixerPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-foreground">
      <Link href="/" className="font-display text-xl font-semibold">XELIS<span className="text-vault">Vault</span></Link>
      <p className="mt-16 font-mono text-xs uppercase tracking-widest text-muted-foreground">PrivacyMixer V6.1 · Mainnet</p>
      <h1 className="mt-4 font-display text-4xl font-semibold">V6.1 is closed for migration</h1>
      <p className="my-7 border-l-4 border-amber-500 bg-amber-500/10 p-5 leading-relaxed">{V6_WARNING}</p>
      <p className="leading-relaxed">On 26 December 2026 at 22:20 UTC, the contract’s emergency rescue function transferred 4.003 XEL out of the pool. At topoheight 10,667,015 the contract held 0 XEL against 4 XEL in outstanding notes.</p>
      <p className="mt-4 leading-relaxed">Deposits and withdrawals are disabled here. Keep your original note until the migration is complete. You do not need to connect a wallet, upload a note or share a recovery phrase to check the public records.</p>
      <div className="mt-8 flex flex-wrap gap-6 text-sm font-semibold text-vault underline underline-offset-4">
        <a href={explorerTxUrl(V6_RESCUE_TX)}>View rescue transaction ↗</a>
        <a href={explorerContractUrl(MIXER_V6_CONTRACT)}>View contract ↗</a>
      </div>
    </main>
  )
}
