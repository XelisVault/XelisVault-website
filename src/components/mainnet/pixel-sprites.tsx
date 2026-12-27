// Pixel sprites for the Mainnet HQ — hand-drawn bitmaps rendered as
// crisp SVG rect grids (shape-rendering: crispEdges keeps every pixel
// sharp at any scale; CSS `steps()` animations move them in authentic
// 8-bit fashion). One shared palette, one component.

'use client'

import { cn } from '@/lib/utils'

// ── Palette (brand-coherent CRT) ────────────────────────────────────
const P = {
  '.': 'transparent',
  k: '#0a0c14',     // void
  d: '#141827',     // dark panel
  b: '#232a44',     // panel border
  g: '#f0b35c',     // champagne gold
  G: '#c98a3d',     // gold shade
  t: '#5cc8d7',     // teal
  T: '#3a8494',     // teal shade
  e: '#6ee7a0',     // emerald
  E: '#3d9e6a',     // emerald shade
  r: '#d95763',     // bordeaux red
  R: '#8a3a43',     // red shade
  w: '#e8e4d8',     // paper white
  s: '#8a93b0',     // steel grey
  y: '#f5d76e',     // bright yellow
} as const

type Pal = keyof typeof P
type SpriteDef = { w: number; rows: string[] }

// ── Bitmaps ─────────────────────────────────────────────────────────
// 10×10 unless noted. Characters map to the palette above.

