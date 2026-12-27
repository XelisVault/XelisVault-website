'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import {
  AnimatedPixelRocket,
  AnimatedPixelVault,
  PixelCitadelHorizon,
  PixelStarfield,
} from '@/components/mainnet/pixel-sprites'
import { MAINNET_WINDOW_MS, MISSION_PROGRESS, QUESTS } from '@/components/mainnet/pixel-data'
import { FONT_PIXEL, FONT_VT } from '@/lib/pixel-fonts'

const C = {
  void: '#0a0c14',
  panel: '#10131f',
  line: '#232a44',
  gold: '#f0b35c',
  teal: '#5cc8d7',
  emerald: '#6ee7a0',
  paper: '#e8e4d8',
  steel: '#8a93b0',
  dim: '#5a6480',
}

function useDaysLeft(target: number): number | null {
  const [n, setN] = useState<number | null>(null)
  useEffect(() => {
    const tick = () => setN(Math.max(0, Math.ceil((target - Date.now()) / 86_400_000)))
    tick()
    const t = setInterval(tick, 60_000)
    return () => clearInterval(t)
  }, [target])
  return n
}

export function MainnetBand() {
  const days = useDaysLeft(MAINNET_WINDOW_MS)
  const doneCount = QUESTS.filter((q) => q.state === 'done').length
  const pct = Math.round(MISSION_PROGRESS * 100)

  return (
    <section
      id="mainnet"
      aria-labelledby="mainnet-band-title"
      className="relative overflow-hidden border-y-2 pt-14 pb-20 sm:pt-16 sm:pb-24"
      style={{
        borderColor: '#1a1426',
        background: 'linear-gradient(180deg, #0a0c14 0%, #0d1122 58%, #0a0c14 100%)',
      }}
    >
      <PixelStarfield />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'repeating-linear-gradient(0deg, rgba(5,7,12,0.12) 0px, rgba(5,7,12,0.12) 1px, transparent 1px, transparent 3px)',
        }}
      />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-center gap-7 px-6 text-center">
        {/* cartridge label */}
        <div
          className={cn('inline-flex items-center gap-2.5 px-3 py-2', FONT_PIXEL)}
          style={{
            border: `2px solid ${C.emerald}`,
            background: 'rgba(110,231,160,0.08)',
            fontSize: 9,
            color: C.emerald,
            letterSpacing: '0.14em',
            boxShadow: '4px 4px 0 rgba(0,0,0,0.5)',
          }}
        >
          <span
            className="inline-block h-[6px] w-[6px]"
            style={{ background: C.emerald, animation: 'xv-band-blink 1.1s steps(2) infinite' }}
          />
          {doneCount}/{QUESTS.length} MILESTONES CLEARED · {pct}%
        </div>

        <div className="flex items-center gap-5 sm:gap-9">
          <AnimatedPixelVault px={4} className="hidden sm:inline-flex" />
          <h2
            id="mainnet-band-title"
            className={cn('text-balance leading-[1.45]', FONT_PIXEL)}
            style={{ fontSize: 'clamp(14px, 2.6vw, 26px)', color: C.paper }}
          >
            THE FULL PROTOCOL
            <br />
            <span style={{ color: C.gold }}>IS LOADING FOR MAINNET</span>
          </h2>
          <AnimatedPixelRocket px={4} className="hidden sm:inline-flex" />
        </div>

        <p className={cn('max-w-2xl leading-snug', FONT_VT)} style={{ fontSize: 21, color: C.steel }}>
          PrivacyMixer V6.2.1, VaultLaunch and LaunchDEX are already live on mainnet. Confidential
          lending, xUSD, StakedOracle v2 and VaultChat v2 are complete for v1.25.0 and ship together
          after the external audit.
        </p>

        {/* mini countdown + segmented progress bar */}
        <div
          className="flex w-full max-w-2xl flex-col gap-4 px-6 py-5"
          style={{ border: `2px solid ${C.line}`, background: C.panel, boxShadow: '4px 4px 0 rgba(0,0,0,0.5)' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            <span className={cn(FONT_PIXEL)} style={{ fontSize: 8, color: C.steel, letterSpacing: '0.16em' }}>
              FINAL DROP WINDOW
            </span>
            <span className={cn('tabular-nums', FONT_VT)} style={{ fontSize: 30, color: C.paper, lineHeight: 1 }}>
              {days == null ? '···' : `${days}`} <span style={{ fontSize: 17, color: C.gold }}>DAYS</span>
            </span>
            <span aria-hidden className="hidden h-6 w-[2px] sm:block" style={{ background: C.line }} />
            <span className={cn(FONT_PIXEL)} style={{ fontSize: 8, color: C.emerald, letterSpacing: '0.16em' }}>
              4 CONTRACTS LIVE
            </span>
          </div>
          <div className="relative h-[12px] w-full" style={{ border: `2px solid ${C.line}`, background: C.void }}>
            <div
              className="absolute inset-y-0 left-0"
              style={{
                width: `${pct}%`,
                background: `repeating-linear-gradient(90deg, ${C.emerald} 0 8px, transparent 8px 11px)`,
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/mixer"
            className={cn('inline-flex items-center gap-2 px-6 py-3.5 select-none', FONT_PIXEL)}
            style={{
              border: `2px solid ${C.teal}`,
              background: C.teal,
              color: C.void,
              fontSize: 10,
              boxShadow: '4px 4px 0 rgba(0,0,0,0.55)',
              transition: 'transform 70ms steps(2), box-shadow 70ms steps(2)',
            }}
          >
            &gt;&gt; VIEW PRIVACYMIXER V6.2.1
          </Link>
          <Link
            href="/mainnet"
            className={cn('inline-flex items-center gap-2 px-6 py-3.5 select-none', FONT_PIXEL)}
            style={{
              border: `2px solid ${C.gold}`,
              background: C.gold,
              color: C.void,
              fontSize: 10,
              boxShadow: '4px 4px 0 rgba(0,0,0,0.55)',
              transition: 'transform 70ms steps(2), box-shadow 70ms steps(2)',
            }}
          >
            &gt;&gt; ENTER MAINNET HQ
          </Link>
          <Link
            href="/launch"
            className={cn('inline-flex items-center gap-2 px-6 py-3.5 select-none', FONT_PIXEL)}
            style={{
              border: `2px solid ${C.emerald}`,
              background: 'transparent',
              color: C.emerald,
              fontSize: 10,
              boxShadow: '4px 4px 0 rgba(0,0,0,0.45)',
              transition: 'transform 70ms steps(2), box-shadow 70ms steps(2)',
            }}
          >
            &gt;&gt; THE FLOOR IS LIVE NOW
          </Link>
        </div>

        <p className={cn(FONT_VT)} style={{ fontSize: 16, color: C.dim }}>
          Click into Mainnet HQ to explore all 5 worlds with live mainnet telemetry &amp; animated pixel sprites
        </p>
      </div>

      {/* Pixel citadel skyline horizon along bottom */}
      <PixelCitadelHorizon className="absolute inset-x-0 bottom-0 h-[56px] opacity-85" />

      <style>{`
        @keyframes xv-band-blink { 0%,54% { opacity: 1; } 55%,100% { opacity: 0.3; } }
        @keyframes xv-px-bob { 0% { transform: translateY(0); } 50% { transform: translateY(-4px); } 100% { transform: translateY(0); } }
        @keyframes xv-px-twinkle { 0%,49% { opacity: 0.95; } 50%,100% { opacity: 0.2; } }
        @keyframes xv-px-flame-a { 0%,49% { opacity: 1; } 50%,100% { opacity: 0; } }
        @keyframes xv-px-flame-b { 0%,49% { opacity: 0; } 50%,100% { opacity: 1; } }
        @keyframes xv-px-shoot { 0% { transform: translate(0, 0); opacity: 0; } 5% { opacity: 0.9; } 24% { transform: translate(115vw, 48px); opacity: 0; } 100% { transform: translate(115vw, 48px); opacity: 0; } }
        @keyframes xv-px-packet { 0% { transform: translateX(0); } 100% { transform: translateX(670px); } }
      `}</style>
    </section>
  )
}
