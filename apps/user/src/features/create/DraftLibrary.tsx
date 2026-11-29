import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Film,
  LoaderCircle,
  Play,
  RefreshCw,
} from 'lucide-react'
import {
  getServerDrafts,
  type ServerDraft,
  type VisibilityOption,
} from './drafts-api'

interface DraftLibraryProps {
  onResume: (draft: ServerDraft) => void
  refreshKey?: number
}

const VISIBILITY_LABELS: Record<VisibilityOption, string> = {
  public: 'Public',
  followers_only: 'Followers',
  private: 'Private',
}

function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return 'Could not load your drafts. Please try again.'
}

function formatUpdatedTime(value: string): { relative: string; absolute: string } {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) {
    return { relative: 'recently', absolute: 'Update time unavailable' }
  }

  const difference = date.getTime() - Date.now()
  const seconds = difference / 1000
  const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  let relative: string

  if (Math.abs(seconds) < 60) relative = formatter.format(Math.round(seconds), 'second')
  else if (Math.abs(seconds) < 3600) relative = formatter.format(Math.round(seconds / 60), 'minute')
  else if (Math.abs(seconds) < 86400) relative = formatter.format(Math.round(seconds / 3600), 'hour')
  else if (Math.abs(seconds) < 604800) relative = formatter.format(Math.round(seconds / 86400), 'day')
  else if (Math.abs(seconds) < 2592000) relative = formatter.format(Math.round(seconds / 604800), 'week')
  else if (Math.abs(seconds) < 31536000) relative = formatter.format(Math.round(seconds / 2592000), 'month')
  else relative = formatter.format(Math.round(seconds / 31536000), 'year')

  const absolute = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)

  return { relative, absolute }
}

function DraftStatusBadge({ draft }: { draft: ServerDraft }) {
  const media = draft.media
  let label = 'Ready'
  let style: React.CSSProperties = {background:'rgba(16,185,129,0.75)', boxShadow:'0 2px 8px rgba(16,185,129,0.35)'}

  if (media.some(item => item.processingStatus === 'failed' || item.uploadStatus === 'failed')) {
    label = 'Failed'
    style = {background:'rgba(239,68,68,0.75)', boxShadow:'0 2px 8px rgba(239,68,68,0.35)'}
  } else if (media.length === 0) {
    label = 'No media'
    style = {background:'rgba(255,255,255,0.25)'}
  } else if (media.some(item => item.uploadStatus !== 'uploaded')) {
    label = 'Uploading'
    style = {background:'rgba(245,158,11,0.75)', boxShadow:'0 2px 8px rgba(245,158,11,0.35)'}
  } else if (media.some(item => item.processingStatus !== 'completed')) {
    label = 'Processing'
    style = {background:'rgba(59,130,246,0.75)', boxShadow:'0 2px 8px rgba(59,130,246,0.35)'}
  }

  return (
    <span className="inline-flex max-w-[55%] items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-white backdrop-blur-sm md:px-2 md:py-1 md:text-[9px]" style={style}>
      {label}
    </span>
  )
}