export const SPRITES = {
  rocket: {
    w: 14,
    rows: [
      '......ww......',
      '......ww......',
      '.....wwww.....',
      '.....gwwg.....',
      '.....gwwg.....',
      '....ggwwgg....',
      '....gwwwwg....',
      '...ggwwwwgg...',
      '..ggggwwggg...',
      '..gg.gwwg.gg..',
      '.ggg.gwwg.ggg.',
      '.gg..gyyg..gg.',
      '......yRy.....',
      '.....yR.Ry....',
      '......RR......',
    ],
  },
  vault: {
    w: 10,
    rows: [
      '.bbbbbbbb.',
      'bggggggggb',
      'bgddddddgb',
      'bgdwkkwdgb',
      'bgdkggkdgb',
      'bgdkgggkdg',
      'bgdkkkkdgb',
      'bgddddddgb',
      'bggggggggb',
      '.bbbbbbbb.',
    ],
  },
  gauge: {
    w: 10,
    rows: [
      '..bbbbbb..',
      '.bddddddb.',
      'bddggggddb',
      'bdg....gdb',
      'bdg....gdb',
      'bdg....gdb',
      'bddg..gdbb',
      '.bddggddb.',
      '..bddddb..',
      '...bwwb...',
    ],
  },
  swap: {
    w: 10,
    rows: [
      '..........',
      '..gg......',
      '.gggg.....',
      'gggggg..tt',
      '..gg...ttt',
      '.......ttt',
      'ttt...gg..',
      'ttt..ggggg',
      'tt......gg',
      '..........',
    ],
  },
  coins: {
    w: 10,
    rows: [
      '..........',
      '..gggg.gg.',
      '.gyyyyggg.',
      '.gyyyygg..',
      '.ggggg.gg.',
          '..gggg.gg.',
      '.gyyyyggg.',
      '.gyyyygg..',
      '.ggggg.gg.',
      '..........',
    ],
  },
  mixer: {
    w: 10,
    rows: [
      '....gg....',
      '...gwwg...',
      '..gwwwwg..',
      '.gwwwwwwg.',
      'gwwgggwwtg',
      'gwgg..ggtg',
      'gwg....gtg',
      'gg..gg..gg',
      'g...gg...g',
      '..........',
    ],
  },
  auction: {
    w: 10,
    rows: [
      '......ww..',
      '.....gwwg.',
      '....gwwwwg',
      '...b....b.',
      '..b.....b.',
      '.bbbbbbbbb',
      'bbbbbbbbbb',
      '.bbbbbbbb.',
      '..bbbbbb..',
      '..........',
    ],
  },
  bolt: {
    w: 10,
    rows: [
      '.....yyy..',
      '....yyy...',
      '...yyy....',
      '..yyyyyy..',
      '....yyy...',
      '...yyy....',
      '..yyy.....',
      '.yyy......',
      '.yy.......',
      '.y........',
    ],
  },
  shield: {
    w: 10,
    rows: [
      '.gggggggg.',
      'gtttttttg.',
      'gtewwwweg.',
      'gtweeeewg.',
      'gtweweewg.',
      'gtwweewwg.',
      '.gtwwewg..',
      '.gtwwwwg..',
      '..gtwwg...',
      '...gtg....',
    ],
  },
  eye: {
    w: 10,
    rows: [
      '..........',
      '..tttttt..',
      '.ttwwwwtt.',
      'ttwwggwwtt',
      'twwgkkgwwt',
      'ttwwggwwtt',
      '.ttwwwwtt.',
      '..tttttt..',
      '..........',
      '..........',
    ],
  },
  vote: {
    w: 10,
    rows: [
      '..bbbbbb..',
      '.bddddddb.',
      'bddwddddgb',
      'bddddwddgb',
      'bddddddggb',
      '.bddddddb.',
      '..bwwwwb..',
      '...bwwb...',
      '..........',
      '..........',
    ],
  },
  pickaxe: {
    w: 10,
    rows: [
      '...ssss...',
      '..s....ss.',
      '.s..ww...s',
      's..wwww..s',
      '...wwww..s',
      '....www.s.',
      '....ww.s..',
      '...ww.s...',
      '..ww.s....',
      '.w.s......',
    ],
  },
  bank: {
    w: 10,
    rows: [
      '....gg....',
      '...gwwg...',
      '..gwwwwg..',
      '.gggggggg.',
      'gwwwwwwwwg',
      'gw.wwww.wg',
      'gwwwwwwwwg',
      'gw.wwww.wg',
      'gwwwwwwwwg',
      'gggggggggg',
    ],
  },
  people: {
    w: 10,
    rows: [
      '..e....e..',
      '.eee..eee.',
      '..e....e..',
      '..........',
      '.eee..eee.',
      'eeeee.eeee',
      'e.e.e.e.e.',
      '..........',
      '..e....e..',
      '..e....e..',
    ],
  },
  chat: {
    w: 10,
    rows: [
      '.bbbbbbbb.',
      'bwwwwwwwwb',
      'bwgg..gwwb',
      'bwwwwwwwwb',
      'bw..gg..wb',
      'bwwwwwwwwb',
      '.bbbbbbbb.',
      '...bb.....',
      '..........',
      '..........',
    ],
  },
  wallet: {
    w: 10,
    rows: [
      '..........',
      '.gggggggg.',
      'gyyyyyyyyg',
      'gy......yg',
      'gy.dddd.yg',
      'gy.dggd.yg',
      'gy.dddd.yg',
      'gy......yg',
      'gyyyyyyyyg',
      '.gggggggg.',
    ],
  },
  code: {
    w: 10,
    rows: [
      '..........',
      '..t....t..',
      '.t.t..t.t.',
      't...tt...t',
      't...tt...t',
      't...tt...t',
      't...tt...t',
      't...tt...t',
      '.t.t..t.t.',
      '..t....t..',
    ],
  },
  gamepad: {
    w: 10,
    rows: [
      '..........',
      '.dddddddd.',
      'dddddddddd',
      'dw.ddddd.d',
      'dwdd.dd.dd',
      'dddddddddd',
      '.dddddddd.',
      '..d....d..',
      '..........',
      '..........',
    ],
  },
  flag: {
    w: 10,
    rows: [
      '.g........',
      '.gggggggg.',
      '.gyyyyyyg.',
      '.gygwwgyg.',
      '.gyyyyyyg.',
      '.gggggggg.',
      '.g........',
      '.g........',
      '.g........',
      'ggg.......',
    ],
  },
  scroll: {
    w: 10,
    rows: [
      '..gggggg..',
      '.g......g.',
      'g.wwwwww.g',
      'g.w....w.g',
      'g.w.gg.w.g',
      'g.w....w.g',
      'g.wwwwww.g',
      '.g......g.',
      '..gggggg..',
      '..........',
    ],
  },
  star: {
    w: 9,
    rows: [
      '....g....',
      '....g....',
      '...gyg...',
      'gggyyyggg',
      '..gyyyyg.',
      '...gyg...',
      '...g.g...',
      '..g...g..',
      '.g.....g.',
    ],
  },
} satisfies Record<string, SpriteDef>

export type SpriteName = keyof typeof SPRITES

// ── Renderer ────────────────────────────────────────────────────────

/**
 * A sprite: SVG made of 1×1 rects scaled to `px` (integer scales keep
 * the pixels crisp — never fractional). Animate with the `bob` /
 * `blink` helpers (CSS steps() keeps the motion 8-bit).
 */
