import type { MetadataRoute } from 'next'

const SITE = 'https://xelisvault.xyz'

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()

  const xelis: MetadataRoute.Sitemap = [
    { path: '', priority: 1, freq: 'weekly' }, // home
    { path: '/mixer', priority: 1, freq: 'daily' }, // PrivacyMixer V6.2.1 — LIVE on mainnet
    { path: '/governance', priority: 0.9, freq: 'daily' }, // veVLT Staking, Real Yield & Governance v3.2.0
    { path: '/convert', priority: 0.9, freq: 'daily' }, // XVLT -> VLT 2-week burn-to-claim converter
    { path: '/mixer/giveaway', priority: 0.9, freq: 'daily' }, // Daily 1 XEL mixer-note giveaway
    { path: '/solvency', priority: 0.9, freq: 'daily' }, // Live Proof of Solvency dashboard
    { path: '/launch', priority: 1, freq: 'daily' }, // VaultLaunch — LIVE on mainnet
    { path: '/mainnet', priority: 0.9, freq: 'weekly' }, // Mainnet HQ — June 2027 countdown
    { path: '/vault-simulator', priority: 0.9, freq: 'monthly' },
    { path: '/explorer', priority: 0.9, freq: 'daily' },
    { path: '/docs', priority: 0.8, freq: 'weekly' },
    { path: '/developers', priority: 0.8, freq: 'weekly' },
    { path: '/learn', priority: 0.8, freq: 'monthly' },
    { path: '/compare', priority: 0.7, freq: 'monthly' },
    { path: '/security', priority: 0.7, freq: 'monthly' },
    { path: '/community', priority: 0.6, freq: 'monthly' },
    { path: '/about', priority: 0.6, freq: 'monthly' },
    { path: '/contributors', priority: 0.4, freq: 'monthly' },
  ].map(({ path, priority, freq }) => ({
    url: `${SITE}${path}`,
    lastModified: now,
    changeFrequency: freq as MetadataRoute.Sitemap[number]['changeFrequency'],
    priority,
  }))

  return xelis
}
