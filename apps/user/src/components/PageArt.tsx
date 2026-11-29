import type { ReactNode } from 'react'
import clsx from 'clsx'

export type PageArtVariant =
  | 'portal'    // live broadcasting — rings + broadcast waves
  | 'coin'      // wallet / money — coin discs + vault arcs
  | 'cube'      // creation / upload — isometric cube wireframe
  | 'orbit'     // community / social — orbital paths + nodes
  | 'universe'  // discovery / explore — stars + nebula
  | 'studio'    // creator studio — spotlight beams + aperture
  | 'spark'     // generic accent — soft orbs + sparkles

const PALETTES: Record<PageArtVariant, { a: string; b: string; c: string }> = {
  portal:   { a: '#E86A92', b: '#7ECBD6', c: '#F5CFA5' },
  coin:     { a: '#E8B44C', b: '#E86A92', c: '#7ECBD6' },
  cube:     { a: '#E86A92', b: '#B79CFF', c: '#7ECBD6' },
  orbit:    { a: '#7ECBD6', b: '#E86A92', c: '#F1BDCB' },
  universe: { a: '#8E7CF3', b: '#E86A92', c: '#7ECBD6' },
  studio:   { a: '#F5CFA5', b: '#E86A92', c: '#7ECBD6' },
  spark:    { a: '#E86A92', b: '#E895B3', c: '#7ECBD6' },
}

function PortalArt({ a, b, c }: { a: string; b: string; c: string }) {
  return (
    <g>
      <circle cx="640" cy="300" r="210" fill="none" stroke={b} strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 10" />
      <circle cx="640" cy="300" r="160" fill="none" stroke={a} strokeOpacity="0.5" strokeWidth="2" />
      <circle cx="640" cy="300" r="120" fill="none" stroke={c} strokeOpacity="0.4" strokeWidth="1.5" strokeDasharray="2 6" />
      <circle cx="640" cy="300" r="86" fill={`url(#pg-portal-core)`} opacity="0.9" />
      <circle cx="640" cy="300" r="86" fill="none" stroke={c} strokeOpacity="0.8" strokeWidth="2" />
      <path d="M470 300h-70M810 300h70M640 90v-50M640 510v50" stroke={b} strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
      <circle cx="640" cy="300" r="230" fill="none" stroke={a} strokeOpacity="0.22" strokeWidth="10" strokeDasharray="2 18" />
    </g>
  )
}

function CoinArt({ a, b, c }: { a: string; b: string; c: string }) {
  const coin = (cx: number, cy: number, r: number, fill: string, stroke: string, key: number) => (
    <g key={key}>
      <circle cx={cx} cy={cy} r={r} fill={fill} opacity="0.92" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={stroke} strokeOpacity="0.9" strokeWidth="3" />
      <circle cx={cx} cy={cy} r={r * 0.72} fill="none" stroke={stroke} strokeOpacity="0.55" strokeWidth="2" strokeDasharray="6 8" />
      <circle cx={cx - r * 0.28} cy={cy - r * 0.3} r={r * 0.22} fill="#FFFFFF" opacity="0.35" />
    </g>
  )
  return (
    <g>
      <path d="M120 640 V220 Q120 120 240 120 H560" fill="none" stroke={b} strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
      <path d="M180 640 V260 Q180 190 260 190 H540" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 9" />
      {coin(660, 300, 150, `url(#pg-coin-a)`, a, 1)}
      {coin(430, 470, 74, `url(#pg-coin-b)`, c, 2)}
      {coin(830, 120, 46, `url(#pg-coin-b)`, b, 3)}
    </g>
  )
}

function CubeArt({ a, b, c }: { a: string; b: string; c: string }) {
  const cube = (cx: number, cy: number, s: number, key: number) => {
    const x = s / 2
    const h = s * 0.58
    const top = [
      [cx, cy - h], [cx + x, cy - h * 0.62], [cx + x * 2, cy - h], [cx + x, cy - h * 1.38],
    ]
    const mid = [
      [cx, cy], [cx + x, cy - h * 0.38], [cx + x * 2, cy], [cx + x, cy + h * 0.38],
    ]
    const pts = (p: number[][]) => p.map(pt => pt.join(',')).join(' ')
    return (
      <g key={key}>
        <polygon points={pts(top)} fill={a} opacity="0.16" stroke={a} strokeOpacity="0.85" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon points={pts(mid)} fill={b} opacity="0.10" stroke={b} strokeOpacity="0.7" strokeWidth="2" strokeLinejoin="round" />
        {top.map((pt, i) => <line key={i} x1={pt[0]} y1={pt[1]} x2={mid[i][0]} y2={mid[i][1]} stroke={c} strokeOpacity="0.55" strokeWidth="1.5" />)}
      </g>
    )
  }
  return (
    <g>
      <circle cx="220" cy="140" r="3" fill={c} opacity="0.8" />
      <circle cx="980" cy="200" r="2.5" fill={b} opacity="0.7" />
      <circle cx="120" cy="420" r="2" fill={a} opacity="0.7" />
      <circle cx="880" cy="520" r="3" fill={c} opacity="0.6" />
      <circle cx="1020" cy="80" r="2" fill={a} opacity="0.6" />
      {cube(560, 330, 300, 1)}
      {cube(210, 560, 120, 2)}
      {cube(890, 560, 110, 3)}
    </g>
  )
}

