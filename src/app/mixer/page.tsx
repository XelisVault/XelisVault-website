import type { Metadata } from 'next'
import './mixer.css'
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
    <main className="app-dark mixer min-h-screen bg-background">
      <div className="mx-auto max-w-[1264px] space-y-5 px-4 pb-14 sm:px-8">
      <MixerApp>
        <div className="mx-hero">
          <svg aria-hidden viewBox="0 0 850 250" fill="none" stroke="currentColor" strokeWidth=".85">
            <defs>
              <linearGradient id="engraving" x2="0" y2="1">
                <stop stopColor="#ebbf7a"/><stop offset=".48" stopColor="#ffdc99"/><stop offset="1" stopColor="#76522c"/>
              </linearGradient>
            </defs>
            {Array.from({length:28},(_,i)=><path key={i} opacity=".35"
              d={`M0 ${165+i*4} C 300 ${280-i*10} 290 ${-40+i*15} 590 ${188-i*3}`}/>)}
            <g stroke="url(#engraving)" transform="translate(610 124) rotate(-14)">
              {Array.from({length:128},(_,i)=>{
                const t=i*Math.PI/64
                const x=171*Math.cos(t), y=68*Math.sin(t)
                return <ellipse key={i} cx={x} cy={y} rx="91" ry="53" opacity={0.72+Math.sin(t)*.18}
                  transform={`rotate(${i*360/128+38} ${x} ${y})`}/>
              })}
            </g>
          </svg>
          <div className="relative">
            <div className="flex items-center gap-3 sm:gap-6">
              <h1 className="font-display font-semibold tracking-tight">Privacy<em className="text-vault font-normal">Mixer</em></h1>
              <span className="border-l border-foreground/50 pl-3 font-display text-sm sm:pl-6 sm:text-xl">V6.2.1</span>
            </div>
            <p className="mt-3 text-sm text-muted-foreground sm:text-lg">Fixed pools on XELIS mainnet. Independent audit pending.</p>
          </div>
        </div>
      </MixerApp>
      <section className="mx-panel p-5 text-sm text-muted-foreground sm:p-6">
      <h2 className="font-display text-2xl font-semibold">Before using the contract</h2>
      <p className="mt-3 leading-relaxed">Use the deposit form. A regular transfer does not create a note. The owner can move the entire reserve after a public delay of 17,280 topoheights (about 24 hours). A shortfall blocks withdrawals. Amounts, timing and wallet addresses can link transactions. Anonymity is not guaranteed.</p>
      <p className="mt-3 leading-relaxed">After a 120-topoheight cooldown (about 10 minutes), normal withdrawals require at least four eligible notes in the same pool. With fewer deposits, a smaller ring can take about 30 days to become available. A single-note withdrawal reveals the deposit. Earlier notes remain tied to their original contract.</p>
      <p className="mt-3 leading-relaxed">The protocol charges 0.30% on withdrawals. Network fees and any signed relay reward are separate. If the automatic relay is unavailable, submit directly or export a proof and share only that file with an operator.</p>
      </section><details className="mx-panel">
        <summary>Verify deployment</summary>
        <a className="mt-4 inline-flex items-center gap-1 underline underline-offset-4" href={explorerContractUrl(MIXER_V6_CONTRACT)}>Contract on XELIS Explorer <ArrowUpRight size={16} aria-hidden /></a>
        <p className="mt-2 break-all font-mono text-sm">{MIXER_V6_CONTRACT}</p>
        <p className="mt-4 text-sm text-muted-foreground">Bytecode SHA-256</p>
        <p className="mt-1 break-all font-mono text-sm">{MIXER_V6_BYTECODE_SHA256}</p>
        <a className="mt-5 inline-flex items-center gap-1 underline underline-offset-4" href={explorerTxUrl(MIXER_V6_CONTRACT)}>Deployment at topoheight {MIXER_DEPLOY_TOPO.toLocaleString('en-US')} <ArrowUpRight size={16} aria-hidden /></a>
      </details></div>
    </main>
  )
}
