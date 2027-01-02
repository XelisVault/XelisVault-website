'use client'

import { motion } from 'framer-motion'

export type PreviewToken = 'XEL' | 'xUSD' | 'VLT' | 'DAI' | 'XVLT'

const TOKEN_META: Record<
  PreviewToken,
  { name: string; symbol: PreviewToken; img?: string; bg: string; ring: string; color: string }
> = {
  XEL: {
    name: 'XELIS',
    symbol: 'XEL',
    img: '/images/xel-token-logo.png',
    bg: 'bg-[#041411]',
    ring: 'ring-vault/40',
    color: 'text-vault',
  },
  xUSD: {
    name: 'XELIS USD',
    symbol: 'xUSD',
    img: '/images/xusd-mark.png',
    bg: 'bg-[#040509]',
    ring: 'ring-xusd/45',
    color: 'text-xusd',
  },
  VLT: {
    name: 'XelisVault',
    symbol: 'VLT',
    img: '/images/xelisvault-logo.png',
    bg: 'bg-black',
    ring: 'ring-vlt/45',
    color: 'text-vlt',
  },
  DAI: {
    name: 'Bridged DAI',
    symbol: 'DAI',
    bg: 'bg-[#1a1508]',
    ring: 'ring-[#f5ac37]/45',
    color: 'text-[#f5ac37]',
  },
  XVLT: {
    name: 'Legacy XVLT',
    symbol: 'XVLT',
    bg: 'bg-[#14110b]',
    ring: 'ring-vlt/35',
    color: 'text-vlt',
  },
}

/**
 * Aspect-ratio-locked 1:1 token badge so no official mark (XEL, xUSD, Φ VLT)
 * is ever stretched, flattened, or clipped.
 */
export function TokenBadge({
  token,
  size = 36,
  className = '',
}: {
  token: PreviewToken
  size?: number
  className?: string
}) {
  const m = TOKEN_META[token]
  return (
    <div
      style={{ width: size, height: size }}
      className={`relative aspect-square shrink-0 rounded-full overflow-hidden ring-1 ${m.ring} ${m.bg} flex items-center justify-center ${className}`}
    >
      {m.img ? (
        <img
          src={m.img}
          alt={`${m.symbol} official mark`}
          width={size}
          height={size}
          className="w-full h-full object-contain"
          draggable={false}
        />
      ) : token === 'DAI' ? (
        <svg viewBox="0 0 32 32" className="w-[62%] h-[62%]" aria-hidden="true">
          <circle cx="16" cy="16" r="14" fill="none" stroke="#f5ac37" strokeWidth="1.6" />
          <path
            d="M11 9.5h5.2c3.8 0 6.3 2.5 6.3 6.5s-2.5 6.5-6.3 6.5H11V9.5Zm2.2 2v9h2.9c2.5 0 4.1-1.6 4.1-4.5s-1.6-4.5-4.1-4.5h-2.9Z"
            fill="#f5ac37"
          />
          <path d="M8.5 14.3h15M8.5 17.7h15" stroke="#f5ac37" strokeWidth="1.6" />
        </svg>
      ) : (
        <span className="font-display font-semibold text-vlt" style={{ fontSize: Math.max(10, size * 0.42) }}>
          Φ
        </span>
      )}
    </div>
  )
}

/**
 * Animated SVG semi-circular Collateral Ratio arc gauge for VaultEngine v5.3.
 */
