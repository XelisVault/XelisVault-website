'use client'

import { useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Nav } from '@/components/site/nav'
import { ScrollProgress } from '@/components/site/scroll-progress'
import { Hero } from '@/components/sections/hero'
import { MixerSection } from '@/components/sections/mixer-section'
import { MainnetBand } from '@/components/sections/mainnet-band'
import { Problem } from '@/components/sections/problem'
import { Solution } from '@/components/sections/solution'
import { Architecture } from '@/components/sections/architecture'
import { Features } from '@/components/sections/features'
import { ProtocolVideo } from '@/components/sections/protocol-video'
import { Xusd } from '@/components/sections/xusd'
import { Vlt } from '@/components/sections/vlt'
import { Oracle } from '@/components/sections/oracle'
import { MiningDelegation } from '@/components/sections/mining-delegation'
import { Contracts } from '@/components/sections/contracts'
import { VaultChatSection } from '@/components/sections/vaultchat-section'
import { VaultLaunchSection } from '@/components/sections/vaultlaunch-section'
import { Roadmap, CTA, Footer } from '@/components/sections/roadmap-cta'
import { Quest } from '@/components/quest/quest'
import { useDemo } from '@/lib/demo-store'

// Lazy-load the heavy testnet preview app so it never slows down initial page load
const DemoApp = dynamic(
  () => import('@/components/app/demo-app').then((m) => m.DemoApp),
  { ssr: false },
)

export default function Home() {
  const demoOpen = useDemo((s) => s.open)

  useEffect(() => {
    try {
      const url = new URL(window.location.href)
      if (url.searchParams.get('openApp') === '1') {
        url.searchParams.delete('openApp')
        window.history.replaceState({}, '', url.toString())
        useDemo.getState().openApp()
      }
    } catch {
      /* noop */
    }
  }, [])

  return (
    <div className="relative min-h-screen flex flex-col bg-background">
      <ScrollProgress />
      <Nav />

      <main className="flex-1 relative">
        <Hero />
        <MixerSection />
        <MainnetBand />
        <div className="section-perf"><Problem /></div>
        <div className="section-perf"><Solution /></div>
        <div className="section-perf"><Architecture /></div>
        <div className="section-perf"><Features /></div>
        <div className="section-perf"><ProtocolVideo /></div>
        <div className="section-perf"><Xusd /></div>
        <div className="section-perf"><Vlt /></div>
        <div className="section-perf"><Oracle /></div>
        <div className="section-perf"><MiningDelegation /></div>
        <div className="section-perf"><Contracts /></div>
        <div className="section-perf"><VaultChatSection /></div>
        <div className="section-perf"><VaultLaunchSection /></div>
        <div className="section-perf"><Roadmap /></div>
        <CTA />
      </main>

      <Footer />

      {demoOpen && <DemoApp />}
      <Quest />
    </div>
  )
}
