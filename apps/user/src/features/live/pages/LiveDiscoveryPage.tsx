import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Hls from 'hls.js'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import {
  LiveMainIcon, LiveRefreshIcon, SearchIcon, SparklesIcon, LiveClockIcon, LiveGamingIcon, LiveMusicIcon, LiveEntertainmentIcon, LiveEducationIcon,
  LiveLifestyleIcon, LiveTravelIcon, LiveFoodIcon, LiveSportsIcon, FormXIcon, LiveAlertIcon, LivePlayIcon, LiveUsersIcon, LiveBadgeIcon, LiveSignalIcon,
  LiveScheduleIcon, LaptopIcon, LiveMessageIcon, LiveFlameIcon,
  FormHeartIcon, ShareIcon, GiftIcon, LiveMuteIcon, LiveVolumeIcon,
} from '../../../components/icons'
import { useLiveSessions } from '../hooks/useLiveSessions'
import { useAuth } from '../../../contexts/AuthContext'
import { useRequireAuth } from '../../../hooks/useRequireAuth'
import { liveApi } from '../api/liveApi'
import type { LiveSession } from '../types/live.types'
import { formatViewerCount, isLiveStatus, liveSessionTitle } from '../utils/liveFormatting'
import { Button } from '../../../components/ui'
import { LiveSocialActions } from '../components/LiveSocialActions'
import { LiveGiftSheet } from '../components/LiveGiftSheet'
import { WebRtcPlayer } from '../webrtc/webrtc-player'
import { buildConfig } from '../webrtc/ice-configuration'

const livePortal = '/assets/visuals/live-portal.webp'
const mutedText = 'text-[var(--ds-text-secondary)]'
const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

const CATEGORIES = [
  { id: 'all', label: 'For You', icon: SparklesIcon },
  { id: 'gaming', label: 'Gaming', icon: LiveGamingIcon },
  { id: 'music', label: 'Music', icon: LiveMusicIcon },
  { id: 'entertainment', label: 'Entertainment', icon: LiveEntertainmentIcon },
  { id: 'education', label: 'Education', icon: LiveEducationIcon },
  { id: 'lifestyle', label: 'Lifestyle', icon: LiveLifestyleIcon },
  { id: 'travel', label: 'Travel', icon: LiveTravelIcon },
  { id: 'food', label: 'Food', icon: LiveFoodIcon },
  { id: 'sports', label: 'Sports', icon: LiveSportsIcon },
  { id: 'technology', label: 'Technology', icon: LaptopIcon },
  { id: 'just-chatting', label: 'Just Chatting', icon: LiveMessageIcon },
] as const

const SORTS = [
  { id: 'recommended', label: 'For You', icon: SparklesIcon },
  { id: 'viewers', label: 'Most watched', icon: LiveFlameIcon },
  { id: 'newest', label: 'Just started', icon: LiveClockIcon },
] as const

type CategoryId = typeof CATEGORIES[number]['id']
type SortId = typeof SORTS[number]['id']

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

function timeAgo(iso?: string | null): string {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'Just started'
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function formatScheduled(iso?: string | null): string {
  if (!iso) return 'Schedule pending'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Schedule pending'
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date)
}

function Avatar({ name, src, size = 36 }: { name: string; src?: string | null; size?: number }) {
  const initial = (name || 'U').trim().charAt(0).toUpperCase() || 'U'
  if (src) return <img src={src} alt={name} style={{ width: size, height: size }} className="rounded-full object-cover border border-[var(--ds-border)] bg-[var(--ds-surface)]" loading="lazy" />
  return <div style={{ width: size, height: size }} className="rounded-full grid place-items-center bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] font-bold border border-[var(--ds-border)] shrink-0" aria-label={name}>{initial}</div>
}

function LiveBadge({ session }: { session: LiveSession }) {
  if (isLiveStatus(session.status)) {
    return <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full tn-small font-extrabold tracking-wide text-[var(--ds-text-inverse)] bg-[var(--ds-accent)]"><span className="relative flex h-1.5 w-1.5"><span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-70" /><span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" /></span>LIVE</span>
  }
  if (session.scheduledAt) return <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full tn-small font-bold text-[var(--ds-warning)] bg-[var(--ds-warning)]/12 border border-[var(--ds-warning)]/25"><LiveScheduleIcon size="sm" /> SCHEDULED</span>
  return null
}

