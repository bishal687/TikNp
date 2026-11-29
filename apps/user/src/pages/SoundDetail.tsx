import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import {
  BackIcon,
  BookmarkIcon,
  FormExternalLinkIcon,
  MusicIcon,
  PauseIcon,
  PlayIcon,
  ShareIcon,
} from '../components/icons'
import { SocialEmptyState, SocialHeader, SocialPage } from '../components/social-ui'
import { Spinner } from '../components/ui'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { searchMusicTracks, type MusicTrack } from '../features/create/music-api'
import {
  formatSoundDuration,
  queueSoundForCreate,
} from '../features/create/music-selection'

const SOUND_ARTWORK = '/assets/redesign/sound-cover-aurora-v1.png'
const EMPTY_SOUND_ARTWORK = '/assets/redesign/empty-sound-wave-v1.png'
const FAVORITES_KEY = 'tiknp_sound_favorites'

function readFavoriteIds(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function soundHue(id: string): number {
  return Array.from(id).reduce((total, character) => (total * 31 + character.charCodeAt(0)) % 360, 0)
}

function SoundArtwork({ track, className = '' }: { track: MusicTrack; className?: string }) {
  return (
    <div className={clsx('relative shrink-0 overflow-hidden bg-[#0e0a1a]', className)} style={{boxShadow:'0 0 0 1px rgba(242,56,104,0.25), 0 12px 40px rgba(242,56,104,0.18)'}}>
      <img
        src={SOUND_ARTWORK}
        alt={`Cover artwork for ${track.title}`}
        className="h-full w-full object-cover"
        style={{ filter: `hue-rotate(${soundHue(track.id)}deg)` }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,transparent_25%,rgba(2,6,23,0.34)_100%)]" aria-hidden="true" />
    </div>
  )
}

