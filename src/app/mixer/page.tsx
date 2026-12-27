import type { Metadata } from 'next'
import Link from 'next/link'
import { MixerApp } from '@/components/mixer/mixer-app'
import { ArrowUpRight } from 'lucide-react'
import {
  MIXER_UPDATE, MIXER_DEPLOY_TOPO, MIXER_V6_CONTRACT,
  MIXER_V6_BYTECODE_SHA256, explorerContractUrl, explorerTxUrl,
} from '@/lib/mixer/protocol'

export const metadata: Metadata = {
  title: 'PrivacyMixer V6.2.1 | XELIS Vault',
  description: MIXER_UPDATE,
  alternates: { canonical: '/mixer' },
}

export default function MixerPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 text-foreground">
      <Link href="/" className="font-display text-xl font-semibold">XELIS<span className="text-vault">Vault</span></Link>
      <p className="mt-8 font-mono text-xs uppercase tracking-widest text-muted-foreground">XELIS mainnet · 0.30% withdrawal fee</p>
      <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">PrivacyMixer V6.2.1</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed">{MIXER_UPDATE}</p>
      <MixerApp />
      <h2 className="font-display text-2xl font-semibold">Before using the contract</h2>
      <p className="mt-3 leading-relaxed">Use the deposit form. A regular transfer does not create a note. The owner can move the entire reserve after a public delay of 17,280 topoheights (about 24 hours). A shortfall blocks withdrawals. Amounts, timing and wallet addresses can link transactions. Anonymity is not guaranteed.</p>
      <p className="mt-3 leading-relaxed">After a 120-topoheight cooldown (about 10 minutes), normal withdrawals require at least four eligible notes in the same pool. With fewer deposits, a smaller ring can take about 30 days to become available. A single-note withdrawal reveals the deposit. Earlier notes remain tied to their original contract.</p>
      <p className="mt-3 leading-relaxed">The protocol charges 0.30% on withdrawals. Network fees and any signed relay reward are separate. If the automatic relay is unavailable, submit directly or export a proof and share only that file with an operator.</p>
      <div className="mt-8 border-t border-foreground/15 pt-6">
        <h2 className="font-display text-2xl font-semibold">Verify the deployment</h2>
        <a className="mt-4 inline-flex items-center gap-1 underline underline-offset-4" href={explorerContractUrl(MIXER_V6_CONTRACT)}>Contract on XELIS Explorer <ArrowUpRight size={16} aria-hidden /></a>
        <p className="mt-2 break-all font-mono text-sm">{MIXER_V6_CONTRACT}</p>
        <p className="mt-4 text-sm text-muted-foreground">Bytecode SHA-256</p>
        <p className="mt-1 break-all font-mono text-sm">{MIXER_V6_BYTECODE_SHA256}</p>
        <a className="mt-5 inline-flex items-center gap-1 underline underline-offset-4" href={explorerTxUrl(MIXER_V6_CONTRACT)}>Deployment at topoheight {MIXER_DEPLOY_TOPO.toLocaleString('en-US')} <ArrowUpRight size={16} aria-hidden /></a>
      </div>
    </main>
  )
}
