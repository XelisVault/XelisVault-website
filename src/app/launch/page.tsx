// /launch — the VaultLaunch application: LIVE on the XELIS mainnet
// since 23/09/2026.
//
// PUBLIC page (the private-preview gate is gone): indexable, in the
// sitemap, linked from the home section and the nav. Deep links:
//   /launch?view=create | trading | dex | community | portfolio | guide

import type { Metadata } from 'next'
import { LaunchPageClient } from '@/components/launch/page-client'

export const metadata: Metadata = {
  title: 'VaultLaunch — Launchpad & LaunchDEX on XELIS Mainnet',
  description:
    'Launch and trade confidential tokens on XELIS mainnet with bonding curves, community validation, and permanent-liquidity LaunchDEX pools. Live since 23.09.2026.',
  robots: {
    index: true,
    follow: true,
  },
  alternates: { canonical: '/launch' },
  openGraph: {
    title: 'VaultLaunch — Launchpad & LaunchDEX',
    description:
      'Bonding curves, community validation, and permanent-liquidity LaunchDEX pools on the XELIS mainnet.',
    url: '/launch',
    siteName: 'XELIS Vault',
    type: 'website',
    locale: 'en_US',
    images: [
      {
        url: '/og/xelisvault-og.png',
        width: 1200,
        height: 630,
        alt: 'VaultLaunch on XELIS mainnet',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VaultLaunch — Launchpad & LaunchDEX on XELIS Mainnet',
    description:
      'Launch and trade confidential tokens with permanent-liquidity pools on the XELIS mainnet.',
    images: ['/og/xelisvault-og.png'],
  },
}

export default function LaunchPage() {
  return <LaunchPageClient />
}
