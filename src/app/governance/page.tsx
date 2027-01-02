import type { Metadata } from 'next'
import { GovernancePage } from '@/components/pages/governance'

export const metadata: Metadata = {
  title: 'veVLT Staking & DAO Governance · XelisVault Core v20.2',
  description:
    'Lock VLT from 1 week up to 100 years (2.0x boost cap at 1 year) to earn real XEL + xUSD protocol yield from FeeRouter v1.2 and vote on timelocked Governance v3.2 proposals.',
  openGraph: {
    title: 'veVLT Staking & DAO Governance · XelisVault Core v20.2',
    description:
      'Vote-escrowed VLT staking, XEL + xUSD real yield claims, typed cross-contract DAO proposals, and transparent 10M VLT Genesis allocation.',
    type: 'website',
  },
}

export default function GovernanceRoutePage() {
  return <GovernancePage />
}
