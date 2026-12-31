import type { Metadata } from 'next'
import { SolvencyPage } from '@/components/pages/solvency'

export const metadata: Metadata = {
  title: 'Proof of Solvency — XELIS Vault',
  description:
    'Live on-chain solvency verification for PrivacyMixer V6.2.1 on XELIS mainnet, Core v20 VaultEngine v5.2 overcollateralized xUSD vaults, PegStabilityModule v1.0 1:1 reserves, and PrivacyMixerAsset xUSD pools.',
}

export default function Page() {
  return <SolvencyPage />
}
