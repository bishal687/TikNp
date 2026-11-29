import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { Avatar, Button, Dialog, EmptyState } from '../components/ui'
import {
  PlayIcon, PauseIcon, VolumeIcon, MuteIcon, FormFullscreenIcon, FormMinimizeIcon,
  LikeIcon, CommentIcon, FormBookmarkIcon, ShareIcon, MoreIcon, ChevronDownIcon,
  ChevronUpIcon, VerifiedIcon, FormClockIcon, FormSendIcon, FormCopyIcon,
  FormCheckIcon, FormFlagIcon, LoadingIcon, FormWarningIcon,
} from '../components/icons'
import { api } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useRequireAuth } from '../hooks/useRequireAuth'

type Creator = { id: string; username: string; displayName: string | null; avatarUrl: string | null; isVerified: boolean }
type Video = { id: string; caption: string | null; hashtags: string[]; thumbnail: string | null; videoUrl: string | null; duration: string | null; viewsCount: number; likesCount: number; commentsCount: number; savesCount: number; sharesCount: number; publishedAt: string | null; creator: Creator; media: Array<{ id: string; type: string; url: string | null; thumbnailUrl: string | null; width: number | null; height: number | null; duration: string | null; position: number }> }
type CommentDto = { id: string; content: string | null; createdAt: string | null; updatedAt: string | null; isDeleted: boolean; user: { id: string; username: string; displayName: string | null; avatarUrl: string | null; isVerified: boolean }; replies: CommentDto[]; likeCount: number; isLiked: boolean }

const speeds = [0.5, 1, 1.5, 2]
const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]'
export const videos: any[] = []

function formatTime(t: number) { if (!isFinite(t) || t < 0) return '0:00'; const m = Math.floor(t / 60); const s = Math.floor(t % 60); return `${m}:${s.toString().padStart(2, '0')}` }
function formatDate(value: string | null) { if (!value) return ''; const d = new Date(value); if (Number.isNaN(d.getTime())) return value; return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }
function SkeletonBlock({ className }: { className?: string }) { return <div className={clsx('animate-pulse rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface-elevated)]', className)} aria-hidden="true" /> }

