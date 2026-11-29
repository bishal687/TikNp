import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Clock3,
  Globe2,
  Lock,
  RefreshCw,
  Save,
  Send,
  Trash2,
  Users,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { VideoPreview } from '../../components/upload/VideoPreview'
import { Badge, Button, Textarea } from '../../components/ui'
import {
  canPublishServerDraft,
  deleteServerDraft,
  getDraftMediaStatus,
  publishServerDraft,
  updateServerDraft,
  type DraftMediaStatus,
  type ServerDraft,
  type VisibilityOption,
} from './drafts-api'

const MAX_CAPTION_LENGTH = 4000
const VISIBILITY_OPTIONS: Array<{
  value: VisibilityOption
  label: string
  description: string
  icon: typeof Globe2
}> = [
  { value: 'public', label: 'Everyone', description: 'Anyone on TikNP', icon: Globe2 },
  { value: 'followers_only', label: 'Followers', description: 'Your followers only', icon: Users },
  { value: 'private', label: 'Private', description: 'Only you', icon: Lock },
]

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

type DraftOperation = 'idle' | 'saving' | 'publishing' | 'deleting'

function getErrorMessage(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}

function statusFromDraft(draft: ServerDraft): DraftMediaStatus {
  return {
    postId: draft.postId,
    media: draft.media,
    allUploaded: draft.media.length > 0 && draft.media.every(media => media.uploadStatus === 'uploaded'),
    allProcessed: draft.media.length > 0 && draft.media.every(media => media.processingStatus === 'completed'),
  }
}

