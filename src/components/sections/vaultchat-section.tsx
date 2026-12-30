'use client'

import { Reveal, SectionLabel } from '@/components/site/reveal'
import { VaultChatCinematic } from '@/components/site/vaultchat-cinematic'

const CHAT_PROPS = [
  {
    title: 'Deterministic Key Derivation',
    desc: 'Derives your X25519 chat identity from your XELIS wallet seed via HKDF-SHA256. Restore your wallet on any machine and your messaging keys recover automatically.',
    tag: 'HKDF-SHA256 · Local Only',
  },
  {
    title: 'Zero Gas Per Message',
    desc: 'Relayers store ChaCha20-Poly1305 ciphertexts and batch-anchor Merkle roots on-chain — combining sub-second delivery with cryptographic verifiability.',
    tag: 'Merkle-Anchored · P2P < 1s',
  },
  {
    title: 'Sealed Dead-Drop & Payments',
    desc: 'Send direct on-chain encrypted dead-drops without a relayer, request confidential XEL / xUSD payments in chat, or coordinate DAO governance privately.',
    tag: 'VaultChat v2.1 · XELIS 1.26',
  },
]

export function VaultChatSection() {
  return (
    <section
      id="vaultchat"
      className="relative py-20 md:py-28 px-5 md:px-8 border-t border-border bg-background"
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-3xl mb-14">
          <Reveal>
            <SectionLabel className="text-xusd">End-to-End Encrypted Messaging · Core v20</SectionLabel>
          </Reveal>
          <Reveal delay={0.06}>
            <h2 className="mt-6 font-display text-4xl md:text-6xl font-medium tracking-[-0.025em] leading-[1.03] text-foreground">
              VaultChat v2.1,
              <span className="block italic font-light text-xusd">
                private communication between wallets.
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.12}>
            <p className="mt-6 text-base md:text-lg text-muted-foreground leading-relaxed">
              True end-to-end encrypted messaging anchored to the XELIS BlockDAG. Neither
              relayers, miners, nor observers can read message contents — secured by X25519
              key agreement and ChaCha20-Poly1305 authenticated encryption.
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.12}>
          <div className="mb-14">
            <VaultChatCinematic />
          </div>
        </Reveal>

        <div className="grid md:grid-cols-3 gap-6">
          {CHAT_PROPS.map((item) => (
            <div key={item.title} className="border-t border-border pt-6">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-xusd">
                {item.tag}
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
