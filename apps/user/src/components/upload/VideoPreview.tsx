import { useRef, useEffect, useState, useCallback } from 'react'
import { PlayIcon, PauseIcon, VolumeIcon, MuteIcon, LoadingIcon, VideoIcon, FullscreenIcon } from '../icons'
import { Avatar } from '../ui'

const INITIAL_CREATOR = {
  username: 'you',
  displayName: null as string | null,
  avatarUrl: null as string | null,
  isVerified: false,
}

function formatTime(t: number | null): string {
  if (!t || !isFinite(t) || t < 0) return '0:00'
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

export function VideoPreview({
  previewUrl,
  thumbnailUrl,
  duration,
  caption,
  isLoading,
  hasVideo,
  creator,
}: {
  previewUrl: string | null
  thumbnailUrl: string | null
  duration: number | null
  caption: string
  isLoading: boolean
  hasVideo: boolean
  creator?: { username: string; displayName: string | null; avatarUrl: string | null; isVerified?: boolean } | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const [currentTime, setCurrentTime] = useState(0)
  const [volume, setVolume] = useState(0.8)

  const togglePlay = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    if (v.paused) { v.play().catch(() => {}); setPlaying(true) }
    else { v.pause(); setPlaying(false) }
  }, [])

  const toggleMute = useCallback(() => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
  }, [])

  const handleSeek = useCallback((val: number) => {
    const v = videoRef.current
    if (!v) return
    v.currentTime = val
    setCurrentTime(val)
  }, [])

  const handleVolume = useCallback((val: number) => {
    const v = videoRef.current
    if (!v) return
    v.volume = val
    v.muted = val === 0
    setVolume(val)
    setMuted(val === 0)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => {}) }
    else { el.requestFullscreen?.().catch(() => {}) }
  }, [])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onTimeUpdate = () => setCurrentTime(v.currentTime)
    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onVolumeChange = () => { setMuted(v.muted); setVolume(v.volume) }
    v.addEventListener('timeupdate', onTimeUpdate)
    v.addEventListener('play', onPlay)
    v.addEventListener('pause', onPause)
    v.addEventListener('volumechange', onVolumeChange)
    return () => {
      v.removeEventListener('timeupdate', onTimeUpdate)
      v.removeEventListener('play', onPlay)
      v.removeEventListener('pause', onPause)
      v.removeEventListener('volumechange', onVolumeChange)
    }
  }, [])

  useEffect(() => {
    if (previewUrl) { setPlaying(false); setMuted(true); setCurrentTime(0) }
  }, [previewUrl])

  const displayDuration = duration ?? (videoRef.current ? videoRef.current.duration : null)
  const effectiveCreator = creator ?? INITIAL_CREATOR

  if (!hasVideo) {
    return (
      <div className={`aspect-[9/16] w-full flex flex-col items-center justify-center text-center p-6 sm:p-8 rounded-[var(--ds-radius-2xl)] ${panel3d}`} aria-label="Video preview placeholder">
        <div className="w-20 h-20 rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)] flex items-center justify-center mb-5 shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)]">
          <VideoIcon size={32} color="accent" />
        </div>
        <h3 className="tn-h4 text-[var(--ds-text-primary)]">No video selected</h3>
        <p className="mt-2 max-w-xs tn-body-sm text-[var(--ds-text-muted)] leading-relaxed">Select a video to preview how it will appear on TikNP.</p>
      </div>
    )
  }

  return (
    <div className={`relative aspect-[9/16] w-full group rounded-[var(--ds-radius-2xl)] overflow-hidden ${panel3d}`}
      ref={containerRef}
      onClick={togglePlay}
      role="region"
      aria-label="Video preview"
    >
      <div className="absolute inset-0 bg-[var(--ds-media-bg)]">
        {isLoading && (
          <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--ds-bg)_72%,transparent)] backdrop-blur-sm flex items-center justify-center z-20">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-3)]">
              <LoadingIcon size={28} color="accent" className="animate-spin" duotone={false} />
            </div>
          </div>
        )}
        {!isLoading && previewUrl && (
          <video
            ref={videoRef}
            src={previewUrl}
            poster={thumbnailUrl ?? undefined}
            className="w-full h-full object-cover"
            muted={muted}
            playsInline
          />
        )}
        {!isLoading && !previewUrl && thumbnailUrl && (
          <img src={thumbnailUrl} alt="Video preview" className="w-full h-full object-cover opacity-70" />
        )}
        {!playing && !isLoading && previewUrl && (
          <button
            onClick={(e) => { e.stopPropagation(); togglePlay() }}
            className="absolute inset-0 z-20 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]"
            aria-label="Play video preview"
          >
            <span className="w-20 h-20 rounded-full bg-[color-mix(in_srgb,var(--ds-bg)_28%,transparent)] backdrop-blur-md flex items-center justify-center hover:bg-[color-mix(in_srgb,var(--ds-bg)_40%,transparent)] transition-all duration-[var(--ds-motion-base)] border border-[var(--ds-border-hover)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)]">
              <PlayIcon size={34} color="inherit" className="ml-1 text-[var(--ds-on-media)]" duotone={false} />
            </span>
          </button>
        )}
      </div>

      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[color-mix(in_srgb,var(--ds-bg)_45%,transparent)] to-transparent pointer-events-none" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[color-mix(in_srgb,var(--ds-bg)_88%,transparent)] via-[color-mix(in_srgb,var(--ds-bg)_42%,transparent)] to-transparent pointer-events-none" />

      <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 bg-[color-mix(in_srgb,var(--ds-bg)_55%,transparent)] backdrop-blur-md px-2.5 py-1.5 rounded-full border border-[var(--ds-border)] shadow-[var(--ds-elevation-2)]">
        <VideoIcon size={12} color="accent" duotone={false} />
        <span className="tn-caption text-[var(--ds-on-media)] font-semibold">Preview</span>
      </div>

      <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5 bg-[color-mix(in_srgb,var(--ds-bg)_55%,transparent)] backdrop-blur-md px-2.5 py-1.5 rounded-full border border-[var(--ds-border)] shadow-[var(--ds-elevation-2)]">
        <span className="w-2 h-2 rounded-full bg-[var(--ds-success)] shadow-[0_0_0_3px_var(--ds-success-muted)]" />
        <span className="tn-caption text-[var(--ds-on-media)] font-medium">9:16</span>
      </div>

      {!isLoading && previewUrl && (
        <div className="absolute bottom-0 left-0 right-0 p-3 sm:p-4 z-30 pointer-events-none">
          <div className="pointer-events-auto rounded-[var(--ds-radius-xl)] border border-[color-mix(in_srgb,var(--ds-border)_70%,transparent)] bg-[color-mix(in_srgb,var(--ds-bg)_42%,transparent)] backdrop-blur-md p-3 shadow-[var(--ds-elevation-2)]">
            <div className="flex items-center gap-2 mb-2.5">
              <input
                type="range" min={0} max={displayDuration ?? 0} step={0.1}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                onClick={(e) => e.stopPropagation()}
                className="flex-1 h-1.5 accent-[var(--ds-accent)] cursor-pointer"
                aria-label="Seek video preview"
              />
            </div>
            <div className="flex items-center justify-between text-xs gap-3">
              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <button onClick={(e) => { e.stopPropagation(); togglePlay() }} className="grid h-8 w-8 place-items-center rounded-[var(--ds-radius-md)] text-[var(--ds-on-media)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_35%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={playing ? 'Pause' : 'Play'}>
                  {playing ? <PauseIcon size={18} duotone={false} /> : <PlayIcon size={18} duotone={false} />}
                </button>
                <button onClick={(e) => { e.stopPropagation(); toggleMute() }} className="grid h-8 w-8 place-items-center rounded-[var(--ds-radius-md)] text-[var(--ds-on-media)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_35%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={muted ? 'Unmute' : 'Mute'}>
                  {muted || volume === 0 ? <MuteIcon size={18} duotone={false} /> : <VolumeIcon size={18} duotone={false} />}
                </button>
                <input
                  type="range" min={0} max={1} step={0.01}
                  value={muted ? 0 : volume}
                  onChange={(e) => handleVolume(Number(e.target.value))}
                  onClick={(e) => e.stopPropagation()}
                  className="w-20 h-1.5 accent-[var(--ds-accent)] cursor-pointer hidden sm:block" aria-label="Volume"
                />
                <span className="tn-caption tn-nums text-[var(--ds-on-media-secondary)]">{formatTime(currentTime)} / {formatTime(displayDuration)}</span>
              </div>
              <button onClick={(e) => { e.stopPropagation(); toggleFullscreen() }} className="grid h-8 w-8 place-items-center rounded-[var(--ds-radius-md)] text-[var(--ds-on-media)] hover:bg-[color-mix(in_srgb,var(--ds-surface)_35%,transparent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Fullscreen">
                <FullscreenIcon size={16} duotone={false} />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="absolute bottom-[6.5rem] sm:bottom-[7.25rem] left-4 right-4 z-20 pointer-events-none max-md:bottom-[5.5rem] max-md:left-3 max-md:right-3 max-md:px-2">
        <div className="flex items-center gap-2 mb-1.5 max-md:flex-col max-md:items-start max-md:gap-1">
          <Avatar src={effectiveCreator.avatarUrl ?? null} size={30} alt={effectiveCreator.displayName ?? effectiveCreator.username} className="max-md:h-9 max-md:w-9" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <span className="tn-body-sm font-semibold text-[var(--ds-on-media)] truncate max-md:text-xs">{effectiveCreator.displayName ?? effectiveCreator.username}</span>
              {effectiveCreator.isVerified && <span className="text-[var(--ds-accent)] tn-caption" aria-label="Verified">✓</span>}
            </div>
            <p className="tn-caption text-[var(--ds-on-media-secondary)] truncate max-md:text-[10px]">@{effectiveCreator.username}</p>
          </div>
        </div>
        {caption && <p className="tn-body-sm text-[var(--ds-on-media)] leading-relaxed line-clamp-2 mb-1.5 max-md:text-xs max-md:mb-1">{caption}</p>}
        <div className="flex items-center gap-2 tn-caption text-[var(--ds-on-media-secondary)] max-md:text-[10px] max-md:justify-center">
          <span aria-hidden="true">·</span>
          <span>{formatTime(displayDuration)}</span>
        </div>
      </div>
    </div>
  )
}