function formatUpdatedAt(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return 'Recently updated'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function DraftDetails({ draft, onBack }: { draft: ServerDraft; onBack: () => void }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [currentDraft, setCurrentDraft] = useState(draft)
  const [caption, setCaption] = useState(draft.caption ?? '')
  const [visibility, setVisibility] = useState<VisibilityOption>(draft.visibility)
  const [savedDetails, setSavedDetails] = useState({ caption: draft.caption ?? '', visibility: draft.visibility })
  const [mediaStatus, setMediaStatus] = useState<DraftMediaStatus>(() => statusFromDraft(draft))
  const [loadingStatus, setLoadingStatus] = useState(true)
  const [statusError, setStatusError] = useState('')
  const [operation, setOperation] = useState<DraftOperation>('idle')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [published, setPublished] = useState(false)
  const mountedRef = useRef(true)
  const refreshingRef = useRef(false)
  const [pollingResetKey, setPollingResetKey] = useState(0)

  const refreshStatus = useCallback(async (initial = false) => {
    if (refreshingRef.current) return
    refreshingRef.current = true
    if (initial) setLoadingStatus(true)
    try {
      const status = await getDraftMediaStatus(currentDraft.postId)
      if (!mountedRef.current) return
      setMediaStatus(status)
      setStatusError('')
    } catch (refreshError) {
      if (mountedRef.current) {
        setStatusError(getErrorMessage(refreshError, 'Could not refresh the video status. Publishing will recheck it on the server.'))
      }
    } finally {
      refreshingRef.current = false
      if (mountedRef.current) setLoadingStatus(false)
    }
  }, [currentDraft.postId])

  useEffect(() => {
    mountedRef.current = true
    void refreshStatus(true)
    return () => {
      mountedRef.current = false
    }
  }, [refreshStatus])

  const processing = !mediaStatus.allProcessed
    && mediaStatus.allUploaded
    && !mediaStatus.media.some(media => media.processingStatus === 'failed')

  useEffect(() => {
    if (!processing || published) return
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > 300_000) {
        setStatusError('Processing is taking longer than expected. Refresh the status or try again shortly.')
        window.clearInterval(timer)
        return
      }
      void refreshStatus()
    }, 3000)
    return () => window.clearInterval(timer)
  }, [processing, published, refreshStatus, pollingResetKey])

  const video = useMemo(
    () => mediaStatus.media.find(media => media.mediaType === 'video' && media.uploadStatus === 'uploaded') ?? null,
    [mediaStatus.media],
  )
  const ready = canPublishServerDraft(mediaStatus, currentDraft)
  const busy = operation !== 'idle'
  const dirty = caption !== savedDetails.caption || visibility !== savedDetails.visibility
  const overLimit = caption.length > MAX_CAPTION_LENGTH

  const handleSave = async () => {
    if (busy || overLimit) return
    setOperation('saving')
    setError('')
    setNotice('')
    try {
      const updated = await updateServerDraft(currentDraft.postId, { caption, visibility })
      setCurrentDraft(updated)
      setSavedDetails({ caption, visibility })
      setNotice('Draft details saved.')
    } catch (saveError) {
      setError(getErrorMessage(saveError, 'Could not save the draft details.'))
    } finally {
      setOperation('idle')
    }
  }

  const handlePublish = async () => {
    if (busy || !ready || overLimit) return
    setOperation('publishing')
    setError('')
    setNotice('')
    try {
      await publishServerDraft(currentDraft.postId, { caption, visibility })
      setPublished(true)
    } catch (publishError) {
      setError(getErrorMessage(publishError, 'Could not publish this draft.'))
      void refreshStatus()
    } finally {
      setOperation('idle')
    }
  }

  const handleDelete = async () => {
    if (busy) return
    setOperation('deleting')
    setError('')
    try {
      await deleteServerDraft(currentDraft.postId)
      onBack()
    } catch (deleteError) {
      setError(getErrorMessage(deleteError, 'Could not delete this draft.'))
      setOperation('idle')
    }
  }

  if (published) {
    return (
      <main className="grid min-h-screen place-items-center bg-[var(--ds-bg)] px-4 py-10 text-[var(--ds-text-primary)]">
        <section className={`w-full max-w-md rounded-[var(--ds-radius-2xl)] p-8 text-center ${panel3d}`} role="status" aria-live="polite">
          <div className="grid h-16 w-16 place-items-center rounded-full text-emerald-300" style={{background:'rgba(52,211,153,0.12)', border:'1px solid rgba(52,211,153,0.3)', boxShadow:'0 0 50px rgba(52,211,153,0.2), 0 0 80px rgba(242,56,104,0.1)', animation:'lv-welcome-in 0.5s cubic-bezier(0.34,1.56,0.64,1)'}}>
            <Check size={30} />
          </div>
          <h1 className="tn-h3 mt-5 font-bold">Video published</h1>
          <p className="tn-body-sm mt-2 leading-relaxed text-[var(--ds-text-secondary)]">Your saved draft is now live on TikNP.</p>
          <div className="mt-7 flex flex-col gap-3">
            <Button onClick={() => navigate(`/watch/${currentDraft.postId}`)}>View video</Button>
            <Button variant="outline" onClick={onBack}>Back to drafts</Button>
          </div>
        </section>
      </main>
    )
  }

  const statusLabel = loadingStatus
    ? 'Checking video'
    : mediaStatus.media.some(media => media.processingStatus === 'failed')
      ? 'Processing failed'
      : !mediaStatus.allUploaded
        ? 'Upload incomplete'
        : processing
          ? 'Processing'
          : ready
            ? 'Ready to publish'
            : 'Not ready'
  const statusVariant = ready ? 'success' : mediaStatus.media.some(media => media.processingStatus === 'failed') ? 'error' : 'warning'

  return (
    <div className="create-v1 min-h-screen bg-[var(--ds-bg)] px-4 py-[max(1rem,env(safe-area-inset-top))] text-[var(--ds-text-primary)] sm:px-6" style={{background:'radial-gradient(ellipse at 50% 0%, rgba(242,56,104,0.1), transparent 55%), var(--ds-bg))'}}>
      <main className="mx-auto max-w-6xl">
        <header className="mb-6 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            disabled={busy}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full border backdrop-blur-md transition active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-40"
            style={{borderColor:'rgba(255,255,255,0.12)', background:'rgba(255,255,255,0.06)'}}
            aria-label="Back to drafts"
          >
            <ArrowLeft size={21} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-black uppercase tracking-[0.14em]" style={{color:'var(--lv-pink-soft, #FF8FAB)'}}>Server draft</p>
            <h1 className="tn-h3 truncate font-bold">Finish your post</h1>
          </div>
          <Badge variant={statusVariant}>{statusLabel}</Badge>
        </header>

        {(error || statusError) && (
          <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))] bg-[var(--ds-error-muted)] p-4 text-sm text-[var(--ds-error)]">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span className="flex-1">{error || statusError}</span>
            {statusError && (
              <button type="button" onClick={() => { setPollingResetKey(key => key + 1); void refreshStatus() }} className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-white/10" aria-label="Refresh draft status">
                <RefreshCw size={14} /> Refresh
              </button>
            )}
          </div>
        )}
        {notice && <p role="status" className="mb-5 rounded-xl border border-[color-mix(in_srgb,var(--ds-success)_28%,var(--ds-border))] bg-[var(--ds-success-muted)] p-3 text-sm text-[var(--ds-success)]">{notice}</p>}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(280px,420px)_1fr]">
          <section className={`rounded-[var(--ds-radius-2xl)] p-4 ${panel3d}`} style={{borderColor:'rgba(242,56,104,0.18)', boxShadow:'var(--ds-elevation-2), 0 0 40px rgba(242,56,104,0.06)'}} aria-label="Saved video preview">
            <VideoPreview
              previewUrl={video?.url ?? null}
              thumbnailUrl={video?.thumbnailUrl ?? null}
              duration={video?.durationSeconds ?? null}
              caption={caption}
              isLoading={loadingStatus && !video}
              hasVideo={!!video}
              creator={{
                username: user?.username ?? 'you',
                displayName: user?.fullName ?? null,
                avatarUrl: user?.avatarUrl ?? null,
                isVerified: user?.isVerified ?? false,
              }}
            />
            <p className="mt-3 flex items-center gap-1.5 text-xs text-[var(--ds-text-muted)]"><Clock3 size={13} /> Updated {formatUpdatedAt(currentDraft.updatedAt)}</p>
          </section>

          <div className="space-y-5">
            <section className={`rounded-[var(--ds-radius-2xl)] p-5 ${panel3d}`} aria-labelledby="draft-caption-title">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 id="draft-caption-title" className="tn-h4 font-bold">Post details</h2>
                  <p className="tn-body-sm mt-0.5 text-[var(--ds-text-muted)]">Update the caption or audience before publishing.</p>
                </div>
                <span className={`tn-caption ${overLimit ? 'text-[var(--ds-error)]' : 'text-[var(--ds-text-muted)]'}`}>{caption.length}/{MAX_CAPTION_LENGTH}</span>
              </div>
              <Textarea
                label="Caption"
                value={caption}
                onChange={event => { setCaption(event.target.value); setNotice('') }}
                maxLength={MAX_CAPTION_LENGTH + 100}
                rows={5}
                disabled={busy}
                placeholder="Tell viewers about your video…"
              />
              {overLimit && <p role="alert" className="mt-2 text-sm text-[var(--ds-error)]">Caption exceeds {MAX_CAPTION_LENGTH} characters.</p>}
            </section>

            <section className={`rounded-[var(--ds-radius-2xl)] p-5 ${panel3d}`} aria-labelledby="draft-visibility-title">
              <h2 id="draft-visibility-title" className="tn-h4 font-bold">Who can watch</h2>
              <p className="tn-body-sm mb-4 mt-0.5 text-[var(--ds-text-muted)]">Choose the audience for this post.</p>
              <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Draft visibility">
                {VISIBILITY_OPTIONS.map(option => {
                  const Icon = option.icon
                  const selected = visibility === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={busy}
                      onClick={() => { setVisibility(option.value); setNotice('') }}
                      className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-50 ${selected ? 'border-[rgba(242,56,104,0.6)] text-white' : 'border-[var(--ds-border)] text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)]'}`}
                      style={selected ? {background:'linear-gradient(135deg, rgba(242,56,104,0.22), rgba(179,136,255,0.14))', boxShadow:'0 0 18px rgba(242,56,104,0.2)'} : undefined}
                    >
                      <Icon size={17} className="shrink-0" />
                      <span><span className="block text-xs font-semibold">{option.label}</span><span className="tn-caption block text-[var(--ds-text-muted)]">{option.description}</span></span>
                    </button>
                  )
                })}
              </div>
            </section>

            <section className={`rounded-[var(--ds-radius-2xl)] p-5 ${panel3d}`} aria-label="Draft actions">
              {!ready && (
                <p className="mb-4 rounded-xl p-3 text-sm leading-relaxed" style={{background:'rgba(245,158,11,0.1)', border:'1px solid rgba(245,158,11,0.25)', color:'#FCD34D'}}>
                  {mediaStatus.media.length === 0
                    ? 'This draft has no uploaded video. Delete it and start a new draft, or save its details for later.'
                    : mediaStatus.media.some(media => media.processingStatus === 'failed')
                      ? 'Video processing failed. Delete this draft and upload the video again.'
                      : !mediaStatus.allUploaded
                        ? 'The video upload is incomplete. Delete this draft and upload it again.'
                        : 'The video is still processing. Publishing will be available when it is ready.'}
                </p>
              )}
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <Button variant="outline" onClick={() => void handleSave()} disabled={busy || !dirty || overLimit} loading={operation === 'saving'} iconLeft={<Save size={16} />} className="flex-1" style={{borderColor:'rgba(255,255,255,0.15)', background:'rgba(255,255,255,0.06)'}}>Save changes</Button>
                <Button onClick={() => void handlePublish()} disabled={busy || !ready || overLimit} loading={operation === 'publishing'} iconLeft={<Send size={16} />} className="flex-1" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 8px 28px rgba(242,56,104,0.5), inset 0 1px 0 rgba(255,255,255,0.22)', border:'none'}}>Publish video</Button>
              </div>
            </section>

            <section className={`rounded-[var(--ds-radius-2xl)] p-5 ${panel3d}`} aria-label="Delete draft">
              {!confirmDelete ? (
                <button type="button" onClick={() => setConfirmDelete(true)} disabled={busy} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--ds-error)] hover:underline disabled:opacity-40"><Trash2 size={16} /> Delete draft</button>
              ) : (
                <div role="alert" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div><p className="font-semibold text-[var(--ds-error)]">Delete this draft?</p><p className="tn-body-sm mt-1 text-[var(--ds-text-secondary)]">The saved video and cover will be permanently removed.</p></div>
                  <div className="flex shrink-0 gap-2">
                    <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancel</Button>
                    <Button variant="danger" onClick={() => void handleDelete()} disabled={busy} loading={operation === 'deleting'}>Delete</Button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  )
}
