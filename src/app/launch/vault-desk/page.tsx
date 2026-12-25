import type { Metadata } from 'next'
import { HiddenDeskClient } from '@/components/launch/hidden-desk'

export const metadata: Metadata = {
  title: 'Desk · XELIS Vault',
  robots: {
    index: false,
    follow: false,
  },
}

export default function VaultDeskPage() {
  return <HiddenDeskClient />
}