function Thumbnail({ session, className = '' }: { session: LiveSession; className?: string }) {
  const title = liveSessionTitle(session)
  if (session.thumbnailUrl) return <img src={session.thumbnailUrl} alt={title} className={`w-full h-full object-cover ${className}`} loading="lazy" />
  const seed = (session.id || title).split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const hue = 330 + (seed % 40)
  return (
    <div className={`w-full h-full relative overflow-hidden bg-[#0e0a1a] ${className}`} aria-hidden="true">
      <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, hsl(${hue} 45% 20%), #0e0a1a 58%, hsl(258 42% 16%))` }} />
      <img src={livePortal} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55 mix-blend-screen" loading="lazy" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent,rgba(7,17,31,0.5))]" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-lg md:rounded-2xl border border-white/15 bg-white/10 text-[#F5CFA5] shadow-[0_12px_30px_-12px_rgba(0,0,0,0.8)] backdrop-blur-md"><LiveMainIcon size="xl" color="inherit" /></div>
      </div>
    </div>
  )
}

function StreamCard({ session, scheduled = false }: { session: LiveSession; scheduled?: boolean }) {
  const navigate = useNavigate()
  const creatorName = session.creator?.displayName || session.creator?.username || 'Creator'
  const handle = session.creator?.username ? `@${session.creator.username}` : null
  const title = liveSessionTitle(session)
  const open = () => navigate(`/live/${encodeURIComponent(session.id)}`)
  return (
    <article className="group relative aspect-[4/5] h-full min-w-0 overflow-hidden rounded-[var(--ds-radius-xl)] border border-white/10 bg-[#0e0a1a] text-white shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] transition-all duration-[var(--ds-motion-base)] hover:-translate-y-1 hover:shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] motion-reduce:transform-none motion-reduce:transition-none">
      <button type="button" onClick={open} className="absolute inset-0 block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70" aria-label={`Open ${title} by ${creatorName}`}>
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transform-none motion-reduce:transition-none"><Thumbnail session={session} /></div>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,17,31,0.35),transparent_35%,transparent 55%,rgba(7,17,31,0.92))]" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2"><LiveBadge session={session} />{!scheduled && <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 tn-small font-semibold text-white backdrop-blur-md"><LiveUsersIcon size="sm" color="inherit" /> {formatViewerCount(session.viewerCount ?? 0)}</span>}</div>
        {scheduled && <span className="absolute inset-x-3 top-3"><LiveBadge session={session} /></span>}
        {session.category && !scheduled && <span className="absolute left-3 top-11 truncate rounded-full border border-white/15 bg-black/45 px-2.5 py-1 tn-small font-semibold uppercase tracking-[0.08em] text-white/75 backdrop-blur-md">{session.category.replace(/[_-]+/g, ' ')}</span>}
      </button>
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2.5 p-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={creatorName} src={session.creator?.avatarUrl} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{creatorName}{session.creator?.isVerified && <LiveBadgeIcon size="sm" color="accent" className="ml-1 inline" aria-label="Verified" />}</p>
            <p className="truncate text-[11px] text-white/55">{handle || creatorName}</p>
          </div>
          <button type="button" onClick={open} className="shrink-0 rounded-full bg-[var(--ds-gradient-primary)] px-3.5 py-1.5 text-[11px] font-extrabold text-[var(--ds-text-inverse)] shadow-[0_6px_16px_rgba(var(--ds-accent-rgb),0.4)] transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70">
            {scheduled ? 'View' : 'Watch'}
          </button>
        </div>
        <p className="line-clamp-2 text-xs font-medium leading-snug text-white/80">{title}</p>
        <div className="flex items-center justify-between gap-2">
          <span className="tn-small text-white/50">{scheduled ? formatScheduled(session.scheduledAt) : timeAgo(session.startedAt)}</span>
          <LiveSocialActions session={session} compact />
        </div>
      </div>
    </article>
  )
}

