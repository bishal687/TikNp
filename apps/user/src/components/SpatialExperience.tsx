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
  if (pathname === '/live' || pathname.startsWith('/live/')) return 'live'
  if (pathname.startsWith('/studio')) return 'studio'
  if (pathname.startsWith('/create') || pathname.startsWith('/upload')) return 'creation'
  if (pathname.startsWith('/wallet') || pathname.startsWith('/earnings') || pathname.startsWith('/gifts')) return 'wallet'
  if (
    pathname.startsWith('/inbox') ||
    pathname.startsWith('/notifications') ||
    pathname.startsWith('/sound') ||
    pathname.startsWith('/profile') ||
    pathname.startsWith('/followers') ||
    pathname.startsWith('/following') ||
    pathname.startsWith('/saved') ||
    pathname.startsWith('/settings') ||
    pathname.startsWith('/help') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/privacy')
  ) return 'community'
  return 'discovery'
}

function isImmersivePath(pathname: string) {
  return pathname === '/' || pathname.startsWith('/watch/') || pathname.startsWith('/post/') || /^\/live\/[^/]+/.test(pathname)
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
  const immersive = mode === 'ambient' && isImmersivePath(location.pathname)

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
  }, [])

  return (
    <div
      ref={rootRef}
      className={`spatial-experience ${className}`}
      data-visual={visual}
      data-mode={mode}
      data-immersive={immersive || undefined}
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
