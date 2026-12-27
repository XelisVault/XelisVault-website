import type { Metadata } from 'next'
import '../mixer.css'
import { GiveawayApp } from '@/components/mixer/giveaway-app'
import { ArrowUpRight } from 'lucide-react'
import { MIXER_V6_CONTRACT, explorerContractUrl } from '@/lib/mixer/protocol'

export const metadata: Metadata = {
  title: 'Daily 1 XEL Giveaway · PrivacyMixer | XELIS Vault',
  description:
    'Daily challenges backed by encrypted PrivacyMixer V6.2.1 1 XEL notes. Download the note file, solve the riddle to unlock it locally, and verify live on-chain whether it has already been claimed.',
  alternates: { canonical: '/mixer/giveaway' },
}

export default function MixerGiveawayPage() {
  return (
    <main className="app-dark mixer min-h-screen bg-background">
      <div className="mx-auto max-w-[1264px] space-y-5 px-4 pb-14 sm:px-8">
        <GiveawayApp />

        <details className="mx-panel">
          <summary>How on-chain verification works</summary>
          <p className="text-sm leading-relaxed text-muted-foreground">
            PrivacyMixer V6.2.1 marks every spent note on XELIS mainnet by storing a boolean at{' '}
            <code className="font-mono text-foreground">ki:&lt;blake3(key_image)&gt;</code>. Each
            challenge publishes only that public nullifier key — never the note secret or deposit
            index. This page queries the public XELIS mainnet RPC directly every 30 seconds so you
            always know whether a 1 XEL note is still available or has already been claimed.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            File decryption runs entirely in your browser via Web Crypto + scrypt. Once unlocked,
            you can withdraw through Genesix desktop (local XSWD), Genesix web/mobile (encrypted QR
            relay), automatic relay, or proof export. Protocol fee is 0.30% on withdrawal; network
            fees and any relay reward are separate.
          </p>
          <a
            className="mt-4 inline-flex items-center gap-1 text-sm underline underline-offset-4 hover:text-vault"
            href={explorerContractUrl(MIXER_V6_CONTRACT)}
            target="_blank"
            rel="noopener noreferrer"
          >
            PrivacyMixer V6.2.1 on XELIS Explorer <ArrowUpRight size={15} aria-hidden />
          </a>
        </details>
      </div>
    </main>
  )
}
