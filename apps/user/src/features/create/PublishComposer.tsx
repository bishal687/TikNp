import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Globe2,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Music2,
  Type,
  Users,
  X,
} from 'lucide-react'
import { useVideoUpload, type VisibilityOption } from '../../hooks/useVideoUpload'
import type { EditorResult } from './editor/types'

export interface PublishWorkflowDetails {
  caption: string
  visibility: VisibilityOption
}

export interface PublishWorkflowState {
  step: ReturnType<typeof useVideoUpload>['step']
  postId: string | null
  mediaId: string | null
  error: string | null
}

export interface PublishTerminalResult {
  kind: 'published'
  postId: string
  completedAt: string
}

type PublishSheet = 'caption' | 'privacy' | null

const VISIBILITY: Array<{ value: VisibilityOption; label: string; description: string; icon: typeof Globe2 }> = [
  { value: 'public', label: 'Everyone', description: 'Anyone on TikNP can watch', icon: Globe2 },
  { value: 'followers_only', label: 'Followers', description: 'Only people who follow you', icon: Users },
  { value: 'private', label: 'Private', description: 'Only you can watch', icon: LockKeyhole },
]

export function PublishComposer({
  result,
  initialCaption = '',
  initialVisibility = 'public',
  statusMessage,
  onBack,
  onDetailsChange,
  onUploadStateChange,
  onTerminalResult,
}: {
  result: EditorResult
  initialCaption?: string
  initialVisibility?: VisibilityOption
  statusMessage?: string | null
  onBack: () => void
  onDetailsChange?: (details: PublishWorkflowDetails) => void
  onUploadStateChange?: (state: PublishWorkflowState) => void
  onTerminalResult?: (result: PublishTerminalResult) => void
}) {
  const titleId = useId()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const [sheet, setSheet] = useState<PublishSheet>(null)
  const upload = useVideoUpload({ caption: initialCaption, visibility: initialVisibility })
  const uploadRef = useRef(upload)
  uploadRef.current = upload
  const selectedVisibility = VISIBILITY.find(option => option.value === upload.visibility) ?? VISIBILITY[0]
  const VisibilityIcon = selectedVisibility.icon
  const busy = upload.isUploading
  const overLimit = upload.caption.length > 4000

  useEffect(() => {
    const currentUpload = uploadRef.current
    void currentUpload.selectFile(result.file, { duration: result.duration, width: result.width, height: result.height })
    currentUpload.selectCover(result.cover)
  }, [result])

  useEffect(() => {
    onDetailsChange?.({ caption: upload.caption, visibility: upload.visibility })
  }, [onDetailsChange, upload.caption, upload.visibility])

  useEffect(() => {
    onUploadStateChange?.({ step: upload.step, postId: upload.postId, mediaId: upload.mediaId, error: upload.error })
  }, [onUploadStateChange, upload.error, upload.mediaId, upload.postId, upload.step])

  useEffect(() => {
    if (upload.step !== 'success' || upload.successKind !== 'published' || !upload.postId) return
    onTerminalResult?.({ kind: 'published', postId: upload.postId, completedAt: new Date().toISOString() })
  }, [onTerminalResult, upload.postId, upload.step, upload.successKind])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    rootRef.current?.querySelector<HTMLElement>('button')?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        if (sheet) setSheet(null)
        else onBack()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [busy, onBack, sheet])

  const progressLabel = upload.step === 'processing'
    ? 'Processing your video…'
    : upload.step === 'publishing'
      ? 'Publishing…'
      : `Uploading ${upload.progress.percent}%`

  return (
    <div ref={rootRef} className="create-v1 fixed inset-0 z-[100] overflow-hidden text-white" style={{background:'radial-gradient(ellipse at 50% 0%, rgba(242,56,104,0.14), transparent 55%), #07080f)'}} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 flex items-center justify-center bg-black px-16 pb-40 pt-24 sm:px-24">
        <div className="relative h-full max-h-full overflow-hidden rounded-[22px] bg-neutral-950 shadow-2xl" style={{ aspectRatio: '9 / 16' }}>
          {upload.previewUrl ? (
            <video src={upload.previewUrl} autoPlay muted loop playsInline className="h-full w-full object-cover" aria-label="Video publish preview" />
          ) : (
            <div className="grid h-full place-items-center"><LoaderCircle className="animate-spin text-white/60" /></div>
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/55 to-transparent" />
          {result.project.music && <div className="absolute bottom-4 left-3 flex max-w-[85%] items-center gap-2 rounded-full bg-black/45 px-3 py-2 text-[11px] font-semibold backdrop-blur-md"><Music2 size={14} /><span className="truncate">{result.project.music.title}</span></div>}
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/85 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-black via-black/85 to-transparent" />

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onBack} disabled={busy} className="grid h-11 w-11 place-items-center rounded-full bg-black/30 backdrop-blur-md disabled:opacity-35" aria-label="Back to editor"><ArrowLeft size={21} /></button>
        <div className="text-center"><h1 id={titleId} className="text-base font-bold">Publish</h1><p className="text-[10px] text-white/50">{result.width} × {result.height} · {Math.round(result.duration)}s</p></div>
        <button type="button" onClick={() => void upload.saveDraft()} disabled={!upload.canPublish || busy} className="min-h-11 rounded-full bg-white/10 px-4 text-xs font-bold backdrop-blur-md disabled:opacity-35">Draft</button>
      </header>

      {(statusMessage || upload.error || upload.coverError) && (
        <div role={upload.error ? 'alert' : 'status'} className={`absolute inset-x-3 top-[calc(max(1rem,env(safe-area-inset-top))+4.5rem)] z-20 mx-auto max-w-xl rounded-xl border px-3 py-2 text-center text-xs ${upload.error ? 'border-red-400/30 bg-red-950/90 text-red-100' : 'border-amber-300/25 bg-black/90 text-amber-50'}`}>
          {upload.error || upload.coverError || statusMessage}
          {upload.error && <button type="button" onClick={() => void upload.retry()} className="ml-2 font-bold underline">Retry</button>}
        </div>
      )}

      {!busy && upload.step !== 'success' && (
        <>
          <div className="absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-3" aria-label="Publish options">
            <button type="button" onClick={() => setSheet('caption')} className="flex min-h-14 min-w-14 flex-col items-center gap-1 rounded-full bg-black/30 text-[9px] font-semibold backdrop-blur-md"><span className="grid h-10 w-10 place-items-center"><Type size={21} /></span>Caption</button>
            <button type="button" onClick={() => setSheet('privacy')} className="flex min-h-14 min-w-14 flex-col items-center gap-1 rounded-full bg-black/30 text-[9px] font-semibold backdrop-blur-md"><span className="grid h-10 w-10 place-items-center"><VisibilityIcon size={21} /></span>Privacy</button>
            <button type="button" onClick={() => coverInputRef.current?.click()} className="flex min-h-14 min-w-14 flex-col items-center gap-1 rounded-full bg-black/30 text-[9px] font-semibold backdrop-blur-md"><span className="grid h-10 w-10 place-items-center"><ImagePlus size={21} /></span>Cover</button>
          </div>
          <input ref={coverInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="Choose a custom cover" onChange={event => { upload.selectCover(event.target.files?.[0] ?? null); event.target.value = '' }} />

          <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto max-w-lg rounded-2xl border border-white/12 bg-black/65 p-3 backdrop-blur-xl">
              <label htmlFor={`${titleId}-caption`} className="sr-only">Caption</label>
              <textarea id={`${titleId}-caption`} value={upload.caption} onChange={event => upload.setCaption(event.target.value)} maxLength={4100} rows={2} placeholder="Describe your video… #hashtag @mention" className="max-h-28 min-h-[52px] w-full resize-none bg-transparent text-sm leading-relaxed text-white outline-none placeholder:text-white/40" />
              <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-2">
                <button type="button" onClick={() => setSheet('privacy')} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left text-xs font-semibold text-white/75"><VisibilityIcon size={17} className="shrink-0" /><span className="truncate">{selectedVisibility.label}</span><ChevronRight size={14} className="ml-auto shrink-0" /></button>
                <button type="button" onClick={() => void upload.publish()} disabled={!upload.canPublish || overLimit} className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-black text-white transition active:scale-95 disabled:opacity-40" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.22)'}}>Post <ChevronRight size={17} /></button>
              </div>
              {overLimit && <p className="mt-1 text-[10px] text-red-300">Caption must be 4,000 characters or fewer.</p>}
            </div>
          </div>
        </>
      )}

      {busy && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/85 p-6 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Upload progress">
          <div className="w-full max-w-xs text-center"><LoaderCircle className="mx-auto h-10 w-10 animate-spin" style={{color:'var(--create-primary, #F23868)'}} /><h2 className="mt-5 text-xl font-bold">{progressLabel}</h2><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-all" style={{width:`${upload.progress.percent}%`, background:'linear-gradient(90deg, #F23868, #FF5C9E, #B388FF)', boxShadow:'0 0 12px rgba(242,56,104,0.6)'}} /></div><p className="mt-3 text-xs text-white/50">Keep this screen open while your video uploads and processes.</p></div>
        </div>
      )}

      {upload.step === 'success' && upload.successKind === 'draft' && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/85 p-6 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Draft saved">
          <div className="w-full max-w-sm text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><Check size={28} /></div><h2 className="mt-5 text-xl font-bold">Draft saved</h2><p className="mt-2 text-sm text-white/55">Your video and cover are stored as a draft. Publish it now or find it in your drafts.</p><div className="mt-6 flex flex-col gap-2"><button type="button" onClick={() => navigate('/drafts')} className="min-h-11 rounded-xl px-5 text-sm font-black text-white transition active:scale-[0.98]" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.45)'}}>Go to drafts</button><div className="flex gap-3"><button type="button" onClick={onBack} className="min-h-11 flex-1 rounded-xl border border-white/15 text-sm font-semibold">Edit</button><button type="button" onClick={() => void upload.publish()} className="min-h-11 flex-1 rounded-xl bg-white/10 text-sm font-bold">Publish now</button></div></div></div>
        </div>
      )}

      {sheet && !busy && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/60" onMouseDown={event => { if (event.target === event.currentTarget) setSheet(null) }}>
          <section className="max-h-[60dvh] w-full overflow-y-auto rounded-t-[28px] border-t border-white/15 bg-[#111216] px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl" role="dialog" aria-modal="true" aria-label={sheet === 'caption' ? 'Edit caption' : 'Privacy'}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{sheet === 'caption' ? 'Caption' : 'Who can watch?'}</h2><button type="button" onClick={() => setSheet(null)} className="grid h-11 w-11 place-items-center rounded-full bg-white/8" aria-label="Close panel"><X size={20} /></button></div>
            {sheet === 'caption' && <><textarea autoFocus value={upload.caption} onChange={event => upload.setCaption(event.target.value)} maxLength={4100} rows={6} placeholder="Describe your video…" className="w-full resize-none rounded-2xl border border-white/12 bg-white/5 p-4 text-sm outline-none focus:border-white/35" /><div className="mt-2 flex justify-between text-xs text-white/45"><span>#hashtags and @mentions are detected</span><span>{upload.caption.length}/4000</span></div><button type="button" onClick={() => setSheet(null)} className="mt-5 min-h-11 w-full rounded-xl bg-white text-sm font-bold text-black">Done</button></>}
            {sheet === 'privacy' && <div className="space-y-2">{VISIBILITY.map(option => { const Icon = option.icon; const selected = upload.visibility === option.value; return <button key={option.value} type="button" role="radio" aria-checked={selected} onClick={() => { upload.setVisibility(option.value); setSheet(null) }} className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl border p-3 text-left ${selected ? 'border-white/40 bg-white/10' : 'border-white/10 bg-white/4'}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/8"><Icon size={20} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{option.label}</span><span className="block text-xs text-white/45">{option.description}</span></span>{selected && <Check size={19} />}</button> })}</div>}
          </section>
        </div>
      )}
    </div>
  )
}
