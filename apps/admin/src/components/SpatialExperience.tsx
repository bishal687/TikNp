import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

export type SpatialVisual = 'discovery' | 'live' | 'wallet' | 'studio' | 'community' | 'creation'

const VISUAL_ASSETS: Record<SpatialVisual, string> = {
  discovery: '/assets/visuals/social-universe.webp',
  live: '/assets/visuals/live-portal.webp',
  wallet: '/assets/visuals/coin-vault.webp',
  studio: '/assets/visuals/creator-studio.webp',
  community: '/assets/visuals/community-orbit.webp',
  creation: '/assets/visuals/creation-cube.webp',
}

export function spatialVisualForPath(pathname: string): SpatialVisual {
  if (
    pathname.startsWith('/finance') ||
    pathname.startsWith('/payments') ||
    pathname.startsWith('/gifts') ||
    pathname.startsWith('/creator-earnings') ||
    pathname.startsWith('/withdrawals') ||
    pathname.startsWith('/reconciliation') ||
    pathname === '/admin/coins' ||
    pathname === '/admin/payouts'
  ) return 'wallet'
  if (
    pathname.startsWith('/moderation') ||
    pathname === '/admin/moderation' ||
    pathname === '/admin/videos' ||
    pathname === '/admin/communications' ||
    pathname === '/admin/reports'
  ) return 'live'
  if (
    pathname === '/dashboard' ||
    pathname === '/admin' ||
    pathname === '/admin/analytics' ||
    pathname === '/admin/advertising' ||
    pathname === '/admin/discovery' ||
    pathname === '/admin/performance' ||
    pathname === '/admin/search-intelligence'
  ) return 'studio'
  if (
    pathname.startsWith('/users') ||
    pathname === '/admin/users' ||
    pathname === '/admin/crm' ||
    pathname === '/admin/partnerships' ||
    pathname === '/admin/hr' ||
    pathname === '/admin/nepal-market'
  ) return 'community'
  if (
    pathname.startsWith('/audit') ||
    pathname.startsWith('/roles-permissions') ||
    pathname.startsWith('/settings') ||
    pathname === '/admin/audit' ||
    pathname === '/admin/governance' ||
    pathname === '/admin/security' ||
    pathname === '/admin/support' ||
    pathname === '/admin/procurement' ||
    pathname === '/admin/business-ops' ||
    pathname === '/admin/legal-ops'
  ) return 'community'
  if (
    pathname === '/admin/infrastructure' ||
    pathname === '/admin/database' ||
    pathname === '/admin/sre' ||
    pathname === '/admin/ai-ops' ||
    pathname === '/admin/release-ops'
  ) return 'creation'
  return 'discovery'
}

export function SpatialExperience({
  mode = 'ambient',
  className = '',
}: {
  mode?: 'ambient' | 'hero' | 'inline'
  className?: string
}) {
  const location = useLocation()
  const rootRef = useRef<HTMLDivElement>(null)
  const visual = spatialVisualForPath(location.pathname)

  useEffect(() => {
    const root = rootRef.current
    if (!root || !window.matchMedia('(pointer: fine)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let frame = 0
    const update = (clientX: number, clientY: number) => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const x = clientX / window.innerWidth - 0.5
        const y = clientY / window.innerHeight - 0.5
        root.style.setProperty('--spatial-rx', `${(-y * 8).toFixed(2)}deg`)
        root.style.setProperty('--spatial-ry', `${(x * 10).toFixed(2)}deg`)
        root.style.setProperty('--spatial-shift-x', `${(x * 12).toFixed(2)}px`)
        root.style.setProperty('--spatial-shift-y', `${(y * 10).toFixed(2)}px`)
      })
    }
    const onMove = (event: PointerEvent) => update(event.clientX, event.clientY)
    const onLeave = () => update(window.innerWidth / 2, window.innerHeight / 2)

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [location.pathname, mode])

  if (mode === 'ambient' && location.pathname === '/login') return null

  return (
    <div
      ref={rootRef}
      className={`spatial-experience ${className}`}
      data-visual={visual}
      data-mode={mode}
      aria-hidden="true"
    >
      <div className="spatial-aura" />
      <div className="spatial-stage" key={visual}>
        <div className="spatial-orbit spatial-orbit-one"><span /></div>
        <div className="spatial-orbit spatial-orbit-two"><span /></div>
        <div className="spatial-plane spatial-plane-one" />
        <div className="spatial-plane spatial-plane-two" />
        <div className="spatial-visual">
          <img src={VISUAL_ASSETS[visual]} alt="" decoding="async" />
          <span className="spatial-visual-shine" />
        </div>
        <div className="spatial-cube">
          <span /><span /><span /><span /><span /><span />
        </div>
        <div className="spatial-sphere spatial-sphere-one" />
        <div className="spatial-sphere spatial-sphere-two" />
        <div className="spatial-spark spatial-spark-one">✦</div>
        <div className="spatial-spark spatial-spark-two">✦</div>
      </div>
    </div>
  )
}