function DraftCard({ draft, onResume }: { draft: ServerDraft; onResume: (draft: ServerDraft) => void }) {
  const title = draft.caption?.trim() || 'Untitled video'
  const video = draft.media.find(item => item.mediaType === 'video')
  const thumbnailUrl = video?.thumbnailUrl
    ?? draft.media.find(item => item.thumbnailUrl)?.thumbnailUrl
    ?? null
  const updatedTime = formatUpdatedTime(draft.updatedAt)
  const hasVideo = Boolean(video)

  return (
    <button
      type="button"
      onClick={() => onResume(draft)}
      aria-label={`${hasVideo ? 'Resume' : 'Open'} draft: ${title}`}
      className="create-v1-enter group relative w-[34vw] max-w-[160px] shrink-0 snap-start overflow-hidden text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:w-[190px] md:rounded-2xl"
      style={{boxShadow:'0 0 0 1px rgba(255,255,255,0.07), 0 4px 16px rgba(0,0,0,0.3)'}}
      onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(242,56,104,0.5), 0 8px 28px rgba(242,56,104,0.2), 0 12px 32px rgba(0,0,0,0.45)'; e.currentTarget.style.transform = 'translateY(-4px)' }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(255,255,255,0.07), 0 4px 16px rgba(0,0,0,0.3)'; e.currentTarget.style.transform = 'translateY(0)' }}
    >
      <div className="relative aspect-[9/16] overflow-hidden bg-[var(--ds-bg-hover)]">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={`${title} thumbnail`}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_center,var(--ds-accent-subtle),transparent_68%)] text-[var(--ds-text-muted)]">
            <Film size={30} aria-hidden="true" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[rgba(0,0,0,0.6)] via-transparent to-transparent" aria-hidden="true" />

        {/* DRAFT badge — top left */}
        <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white backdrop-blur-sm md:left-2 md:top-2 md:px-2 md:py-1 md:text-[10px]" style={{background:'linear-gradient(135deg, rgba(245,158,11,0.9), rgba(217,119,6,0.85))', boxShadow:'0 2px 10px rgba(245,158,11,0.4)'}}>
          <span className="h-1 w-1 animate-pulse rounded-full bg-white" aria-hidden="true" /> Draft
        </span>

        {/* Media count — top right */}
        <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur-sm md:right-2 md:top-2 md:px-2 md:py-1 md:text-[10px]">
          <Film size={9} aria-hidden="true" />
          {draft.mediaCount}
        </span>

        {/* Play affordance on hover */}
        <div className="absolute inset-0 hidden items-center justify-center opacity-0 transition-opacity duration-[var(--ds-motion-base)] group-hover:opacity-100 md:flex">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm shadow-[var(--ds-elevation-3)] md:h-12 md:w-12">
            <Play size={18} fill="currentColor" className="ml-0.5" aria-hidden="true" />
          </span>
        </div>

        {/* Status + updated — bottom */}
        <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 md:inset-x-2.5 md:bottom-2.5">
          <DraftStatusBadge draft={draft} />
          <span className="rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-semibold text-white/80 backdrop-blur-sm md:px-2 md:py-1 md:text-[10px]">
            {updatedTime.relative}
          </span>
        </div>
      </div>

      <div className="hidden p-1.5 md:block md:p-2.5">
        <p className="text-xs md:text-sm font-medium leading-snug text-[var(--ds-text-primary)] line-clamp-2 group-hover:text-[var(--ds-accent)] transition-colors">
          {title}
        </p>
        <p className="mt-1 text-[9px] md:text-[10px] text-[var(--ds-text-muted)] flex items-center gap-1">
          <span>{VISIBILITY_LABELS[draft.visibility]}</span>
          <span aria-hidden="true">·</span>
          <span title={updatedTime.absolute}>Updated {updatedTime.relative}</span>
        </p>
      </div>
    </button>
  )
}

export function DraftLibrary({ onResume, refreshKey }: DraftLibraryProps) {
  const [drafts, setDrafts] = useState<ServerDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    void getServerDrafts()
      .then(result => {
        if (!active) return
        setDrafts(result)
        setLoading(false)
      })
      .catch(loadError => {
        if (!active) return
        setError(getErrorMessage(loadError))
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refreshKey, retryKey])

  return (
    <section aria-label="Saved drafts" aria-busy={loading} className="text-[var(--ds-text-primary)]">
      <div className="sr-only" aria-live="polite">
        {!loading && !error && drafts.length > 0 && `${drafts.length} ${drafts.length === 1 ? 'draft' : 'drafts'}`}
      </div>

      {loading ? (
        <div role="status" aria-live="polite">
          <div className="mb-4 flex items-center gap-2 text-sm text-[var(--ds-text-secondary)]">
            <LoaderCircle size={17} className="animate-spin text-[var(--ds-accent)]" aria-hidden="true" />
            Loading drafts…
          </div>
          <div className="grid grid-cols-3 gap-px md:grid-cols-4 md:gap-3 xl:grid-cols-5" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="aspect-[9/16] animate-pulse bg-[var(--ds-bg-tertiary)] motion-reduce:animate-none md:rounded-2xl md:border md:border-[var(--ds-border)]" />
            ))}
          </div>
        </div>
      ) : error ? (
        <div role="alert" className="flex flex-col items-center rounded-[var(--ds-radius-2xl)] border border-[var(--ds-border)] bg-[var(--ds-error-muted)] px-6 py-10 text-center">
          <AlertCircle size={28} className="text-[var(--ds-error)]" aria-hidden="true" />
          <h3 className="tn-h3 mt-3 font-semibold">Drafts unavailable</h3>
          <p className="tn-body-sm mt-1 max-w-md text-[var(--ds-text-secondary)]">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey(key => key + 1)}
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--ds-error)] bg-[var(--ds-surface-elevated)] px-4 text-sm font-semibold text-[var(--ds-error)] transition-colors hover:bg-[var(--ds-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)]"
          >
            <RefreshCw size={15} aria-hidden="true" /> Retry
          </button>
        </div>
      ) : drafts.length === 0 ? (
        <div className="flex flex-col items-center rounded-[var(--ds-radius-2xl)] border border-dashed border-[var(--ds-border-strong)] bg-[var(--ds-surface)] px-6 py-10 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]">
            <Film size={23} aria-hidden="true" />
          </div>
          <h3 className="tn-h3 mt-3 font-semibold">No drafts yet</h3>
          <p className="tn-body-sm mt-1 text-[var(--ds-text-secondary)]">Your saved videos will appear here.</p>
        </div>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll md:gap-3" role="list" aria-label="Draft videos">
          {drafts.map(draft => <DraftCard key={draft.postId} draft={draft} onResume={onResume} />)}
        </div>
      )}
    </section>
  )
}