export function VaultHealthArc({
  crPct,
  previewCrPct,
}: {
  crPct: number
  previewCrPct?: number | null
}) {
  const effective = previewCrPct != null ? previewCrPct : crPct
  const clamped = isFinite(effective) ? Math.max(100, Math.min(350, effective)) : 350
  const progress = (clamped - 100) / 250 // 0..1 across 100%..350%
  const r = 82
  const cx = 110
  const cy = 104
  const circumference = Math.PI * r
  const strokeDashoffset = circumference * (1 - progress)

  const tone =
    effective < 150
      ? { stroke: 'var(--destructive)', text: 'text-destructive', label: 'Liquidatable (<150%)' }
      : effective < 200
        ? { stroke: 'oklch(0.75 0.16 55)', text: 'text-amber-400', label: 'Below 200% MCR' }
        : effective < 201
          ? { stroke: 'var(--vlt)', text: 'text-vlt', label: 'Tight Cushion (<201%)' }
          : effective < 220
            ? { stroke: 'var(--vlt)', text: 'text-vlt', label: 'Watch · Near Recovery' }
            : { stroke: 'var(--vault)', text: 'text-vault', label: 'Safe · Overcollateralized' }

  const angleFor = (val: number) => Math.PI * (1 - (val - 100) / 250)
  const tickPt = (val: number, radius: number) => ({
    x: cx + radius * Math.cos(angleFor(val)),
    y: cy - radius * Math.sin(angleFor(val)),
  })

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 220 124" className="w-full max-w-[240px] overflow-visible" aria-hidden="true">
        {/* Track */}
        <path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke="oklch(0.95 0.005 230 / 10%)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {/* Animated fill */}
        <motion.path
          d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
          fill="none"
          stroke={tone.stroke}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        />
        {/* Threshold ticks: 150% LCR, 200% MCR, 220% Rec */}
        {[150, 200, 220].map((v) => {
          const p1 = tickPt(v, r - 9)
          const p2 = tickPt(v, r + 9)
          return (
            <line
              key={v}
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={v === 150 ? 'var(--destructive)' : v === 200 ? 'var(--vlt)' : 'var(--vault)'}
              strokeWidth="1.5"
              opacity="0.85"
            />
          )
        })}
        <text
          x={cx}
          y={cy - 20}
          textAnchor="middle"
          className="fill-foreground font-display font-semibold tabular-nums"
          style={{ fontSize: '30px' }}
        >
          {isFinite(effective) ? `${effective.toFixed(1)}%` : '∞'}
        </text>
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          className="fill-muted-foreground font-mono uppercase"
          style={{ fontSize: '9px', letterSpacing: '0.16em' }}
        >
          {previewCrPct != null ? 'Projected CR' : 'Collateral Ratio'}
        </text>
      </svg>
      <div className={`mt-1 font-mono text-[11px] uppercase tracking-[0.14em] ${tone.text}`}>
        {tone.label}
      </div>
      {previewCrPct != null && isFinite(crPct) && isFinite(previewCrPct) && Math.abs(previewCrPct - crPct) > 0.05 && (
        <div className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
          {crPct.toFixed(1)}% → <span className={tone.text}>{previewCrPct.toFixed(1)}%</span>
        </div>
      )}
    </div>
  )
}

/**
 * Interactive SVG Ristretto255 DLEQ ring signature visualizer for PrivacyMixerAsset xUSD pools.
 */
export function RingVisualizer({ ringSize, denom }: { ringSize: number; denom: number }) {
  const cx = 120
  const cy = 120
  const r = 86
  const nodes = Array.from({ length: ringSize }, (_, i) => {
    const a = (2 * Math.PI * i) / ringSize - Math.PI / 2
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), idx: i }
  })

  return (
    <div className="relative flex flex-col items-center justify-center py-2">
      <svg viewBox="0 0 240 240" className="w-full max-w-[232px]" aria-hidden="true">
        <defs>
          <radialGradient id="ringGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="oklch(0.865 0.09 196 / 0.16)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r="106" fill="url(#ringGlow)" />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="oklch(0.865 0.09 196 / 0.35)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        {/* Connecting spokes to center */}
        {nodes.map((n) => (
          <line
            key={`l-${n.idx}`}
            x1={cx}
            y1={cy}
            x2={n.x}
            y2={n.y}
            stroke="oklch(0.865 0.09 196 / 0.14)"
            strokeWidth="1"
          />
        ))}
        {/* Ring decoy members */}
        {nodes.map((n) => (
          <motion.circle
            key={`c-${n.idx}`}
            cx={n.x}
            cy={n.y}
            r={ringSize <= 12 ? 4.8 : ringSize <= 20 ? 3.8 : 3}
            fill={n.idx === 0 ? 'var(--vault)' : 'var(--xusd)'}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: n.idx === 0 ? 1 : 0.82 }}
            transition={{ duration: 0.25, delay: n.idx * 0.01 }}
          />
        ))}
      </svg>
      {/* True 1:1 xUSD emblem centered in ring */}
      <div className="pointer-events-none absolute flex flex-col items-center">
        <TokenBadge token="xUSD" size={52} />
        <span className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-xusd font-semibold tabular-nums">
          {denom.toLocaleString('en-US')} xUSD · k={ringSize}
        </span>
      </div>
    </div>
  )
}
