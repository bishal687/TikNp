import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Avatar, Button, Dialog } from '../components/ui'
import { PageHero } from '../components/PageArt'
import type { MediaItem, PostSettings } from './upload-types'
import { BackIcon, FormChevronLeftIcon, FormChevronRightIcon, VolumeIcon, MuteIcon, FormRotateIcon, FormExpandIcon, FormGripVerticalIcon, FormCheckIcon, FormCloseIcon, LikeIcon, CommentIcon, ShareIcon, FormEyeIcon, FormGlobeIcon, FormUsersIcon, FormLockIcon, FormImageIcon, FormVideoIcon } from '../components/icons'

const MAX_CAPTION = 4000

const defaultSettings: PostSettings = {
  visibility: 'everyone',
  allowComments: true,
  allowDownloads: true,
  allowSharing: true,
  allowRemix: true,
}

export default function EditPost() {
  const navigate = useNavigate()
  const location = useLocation()
  const st = location.state as { media?: MediaItem[]; caption?: string; settings?: PostSettings; coverIndex?: number } | null

  const [media, setMedia] = useState<MediaItem[]>(st?.media || [])
  const [caption, setCaption] = useState(st?.caption || '')
  const [settings, setSettings] = useState<PostSettings>(st?.settings || defaultSettings)
  const [coverIndex, setCoverIndex] = useState(st?.coverIndex ?? 0)
  const [previewIndex, setPreviewIndex] = useState(0)
  const [muted, setMuted] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [fit, setFit] = useState<'contain' | 'cover'>('contain')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [draftMsg, setDraftMsg] = useState('')

  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    if (coverIndex >= media.length) setCoverIndex(Math.max(0, media.length - 1))
    if (previewIndex >= media.length) setPreviewIndex(Math.max(0, media.length - 1))
  }, [media.length, coverIndex, previewIndex])

  const revokeAll = () => media.forEach(m => URL.revokeObjectURL(m.url))
  useEffect(() => {
    return () => revokeAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const backToCreate = () => {
    navigate('/create', { state: { media, caption, settings, coverIndex } })
  }

  const moveMedia = (from: number, to: number) => {
    if (to < 0 || to >= media.length) return
    setMedia(prev => {
      const next = [...prev]
      const [moved] = next.splice(from, 1)
      next.splice(to, 0, moved)
      return next
    })
    if (coverIndex === from) setCoverIndex(to)
    if (previewIndex === from) setPreviewIndex(to)
  }

  const removeMedia = (id: string) => {
    setMedia(prev => {
      const item = prev.find(m => m.id === id)
      if (item) URL.revokeObjectURL(item.url)
      const next = prev.filter(m => m.id !== id)
      if (coverIndex >= next.length) setCoverIndex(Math.max(0, next.length - 1))
      if (previewIndex >= next.length) setPreviewIndex(Math.max(0, next.length - 1))
      return next
    })
  }

  const validate = () => {
    const errs: string[] = []
    if (media.length === 0) errs.push('Select at least one media file.')
    if (caption.length > MAX_CAPTION) errs.push(`Caption exceeds ${MAX_CAPTION} characters.`)
    return errs
  }

  const continuePublish = () => {
    const errs = validate()
    setErrors(errs)
    if (errs.length) return
    navigate('/create', { state: { media, caption, settings, coverIndex } })
  }

  const saveDraft = () => {
    try {
      localStorage.setItem('tiknp_upload_draft', JSON.stringify({
        caption,
        settings,
        coverIndex,
        mediaNames: media.map(m => m.url),
        savedAt: new Date().toISOString(),
      }))
      setDraftMsg(`Draft saved locally at ${new Date().toLocaleTimeString()}.`)
    } catch {
      setDraftMsg('Could not save draft.')
    }
  }

  const resetPreview = () => {
    setMuted(true)
    setSpeed(1)
    setRotation(0)
    setFit('contain')
    if (videoRef.current) {
      videoRef.current.muted = true
      videoRef.current.playbackRate = 1
    }
  }

  const selected = media[previewIndex]

  const mentionCount = (caption.match(/@\w+/g) || []).length

  const highlightedCaption = caption.split(/(\s+)/).map((part, i) => {
    if (/^@\w+/.test(part)) return <span key={i} className="text-[var(--ds-accent-2)]">{part}</span>
    if (/^#\w+/.test(part)) return <span key={i} className="text-[var(--ds-accent)]">{part}</span>
    return <span key={i}>{part}</span>
  })

  if (media.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <EmptyState
          title="No media to preview"
          desc="Open Create Post and select photos or videos first."
          action={<Button onClick={() => navigate('/create')}>Go to Create Post</Button>}
        />
      </div>
    )
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-4">
          {/* Header */}
          <PageHero
            variant="cube"
            compact
            eyebrow="Edit post"
            title="Preview and edit"
            subtitle="Review media, cover, caption, and settings."
            actions={
              <>
                <button onClick={backToCreate} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/15" aria-label="Back">
                  <BackIcon size={18} />
                </button>
                {draftMsg && <span className="text-xs text-white/60 hidden md:inline">{draftMsg}</span>}
                <Button variant="secondary" onClick={saveDraft} className="text-xs px-3 py-1.5">Save draft</Button>
                <Button onClick={continuePublish} className="text-xs px-3 py-1.5">Continue</Button>
              </>
            }
          />
          {draftMsg && <p className="text-xs text-[var(--ds-text-muted)] md:hidden">{draftMsg}</p>}

          {errors.length > 0 && (
            <div className="bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/30 rounded-2xl p-3 text-sm space-y-1">
              {errors.map((er, i) => <p key={i} className="text-[var(--ds-error)]">{er}</p>)}
            </div>
          )}

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Left: preview + tools */}
            <div className="space-y-4">
              {/* Main preview */}
              <div className="relative bg-black rounded-2xl overflow-hidden aspect-video">
                {selected?.type === 'video' ? (
                  <video
                    ref={videoRef}
                    src={selected.url}
                    className={`w-full h-full object-${fit} bg-black`}
                    style={{ transform: `rotate(${rotation}deg)` }}
                    muted={muted}
                    playsInline
                    controls
                  />
                ) : (
                  <img
                    src={selected?.url}
                    alt=""
                    className={`w-full h-full object-${fit} bg-black`}
                    style={{ transform: `rotate(${rotation}deg)` }}
                  />
                )}
                {media.length > 1 && (
                  <>
                    <button
                      onClick={() => setPreviewIndex(i => (i - 1 + media.length) % media.length)}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80"
                      aria-label="Previous"
                    >
                      <FormChevronLeftIcon size={18} />
                    </button>
                    <button
                      onClick={() => setPreviewIndex(i => (i + 1) % media.length)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/60 flex items-center justify-center hover:bg-black/80"
                      aria-label="Next"
                    >
                      <FormChevronRightIcon size={18} />
                    </button>
                    <span className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/60 text-xs px-2 py-0.5 rounded-full">
                      {previewIndex + 1}/{media.length}
                    </span>
                  </>
                )}
                <span className="absolute top-2 left-2 bg-black/60 text-xs px-2 py-0.5 rounded-full flex items-center gap-1">
                  {selected?.type === 'video' ? <FormVideoIcon size="sm" /> : <FormImageIcon size="sm" />}
                  {selected?.type}
                </span>
              </div>

              {/* Editing tools */}
              <div className="surface-elevated rounded-2xl p-4 border border-[var(--ds-border)]">
                <p className="text-sm font-medium mb-3">Editing tools</p>
                {selected?.type === 'video' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setMuted(m => !m)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        {muted ? <MuteIcon size={14} /> : <VolumeIcon size={14} />} {muted ? 'Unmute preview' : 'Mute preview'}
                      </button>
                      <select
                        value={speed}
                        onChange={e => { const v = Number(e.target.value); setSpeed(v); if (videoRef.current) videoRef.current.playbackRate = v }}
                        className="bg-[var(--ds-surface-elevated)]/60 border border-[var(--ds-border)] rounded-full px-3 py-1.5 text-xs"
                      >
                        {[0.5, 1, 1.5, 2].map(s => <option key={s} value={s} className="surface-elevated">{s}x</option>)}
                      </select>
                      <button onClick={() => setFit(f => (f === 'contain' ? 'cover' : 'contain'))} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        <FormExpandIcon size={14} /> {fit === 'contain' ? 'Fill' : 'Fit'}
                      </button>
                      <button onClick={resetPreview} className="px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        Reset
                      </button>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]">
                      Trim and frame extraction are not available in this prototype. Cover uses the first available preview.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setRotation(r => (r + 90) % 360)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        <FormRotateIcon size={14} /> Rotate
                      </button>
                      <button onClick={() => setFit(f => (f === 'contain' ? 'cover' : 'contain'))} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        <FormExpandIcon size={14} /> {fit === 'contain' ? 'Fill' : 'Fit'}
                      </button>
                      <button onClick={resetPreview} className="px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)] text-xs">
                        Reset
                      </button>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]">Image filters and cropping are not available in this prototype.</p>
                  </div>
                )}
              </div>

              {/* Filmstrip */}
              <div className="surface-elevated rounded-2xl p-3 border border-[var(--ds-border)]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Media ({media.length})</span>
                  <button onClick={backToCreate} className="text-xs text-[var(--ds-accent)] hover:underline">Add more</button>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {media.map((m, idx) => (
                    <div
                      key={m.id}
                      draggable
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={e => e.preventDefault()}
                      onDrop={() => { if (dragIdx !== null && dragIdx !== idx) moveMedia(dragIdx, idx); setDragIdx(null) }}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0 border-2 cursor-move ${idx === previewIndex ? 'border-[var(--ds-accent)]' : 'border-transparent'} ${dragIdx === idx ? 'opacity-50' : ''}`}
                      onClick={() => setPreviewIndex(idx)}
                    >
                      {m.type === 'video' ? (
                        <video src={m.url} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={m.url} alt="" className="w-full h-full object-cover" />
                      )}
                      <button
                        onClick={e => { e.stopPropagation(); removeMedia(m.id) }}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 flex items-center justify-center hover:bg-black/90"
                        aria-label="Remove"
                      >
                        <FormCloseIcon size={12} />
                      </button>
                      <div className="absolute bottom-1 left-1 flex gap-0.5">
                        <button onClick={e => { e.stopPropagation(); moveMedia(idx, idx - 1) }} disabled={idx === 0} className="w-4 h-4 rounded bg-black/70 text-[8px] flex items-center justify-center disabled:opacity-30" aria-label="Move up">↑</button>
                        <button onClick={e => { e.stopPropagation(); moveMedia(idx, idx + 1) }} disabled={idx === media.length - 1} className="w-4 h-4 rounded bg-black/70 text-[8px] flex items-center justify-center disabled:opacity-30" aria-label="Move down">↓</button>
                      </div>
                      {coverIndex === idx && (
                        <span className="absolute bottom-1 right-1 bg-[var(--ds-accent)] text-[8px] px-1 rounded font-semibold">COVER</span>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-[var(--ds-text-muted)] mt-2 flex items-center gap-1">
                  <FormGripVerticalIcon size={12} /> Drag to reorder. Remove with ×.
                </p>
              </div>
            </div>

            {/* Right: details */}
            <div className="space-y-4">
              {/* Cover selection */}
              <div className="surface-elevated rounded-2xl p-4 border border-[var(--ds-border)]">
                <label className="text-sm font-medium mb-2 block">Cover selection</label>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {media.map((m, idx) => (
                    <button
                      key={m.id}
                      onClick={() => setCoverIndex(idx)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border-2 ${coverIndex === idx ? 'border-[var(--ds-accent)]' : 'border-transparent'}`}
                    >
                      {m.type === 'video' ? (
                        <video src={m.url} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={m.url} alt="" className="w-full h-full object-cover" />
                      )}
                      {coverIndex === idx && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                          <FormCheckIcon size={16} className="text-white" />
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--ds-text-muted)] mt-2">
                  {media[coverIndex]?.type === 'video'
                    ? 'Video cover uses the first available preview (no frame extraction in prototype).'
                    : 'Selected image will be used as the cover.'}
                </p>
                {/* Feed preview */}
                <div className="mt-3 p-2 rounded-xl bg-[var(--ds-surface-elevated)]/60">
                  <p className="text-xs text-[var(--ds-text-muted)] mb-1">Feed preview</p>
                  <div className="flex gap-2 items-center">
                    <div className="w-12 h-16 rounded-lg overflow-hidden flex-shrink-0">
                      {media[coverIndex]?.type === 'video' ? (
                        <video src={media[coverIndex]?.url} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={media[coverIndex]?.url} alt="" className="w-full h-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">@you</p>
                      <p className="text-[10px] text-[var(--ds-text-muted)] line-clamp-2">{caption || 'No caption'}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Caption */}
              <div className="surface-elevated rounded-2xl p-4 border border-[var(--ds-border)]">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium">Caption</label>
                  <span className={`text-xs tabular-nums ${caption.length > MAX_CAPTION ? 'text-[var(--ds-error)]' : 'text-[var(--ds-text-muted)]'}`}>
                    {caption.length}/{MAX_CAPTION}
                  </span>
                </div>
                <textarea
                  value={caption}
                  onChange={e => setCaption(e.target.value)}
                  placeholder="Write a caption..."
                  maxLength={MAX_CAPTION + 100}
                  rows={5}
                  className="w-full bg-[var(--ds-surface-elevated)]/60 border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm resize-y focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                />
                {caption.length > MAX_CAPTION && <p className="text-xs text-[var(--ds-error)] mt-1">Caption exceeds the limit.</p>}
                <p className="text-xs text-[var(--ds-text-muted)] mt-2">{mentionCount} mentions · hashtags auto-styled</p>
              </div>

              {/* Settings */}
              <div className="surface-elevated rounded-2xl p-4 border border-[var(--ds-border)] space-y-3">
                <label className="text-sm font-medium block">Post settings</label>
                <div>
                  <p className="text-xs text-[var(--ds-text-muted)] mb-1">Who can view this post</p>
                  <div className="flex gap-2 flex-wrap">
                    {([
                      { v: 'everyone', label: 'Everyone', icon: <FormGlobeIcon size={14} /> },
                      { v: 'followers', label: 'Followers', icon: <FormUsersIcon size={14} /> },
                      { v: 'onlyme', label: 'Only me', icon: <FormLockIcon size={14} /> },
                    ] as const).map(opt => (
                      <button
                        key={opt.v}
                        onClick={() => setSettings((s: PostSettings) => ({ ...s, visibility: opt.v }))}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition ${settings.visibility === opt.v ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'bg-[var(--ds-surface-elevated)]/60 hover:bg-[var(--ds-surface-elevated)]'}`}
                      >
                        {opt.icon} {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {[
                  { key: 'allowComments', label: 'Allow comments', icon: <CommentIcon size={14} /> },
                  { key: 'allowDownloads', label: 'Allow downloads', icon: <FormEyeIcon size={14} /> },
                  { key: 'allowSharing', label: 'Allow sharing', icon: <ShareIcon size={14} /> },
                  { key: 'allowRemix', label: 'Allow remix', icon: <LikeIcon size={14} /> },
                ].map(s => (
                  <div key={s.key} className="flex items-center justify-between py-1">
                    <span className="flex items-center gap-2 text-sm">{s.icon} {s.label}</span>
                    <button
                      onClick={() => setSettings((prev: PostSettings) => ({ ...prev, [s.key]: !prev[s.key as keyof PostSettings] }))}
                      className={`w-11 h-6 rounded-full transition relative ${settings[s.key as keyof PostSettings] ? 'bg-[var(--ds-accent)]' : 'bg-[var(--ds-surface-elevated)]'}`}
                      aria-label={s.label}
                    >
                      <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] transition ${settings[s.key as keyof PostSettings] ? 'left-5' : 'left-0.5'}`} />
                    </button>
                  </div>
                ))}
                <p className="text-xs text-[var(--ds-text-muted)]">Prototype settings only.</p>
              </div>

              {/* Actions */}
              <div className="surface-elevated rounded-2xl p-4 border border-[var(--ds-border)] space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => setPreviewOpen(true)}>Preview post</Button>
                  <Button onClick={continuePublish} className="flex-1">Continue to publish</Button>
                  <Button variant="ghost" onClick={backToCreate}>Back to edit</Button>
                </div>
                <div className="flex items-center justify-between text-xs text-[var(--ds-text-muted)]">
                  <button onClick={() => { try { localStorage.removeItem('tiknp_upload_draft'); setDraftMsg('Draft deleted.') } catch {} }} className="hover:text-[var(--ds-text-secondary)]">Delete draft</button>
                  <span>Stored locally only</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Preview modal */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} title="Post preview">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Avatar src="https://i.pravatar.cc/100?img=1" size={32} alt="You" />
            <div>
              <p className="text-sm font-semibold">@you</p>
              <p className="text-xs text-[var(--ds-text-muted)]">{settings.visibility === 'everyone' ? 'Everyone' : settings.visibility === 'followers' ? 'Followers' : 'Only me'}</p>
            </div>
          </div>
          <div className="relative bg-black rounded-xl overflow-hidden aspect-video">
            {media[previewIndex]?.type === 'video' ? (
              <video src={media[previewIndex]?.url} className="w-full h-full object-contain" controls playsInline />
            ) : (
              <img src={media[previewIndex]?.url} alt="" className="w-full h-full object-contain" />
            )}
            {media.length > 1 && (
              <span className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/60 text-xs px-2 py-0.5 rounded-full">
                {previewIndex + 1}/{media.length}
              </span>
            )}
          </div>
          {media.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {media.map((m, idx) => (
                <button key={m.id} onClick={() => setPreviewIndex(idx)} className={`w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 border-2 ${idx === previewIndex ? 'border-[var(--ds-accent)]' : 'border-transparent'}`}>
                  {m.type === 'video' ? <video src={m.url} className="w-full h-full object-cover" muted /> : <img src={m.url} alt="" className="w-full h-full object-cover" />}
                </button>
              ))}
            </div>
          )}
          <p className="text-sm leading-relaxed whitespace-pre-wrap">{highlightedCaption}</p>
          <div className="flex items-center gap-4 text-[var(--ds-text-muted)] text-xs">
            <span className="flex items-center gap-1"><LikeIcon size={12} /> 0</span>
            <span className="flex items-center gap-1"><CommentIcon size={12} /> 0</span>
            <span className="flex items-center gap-1"><ShareIcon size={12} /> 0</span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPreviewOpen(false)}>Close</Button>
            <Button onClick={() => setPreviewOpen(false)}>Edit</Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}

function EmptyState({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 text-[var(--ds-text-secondary)]">
      <h3 className="text-lg font-semibold text-[var(--ds-text-primary)]">{title}</h3>
      {desc && <p className="text-sm mt-2 max-w-sm">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