export function PixelSprite({
  name,
  px = 4,
  className,
  style,
  title,
}: {
  name: SpriteName
  /** pixel size (integer recommended) */
  px?: number
  className?: string
  style?: React.CSSProperties
  title?: string
}) {
  const def = SPRITES[name]
  const h = def.rows.length
  const cells: React.ReactNode[] = []
  def.rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x] as Pal
      const fill = P[c]
      if (!fill || fill === 'transparent') continue
      cells.push(
        <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />,
      )
    }
  })
  return (
    <svg
      viewBox={`0 0 ${def.w} ${h}`}
      width={def.w * px}
      height={h * px}
      shapeRendering="crispEdges"
      className={cn('shrink-0 select-none', className)}
      style={{ imageRendering: 'pixelated', ...style }}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
    >
      {cells}
    </svg>
  )
}

// ── Upgraded GPU-smooth animated pixel scenes & sprites ─────────────

/** Rocket sprite with 2-frame flickering pixel thruster exhaust & rising sparks. */
export function AnimatedPixelRocket({
  px = 5,
  motionOk = true,
  className,
}: {
  px?: number
  motionOk?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('relative inline-flex flex-col items-center select-none', className)}
      style={motionOk ? { animation: 'xv-px-bob 1.2s steps(2) infinite' } : undefined}
    >
      <PixelSprite name="rocket" px={px} title="XelisVault mainnet rocket" />
      <svg
        width={14 * px}
        height={6 * px}
        viewBox="0 0 14 6"
        shapeRendering="crispEdges"
        aria-hidden
        className="-mt-[2px]"
      >
        <g style={motionOk ? { animation: 'xv-px-flame-a 0.24s steps(2) infinite' } : undefined}>
          <rect x="6" y="0" width="2" height="2" fill="#f5d76e" />
          <rect x="5" y="1" width="1" height="2" fill="#f0b35c" />
          <rect x="8" y="1" width="1" height="2" fill="#f0b35c" />
          <rect x="6" y="2" width="2" height="2" fill="#d95763" />
        </g>
        <g style={motionOk ? { animation: 'xv-px-flame-b 0.24s steps(2) infinite' } : undefined}>
          <rect x="6" y="0" width="2" height="3" fill="#f5d76e" />
          <rect x="5" y="2" width="4" height="1" fill="#f0b35c" />
          <rect x="6" y="3" width="2" height="2" fill="#d95763" />
          <rect x="4" y="4" width="1" height="1" fill="#f0b35c" />
          <rect x="9" y="4" width="1" height="1" fill="#f0b35c" />
        </g>
      </svg>
    </div>
  )
}

/** Vault sprite with subtle pulsing champagne pixel aura & orbiting lock bits. */
export function AnimatedPixelVault({
  px = 5,
  motionOk = true,
  className,
}: {
  px?: number
  motionOk?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('relative inline-flex items-center justify-center select-none', className)}
      style={{ width: 14 * px, height: 14 * px }}
    >
      <svg
        width={14 * px}
        height={14 * px}
        viewBox="0 0 14 14"
        shapeRendering="crispEdges"
        aria-hidden
        className="absolute inset-0 pointer-events-none"
      >
        <g style={motionOk ? { animation: 'xv-px-twinkle 1.6s steps(2) infinite' } : undefined}>
          <rect x="0" y="6" width="1" height="2" fill="#f0b35c" />
          <rect x="13" y="6" width="1" height="2" fill="#f0b35c" />
          <rect x="6" y="0" width="2" height="1" fill="#6ee7a0" />
          <rect x="6" y="13" width="2" height="1" fill="#5cc8d7" />
        </g>
        <g style={motionOk ? { animation: 'xv-px-twinkle 1.6s steps(2) infinite 0.8s' } : undefined}>
          <rect x="1" y="1" width="1" height="1" fill="#f5d76e" />
          <rect x="12" y="1" width="1" height="1" fill="#5cc8d7" />
          <rect x="1" y="12" width="1" height="1" fill="#6ee7a0" />
          <rect x="12" y="12" width="1" height="1" fill="#f5d76e" />
        </g>
      </svg>
      <PixelSprite
        name="vault"
        px={px}
        title="XelisVault fortified vault"
        style={motionOk ? { animation: 'xv-px-bob 2.2s steps(2) infinite' } : undefined}
      />
    </div>
  )
}

