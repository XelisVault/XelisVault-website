import type { Metadata } from 'next'
import { ConvertPage } from '@/components/pages/convert'

export const metadata: Metadata = {
  title: 'XVLT → VLT Converter · XelisVault Core v20.2',
  description:
    'Immutable 2-week burn-to-claim pro-rata conversion pool (180,000 VLT) for legacy XVLT holders on XELIS, powered by XVLTConverter v1.0.0.',
  openGraph: {
    title: 'XVLT → VLT Converter · XelisVault Core v20.2',
    description:
      'Burn legacy XVLT during the 2-week on-chain window to claim your proportional share of the fixed 180,000 VLT conversion pool.',
    type: 'website',
  },
}

export default function ConvertRoutePage() {
  return <ConvertPage />
}