export default function SoundDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { requireAuth } = useRequireAuth()
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [tracks, setTracks] = useState<MusicTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)
  const [favoriteIds, setFavoriteIds] = useState<string[]>(readFavoriteIds)
  const [previewing, setPreviewing] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [position, setPosition] = useState(0)
  const [previewDuration, setPreviewDuration] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    void searchMusicTracks('', 50)
      .then(result => {
        if (!active) return
        setTracks(result.items)
        if (result.items.length === 0) setError(result.warning ?? 'The sound catalog is empty right now.')
      })
      .catch(() => {
        if (active) setError('The sound catalog could not be loaded. Check your connection and try again.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [reloadToken])

  const track = useMemo(() => tracks.find(item => item.id === id), [id, tracks])
  const relatedTracks = useMemo(() => {
    if (!track) return []
    return tracks
      .filter(item => item.id !== track.id)
      .sort((left, right) => Number(right.mood === track.mood) - Number(left.mood === track.mood))
      .slice(0, 12)
  }, [track, tracks])

  useEffect(() => {
    setPreviewing(false)
    setPreviewError('')
    setPosition(0)
    setPreviewDuration(0)
    setStatusMessage('')
    audioRef.current?.pause()
  }, [id])

  useEffect(() => () => audioRef.current?.pause(), [])

  const togglePreview = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return
    if (previewing) {
      audio.pause()
      setPreviewing(false)
      return
    }
    setPreviewError('')
    try {
      await audio.play()
      setPreviewing(true)
    } catch {
      setPreviewing(false)
      setPreviewError('Preview is unavailable right now. You can still use this sound in a new video.')
    }
  }, [previewing])

  const toggleFavorite = () => {
    if (!track) return
    const exists = favoriteIds.includes(track.id)
    const next = exists ? favoriteIds.filter(item => item !== track.id) : [...favoriteIds, track.id]
    setFavoriteIds(next)
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next))
      setStatusMessage(exists ? 'Removed from favorites on this device.' : 'Added to favorites on this device.')
    } catch {
      setStatusMessage('Favorites could not be saved on this device.')
    }
  }

  const shareSound = async () => {
    const url = `${window.location.origin}/sound/${encodeURIComponent(id)}`
    try {
      if (navigator.share) {
        await navigator.share({ title: track?.title ?? 'Sound on TikNP', text: track?.artist ?? '', url })
      } else {
        await navigator.clipboard.writeText(url)
        setStatusMessage('Sound link copied.')
      }
    } catch { }
  }

  const startCreate = useCallback(() => {
    if (!track) return
    if (!queueSoundForCreate(track)) {
      setStatusMessage('This browser could not pass the sound to Create. Allow site storage and try again.')
      return
    }
    navigate('/create')
  }, [navigate, track])

  const useSound = () => {
    if (!track) return
    if (requireAuth({ action: 'use this sound', returnTo: location.pathname, onSuccess: startCreate })) startCreate()
  }

  const goBack = () => {
    if (window.history.length > 1) navigate(-1)
    else navigate('/explore')
  }

  const isFavorite = track ? favoriteIds.includes(track.id) : false
  const duration = previewDuration || track?.duration || 0

  return (
    <SocialPage className="pb-28 md:pb-0">
      <SocialHeader
        title="Sound"
        left={(
          <button type="button" onClick={goBack} aria-label="Go back" className="grid h-11 w-11 place-items-center rounded-full text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
            <BackIcon size="lg" />
          </button>
        )}
        right={(
          <button type="button" onClick={() => void shareSound()} aria-label="Share sound" className="grid h-11 w-11 place-items-center rounded-full text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
            <ShareIcon size="lg" />
          </button>
        )}
      />

      {statusMessage && <p className="px-4 pt-3 text-center text-xs text-[var(--ds-text-muted)]" role="status">{statusMessage}</p>}

      {loading ? (
        <div className="flex min-h-[55vh] flex-col items-center justify-center px-6" role="status" aria-live="polite">
          <Spinner size={28} />
          <p className="mt-3 text-sm font-medium text-[var(--ds-text-muted)]">Loading sound…</p>
        </div>
      ) : error || !track ? (
        <SocialEmptyState
          artwork={EMPTY_SOUND_ARTWORK}
          title="Sound not available"
          description={id ? 'This sound is no longer in the catalog, or the catalog could not be reached.' : 'Choose a sound to see its details.'}
          action={(
            <button type="button" onClick={() => setReloadToken(value => value + 1)} className="min-h-11 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-5 text-sm font-semibold text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
              Try again
            </button>
          )}
        />
      ) : (
        <>
          <audio
            key={track.id}
            ref={audioRef}
            src={track.audioUrl}
            preload="metadata"
            className="sr-only"
            onLoadedMetadata={event => setPreviewDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : track.duration)}
            onTimeUpdate={event => setPosition(event.currentTarget.currentTime)}
            onEnded={() => { setPreviewing(false); setPosition(0) }}
            onError={() => setPreviewError('Preview is unavailable right now. You can still use this sound in a new video.')}
          />

          <section className="border-b border-[var(--ds-border)] px-4 py-5 md:px-6 md:py-7" aria-labelledby="sound-title">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => void togglePreview()}
                aria-label={previewing ? `Pause ${track.title}` : `Play ${track.title}`}
                className="group relative h-28 w-28 shrink-0 overflow-hidden rounded-2xl transition-transform hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)] md:h-32 md:w-32"
                style={{boxShadow:'0 0 0 1px rgba(242,56,104,0.3), 0 14px 44px rgba(242,56,104,0.25)'}}
              >
                <SoundArtwork track={track} className="h-full w-full" />
                <span className="absolute inset-0 grid place-items-center bg-black/20 transition-colors group-hover:bg-black/30">
                  <span className="grid h-11 w-11 place-items-center rounded-full text-white transition-transform group-hover:scale-110" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 18px rgba(242,56,104,0.6)'}}>
                    {previewing ? <PauseIcon size="lg" fill="currentColor" /> : <PlayIcon size="lg" fill="currentColor" className="ml-0.5" />}
                  </span>
                </span>
              </button>

              <div className="min-w-0 flex-1">
                <h2 id="sound-title" className="line-clamp-2 text-lg font-bold leading-tight tracking-[-0.025em] text-[var(--ds-text-primary)] md:text-2xl">{track.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-[var(--ds-text-secondary)]">{track.artist}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[var(--ds-text-muted)] md:text-xs">
                  <span>{formatSoundDuration(track.duration)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="capitalize">{track.mood}</span>
                  <span aria-hidden="true">·</span>
                  <a href={track.licenseUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-sm hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                    {track.license}<FormExternalLinkIcon size={11} />
                  </a>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleFavorite}
              aria-pressed={isFavorite}
              className={clsx(
                'mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                isFavorite
                  ? 'border-transparent text-white'
                  : 'border-[rgba(242,56,104,0.35)] bg-[rgba(242,56,104,0.08)] text-[#FF8FAB] hover:border-[rgba(242,56,104,0.6)] hover:bg-[rgba(242,56,104,0.14)] hover:text-white',
              )}
              style={isFavorite ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 20px rgba(242,56,104,0.45)'} : undefined}
            >
              <BookmarkIcon size={16} fill={isFavorite ? 'currentColor' : 'none'} color={isFavorite ? 'inherit' : 'accent'} />
              {isFavorite ? 'Added to Favorites' : 'Add to Favorites'}
            </button>

            <div className="mt-4 flex items-center gap-3">
              <span className="text-[11px] tabular-nums text-[var(--ds-text-muted)]">{formatSoundDuration(position)}</span>
              <input
                type="range"
                min={0}
                max={duration || 1}
                step={0.1}
                value={Math.min(position, duration || 1)}
                onChange={event => {
                  const next = Number(event.target.value)
                  setPosition(next)
                  if (audioRef.current) audioRef.current.currentTime = next
                }}
                aria-label="Sound preview position"
                className="h-6 min-w-0 flex-1 cursor-pointer"
                style={{accentColor:'#F23868'}}
              />
              <span className="text-[11px] tabular-nums text-[var(--ds-text-muted)]">{formatSoundDuration(duration)}</span>
            </div>
            {previewError && <p className="mt-1 text-xs text-[var(--ds-text-muted)]" role="status">{previewError}</p>}
          </section>

          <section className="px-0.5 py-4 md:px-5 md:py-6" aria-labelledby="related-sounds-title">
            <div className="mb-3 flex items-end justify-between gap-3 px-3.5 md:px-1">
              <div>
                <h2 id="related-sounds-title" className="text-base font-bold tracking-[-0.02em] text-[var(--ds-text-primary)]">More sounds</h2>
                <p className="mt-0.5 text-xs text-[var(--ds-text-muted)]">Free catalog tracks for your next video</p>
              </div>
              <span className="text-xs font-semibold tabular-nums text-[var(--ds-text-muted)]">{relatedTracks.length}</span>
            </div>

            {relatedTracks.length === 0 ? (
              <SocialEmptyState
                artwork={EMPTY_SOUND_ARTWORK}
                title="No related sounds yet"
                description="New catalog tracks will appear here when they are available."
                compact
              />
            ) : (
              <div className="grid grid-cols-3 gap-0.5 md:gap-3" role="list" aria-label="Related sounds">
                {relatedTracks.map(related => (
                  <Link
                    key={related.id}
                    to={`/sound/${encodeURIComponent(related.id)}`}
                    role="listitem"
                    className="group relative aspect-[9/16] overflow-hidden bg-[#0e0a1a] transition-all hover:scale-[1.02] hover:shadow-[0_0_24px_rgba(242,56,104,0.3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:rounded-2xl"
                    aria-label={`Open sound ${related.title} by ${related.artist}`}
                  >
                    <SoundArtwork track={related} className="absolute inset-0" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/5 to-black/10" aria-hidden="true" />
                    <span className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <PlayIcon size="md" fill="currentColor" className="ml-0.5" />
                    </span>
                    <div className="absolute inset-x-0 bottom-0 p-2 md:p-3">
                      <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-white md:text-sm">{related.title}</span>
                      <span className="mt-1 block truncate text-[9px] text-white/65 md:text-[11px]">{related.artist}</span>
                    </div>
                    <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/30 text-white/85 md:right-2 md:top-2" aria-hidden="true">
                      <MusicIcon size="xs" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <div className="mobile-bottom-action md:static md:mx-5 md:mb-7 md:rounded-2xl md:border md:border-[var(--ds-border)] md:bg-[var(--ds-bg-surface)] md:p-2 md:shadow-none">
            <button
              type="button"
              onClick={useSound}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white transition-all hover:scale-[1.01] hover:shadow-[0_0_28px_rgba(242,56,104,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg-surface)]"
              style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)'}}
            >
              <MusicIcon size="md" color="inherit" />
              Use this sound
            </button>
          </div>
        </>
      )}
    </SocialPage>
  )
}