/** Mixer sprite surrounded by orbiting 8-bit Ristretto255 ring bits. */
export function AnimatedPixelMixer({
  px = 4,
  motionOk = true,
  className,
}: {
  px?: number
  motionOk?: boolean
  className?: string
}) {
  return (
    <div
      className={cn('relative inline-flex items-center justify-center select-none', className)}
      style={{ width: 14 * px, height: 14 * px }}
    >
      <svg
        width={14 * px}
        height={14 * px}
        viewBox="0 0 14 14"
        shapeRendering="crispEdges"
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={motionOk ? { transformOrigin: '50% 50%', animation: 'xv-px-spin 9s steps(8) infinite' } : undefined}
      >
        <rect x="6" y="0" width="2" height="1" fill="#6ee7a0" />
        <rect x="13" y="6" width="1" height="2" fill="#f0b35c" />
        <rect x="6" y="13" width="2" height="1" fill="#5cc8d7" />
        <rect x="0" y="6" width="1" height="2" fill="#b18cf0" />
      </svg>
      <PixelSprite name="mixer" px={px} title="PrivacyMixer V6.2.1" />
    </div>
  )
}

const STARS = [
  { x: 4, y: 12, s: 2, c: '#39436b', d: 0 },
  { x: 11, y: 28, s: 2, c: '#f0b35c', d: 0.4 },
  { x: 19, y: 9, s: 3, c: '#8a93b0', d: 0.9 },
  { x: 26, y: 42, s: 2, c: '#5cc8d7', d: 1.3 },
  { x: 34, y: 16, s: 2, c: '#39436b', d: 0.2 },
  { x: 43, y: 31, s: 2, c: '#6ee7a0', d: 1.7 },
  { x: 52, y: 8, s: 3, c: '#f0b35c', d: 0.7 },
  { x: 61, y: 24, s: 2, c: '#8a93b0', d: 1.1 },
  { x: 70, y: 14, s: 2, c: '#5cc8d7', d: 0.5 },
  { x: 79, y: 37, s: 2, c: '#39436b', d: 1.5 },
  { x: 87, y: 11, s: 3, c: '#f0b35c', d: 0.3 },
  { x: 94, y: 29, s: 2, c: '#6ee7a0', d: 1.2 },
  { x: 8, y: 66, s: 2, c: '#39436b', d: 0.8 },
  { x: 17, y: 78, s: 2, c: '#8a93b0', d: 1.6 },
  { x: 31, y: 63, s: 2, c: '#f0b35c', d: 0.1 },
  { x: 47, y: 74, s: 2, c: '#39436b', d: 1.4 },
  { x: 64, y: 69, s: 2, c: '#5cc8d7', d: 0.6 },
  { x: 76, y: 81, s: 2, c: '#8a93b0', d: 1.0 },
  { x: 89, y: 62, s: 2, c: '#39436b', d: 1.8 },
  { x: 96, y: 77, s: 2, c: '#f0b35c', d: 0.4 },
]

/** Ultra-lightweight twinkling pixel starfield + pixel shooting stars (zero box-shadow lag). */
export function PixelStarfield({ motionOk = true }: { motionOk?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {STARS.map((st, idx) => (
        <span
          key={idx}
          className="absolute block"
          style={{
            left: `${st.x}%`,
            top: `${st.y}%`,
            width: st.s,
            height: st.s,
            background: st.c,
            opacity: 0.8,
            ...(motionOk
              ? { animation: `xv-px-twinkle ${2.2 + (idx % 3) * 0.8}s steps(2) infinite ${st.d}s` }
              : {}),
          }}
        />
      ))}
      {motionOk && (
        <>
          <span
            className="absolute top-[18%] left-[-4%] block h-[2px] w-[28px]"
            style={{
              background: 'linear-gradient(90deg, transparent, #f0b35c)',
              animation: 'xv-px-shoot 9s linear infinite 1.5s',
            }}
          />
          <span
            className="absolute top-[42%] left-[-4%] block h-[2px] w-[22px]"
            style={{
              background: 'linear-gradient(90deg, transparent, #5cc8d7)',
              animation: 'xv-px-shoot 13s linear infinite 5.5s',
            }}
          />
        </>
      )}
    </div>
  )
}