export function LiveFeedCard({ session }: { session: LiveSession }) {
  const navigate = useNavigate()
  const { requireAuth } = useRequireAuth()
  const creatorName = session.creator?.displayName || session.creator?.username || 'Creator'
  const handle = session.creator?.username ? `@${session.creator.username}` : null
  const title = liveSessionTitle(session)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playerRef = useRef<WebRtcPlayer | null>(null)
  const hlsRef = useRef<Hls | null>(null)
  const [visible, setVisible] = useState(false)
  const [live, setLive] = useState(false)
  const [muted, setMuted] = useState(true)
  const [heart, setHeart] = useState<{ reacted: boolean; totalHearts: number } | null>(null)
  const [heartBusy, setHeartBusy] = useState(false)
  const [giftOpen, setGiftOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  // Only stream when the card is actually on screen
  useEffect(() => {
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') { setVisible(true); return }
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting && entry.intersectionRatio > 0.6), { threshold: [0, 0.6, 1] })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    void liveApi.getHeartState(session.id)
      .then(s => { if (!cancelled) setHeart({ reacted: !!s?.reacted, totalHearts: Number(s?.totalHearts ?? 0) }) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [visible, session.id])

  const toggleHeart = async () => {
    if (heartBusy || !requireAuth({ action: 'react to live streams' })) return
    setHeartBusy(true)
    const next = !(heart?.reacted ?? false)
    setHeart(prev => ({ reacted: next, totalHearts: Math.max(0, (prev?.totalHearts ?? 0) + (next ? 1 : -1)) }))
    try {
      const s = await liveApi.setHeart(session.id, next)
      setHeart({ reacted: !!s?.reacted, totalHearts: Number(s?.totalHearts ?? 0) })
    } catch {
      setHeart(prev => prev ? { reacted: !next, totalHearts: Math.max(0, prev.totalHearts + (next ? -1 : 1)) } : prev)
      setToast('Unable to send reaction')
    } finally {
      setHeartBusy(false)
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/live/${encodeURIComponent(session.id)}`
    try {
      if (navigator.share) await navigator.share({ title: title, text: `Watch ${title} on TikNP LIVE`, url })
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); setToast('LIVE link copied') }
    } catch (err: any) {
      if (err?.name !== 'AbortError') setToast('Unable to share this LIVE')
    }
  }

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
  }

  useEffect(() => {
    if (!visible) return
    let cancelled = false
    const v = videoRef.current
    const start = async () => {
      try {
        const pb = await liveApi.playback(session.id)
        const opts = pb?.options || []
        if (cancelled || !v) return
        const webrtc = opts.find(o => (o.protocol === 'webrtc' || o.type === 'play_webrtc') && o.url)
        const whepUrl = webrtc?.url || null
        if (whepUrl) {
          const cfg = buildConfig({ whepUrl, iceServers: webrtc?.iceServers || pb?.iceServers || [] })
          const player = new WebRtcPlayer(cfg, {
            onTrack: (stream: MediaStream) => {
              if (cancelled || !videoRef.current) return
              videoRef.current.srcObject = stream
              videoRef.current.muted = true
              void videoRef.current.play().then(() => { if (!cancelled) setLive(true) }).catch(() => { videoRef.current!.muted = true; void videoRef.current!.play().then(() => { if (!cancelled) setLive(true) }).catch(() => {}) })
            },
            onError: () => {},
          })
          playerRef.current = player
          void player.play(3)
          return
        }
        // HLS fallback — backend may only offer an HLS playback option
        const hlsOpt = opts.find(o => (o.protocol === 'hls' || o.type === 'play_hls' || o.type === 'hls') && o.url)
        const hlsUrl = hlsOpt?.url || null
        if (!hlsUrl || cancelled) return
        v.muted = true
        const markLive = () => { if (!cancelled) setLive(true) }
        if (v.canPlayType('application/vnd.apple.mpegurl')) {
          v.src = hlsUrl
          v.addEventListener('playing', markLive, { once: true })
          void v.play().catch(() => {})
        } else if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true })
          hlsRef.current = hls
          hls.loadSource(hlsUrl)
          hls.attachMedia(v)
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (cancelled) return
            v.addEventListener('playing', markLive, { once: true })
            void v.play().catch(() => {})
          })
        }
      } catch { /* fall back to thumbnail */ }
    }
    void start()
    return () => {
      cancelled = true
      const p = playerRef.current
      playerRef.current = null
      void p?.stop().catch(() => {})
      const h = hlsRef.current
      hlsRef.current = null
      h?.destroy()
      if (videoRef.current) { videoRef.current.srcObject = null; videoRef.current.removeAttribute('src'); videoRef.current.load() }
    }
  }, [visible, session.id])

  const railBtn = 'lv-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 rounded-full'
  const railIcon = 'lv-action__icon'

  return (
    <article ref={cardRef} className="live-v1 relative h-full w-full snap-start overflow-hidden bg-[#05070d]">
      <button type="button" onClick={() => navigate(`/live/${encodeURIComponent(session.id)}`)} className="absolute inset-0 block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70" aria-label={`Watch ${title} by ${creatorName}`}>
        {live ? (
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
        ) : (
          <Thumbnail session={session} className="h-full w-full object-cover" />
        )}
      </button>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(7,17,31,0.35),transparent_30%,transparent/55,transparent 55%,rgba(7,17,31,0.9))]" />

      {/* Top: LIVE badge + viewers + mute */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <LiveBadge session={session} />
        <div className="flex items-center gap-2">
          <span className="lv-viewers"><LiveUsersIcon size="sm" color="inherit" /> <span className="lv-viewers__count">{formatViewerCount(session.viewerCount ?? 0)}</span></span>
          {live && (
            <button type="button" onClick={e => { e.stopPropagation(); toggleMute() }} className="lv-action" aria-label={muted ? 'Unmute live stream' : 'Mute live stream'}>
              <span className="lv-action__icon" style={{width:36,height:36}}>{muted ? <LiveMuteIcon size="sm" color="inherit" /> : <LiveVolumeIcon size="sm" color="inherit" />}</span>
            </button>
          )}
        </div>
      </div>

      {/* Right rail — feed-style actions */}
      <div className="absolute right-3 z-10 flex flex-col items-center gap-4" style={{ bottom: 'calc(var(--ds-mobile-nav-height,64px) + var(--ds-safe-bottom,0px) + 7.5rem)' }}>
        <button type="button" onClick={() => navigate(`/live/${encodeURIComponent(session.id)}`)} className={railBtn} aria-label={`Open ${creatorName}'s profile`}>
          <span className="lv-avatar-ring !border-0">
            {session.creator?.avatarUrl ? <img src={session.creator.avatarUrl} alt="" className="h-11 w-11 object-cover" /> : <span className="grid h-11 w-11 place-items-center bg-white/20 text-sm font-bold">{creatorName[0]?.toUpperCase()}</span>}
          </span>
          <span className="grid h-5 w-5 place-items-center rounded-full text-[10px] font-black text-white" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>+</span>
        </button>
        <button type="button" onClick={toggleHeart} disabled={heartBusy} className={railBtn} aria-label={heart?.reacted ? 'Remove heart reaction' : 'Send heart reaction'} aria-pressed={!!heart?.reacted}>
          <span className={railIcon}><FormHeartIcon size="md" color="inherit" className={heart?.reacted ? 'fill-[var(--ds-error)] text-[var(--ds-error)]' : ''} /></span>
          <span className="text-[10px] font-bold">{heart ? formatViewerCount(heart.totalHearts) : '—'}</span>
        </button>
        <button type="button" onClick={() => navigate(`/live/${encodeURIComponent(session.id)}`)} className={railBtn} aria-label="Open live chat">
          <span className={railIcon}><LiveMessageIcon size="md" color="inherit" /></span>
          <span className="text-[10px] font-bold">Chat</span>
        </button>
        <button type="button" onClick={() => { if (requireAuth({ action: 'share live streams' })) void share() }} className={railBtn} aria-label="Share this live stream">
          <span className={railIcon}><ShareIcon size="md" color="inherit" /></span>
          <span className="text-[10px] font-bold">Share</span>
        </button>
        <button type="button" onClick={() => { if (requireAuth({ action: 'send gifts' })) setGiftOpen(true) }} className={railBtn} aria-label="Send a gift">
          <span className={`${railIcon} bg-[var(--ds-gradient-primary)] border-white/20`}><GiftIcon size="md" color="inherit" /></span>
          <span className="text-[10px] font-bold">Gift</span>
        </button>
      </div>

      {/* Bottom: creator info — For You style */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 p-4 pb-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px)+0.75rem)]">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-white">{creatorName}{session.creator?.isVerified && <LiveBadgeIcon size="sm" color="accent" className="ml-1 inline" aria-label="Verified" />}</p>
          <p className="truncate text-xs text-white/60">{handle}</p>
          <p className="mt-1 line-clamp-2 text-[13px] font-medium leading-snug text-white/85">{title}</p>
        </div>
        <button type="button" onClick={() => navigate(`/live/${encodeURIComponent(session.id)}`)} className="pointer-events-auto mb-1 inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold text-white transition active:scale-95" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>
          <LivePlayIcon size="sm" color="inherit" /> Watch
        </button>
      </div>

      {giftOpen && <LiveGiftSheet sessionId={session.id} open={giftOpen} onClose={() => setGiftOpen(false)} onSent={() => setToast('Gift sent')} />}
      {toast && <div className="pointer-events-none absolute left-1/2 top-16 z-50 -translate-x-1/2 rounded-full bg-black/70 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-md">{toast}</div>}
    </article>
  )
}

function SkeletonCard() {
  return (
    <div className="overflow-hidden rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70">
      <div className="aspect-video bg-[var(--ds-surface-elevated)] animate-pulse motion-reduce:animate-none" />
      <div className="flex gap-3 p-4"><div className="h-9 w-9 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse motion-reduce:animate-none" /><div className="flex-1 space-y-2 py-0.5"><div className="h-4 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse motion-reduce:animate-none" /><div className="h-3 w-2/5 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse motion-reduce:animate-none" /></div></div>
      <div className="mx-4 mb-4 h-8 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse motion-reduce:animate-none" />
    </div>
  )
}

function SectionHead({ icon, title, desc, action, headingId }: { icon?: ReactNode; title: string; desc?: string; action?: ReactNode; headingId?: string }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,var(--ds-border))] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]">{icon}</span>}
        <div className="min-w-0"><h2 id={headingId} className="tn-h2 text-[var(--ds-text-primary)]">{title}</h2>{desc && <p className={`mt-1 tn-body-sm ${mutedText}`}>{desc}</p>}</div>
      </div>
      {action}
    </div>
  )
}