function OrbitArt({ a, b, c }: { a: string; b: string; c: string }) {
  const nodes: Array<[number, number, number]> = [
    [330, 300, 9], [500, 170, 7], [700, 220, 8], [860, 360, 10], [620, 470, 7], [380, 470, 6],
  ]
  return (
    <g>
      <ellipse cx="580" cy="310" rx="330" ry="120" fill="none" stroke={a} strokeOpacity="0.4" strokeWidth="2" transform="rotate(-18 580 310)" />
      <ellipse cx="580" cy="310" rx="330" ry="120" fill="none" stroke={b} strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="4 12" transform="rotate(24 580 310)" />
      <ellipse cx="580" cy="310" rx="210" ry="80" fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="1.5" transform="rotate(-40 580 310)" />
      <circle cx="580" cy="310" r="120" fill={`url(#pg-orbit-core)`} opacity="0.9" />
      <circle cx="580" cy="310" r="120" fill="none" stroke={a} strokeOpacity="0.7" strokeWidth="2" />
      {nodes.map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r * 2.4} fill={i % 2 ? b : c} opacity="0.22" />
          <circle cx={x} cy={y} r={r} fill={i % 2 ? b : c} opacity="0.95" />
        </g>
      ))}
    </g>
  )
}

function UniverseArt({ a, b, c }: { a: string; b: string; c: string }) {
  const stars: Array<[number, number, number]> = [
    [120, 90, 2.5], [240, 200, 1.6], [360, 80, 2], [480, 160, 1.4], [620, 90, 2.2],
    [760, 140, 1.6], [920, 90, 2.4], [1040, 220, 1.5], [140, 330, 1.8], [1080, 380, 2],
    [90, 520, 1.5], [220, 600, 2], [420, 580, 1.4], [700, 600, 1.8], [900, 560, 1.5], [1010, 480, 2.2],
    [540, 330, 1.6], [840, 260, 1.3], [300, 420, 1.4],
  ]
  return (
    <g>
      <ellipse cx="700" cy="300" rx="260" ry="170" fill={a} opacity="0.28" filter="url(#pg-soft)" />
      <ellipse cx="380" cy="420" rx="220" ry="150" fill={b} opacity="0.2" filter="url(#pg-soft)" />
      <ellipse cx="880" cy="470" rx="180" ry="120" fill={c} opacity="0.16" filter="url(#pg-soft)" />
      {stars.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={0.35 + (i % 5) * 0.12} />
      ))}
      <path d="M180 120 l14 40 40 14 -40 14 -14 40 -14 -40 -40 -14 40 -14 z" fill={c} opacity="0.9" />
      <path d="M960 420 l10 28 28 10 -28 10 -10 28 -10 -28 -28 -10 28 -10 z" fill={a} opacity="0.85" />
      <path d="M520 80 l8 22 22 8 -22 8 -8 22 -8 -22 -22 -8 22 -8 z" fill={b} opacity="0.8" />
    </g>
  )
}

function StudioArt({ a, b, c }: { a: string; b: string; c: string }) {
  return (
    <g>
      <path d="M300 640 L520 120 L760 120 L580 640 Z" fill={a} opacity="0.10" />
      <path d="M380 640 L600 140 L700 140 L540 640 Z" fill={b} opacity="0.08" />
      <path d="M560 640 L720 220 L800 220 L660 640 Z" fill={c} opacity="0.07" />
      <circle cx="620" cy="330" r="130" fill="none" stroke={a} strokeOpacity="0.75" strokeWidth="3" />
      <circle cx="620" cy="330" r="96" fill="none" stroke={b} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="5 9" />
      <circle cx="620" cy="330" r="58" fill={`url(#pg-studio-core)`} opacity="0.95" />
      <circle cx="620" cy="330" r="20" fill={c} opacity="0.9" />
      <path d="M420 640 L560 260 M620 640 L660 240 M800 640 L740 260" stroke={b} strokeOpacity="0.3" strokeWidth="2" />
    </g>
  )
}