/** Crisp full-width pixel-art Vault Citadel skyline with blinking beacons & data packets. */
export function PixelCitadelHorizon({
  motionOk = true,
  className,
}: {
  motionOk?: boolean
  className?: string
}) {
  return (
    <svg
      viewBox="0 0 640 84"
      preserveAspectRatio="xMidYMax slice"
      shapeRendering="crispEdges"
      aria-hidden
      className={cn('pointer-events-none w-full select-none', className)}
    >
      {/* Distant silhouette */}
      <g fill="#12172a">
        <rect x="0" y="62" width="640" height="22" />
        <rect x="20" y="48" width="28" height="36" />
        <rect x="64" y="34" width="22" height="50" />
        <rect x="108" y="44" width="38" height="40" />
        <rect x="176" y="28" width="30" height="56" />
        <rect x="236" y="38" width="44" height="46" />
        <rect x="298" y="14" width="44" height="70" />
        <rect x="314" y="6" width="12" height="8" />
        <rect x="364" y="36" width="42" height="48" />
        <rect x="430" y="26" width="32" height="58" />
        <rect x="490" y="42" width="36" height="42" />
        <rect x="554" y="32" width="26" height="52" />
        <rect x="600" y="46" width="26" height="38" />
      </g>

      {/* Midground illuminated towers */}
      <g fill="#1a213b">
        <rect x="42" y="54" width="30" height="30" />
        <rect x="148" y="46" width="26" height="38" />
        <rect x="210" y="52" width="28" height="32" />
        <rect x="342" y="48" width="28" height="36" />
        <rect x="466" y="50" width="24" height="34" />
        <rect x="526" y="54" width="30" height="30" />
      </g>

      {/* Pixel ground rail */}
      <rect x="0" y="80" width="640" height="4" fill="#0d111f" />
      <rect x="0" y="79" width="640" height="1" fill="#232a44" />

      {/* Central Citadel vault crown windows */}
      <g style={motionOk ? { animation: 'xv-px-twinkle 2.6s steps(2) infinite' } : undefined}>
        <rect x="318" y="20" width="8" height="8" fill="#f0b35c" />
        <rect x="306" y="32" width="6" height="4" fill="#6ee7a0" />
        <rect x="328" y="32" width="6" height="4" fill="#6ee7a0" />
        <rect x="306" y="42" width="6" height="4" fill="#5cc8d7" />
        <rect x="328" y="42" width="6" height="4" fill="#5cc8d7" />
      </g>

      {/* Blinking antenna beacons */}
      <g style={motionOk ? { animation: 'xv-px-twinkle 1.4s steps(2) infinite' } : undefined}>
        <rect x="319" y="2" width="2" height="4" fill="#6ee7a0" />
        <rect x="190" y="22" width="2" height="6" fill="#f0b35c" />
        <rect x="445" y="20" width="2" height="6" fill="#5cc8d7" />
        <rect x="74" y="28" width="2" height="6" fill="#f0b35c" />
        <rect x="566" y="26" width="2" height="6" fill="#6ee7a0" />
      </g>

      {/* Scattered tower windows */}
      <rect x="28" y="54" width="4" height="4" fill="#f0b35c" opacity="0.7" />
      <rect x="116" y="50" width="4" height="4" fill="#5cc8d7" opacity="0.6" />
      <rect x="128" y="58" width="4" height="4" fill="#f0b35c" opacity="0.5" />
      <rect x="184" y="36" width="4" height="4" fill="#6ee7a0" opacity="0.7" />
      <rect x="246" y="46" width="4" height="4" fill="#f0b35c" opacity="0.6" />
      <rect x="378" y="44" width="4" height="4" fill="#5cc8d7" opacity="0.7" />
      <rect x="438" y="34" width="4" height="4" fill="#f0b35c" opacity="0.7" />
      <rect x="498" y="50" width="4" height="4" fill="#6ee7a0" opacity="0.6" />
      <rect x="562" y="40" width="4" height="4" fill="#f0b35c" opacity="0.7" />

      {/* Drifting encrypted data packets along the horizon rail */}
      {motionOk && (
        <>
          <rect x="-12" y="76" width="12" height="2" fill="#6ee7a0" style={{ animation: 'xv-px-packet 8s linear infinite' }} />
          <rect x="-12" y="76" width="8" height="2" fill="#f0b35c" style={{ animation: 'xv-px-packet 11s linear infinite 3s' }} />
          <rect x="-12" y="76" width="10" height="2" fill="#5cc8d7" style={{ animation: 'xv-px-packet 9.5s linear infinite 5.5s' }} />
        </>
      )}
    </svg>
  )
}
