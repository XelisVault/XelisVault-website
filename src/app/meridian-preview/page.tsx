import type { Metadata } from 'next'
import { MeridianPreviewPage } from '@/components/pages/meridian-preview'

export const metadata: Metadata = {
  title: 'Meridian Preview · Unified Core v20.2 Mainnet App · XELIS Vault',
  description:
    'Unlisted interactive preview of the complete XelisVault Core v20.2 mainnet suite: xUSD CDP Vaults, 1-Click Swap & PSM, Stability Pool, xUSD Privacy Pools, veVLT Staking, StakedOracle & VaultChat.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
}

export default function MeridianPreviewRoute() {
  return <MeridianPreviewPage />
}
