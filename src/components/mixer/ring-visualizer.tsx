'use client'

import { motion } from 'framer-motion'

export function RingVisualizer({
  theme = 'dark',
  ringSize = 8,
  poolCount = 4,
  active = true,
}: {
  theme?: 'light' | 'dark'
  ringSize?: number
  poolCount?: number
  active?: boolean
}) {
  const isDark = theme === 'dark'
  const nodes = Math.max(4, Math.min(12, ringSize))
  const cx = 210
  const cy = 148
  const r = 74

  const pts = Array.from({ length: nodes }, (_, i) => {
    const angle = (i / nodes) * Math.PI * 2 - Math.PI / 2
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
      label: `P${i}`,
    }
  })

  const strokePrimary = isDark ? 'oklch(0.79 0.095 78)' : 'oklch(0.52 0.09 70)'
  const strokeTeal = isDark ? 'oklch(0.78 0.09 195)' : 'oklch(0.47 0.07 210)'
  const strokeMuted = isDark ? 'rgba(245,241,232,0.16)' : 'rgba(42,38,34,0.16)'
  const textPrimary = isDark ? 'rgba(245,241,232,0.92)' : 'rgba(42,38,34,0.92)'
  const textMuted = isDark ? 'rgba(245,241,232,0.52)' : 'rgba(42,38,34,0.55)'
  const nodeFill = isDark ? 'oklch(0.16 0.01 80)' : '#ffffff'

  return (
    <div className="relative w-full select-none">
      <svg
        viewBox="0 0 420 296"
        className="w-full h-auto"
        role="img"
        aria-label="PrivacyMixer V6.2.1 Ristretto255 linkable ring signature diagram"
      >
        <defs>
          <radialGradient id={`mv6-glow-${theme}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isDark ? 'rgba(212,175,105,0.22)' : 'rgba(138,104,58,0.14)'} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
        </defs>

        {/* Subtle radial glow behind ring */}
        <circle cx={cx} cy={cy} r={116} fill={`url(#mv6-glow-${theme})`} />

        {/* Left incoming deposits */}
        {[88, 128, 168, 208].map((y, idx) => (
          <g key={`in-${idx}`}>
            <path
              d={`M 26 ${y} C 78 ${y}, 94 ${cy + (idx - 1.5) * 18}, ${cx - r} ${cy + (idx - 1.5) * 12}`}
              fill="none"
              stroke={idx === 1 ? strokePrimary : strokeMuted}
              strokeWidth={idx === 1 ? 1.5 : 1}
              strokeDasharray={idx === 1 ? '4 4' : undefined}
            />
            <circle
              cx={26}
              cy={y}
              r={3.5}
              fill={idx === 1 ? strokePrimary : nodeFill}
              stroke={idx === 1 ? strokePrimary : strokeMuted}
              strokeWidth={1.2}
            />
            {idx === 0 && (
              <text x={22} y={70} fontSize={8.5} fontFamily="monospace" fill={textMuted} letterSpacing="0.14em">
                DEPOSITS
              </text>
            )}
          </g>
        ))}

        {/* Right fresh recipient output */}
        <path
          d={`M ${cx + r} ${cy} C 318 ${cy}, 332 ${cy}, 386 ${cy}`}
          fill="none"
          stroke={strokeTeal}
          strokeWidth={1.7}
          strokeDasharray="5 4"
        />
        <circle cx={386} cy={cy} r={5} fill={strokeTeal} />
        <text x={392} y={cy - 12} textAnchor="end" fontSize={8.5} fontFamily="monospace" fill={strokeTeal} letterSpacing="0.14em">
          FRESH xel:
        </text>
        <text x={392} y={cy + 20} textAnchor="end" fontSize={8} fontFamily="monospace" fill={textMuted}>
          0 sender link
        </text>

        {/* Outer dashed orbit */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={r + 16}
          fill="none"
          stroke={strokeMuted}
          strokeWidth={1}
          strokeDasharray="3 7"
          animate={active ? { rotate: 360 } : undefined}
          transition={{ duration: 48, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />

        {/* Ring circle */}
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={strokePrimary}
          strokeOpacity={0.35}
          strokeWidth={1.5}
        />

        {/* Animated Merlin transcript arc */}
        <motion.circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={strokePrimary}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeDasharray="68 400"
          animate={active ? { strokeDashoffset: [0, -468] } : undefined}
          transition={{ duration: 7.5, repeat: Infinity, ease: 'linear' }}
        />

        {/* Ring member nodes */}
        {pts.map((p, i) => (
          <g key={p.label}>
            <line
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={strokeMuted}
              strokeOpacity={0.45}
              strokeWidth={0.8}
            />
            <circle
              cx={p.x}
              cy={p.y}
              r={i === 0 ? 7.5 : 5.5}
              fill={nodeFill}
              stroke={i === 0 ? strokePrimary : strokeMuted}
              strokeWidth={i === 0 ? 2 : 1.2}
            />
            {i < 4 && (
              <text
                x={p.x + (p.x >= cx ? 11 : -11)}
                y={p.y + (p.y >= cy ? 11 : -7)}
                textAnchor={p.x >= cx ? 'start' : 'end'}
                fontSize={8}
                fontFamily="monospace"
                fill={textMuted}
              >
                {p.label}
              </text>
            )}
          </g>
        ))}

        {/* Center label */}
        <circle cx={cx} cy={cy} r={34} fill={nodeFill} stroke={strokePrimary} strokeOpacity={0.5} strokeWidth={1.2} />
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize={9.5} fontWeight="600" fontFamily="monospace" fill={textPrimary}>
          RING
        </text>
        <text x={cx} y={cy + 9} textAnchor="middle" fontSize={8} fontFamily="monospace" fill={strokePrimary}>
          I = x·H
        </text>

        {/* Bottom metadata bar */}
        <text x={cx} y={268} textAnchor="middle" fontSize={8.5} fontFamily="monospace" fill={textMuted} letterSpacing="0.16em">
          RISTRETTO255 · MERLIN V3 · {poolCount} LIVE POOLS
        </text>
        <text x={cx} y={283} textAnchor="middle" fontSize={8} fontFamily="monospace" fill={strokeTeal} letterSpacing="0.14em">
          DLEQ LINKABLE NULLIFIER · NO TRUSTED SETUP
        </text>
      </svg>
    </div>
  )
}
