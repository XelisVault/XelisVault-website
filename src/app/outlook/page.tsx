import type { Metadata } from 'next'
import { XelOutlookPage } from '@/components/pages/xel-outlook'

export const metadata: Metadata = {
  title: 'XEL Trajectory · Multi-Year Adoption & Supply-Shock Simulator · XELIS Vault',
  description:
    'Interactive animated XEL/USD market chart and multi-year adoption model exploring the 18.4M hard supply cap, XelisVault Core v20 collateral lockup, and xUSD flywheel dynamics.',
  robots: { index: false, follow: true },
}

export default function OutlookRoute() {
  return <XelOutlookPage />
}