function SparkArt({ a, b, c }: { a: string; b: string; c: string }) {
  return (
    <g>
      <circle cx="330" cy="260" r="150" fill={a} opacity="0.30" filter="url(#pg-soft)" />
      <circle cx="760" cy="380" r="170" fill={b} opacity="0.26" filter="url(#pg-soft)" />
      <circle cx="600" cy="160" r="90" fill={c} opacity="0.22" filter="url(#pg-soft)" />
      <path d="M540 300 l10 26 26 10 -26 10 -10 26 -10 -26 -26 -10 26 -10 z" fill={c} opacity="0.95" />
      <path d="M820 200 l7 18 18 7 -18 7 -7 18 -7 -18 -18 -7 18 -7 z" fill={a} opacity="0.9" />
      <path d="M240 460 l6 15 15 6 -15 6 -6 15 -6 -15 -15 -6 15 -6 z" fill={b} opacity="0.85" />
      <circle cx="480" cy="520" r="4" fill="#FFF" opacity="0.8" />
      <circle cx="900" cy="540" r="3" fill="#FFF" opacity="0.7" />
      <circle cx="180" cy="180" r="3.5" fill="#FFF" opacity="0.75" />
    </g>
  )
}

const SCENES: Record<PageArtVariant, (p: { a: string; b: string; c: string }) => ReactNode> = {
  portal: PortalArt,
  coin: CoinArt,
  cube: CubeArt,
  orbit: OrbitArt,
  universe: UniverseArt,
  studio: StudioArt,
  spark: SparkArt,
}

/**
 * Procedural hero artwork — inline SVG scenes (no raster assets) that echo the
 * generated vibe-image style: dark canvas, neon accent glows, fine line work.
 * Render inside a positioned container; inherits its size via viewBox scaling.
 */
export function PageArt({ variant = 'spark', className }: { variant?: PageArtVariant; className?: string }) {
  const { a, b, c } = PALETTES[variant]
  const Scene = SCENES[variant]
  return (
    <svg
      viewBox="0 0 1100 640"
      preserveAspectRatio="xMidYMid slice"
      className={clsx('pointer-events-none absolute inset-0 h-full w-full', className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="pg-portal-core" cx="50%" cy="42%" r="65%">
          <stop offset="0%" stopColor={c} stopOpacity="0.95" />
          <stop offset="55%" stopColor={a} stopOpacity="0.55" />
          <stop offset="100%" stopColor={a} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pg-orbit-core" cx="50%" cy="40%" r="65%">
          <stop offset="0%" stopColor={c} stopOpacity="0.9" />
          <stop offset="60%" stopColor={b} stopOpacity="0.4" />
          <stop offset="100%" stopColor={b} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pg-studio-core" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stopColor="#FFF7E8" stopOpacity="0.95" />
          <stop offset="60%" stopColor={a} stopOpacity="0.5" />
          <stop offset="100%" stopColor={a} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pg-coin-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={a} />
          <stop offset="100%" stopColor="#8A5A1E" />
        </linearGradient>
        <linearGradient id="pg-coin-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c} />
          <stop offset="100%" stopColor={a} />
        </linearGradient>
        <filter id="pg-soft" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="38" />
        </filter>
      </defs>
      <rect width="1100" height="640" fill="#0A1220" />
      <Scene a={a} b={b} c={c} />
    </svg>
  )
}

type PageHeroProps = {
  variant?: PageArtVariant
  eyebrow?: string
  title: string
  subtitle?: string
  icon?: ReactNode
  actions?: ReactNode
  /** extra content rendered under the subtitle (chips, stats, etc.) */
  children?: ReactNode
  compact?: boolean
  className?: string
  id?: string
}

/**
 * Wallet-style premium page hero: dark panel, procedural artwork bleeding in
 * from the right, gradient scrim, eyebrow + display title + optional actions.
 */
export function PageHero({ variant = 'spark', eyebrow, title, subtitle, icon, actions, children, compact, className, id }: PageHeroProps) {
  return (
    <section
      id={id}
      className={clsx(
        'page-hero relative isolate overflow-hidden rounded-[var(--ds-radius-2xl)] border border-white/10 bg-[#0e0a1a] text-white shadow-[0_24px_70px_-32px_rgba(7,17,31,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]',
        compact ? 'px-4 py-4 sm:px-5' : 'px-4 py-6 sm:px-7 sm:py-7 lg:px-8 lg:py-8',
        className,
      )}
      aria-label={title}
    >
      <PageArt variant={variant} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#0e0a1a_0%,rgba(7,17,31,0.94)_38%,rgba(7,17,31,0.15)_78%,rgba(7,17,31,0.35)_100%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-[linear-gradient(0deg,rgba(7,17,31,0.75),transparent)]" />

      <div className={clsx('relative flex flex-col gap-4', compact ? 'sm:flex-row sm:items-center sm:justify-between' : 'sm:flex-row sm:items-end sm:justify-between')}>
        <div className="min-w-0 max-w-2xl">
          {eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 tn-small font-bold uppercase tracking-[0.14em] text-white/70 backdrop-blur-md">
              {icon}
              {eyebrow}
            </p>
          )}
          <h1 className={clsx('mt-3 font-bold leading-[1.02] tracking-[-0.04em] text-white', compact ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl lg:text-6xl')}>{title}</h1>
          {subtitle && <p className={clsx('mt-2.5 max-w-lg leading-relaxed text-white/60', compact ? 'tn-body-sm' : 'tn-body')}>{subtitle}</p>}
          {children}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </section>
  )
}