export function LiveDiscoveryPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { requireAuth } = useRequireAuth()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<CategoryId>('all')
  const [sort, setSort] = useState<SortId>('recommended')
  const [following, setFollowing] = useState(false)
  const debouncedQ = useDebounced(search.trim(), 350)
  const categoryParam = category === 'all' ? undefined : category === 'just-chatting' ? 'just chatting' : category
  const { sessions, loading, error, refresh, loadMore, hasMore, loadingMore } = useLiveSessions({ status: 'LIVE', q: '', limit: 24 })
  const scheduled = useLiveSessions({ scheduled: true, limit: 12 })
  const [refreshing, setRefreshing] = useState(false)
  const [myLive, setMyLive] = useState<LiveSession | null>(null)

  useEffect(() => {
    if (!isAuthenticated) { setMyLive(null); setFollowing(false); return }
    let cancelled = false
    void liveApi.creatorMe().then(s => { if (!cancelled) setMyLive(s) }).catch(() => { if (!cancelled) setMyLive(null) })
    return () => { cancelled = true }
  }, [isAuthenticated])

  useEffect(() => { void refresh({ status: 'LIVE', q: debouncedQ, category: categoryParam, following, limit: 24, offset: 0 }) }, [debouncedQ, categoryParam, following, refresh])
  useEffect(() => { void scheduled.refresh({ scheduled: true, q: debouncedQ, category: categoryParam, following, limit: 12, offset: 0 }) }, [debouncedQ, categoryParam, following, scheduled.refresh])

  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') void refresh({ status: 'LIVE', q: debouncedQ, category: categoryParam, following, limit: 24, offset: 0 }) }
    const id = window.setInterval(tick, 30000)
    window.addEventListener('focus', tick)
    document.addEventListener('visibilitychange', tick)
    return () => { window.clearInterval(id); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick) }
  }, [debouncedQ, categoryParam, following, refresh])

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await Promise.all([
        refresh({ status: 'LIVE', q: debouncedQ, category: categoryParam, following, limit: 24, offset: 0 }),
        scheduled.refresh({ scheduled: true, q: debouncedQ, category: categoryParam, following, limit: 12, offset: 0 }),
      ])
      if (isAuthenticated) { try { setMyLive(await liveApi.creatorMe()) } catch { setMyLive(null) } }
    } finally { setRefreshing(false) }
  }

  const goLiveLabel = myLive && ['LIVE', 'PUBLISHING', 'PREPARING', 'INTERRUPTED', 'CREATED'].includes((myLive.status || '').toUpperCase()) ? ((myLive.status || '').toUpperCase() === 'LIVE' ? 'Manage LIVE' : 'Resume studio') : 'Go LIVE'
  const genuinelyLive = useMemo(() => sessions.filter(s => (s.status || '').toUpperCase() === 'LIVE'), [sessions])
  const activeLiveCount = genuinelyLive.length
  const totalViewers = useMemo(() => genuinelyLive.reduce((total, session) => total + (session.viewerCount ?? 0), 0), [genuinelyLive])
  const featured = useMemo(() => [...genuinelyLive].sort((a, b) => (b.viewerCount ?? 0) - (a.viewerCount ?? 0))[0] ?? null, [genuinelyLive])
  const showFeatured = !!featured && category === 'all' && !debouncedQ && !following
  const grid = useMemo(() => genuinelyLive.filter(s => !showFeatured || s.id !== featured?.id), [genuinelyLive, showFeatured, featured])
  const sortedGrid = useMemo(() => {
    const items = [...grid]
    if (sort === 'viewers') items.sort((a, b) => (b.viewerCount ?? 0) - (a.viewerCount ?? 0))
    if (sort === 'newest') items.sort((a, b) => Date.parse(b.startedAt || b.createdAt || '') - Date.parse(a.startedAt || a.createdAt || ''))
    return items
  }, [grid, sort])
  const featuredCreator = featured?.creator?.displayName || featured?.creator?.username || 'Creator'

  return (
    <div className="relative min-h-full overflow-x-hidden bg-[var(--ds-bg)] pb-[calc(7rem+env(safe-area-inset-bottom))] text-[var(--ds-text-primary)] md:pb-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--ds-accent)_14%,transparent),transparent_70%),radial-gradient(ellipse_at_top_right,rgba(232,106,146,0.1),transparent_45%),radial-gradient(ellipse_at_top_left,rgba(126,203,214,0.08),transparent_50%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[640px] opacity-[0.25] [background-image:linear-gradient(rgba(126,203,214,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(126,203,214,0.1)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
      <div className="relative mx-auto hidden max-w-7xl space-y-7 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 xl:py-10 md:block">
        <section className="relative isolate overflow-hidden rounded-[var(--ds-radius-2xl)] border border-white/10 bg-[#0e0a1a] text-white shadow-[0_28px_80px_-38px_rgba(7,17,31,0.65),inset_0_1px_0_rgba(255,255,255,0.08)]" aria-labelledby="live-heading">
          <img src={livePortal} alt="" width={1536} height={1024} fetchPriority="high" className="pointer-events-none absolute -right-28 -top-20 h-80 w-[28rem] max-w-none object-cover opacity-60 mix-blend-screen sm:right-0 sm:top-1/2 sm:h-[30rem] sm:w-[46rem] sm:-translate-y-1/2 sm:opacity-75 lg:right-[2%] lg:h-[34rem] lg:w-[54rem]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(232,106,146,0.24),transparent_60%)]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#0e0a1a_0%,rgba(7,17,31,0.96)_40%,rgba(7,17,31,0.12)_100%)]" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(0deg,rgba(7,17,31,0.88),transparent)]" />
          <div className="relative p-5 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 tn-small font-bold uppercase tracking-[0.14em] text-white/70 backdrop-blur-md"><span className={clsx('h-2 w-2 rounded-full', activeLiveCount > 0 ? 'bg-emerald-300 shadow-[0_0_12px_rgba(110,231,183,0.85)]' : 'bg-white/35')} aria-hidden="true" />Happening now</span>
              <span className="tn-small text-white/45">Real creators. Real moments.</span>
            </div>
            <div className="mt-6 max-w-2xl">
              <h1 id="live-heading" className="text-5xl font-bold leading-none tracking-[-0.05em] text-white sm:text-6xl lg:text-7xl">LIVE</h1>
              <p className="mt-4 text-xl font-semibold tracking-tight text-[#F5CFA5] sm:text-2xl">Be here for the moment.</p>
              <p className="mt-3 max-w-lg tn-body leading-relaxed text-white/55">Discover live creators, join the conversation, and start your own broadcast when inspiration hits.</p>
              <div className="mt-8 flex flex-col gap-3 min-[380px]:flex-row">
                <Button onClick={() => navigate('/live/studio')} className="h-11 w-full gap-2 rounded-full px-5 min-[380px]:w-auto"><LiveMainIcon size="sm" color="inherit" /> {goLiveLabel}</Button>
                {showFeatured && featured && <button type="button" onClick={() => navigate(`/live/${encodeURIComponent(featured.id)}`)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-white/10 px-5 tn-body-sm font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 min-[380px]:w-auto"><LivePlayIcon size={15} color="inherit" /> Watch featured</button>}
              </div>
            </div>
            <div className="mt-8 grid grid-cols-3 border-t border-white/10 pt-6 sm:mt-10 sm:pt-7">
              <div className="min-w-0 border-r border-white/10 pr-2 sm:pr-5"><p className="truncate text-base font-bold tn-nums text-white sm:text-2xl lg:text-3xl">{activeLiveCount.toLocaleString()}</p><p className="mt-1 truncate text-[0.6rem] font-medium text-white/40 sm:mt-1.5 sm:text-[0.75rem]">streams live</p></div>
              <div className="min-w-0 border-r border-white/10 px-2 sm:px-5"><p className="truncate text-base font-bold tn-nums text-[#F5CFA5] sm:text-2xl lg:text-3xl">{formatViewerCount(totalViewers)}</p><p className="mt-1 truncate text-[0.6rem] font-medium text-white/40 sm:mt-1.5 sm:text-[0.75rem]">watching now</p></div>
              <div className="min-w-0 pl-2 sm:pl-5"><p className="truncate text-base font-bold tn-nums text-emerald-300 sm:text-2xl lg:text-3xl">Live chat</p><p className="mt-1 truncate text-[0.6rem] font-medium text-white/40 sm:mt-1.5 sm:text-[0.75rem]">with creators</p></div>
            </div>
          </div>
        </section>

        <div className="flex flex-col gap-2 md:gap-3 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <SearchIcon size="md" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search streams or creators..." className="h-12 w-full rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/80 pl-11 pr-11 text-sm text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] outline-none transition placeholder:text-[var(--ds-text-muted)] hover:bg-[var(--ds-surface)] focus:border-[var(--ds-accent)] focus:ring-2 focus:ring-[var(--ds-ring)]/30" aria-label="Search live streams" />
            {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[var(--ds-text-muted)] hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Clear search"><FormXIcon size="sm" /></button>}
          </label>
          <button type="button" onClick={onRefresh} disabled={loading || refreshing || scheduled.loading} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/80 px-4 tn-body-sm font-semibold text-[var(--ds-text-secondary)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:w-auto" aria-label="Refresh live sessions"><LiveRefreshIcon size="md" className={(loading || refreshing || scheduled.loading) ? 'animate-spin' : ''} /><span className="hidden sm:inline">Refresh</span></button>
        </div>

        {isAuthenticated && myLive && ['LIVE', 'PUBLISHING', 'PREPARING', 'INTERRUPTED', 'CREATED'].includes((myLive.status || '').toUpperCase()) && <div className="rounded-[var(--ds-radius-2xl)] border border-[var(--ds-accent)]/25 bg-[var(--ds-accent-muted)]/12 p-4 md:p-3 md:p-4 lg:p-6 flex flex-col sm:flex-row sm:items-center gap-2 md:gap-3"><div className="min-w-0"><div className="font-semibold truncate">Your session: {myLive.title || 'Untitled stream'}</div><div className="tn-body-sm text-[var(--ds-accent)] mt-1">{myLive.scheduledAt ? `Scheduled ${formatScheduled(myLive.scheduledAt)}` : 'Your creator studio is ready'}</div></div><div className="sm:ml-auto flex flex-wrap gap-2"><Button variant="outline" onClick={() => navigate(`/live/${encodeURIComponent(myLive.id)}`)} className="h-10 px-4 rounded-full">Open room</Button><Button onClick={() => navigate('/live/studio')} className="h-10 px-4 rounded-full">{goLiveLabel}</Button></div></div>}

        <section aria-label="Live categories" className="space-y-4">
          <div className="flex items-center justify-between gap-3 px-1">
            <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Find your vibe</h2>
            <button type="button" aria-pressed={following} onClick={() => { if (!isAuthenticated) requireAuth({ action: 'view followed creators' }); else setFollowing(value => !value) }} className={clsx('inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 tn-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', following ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)] text-white' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]')}>{following ? 'Following only' : 'All creators'}</button>
          </div>
          <div className="flex snap-x gap-2.5 overflow-x-auto pb-2 px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CATEGORIES.map(c => {
              const Icon = c.icon
              const active = category === c.id
              return <button key={c.id} type="button" aria-pressed={active} onClick={() => setCategory(c.id)} className={clsx(
                'group inline-flex min-h-10 snap-start items-center gap-2 whitespace-nowrap rounded-full border px-4 tn-body-sm font-semibold transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] motion-reduce:transition-none',
                active ? 'border-[color-mix(in_srgb,var(--ds-accent)_30%,var(--ds-border))] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/65 text-[var(--ds-text-secondary)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]',
              )}><Icon size="md" color={active ? 'accent' : 'secondary'} /><span>{c.label}</span></button>
            })}
          </div>
        </section>

        {(error || scheduled.error) && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--ds-radius-2xl)] border border-[var(--ds-error)]/30 bg-[rgba(var(--ds-accent-rgb),0.12)] px-4 py-3.5 tn-body-sm text-[var(--ds-error)]"><span className="inline-flex items-center gap-2"><LiveAlertIcon size="md" color="error" />{error || scheduled.error}</span><button type="button" onClick={onRefresh} className="font-semibold hover:text-[var(--ds-error)]">Retry</button></div>}

        {scheduled.sessions.length > 0 && <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-7 lg:p-8', panel3d)} aria-labelledby="scheduled-heading"><SectionHead headingId="scheduled-heading" icon={<LiveScheduleIcon size="lg" color="accent" />} title="Scheduled LIVE" desc="Upcoming sessions from creators you can access" action={<span className="rounded-full bg-[var(--ds-surface-elevated)] px-3 py-1.5 tn-caption font-semibold text-[var(--ds-text-muted)]">{scheduled.sessions.length} upcoming</span>} /><div className="mt-6 grid grid-cols-1 gap-2 md:gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{scheduled.sessions.map(s => <StreamCard key={s.id} session={s} scheduled />)}</div></section>}

        {loading && sessions.length === 0 && !error && <div className="space-y-6" aria-busy="true"><span className="sr-only">Loading live streams</span><div className="h-[340px] animate-pulse rounded-[var(--ds-radius-2xl)] bg-[var(--ds-surface-elevated)] motion-reduce:animate-none" /><div className="grid grid-cols-1 gap-2 md:gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)}</div></div>}

        {!loading && !error && genuinelyLive.length === 0 && <div className={clsx('relative overflow-hidden rounded-[var(--ds-radius-2xl)] p-3 md:p-4 lg:p-6 text-center sm:p-10', panel3d)}><img src={livePortal} alt="" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 object-cover opacity-15 mix-blend-screen" loading="lazy" /><div className="relative mx-auto max-w-lg"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[var(--ds-radius-xl)] border border-[color-mix(in_srgb,var(--ds-accent)_20%,var(--ds-border))] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-2)]"><LiveMainIcon size="2xl" color="inherit" /></div><h2 className="mt-5 tn-h2 text-[var(--ds-text-primary)]">{debouncedQ ? 'No LIVE matches your search' : following ? 'Followed creators are not live yet' : category !== 'all' ? 'No LIVE in this category yet' : 'The next moment starts with you'}</h2><p className={`mt-2 tn-body ${mutedText}`}>{debouncedQ ? 'Try a different creator or stream title, or clear the search to see everyone who is live.' : following ? 'Turn off Following only to discover more creators, or check the scheduled streams above.' : category !== 'all' ? 'Try another category or return to For You to see everything that is live now.' : 'No one is live right now. Start a broadcast and give your community something to gather around.'}</p><div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">{(debouncedQ || category !== 'all' || following) && <Button variant="outline" onClick={() => { setSearch(''); setCategory('all'); setFollowing(false) }} className="h-11 rounded-full px-5"><FormXIcon size="md" /> Clear filters</Button>}<Button onClick={() => navigate('/live/studio')} className="h-11 rounded-full px-5"><LiveMainIcon size="md" color="inherit" /> {goLiveLabel}</Button><Button variant="outline" onClick={onRefresh} className="h-11 rounded-full px-5"><LiveRefreshIcon size="md" /> Refresh</Button></div></div></div>}

        {genuinelyLive.length > 0 && <>
          {showFeatured && featured && <section className="group relative isolate overflow-hidden rounded-[var(--ds-radius-2xl)] border border-white/10 bg-[#0e0a1a] text-white shadow-[0_28px_80px_-38px_rgba(7,17,31,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] min-h-[360px] sm:min-h-[420px]" aria-labelledby="featured-heading">
          <img src={livePortal} alt="" width={1536} height={1024} className="pointer-events-none absolute -right-24 -top-20 h-80 w-[28rem] max-w-none object-cover opacity-55 mix-blend-screen sm:right-0 sm:top-1/2 sm:h-[30rem] sm:w-[46rem] sm:-translate-y-1/2 sm:opacity-70 lg:right-[4%] lg:h-[34rem] lg:w-[54rem]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(232,106,146,0.24),transparent_60%)]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#0e0a1a_0%,rgba(7,17,31,0.96)_40%,rgba(7,17,31,0.12)_100%)]" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-[linear-gradient(0deg,rgba(7,17,31,0.88),transparent)]" />
          <div className="relative p-5 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 tn-small font-bold uppercase tracking-[0.12em] text-white/70 backdrop-blur-md"><LiveFlameIcon size="sm" color="inherit" /> Featured LIVE</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 tn-small font-semibold text-white/85 backdrop-blur-md"><LiveUsersIcon size="sm" color="inherit" /> {formatViewerCount(featured.viewerCount ?? 0)}</span>
            </div>
            <div className="max-w-2xl">
              <h2 id="featured-heading" className="line-clamp-3 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">{liveSessionTitle(featured)}</h2>
              {featured.description && <p className="mt-3 line-clamp-2 max-w-xl tn-body leading-relaxed text-white/55">{featured.description}</p>}
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Avatar name={featuredCreator} src={featured.creator?.avatarUrl} size={40} />
                <div className="min-w-0">
                  <p className="tn-body font-semibold text-white">@{featured.creator?.username || featuredCreator}</p>
                  {featured.creator?.isVerified && <p className="tn-small text-emerald-300">Verified creator</p>}
                </div>
                <div className="ml-auto flex flex-wrap gap-2">
                  <Button onClick={() => navigate(`/live/${encodeURIComponent(featured.id)}`)} className="h-11 rounded-full px-5 gap-2"><LivePlayIcon size="sm" fill="currentColor" /> Watch LIVE</Button>
                  <div className="flex shrink-0"><LiveSocialActions session={featured} compact /></div>
                </div>
              </div>
            </div>
          </div>
        </section>}
          <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6', panel3d)} aria-labelledby="explore-live-heading">
            <SectionHead
              headingId="explore-live-heading"
              icon={<LiveSignalIcon size="lg" color="accent" />}
              title={following ? 'LIVE from creators you follow' : debouncedQ ? 'Search results' : category === 'all' ? 'Explore LIVE' : `${CATEGORIES.find(c => c.id === category)?.label || 'Category'} LIVE`}
              desc={debouncedQ ? `Matching "${debouncedQ}"` : `${sortedGrid.length + (showFeatured ? 1 : 0)} of ${activeLiveCount} loaded streams`}
              action={
                <div className="flex max-w-full gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Sort live streams">
                  {SORTS.map(option => {
                    const Icon = option.icon
                    const active = sort === option.id
                    return <button key={option.id} type="button" onClick={() => setSort(option.id)} aria-pressed={active} className={clsx(
                      'inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 tn-caption font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                      active ? 'border-[color-mix(in_srgb,var(--ds-accent)_28%,var(--ds-border))] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/60 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]',
                    )}><Icon size="sm" color={active ? 'accent' : 'muted'} /> {option.label}</button>
                  })}
                </div>
              }
            />
            <div className="grid grid-cols-1 gap-2 md:gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{sortedGrid.map(s => <StreamCard key={s.id} session={s} />)}</div>
            {hasMore && <div className="mt-6 flex justify-center"><Button variant="outline" onClick={() => void loadMore()} disabled={loadingMore} className="h-11 rounded-full px-6"><LiveRefreshIcon size="md" className={loadingMore ? 'animate-spin' : ''} /> {loadingMore ? 'Loading more...' : 'Load more LIVE'}</Button></div>}
          </section>
        </>}
      </div>

      {/* Mobile: fullscreen vertical LIVE feed — scroll snaps to each stream */}
      <div className="fixed inset-0 z-30 flex flex-col bg-[#05070d] md:hidden">
        <div className="flex items-center justify-between px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h1 className="flex items-center gap-2 text-base font-extrabold text-white">
            <span className="relative flex h-2.5 w-2.5"><span className="absolute h-full w-full animate-ping rounded-full bg-[var(--ds-error)] opacity-70" /><span className="relative h-2.5 w-2.5 rounded-full bg-[var(--ds-error)]" /></span>
            LIVE
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white/50">{genuinelyLive.length} live</span>
            <button
              type="button"
              onClick={() => navigate('/live/start')}
              className="rounded-full bg-[var(--ds-error)] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_6px_16px_rgba(244,63,94,0.4)] active:scale-95 transition-transform"
            >
              {goLiveLabel === 'Manage LIVE' ? 'Studio' : '+ LIVE'}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 pb-2">
          <label className="relative min-w-0 flex-1">
            <SearchIcon size="sm" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search streams or creators"
              className="h-10 w-full rounded-full border border-white/10 bg-white/5 pl-10 pr-9 text-[13px] font-medium text-white placeholder-white/35 outline-none backdrop-blur-md transition focus:border-white/25 focus:bg-white/10"
              aria-label="Search live streams"
            />
            {search && <button type="button" onClick={() => setSearch('')} className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-white/50 hover:text-white" aria-label="Clear search"><FormXIcon size="sm" /></button>}
          </label>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading || refreshing}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 backdrop-blur-md transition active:scale-95 disabled:opacity-50"
            aria-label="Refresh live streams"
          >
            <LiveRefreshIcon size="md" className={(loading || refreshing) ? 'animate-spin' : ''} />
          </button>
        </div>
        <div className="flex snap-x gap-2 overflow-x-auto px-4 pb-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORIES.slice(0, 8).map(c => {
            const Icon = c.icon
            const active = category === c.id
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(c.id)}
                className={clsx(
                  'inline-flex min-h-9 shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold backdrop-blur-md transition active:scale-95',
                  active
                    ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)] text-white shadow-[0_6px_16px_rgba(var(--ds-accent-rgb),0.4)]'
                    : 'border-white/10 bg-white/5 text-white/60 hover:text-white',
                )}
              >
                <Icon size="sm" color={active ? 'inherit' : 'inherit'} />
                {c.label}
              </button>
            )
          })}
        </div>
        {genuinelyLive.length > 0 ? (
          <div className="flex-1 snap-y snap-mandatory overflow-y-auto pb-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px))] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {genuinelyLive.map(s => (
              <div key={s.id} className="flex h-full snap-start items-center justify-center">
                <LiveFeedCard session={s} />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-white/60"><LiveMainIcon size="xl" color="inherit" /></div>
            <p className="text-base font-bold text-white">{debouncedQ || category !== 'all' || following ? 'No live streams match' : 'No one is live right now'}</p>
            <p className="mt-1.5 text-sm text-white/50">{debouncedQ || category !== 'all' || following ? 'Try clearing filters or check back soon.' : 'Be the first to go LIVE.'}</p>
            {(debouncedQ || category !== 'all' || following) && (
              <button type="button" onClick={() => { setSearch(''); setCategory('all'); setFollowing(false) }} className="mt-4 rounded-full border border-white/15 bg-white/10 px-5 py-2 text-xs font-bold text-white/80">Clear filters</button>
            )}
            <button type="button" onClick={() => navigate('/live/start')} className="mt-3 rounded-full bg-[var(--ds-error)] px-6 py-2.5 text-sm font-bold text-white">Go LIVE</button>
          </div>
        )}
      </div>
    </div>
  )
}
