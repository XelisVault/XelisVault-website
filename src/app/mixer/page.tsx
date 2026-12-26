import type { Metadata } from 'next'
import { MixerApp } from '@/components/mixer/mixer-app'

export const metadata: Metadata = {
  title: 'PrivacyMixer V6.1 — Live on XELIS Mainnet | XELIS Vault',
  description:
    'Unlinkable XEL privacy powered by Ristretto255 fixed-base DLEQ linkable ring signatures and Merlin v3 transcripts. Four fixed anonymity pools (1, 10, 100, 1,000 XEL), zero trusted setup, live on XELIS mainnet.',
  alternates: { canonical: '/mixer' },
  openGraph: {
    title: 'PrivacyMixer V6.1 — Live on XELIS Mainnet',
    description:
      'Deposit XEL into shared anonymity pools and withdraw to a fresh address with zero sender link. Native Ristretto255 ring signatures, 0.30% withdraw fee.',
    url: '/mixer',
    siteName: 'XELIS Vault',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/og/xelisvault-og.png',
        width: 1200,
        height: 630,
        alt: 'PrivacyMixer V6.1 on XELIS Mainnet',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PrivacyMixer V6.1 — Live on XELIS Mainnet',
    description:
      'Mathematically unlinkable XEL privacy via Ristretto255 ring signatures. Live on mainnet.',
    images: ['/og/xelisvault-og.png'],
  },
}

export default function MixerPage() {
  return <MixerApp />
}