export default function VideoDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { requireAuth } = useRequireAuth()
  const containerRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [pageLoading, setPageLoading] = useState(true)
  const [playerLoading, setPlayerLoading] = useState(true)
  const [playerError, setPlayerError] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const [volume, setVolume] = useState(0.8)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [liked, setLiked] = useState(false)
  const [saved, setSaved] = useState(false)
  const [followed, setFollowed] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  const [saveCount, setSaveCount] = useState(0)
  const [shareCount, setShareCount] = useState(0)
  const [commentText, setCommentText] = useState('')
  const [commentError, setCommentError] = useState('')
  const [comments, setComments] = useState<CommentDto[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [apiError, setApiError] = useState<string | null>(null)
  const [video, setVideo] = useState<Video | null>(null)

  const loadComments = useCallback(async () => {
    if (!id) return
    try {
      const res = await api.get<any>(`/posts/${id}/comments?limit=20`)
      if (res.data?.items) setComments(res.data.items.map((c: any) => ({ id: c.id, content: c.content, createdAt: c.createdAt, updatedAt: c.updatedAt, isDeleted: c.isDeleted, user: c.user, replies: c.replies || [], likeCount: c.likeCount || 0, isLiked: c.isLiked || false })))
    } catch (err: any) { console.error('Failed to load comments:', err.message) }
  }, [id])

  const loadPost = useCallback(async () => {
    if (!id) return
    setPageLoading(true); setApiError(null)
    try {
      const res = await api.get<any>(`/posts/${id}`)
      if (res.data?.post) {
        const p = res.data.post
        setVideo({ id: p.id, caption: p.caption, hashtags: p.hashtags || [], thumbnail: p.media?.[0]?.thumbnailUrl ?? p.media?.[0]?.url ?? null, videoUrl: p.media?.[0]?.url ?? null, duration: p.media?.[0]?.duration ?? null, viewsCount: p.viewsCount, likesCount: p.likesCount, commentsCount: p.commentsCount, savesCount: p.likesCount, sharesCount: p.commentsCount, publishedAt: p.publishedAt, creator: { id: p.creator.id, username: p.creator.username, displayName: p.creator.displayName, avatarUrl: p.creator.avatarUrl, isVerified: p.creator.isVerified }, media: p.media || [] })
        setLikeCount(p.likesCount); setSaveCount(0); setShareCount(0); setLiked(p.isLiked); setSaved(false); setFollowed(p.isFollowing)
        await loadComments()
      } else setApiError(res.message || 'Post not found')
    } catch (err: any) { if (!(err?.statusCode === 401 || err?.status === 401)) setApiError(err.message || 'Failed to load post') }
    finally { setPageLoading(false) }
  }, [id, loadComments])

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!requireAuth({ action: 'comment on this video' })) return
    const trimmed = commentText.trim()
    if (!trimmed) { setCommentError('Comment cannot be empty.'); return }
    if (trimmed.length > 500) { setCommentError('Comment is too long (max 500 characters).'); return }
    setCommentError('')
    try {
      const res = await api.post<any>(`/posts/${id}/comments`, { content: trimmed })
      if (res.data) { setComments(prev => [{ id: res.data.id, content: res.data.content, createdAt: res.data.createdAt, updatedAt: res.data.updatedAt, isDeleted: false, user: res.data.user, replies: [], likeCount: 0, isLiked: false }, ...prev]); setCommentText('') }
    } catch (err: any) { if (!(err?.statusCode === 401 || err?.status === 401)) setCommentError(err.message || 'Failed to post comment') }
  }

  const toggleLike = async () => {
    if (!requireAuth({ action: 'like this video' })) return
    const prevLiked = liked; const prevCount = likeCount
    setLiked(!prevLiked); setLikeCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1)
    try { await api.post(`/posts/${id}/like`) } catch { setLiked(prevLiked); setLikeCount(prevCount) }
  }
  const toggleSave = async () => {
    if (!requireAuth({ action: 'save this video' })) return
    try { const res = await api.post<any>(`/posts/${id}/save`); if (res.data?.data) { setSaved(res.data.data.saved); setSaveCount(res.data.data.saveCount) } } catch (err: any) { if (!(err?.statusCode === 401 || err?.status === 401)) setApiError(err.message || 'Save action failed') }
  }
  const toggleFollow = async () => {
    if (!requireAuth({ action: 'follow this creator' }) || !video) return
    const prev = followed; setFollowed(!prev)
    try { if (prev) await api.delete<any>(`/users/${video.creator.id}/follow`); else await api.post<any>(`/users/${video.creator.id}/follow`, { userId: video.creator.id }) }
    catch (err: any) { setFollowed(prev); if (!(err?.statusCode === 401 || err?.status === 401)) setApiError(err.message || 'Follow action failed') }
  }
  const recordView = async () => { if (!video) return; try { await api.post<any>(`/posts/${id}/view`, { watchDurationSeconds: Math.floor(currentTime), completionPercentage: duration > 0 ? Math.round((currentTime / duration) * 100) : null }) } catch { } }
  const handleShare = async () => {
    if (!requireAuth({ action: 'share this video' })) return
    try { await api.post<any>(`/posts/${id}/share`) } catch { }
    const url = `${window.location.origin}/watch/${id}`
    if (navigator.share) { try { await navigator.share({ title: video?.caption ?? '', text: video?.caption ?? '', url }); return } catch { } }
    setShareOpen(true)
  }
  const copyLink = async () => { try { await navigator.clipboard.writeText(`${window.location.origin}/watch/${id}`); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { setCopied(false) } }
  const reportPost = async () => { if (!requireAuth({ action: 'report this video' })) return; try { await api.post<any>(`/posts/${id}/report`, { reason: 'inappropriate_content' }); setReportOpen(false); setApiError('Post reported'); setTimeout(() => setApiError(null), 2500) } catch (err: any) { if (!(err?.statusCode === 401 || err?.status === 401)) setApiError(err.message || 'Report failed') } }

  useEffect(() => { void loadPost() }, [loadPost])
  useEffect(() => {
    setLiked(false); setSaved(false); setFollowed(false); setExpanded(false); setCommentText(''); setCommentError(''); setComments([]); setMenuOpen(false); setShareOpen(false); setReportOpen(false); setCopied(false); setCurrentTime(0); setDuration(0); setPlaying(false); setPlayerLoading(true); setPlayerError(false)
    const v = videoRef.current; if (v) { v.pause(); v.currentTime = 0; v.muted = true; setMuted(true); v.playbackRate = 1; setSpeed(1) }
  }, [video?.id])
  useEffect(() => {
    const v = videoRef.current; if (!v) return
    const onLoadedMetadata = () => { setDuration(v.duration); setPlayerLoading(false); setPlayerError(false) }
    const onTimeUpdate = () => setCurrentTime(v.currentTime)
    const onPlay = () => setPlaying(true); const onPause = () => setPlaying(false)
    const onWaiting = () => setPlayerLoading(true); const onCanPlay = () => setPlayerLoading(false)
    const onError = () => { setPlayerError(true); setPlayerLoading(false) }
    const onVolumeChange = () => { setMuted(v.muted); setVolume(v.volume) }
    const onEnded = () => { void recordView() }
    v.addEventListener('loadedmetadata', onLoadedMetadata); v.addEventListener('timeupdate', onTimeUpdate); v.addEventListener('play', onPlay); v.addEventListener('pause', onPause); v.addEventListener('waiting', onWaiting); v.addEventListener('canplay', onCanPlay); v.addEventListener('error', onError); v.addEventListener('volumechange', onVolumeChange); v.addEventListener('ended', onEnded)
    return () => { v.removeEventListener('loadedmetadata', onLoadedMetadata); v.removeEventListener('timeupdate', onTimeUpdate); v.removeEventListener('play', onPlay); v.removeEventListener('pause', onPause); v.removeEventListener('waiting', onWaiting); v.removeEventListener('canplay', onCanPlay); v.removeEventListener('error', onError); v.removeEventListener('volumechange', onVolumeChange); v.removeEventListener('ended', onEnded) }
  }, [video?.id, currentTime, duration])
  useEffect(() => { const onFs = () => setIsFullscreen(!!document.fullscreenElement); document.addEventListener('fullscreenchange', onFs); return () => document.removeEventListener('fullscreenchange', onFs) }, [])

  const togglePlay = () => { const v = videoRef.current; if (!v) return; if (v.paused) v.play().catch(() => setPlayerError(true)); else v.pause() }
  const toggleMute = () => { const v = videoRef.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted) }
  const handleVolume = (val: number) => { const v = videoRef.current; if (!v) return; v.volume = val; v.muted = val === 0; setVolume(val); setMuted(val === 0) }
  const handleSeek = (val: number) => { const v = videoRef.current; if (!v) return; v.currentTime = val; setCurrentTime(val) }
  const changeSpeed = (s: number) => { const v = videoRef.current; if (v) v.playbackRate = s; setSpeed(s) }
  const toggleFullscreen = () => { const el = containerRef.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else el.requestFullscreen?.().catch(() => {}) }

  if (pageLoading) return (<div className="min-h-dvh bg-[var(--ds-bg)] px-3 md:px-6 py-4 md:py-6"><div className="mobile-page max-w-5xl mx-auto space-y-3 md:space-y-4"><SkeletonBlock className="aspect-video w-full rounded-xl md:rounded-[var(--ds-radius-2xl)]" /><div className={clsx('rounded-lg md:rounded-[var(--ds-radius-2xl)] p-3 md:p-5 space-y-2 md:space-y-3', panel3d)}><SkeletonBlock className="h-6 md:h-7 w-2/3" /><SkeletonBlock className="h-3 md:h-4 w-1/2" /><SkeletonBlock className="h-14 md:h-16 w-full" /></div></div></div>)
  if (!video) return (<div className="min-h-dvh bg-[var(--ds-bg)] flex items-center justify-center px-3 md:px-6"><div className={clsx('max-w-lg w-full rounded-lg md:rounded-[var(--ds-radius-2xl)] p-4 md:p-3 md:p-4 lg:p-6', panel3d)}><EmptyState title="Video not found" desc={apiError || 'This video may have been removed or is unavailable.'} action={<Button onClick={() => navigate('/explore')}>Explore videos</Button>} /></div></div>)

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]" style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0"><div className="absolute -top-24 left-1/2 h-72 w-[min(72rem,120vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_10%,transparent),transparent_70%)] blur-2xl" /></div>
      <main className="relative z-10 mobile-page max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-5">
        <div className="grid gap-3 md:gap-4 lg:gap-2 md:gap-3 lg:gap-2 md:gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
          <div className="space-y-3 md:space-y-4 lg:space-y-5 min-w-0">
            <section ref={containerRef} className={clsx('relative overflow-hidden rounded-lg md:rounded-lg md:rounded-2xl bg-[var(--ds-media-bg)] aspect-video max-md:aspect-[9/16] max-md:max-h-[75dvh] group w-full', panel3d)} onMouseMove={() => setShowControls(true)} onMouseLeave={() => { if (playing) setShowControls(false) }} onClick={() => { if (menuOpen) setMenuOpen(false) }} aria-label="Video player">
              {playerError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--ds-media-bg)]">{video.thumbnail && <img src={video.thumbnail} alt="" className="absolute inset-0 w-full h-full object-cover opacity-30" />}<div className="relative z-10 flex flex-col items-center gap-2 md:gap-3 text-center px-4 md:px-6"><div className="flex h-12 md:h-14 w-12 md:w-14 items-center justify-center rounded-lg md:rounded-[var(--ds-radius-xl)] bg-[var(--ds-error-muted)] text-[var(--ds-error)] border border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)] shadow-[var(--ds-elevation-2)]"><FormWarningIcon size="lg" color="error" /></div><p className="text-xs md:text-sm text-[var(--ds-on-media-secondary)] max-w-sm">This video could not be loaded.</p><Button onClick={() => { setPlayerError(false); setPlayerLoading(true); videoRef.current?.load() }} className="h-10 md:h-11">Retry</Button></div></div>
              ) : (
                <>
                  <video ref={videoRef} src={video.videoUrl ?? ''} poster={video.thumbnail ?? ''} className="w-full h-full object-contain bg-[var(--ds-media-bg)]" muted={muted} playsInline onClick={togglePlay} />
                  {playerLoading && <div className="absolute inset-0 flex items-center justify-center bg-[color-mix(in_srgb,var(--ds-bg)_45%,transparent)] backdrop-blur-[1px]"><LoadingIcon size="3xl" className="animate-spin text-[var(--ds-accent)]" /></div>}
                  {!playing && !playerLoading && <button onClick={togglePlay} className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]" aria-label="Play"><span className="w-20 h-20 rounded-full bg-[color-mix(in_srgb,var(--ds-bg)_28%,transparent)] backdrop-blur-md border border-[var(--ds-border-hover)] flex items-center justify-center hover:bg-[color-mix(in_srgb,var(--ds-bg)_40%,transparent)] transition-all shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)]"><PlayIcon size="3xl" className="text-[var(--ds-on-media)] ml-1" /></span></button>}
                </>
              )}
              {!playerError && (
                <div className={clsx('absolute bottom-0 left-0 right-0 p-3 sm:p-4 bg-gradient-to-t from-[color-mix(in_srgb,var(--ds-bg)_88%,transparent)] via-[color-mix(in_srgb,var(--ds-bg)_40%,transparent)] to-transparent transition-opacity duration-[var(--ds-motion-base)]', showControls || !playing ? 'opacity-100' : 'opacity-0')}>
                  <div className="flex items-center gap-2 mb-2"><input type="range" min={0} max={duration || 0} step={0.1} value={currentTime} onChange={e => handleSeek(Number(e.target.value))} className="flex-1 h-1.5 accent-[var(--ds-accent)] cursor-pointer" aria-label="Seek" /></div>
                  <div className="flex items-center justify-between gap-3 tn-small text-[var(--ds-on-media)]">
                    <div className="flex items-center gap-2 sm:gap-3 flex-wrap min-w-0">
                      <button onClick={togglePlay} className="grid h-9 w-9 place-items-center rounded-[var(--ds-radius-md)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_30%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={playing ? 'Pause' : 'Play'}>{playing ? <PauseIcon size="base" /> : <PlayIcon size="base" />}</button>
                      <button onClick={toggleMute} className="grid h-9 w-9 place-items-center rounded-[var(--ds-radius-md)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_30%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={muted ? 'Unmute' : 'Mute'}>{muted || volume === 0 ? <MuteIcon size="base" /> : <VolumeIcon size="base" />}</button>
                      <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} onChange={e => handleVolume(Number(e.target.value))} className="w-20 h-1.5 accent-[var(--ds-accent)] cursor-pointer hidden sm:block" aria-label="Volume" />
                      <span className="tabular-nums text-[var(--ds-on-media-secondary)]">{formatTime(currentTime)} / {formatTime(duration)}</span>
                      <select value={speed} onChange={e => changeSpeed(Number(e.target.value))} className="bg-[color-mix(in_srgb,var(--ds-bg)_45%,transparent)] border border-[var(--ds-border)] rounded-[var(--ds-radius-md)] px-2 py-1 tn-caption text-[var(--ds-on-media)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-ring)]" aria-label="Playback speed">{speeds.map(s => <option key={s} value={s}>{s}x</option>)}</select>
                    </div>
                    <button onClick={toggleFullscreen} className="grid h-9 w-9 place-items-center rounded-[var(--ds-radius-md)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_30%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>{isFullscreen ? <FormMinimizeIcon size="base" /> : <FormFullscreenIcon size="base" />}</button>
                  </div>
                </div>
              )}
            </section>

            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6', panel3d)}>
              <h1 className="text-lg md:text-xl lg:text-2xl font-semibold sm:text-2xl font-bold leading-snug text-[var(--ds-text-primary)] break-words">{video.caption || 'Untitled video'}</h1>
              {video.hashtags.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{video.hashtags.map(h => <span key={h} className="tn-body-sm font-bold" style={{color:'#FF8FAB'}}>#{h}</span>)}</div>}
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 tn-small text-[var(--ds-text-muted)]"><span>{video.viewsCount.toLocaleString()} views</span>{video.publishedAt && <><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1"><FormClockIcon size="sm" aria-hidden="true" /> {formatDate(video.publishedAt)}</span></>}</div>
              <div className="mt-5 flex flex-col gap-2 md:gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button type="button" className="flex items-center gap-3 min-w-0 text-left rounded-[var(--ds-radius-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" onClick={() => navigate(`/profile/${video.creator.id}`)}>
                  <Avatar src={video.creator.avatarUrl ?? undefined} size={48} alt={video.creator.displayName ?? video.creator.username} />
                  <div className="min-w-0"><div className="flex items-center gap-1.5"><span className="font-semibold truncate text-[var(--ds-text-primary)]">{video.creator.displayName ?? video.creator.username}</span>{video.creator.isVerified && <VerifiedIcon size="sm" color="secondary" />}</div><p className="tn-small text-[var(--ds-text-muted)] truncate">@{video.creator.username}</p></div>
                </button>
                <div className="flex items-center gap-2">
                  <Button variant={followed ? 'secondary' : 'primary'} onClick={() => void toggleFollow()} className="min-w-[110px]">{followed ? 'Following' : 'Follow'}</Button>
                  <div className="relative">
                    <button onClick={e => { e.stopPropagation(); setMenuOpen(prev => !prev) }} className="grid h-11 w-11 place-items-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] shadow-[var(--ds-elevation-1)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="More options" aria-expanded={menuOpen}><MoreIcon size="base" /></button>
                    {menuOpen && <div className="absolute right-0 top-12 w-52 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] p-1.5 z-30" onClick={e => e.stopPropagation()}><button onClick={() => { void toggleSave(); setMenuOpen(false) }} className="w-full flex items-center gap-2 text-left px-3 py-2.5 tn-body-sm text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface-elevated)] rounded-[var(--ds-radius-lg)]"><FormBookmarkIcon size="sm" /> {saved ? 'Unsave' : 'Save'}</button><button onClick={() => { setMenuOpen(false); void copyLink() }} className="w-full flex items-center gap-2 text-left px-3 py-2.5 tn-body-sm text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface-elevated)] rounded-[var(--ds-radius-lg)]"><FormCopyIcon size="sm" /> Copy link</button><button onClick={() => { setMenuOpen(false); setReportOpen(true) }} className="w-full flex items-center gap-2 text-left px-3 py-2.5 tn-body-sm text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)] rounded-[var(--ds-radius-lg)]"><FormFlagIcon size="sm" /> Report</button></div>}
                  </div>
                </div>
              </div>
              {video.caption && <div className="mt-4">{expanded && <p className="tn-body-sm text-[var(--ds-text-secondary)] leading-relaxed whitespace-pre-wrap">{video.caption}</p>}<button onClick={() => setExpanded(prev => !prev)} className="tn-small text-[var(--ds-text-muted)] mt-2 inline-flex items-center gap-1 hover:text-[var(--ds-text-primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] rounded-[var(--ds-radius-sm)]">{expanded ? 'Show less' : 'Show more'} {expanded ? <ChevronUpIcon size="sm" /> : <ChevronDownIcon size="sm" />}</button></div>}
            </section>

            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-3 sm:p-4 flex flex-wrap items-center gap-2', panel3d)} aria-label="Engagement actions">
              {[{ key: 'like', active: liked, count: likeCount, label: liked ? 'Unlike' : 'Like', onClick: () => void toggleLike(), icon: <LikeIcon size="base" color="inherit" className={liked ? 'fill-[#F23868] text-[#F23868]' : 'text-[#FF8FAB]'} /> }, { key: 'comment', active: false, count: video.commentsCount, label: 'Comments', onClick: () => navigate(`/post/${id}`), icon: <CommentIcon size="base" color="inherit" className="text-[#25F4EE]" /> }, { key: 'save', active: saved, count: saveCount, label: saved ? 'Unsave' : 'Save', onClick: () => void toggleSave(), icon: <FormBookmarkIcon size="base" color="inherit" className={saved ? 'fill-[#FFD97A] text-[#FFD97A]' : 'text-[#B388FF]'} /> }, { key: 'share', active: false, count: shareCount, label: 'Share', onClick: () => void handleShare(), icon: <ShareIcon size="base" color="inherit" className="text-[#FF5C9E]" /> }].map(action => (
                <button key={action.key} onClick={action.onClick} className={clsx('inline-flex items-center gap-2 px-4 py-2.5 rounded-full tn-body-sm font-medium border transition-all duration-[var(--ds-motion-base)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] active:scale-[0.98]', action.active ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_22%,transparent)] shadow-[var(--ds-elevation-1)]' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border-[var(--ds-border)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-1)]')} aria-label={action.label}>{action.icon}<span className="tabular-nums">{action.count.toLocaleString()}</span></button>
              ))}
              {copied && <span className="tn-small text-[var(--ds-success)] flex items-center gap-1 ml-1 font-medium"><FormCheckIcon size="sm" /> Link copied</span>}
              {apiError && <span className="tn-small text-[var(--ds-text-muted)] ml-auto">{apiError}</span>}
            </section>

            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6', panel3d)} aria-label="Comments">
              <div className="flex items-center justify-between gap-3 mb-4"><h2 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)]">Comments <span className="text-[var(--ds-text-muted)] font-normal">({comments.length})</span></h2><button type="button" onClick={() => navigate(`/post/${id}`)} className="tn-body-sm text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] rounded-[var(--ds-radius-sm)]">View all</button></div>
              <form onSubmit={submitComment} className="flex gap-3 mb-5"><Avatar src={undefined} size={36} alt="You" /><div className="flex-1 min-w-0"><div className="flex gap-2"><input value={commentText} onChange={e => { setCommentText(e.target.value); if (commentError) setCommentError('') }} placeholder={isAuthenticated ? 'Add a comment...' : 'Log in to comment'} maxLength={500} className="w-full rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-input)] px-4 py-2.5 tn-body-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] shadow-[inset_0_1px_0_var(--ds-highlight-subtle)] focus:outline-none focus:border-[var(--ds-border-accent)] focus:ring-2 focus:ring-[var(--ds-ring)]" /><Button type="submit" disabled={!commentText.trim()} className="px-4" aria-label="Send comment"><FormSendIcon size="sm" /></Button></div><div className="mt-1.5 flex items-center justify-between gap-3">{commentError ? <p className="tn-caption text-[var(--ds-error)]">{commentError}</p> : <span />}<span className="tn-caption text-[var(--ds-text-muted)]">{commentText.length}/500</span></div></div></form>
              <div className="space-y-4">
                {comments.map(c => (<article key={c.id} className="flex gap-3"><Avatar src={c.user.avatarUrl ?? undefined} size={36} alt={c.user.displayName ?? c.user.username} /><div className="flex-1 min-w-0 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/45 px-4 py-3"><div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">@{c.user.username}</span>{c.user.isVerified && <VerifiedIcon size="sm" color="secondary" />}<span className="tn-caption text-[var(--ds-text-muted)]">{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ''}</span></div><p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 break-words whitespace-pre-wrap">{c.content}</p></div></article>))}
                {comments.length === 0 && <p className="tn-body-sm text-[var(--ds-text-muted)] text-center py-6 rounded-[var(--ds-radius-xl)] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/35">No comments yet. Be the first to comment.</p>}
              </div>
            </section>
          </div>
          <aside className="hidden xl:block space-y-4"><div className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sticky top-6', panel3d)}><h3 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)] mb-2">Up next</h3><p className="tn-body-sm text-[var(--ds-text-muted)]">Related videos are not connected on this page yet.</p></div></aside>
        </div>
      </main>
      <Dialog open={shareOpen} onClose={() => setShareOpen(false)} title="Share"><div className="space-y-3"><p className="tn-body-sm text-[var(--ds-text-muted)]">Share this video with others.</p><div className="flex gap-2"><input readOnly value={`${typeof window !== 'undefined' ? window.location.origin : ''}/watch/${id}`} className="flex-1 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-input)] px-3 py-2.5 tn-small text-[var(--ds-text-secondary)]" /><Button onClick={() => void copyLink()} variant="secondary" className="px-3" aria-label="Copy link">{copied ? <FormCheckIcon size="sm" /> : <FormCopyIcon size="sm" />}</Button></div>{copied && <p className="tn-small text-[var(--ds-success)] flex items-center gap-1 font-medium"><FormCheckIcon size="sm" /> Link copied to clipboard</p>}</div></Dialog>
      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title="Report video"><div className="space-y-3"><p className="tn-body-sm text-[var(--ds-text-muted)]">Help us understand why you're reporting this video.</p><div className="space-y-2">{['Spam or misleading', 'Hate speech or harassment', 'Violence or dangerous content', 'Nudity or sexual content', 'Copyright infringement', 'Other'].map(reason => (<button key={reason} onClick={() => { void reportPost() }} className={clsx('w-full text-left px-4 py-3 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/60 text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)] transition-all tn-body-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', panelHover)}>{reason}</button>))}</div></div></Dialog>
    </div>
  )
}
