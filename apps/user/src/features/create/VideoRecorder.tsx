import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  Gauge,
  LoaderCircle,
  Music2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Upload,
  Volume2,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react'
import {
  BackIcon,
  LiveCameraOffIcon,
  PauseIcon,
  PlayIcon,
  RecordingIcon,
  UploadIcon,
} from '../../components/icons'
import { Button } from '../../components/ui'
import { BUILTIN_MUSIC } from './editor/builtin-music'
import { createInitialProject, getOutputDimensions } from './editor/model'
import { drawEditorFrame } from './editor/render'
import type { EditorProject, FilterId, MusicSelection } from './editor/types'
import { searchMusicTracks, type MusicTrack } from './music-api'
import { PresetLibrary } from './PresetLibrary'
import { MAX_RECORDING_SECONDS, formatRecordingTime } from './recording-utils'
import { useVideoRecorder } from './useVideoRecorder'

const FILTERS: Array<{ id: FilterId; name: string; background: string }> = [
  { id: 'original', name: 'Original', background: 'linear-gradient(145deg,#94a3b8,#334155)' },
  { id: 'warm', name: 'Warm', background: 'linear-gradient(145deg,#fde68a,#c2410c)' },
  { id: 'cool', name: 'Cool', background: 'linear-gradient(145deg,#a5f3fc,#2563eb)' },
  { id: 'mono', name: 'Mono', background: 'linear-gradient(145deg,#f3f4f6,#171717)' },
  { id: 'fade', name: 'Fade', background: 'linear-gradient(145deg,#d6c7b5,#756557)' },
  { id: 'vivid', name: 'Vivid', background: 'linear-gradient(145deg,#f472b6,#8b5cf6 50%,#06b6d4)' },
]

type RecorderSheet = 'sound' | 'filters' | 'effects' | null

export function VideoRecorder({
  initialProject,
  onClose,
  onUpload,
  onRecorded,
  onProjectChange,
  statusMessage,
}: {
  initialProject?: EditorProject
  onClose: () => void
  onUpload: () => void
  onRecorded: (file: File) => void
  onProjectChange?: (project: EditorProject) => void
  statusMessage?: string | null
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reviewVideoRef = useRef<HTMLVideoElement>(null)
  const [reviewPlaying, setReviewPlaying] = useState(false)
  const [reviewCurrentTime, setReviewCurrentTime] = useState(0)
  const [reviewDuration, setReviewDuration] = useState(0)
  const [sheet, setSheet] = useState<RecorderSheet>(null)
  const [unavailableNotice, setUnavailableNotice] = useState('')
  const [musicQuery, setMusicQuery] = useState('')
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([])
  const [musicLoading, setMusicLoading] = useState(false)
  const [musicLoaded, setMusicLoaded] = useState(false)
  const [musicError, setMusicError] = useState('')
  const [project, setProjectState] = useState<EditorProject>(() => initialProject ?? createInitialProject(MAX_RECORDING_SECONDS))
  const {
    phase,
    error,
    elapsedSeconds,
    timerLabel,
    stream,
    facingMode,
    recordedFile,
    recordingUrl,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    flipCamera,
    retake,
    requestCamera,
  } = useVideoRecorder()

  const setProject = useCallback((next: EditorProject | ((previous: EditorProject) => EditorProject)) => {
    setProjectState(previous => {
      const value = typeof next === 'function' ? next(previous) : next
      onProjectChange?.(value)
      return value
    })
  }, [onProjectChange])

  useEffect(() => {
    const selectedMusic = initialProject?.music
    if (!selectedMusic) return
    setProject(previous => (
      previous.music?.source === selectedMusic.source && previous.music.id === selectedMusic.id
        ? previous
        : { ...previous, music: selectedMusic }
    ))
  }, [initialProject, setProject])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !stream || phase === 'review') return
    video.srcObject = stream
    void video.play().catch(() => {})
    return () => {
      if (video.srcObject === stream) video.srcObject = null
    }
  }, [phase, stream])

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !stream || phase === 'review' || phase === 'error') return
    const context = canvas.getContext('2d')
    if (!context) return
    let frame = 0
    let disposed = false
    const render = () => {
      if (disposed || video.readyState < 2 || video.videoWidth <= 0) {
        frame = window.requestAnimationFrame(render)
        return
      }
      const size = getOutputDimensions(video.videoWidth, video.videoHeight)
      const scale = Math.min(1, 720 / Math.max(size.width, size.height))
      const width = Math.max(2, Math.round(size.width * scale / 2) * 2)
      const height = Math.max(2, Math.round(size.height * scale / 2) * 2)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      drawEditorFrame(context, video, { ...project, overlays: [] }, elapsedSeconds, width, height)
      frame = window.requestAnimationFrame(render)
    }
    frame = window.requestAnimationFrame(render)
    return () => {
      disposed = true
      window.cancelAnimationFrame(frame)
    }
  }, [elapsedSeconds, phase, project, stream])

  useEffect(() => {
    if (sheet !== 'sound' || musicLoaded) return
    let active = true
    setMusicLoading(true)
    setMusicError('')
    void searchMusicTracks('').then(result => {
      if (!active) return
      setMusicTracks(result.items)
      setMusicLoaded(true)
    }).catch(() => {
      if (!active) return
      setMusicError('The music catalog is unavailable. TikNP Originals still work.')
      setMusicLoaded(true)
    }).finally(() => {
      if (active) setMusicLoading(false)
    })
    return () => { active = false }
  }, [musicLoaded, sheet])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.querySelector<HTMLElement>('button')?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (sheet) setSheet(null)
        else onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])') ?? [])
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, sheet])

  useEffect(() => {
    if (!unavailableNotice) return
    const timeout = window.setTimeout(() => setUnavailableNotice(''), 3200)
    return () => window.clearTimeout(timeout)
  }, [unavailableNotice])

  const isRecording = phase === 'recording' || phase === 'paused'
  const showLivePreview = !!stream && phase !== 'review' && phase !== 'error'
  const closeLabel = phase === 'review' ? 'Discard recording and close recorder' : 'Close recorder'
  const railButtonClass = 'grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[rgba(242,56,104,0.3)] text-[#FF8FAB] backdrop-blur-xl transition-all duration-[var(--ds-motion-fast)] hover:border-[rgba(242,56,104,0.55)] hover:text-white hover:shadow-[0_0_18px_rgba(242,56,104,0.35)] active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-35'

  const selectMusic = (music: MusicSelection) => {
    setProject(previous => ({ ...previous, music }))
    setSheet(null)
  }

  const searchMusic = async (event: FormEvent) => {
    event.preventDefault()
    setMusicLoading(true)
    setMusicError('')
    try {
      const result = await searchMusicTracks(musicQuery)
      setMusicTracks(result.items)
      setMusicLoaded(true)
    } catch {
      setMusicError('The music catalog is unavailable. TikNP Originals still work.')
    } finally {
      setMusicLoading(false)
    }
  }

  const toggleReviewPlayback = () => {
    const video = reviewVideoRef.current
    if (!video) return
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0
      void video.play().catch(() => {})
    } else video.pause()
  }

  return (
    <div ref={panelRef} className="create-v1 fixed inset-0 z-[100] overflow-hidden text-white" style={{background:'radial-gradient(ellipse at 50% 0%, rgba(242,56,104,0.12), transparent 55%), #07080f)'}} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      {showLivePreview && (
        <>
          <video ref={videoRef} autoPlay playsInline muted className="pointer-events-none absolute left-0 top-0 h-px w-px opacity-0" aria-label="Live camera source" />
          <canvas ref={canvasRef} className="h-full w-full object-cover" aria-label="Live camera preview" />
        </>
      )}

      {phase === 'review' && recordingUrl && (
        <div className="absolute inset-0 bg-black">
          <video ref={reviewVideoRef} src={recordingUrl} playsInline className="h-full w-full object-cover" aria-label="Recorded video preview" onLoadedMetadata={event => { setReviewDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : elapsedSeconds); setReviewCurrentTime(0) }} onTimeUpdate={event => setReviewCurrentTime(event.currentTarget.currentTime)} onPlay={() => setReviewPlaying(true)} onPause={() => setReviewPlaying(false)} onEnded={() => setReviewPlaying(false)} />
          <button type="button" onClick={toggleReviewPlayback} className="absolute inset-0 z-[1] grid place-items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]" aria-label={reviewPlaying ? 'Pause recording preview' : 'Play recording preview'}>
            <span className={`grid h-16 w-16 place-items-center rounded-full border border-white/25 bg-black/45 backdrop-blur-md transition-opacity ${reviewPlaying ? 'opacity-0' : 'opacity-100'}`} aria-hidden="true">{reviewPlaying ? <PauseIcon size="xl" color="inherit" duotone={false} /> : <PlayIcon size="xl" color="inherit" duotone={false} />}</span>
          </button>
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-black/85 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-96 bg-gradient-to-t from-black/95 via-black/55 to-transparent" />

      <header className="absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} className={railButtonClass} aria-label={closeLabel}><BackIcon size="lg" color="inherit" duotone={false} /></button>
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h1 id={titleId} className="sr-only">{phase === 'review' ? 'Review recording' : 'Record video'}</h1>
          {phase !== 'review' && phase !== 'requesting' && phase !== 'error' && (
            <div className="flex rounded-full border border-[rgba(242,56,104,0.3)] bg-[rgba(10,8,18,0.5)] p-1 backdrop-blur-xl" role="tablist" aria-label="Recorder mode" style={{boxShadow:'0 0 20px rgba(242,56,104,0.08)'}}>
              <button type="button" role="tab" aria-selected={sheet !== 'effects'} onClick={() => setSheet(null)} className={`min-h-11 rounded-full px-4 text-xs font-bold transition-all ${sheet !== 'effects' ? 'text-white' : 'text-white/65'}`} style={sheet !== 'effects' ? {background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.75))', boxShadow:'0 0 14px rgba(242,56,104,0.4)'} : undefined}>Camera</button>
              <button type="button" role="tab" aria-selected={sheet === 'effects'} onClick={() => setSheet('effects')} className={`min-h-11 rounded-full px-4 text-xs font-bold transition-all ${sheet === 'effects' ? 'text-white' : 'text-white/65'}`} style={sheet === 'effects' ? {background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.75))', boxShadow:'0 0 14px rgba(242,56,104,0.4)'} : undefined}>Templates</button>
            </div>
          )}
          {phase !== 'requesting' && phase !== 'error' && phase !== 'review' && (
            <div className={`mt-3 flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums ${isRecording ? 'bg-black/40' : 'bg-black/20'}`} role="timer" aria-label={`${elapsedSeconds} of ${MAX_RECORDING_SECONDS} seconds recorded`}>
              {phase === 'recording' && <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />}
              {phase === 'paused' && <PauseIcon size={14} color="inherit" duotone={false} />}
              {timerLabel} / {formatRecordingTime(MAX_RECORDING_SECONDS)}
            </div>
          )}
        </div>
        <button type="button" onClick={() => setSheet('sound')} disabled={phase === 'requesting' || phase === 'stopping' || phase === 'review'} className={`${railButtonClass} relative`} aria-label="Add sound"><Music2 size={21} />{project.music && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-black bg-emerald-400" />}</button>
      </header>

      {(statusMessage || unavailableNotice) && (
        <div role="status" className="pointer-events-none absolute inset-x-3 top-[calc(max(1rem,env(safe-area-inset-top))+7.5rem)] z-30 mx-auto max-w-xl rounded-xl border border-amber-300/25 bg-black/85 px-3 py-2 text-center text-xs leading-relaxed text-amber-50 backdrop-blur-md">{unavailableNotice || statusMessage}</div>
      )}

      {phase === 'requesting' && <div className="absolute inset-0 grid place-items-center px-6 text-center" role="status"><div><LoaderCircle className="mx-auto h-10 w-10 animate-spin" /><p className="mt-4 font-semibold">Starting camera…</p><p className="mt-1 text-sm text-white/70">Allow camera and microphone access to record.</p></div></div>}
      {phase === 'stopping' && <div className="absolute inset-0 grid place-items-center bg-black/45 px-6 text-center" role="status"><div><LoaderCircle className="mx-auto h-10 w-10 animate-spin" /><p className="mt-4 font-semibold">Saving recording…</p></div></div>}

      {phase === 'error' && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-black/80 px-5 py-24">
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-neutral-950 p-6 text-center shadow-2xl" role="alert"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-red-500/15 text-red-400"><LiveCameraOffIcon size="xl" color="error" duotone={false} /></div><h2 className="text-lg font-bold">Recording unavailable</h2><p className="mt-2 text-sm leading-relaxed text-white/65">{error}</p><div className="mt-6 flex flex-col gap-3"><Button onClick={onUpload} iconLeft={<UploadIcon size="sm" color="inherit" duotone={false} />}>Upload from device</Button><Button variant="outline" onClick={requestCamera}>Try camera again</Button><Button variant="ghost" onClick={onClose}>Cancel</Button></div></div>
        </div>
      )}

      {(phase === 'ready' || isRecording) && (
        <>
          <div className="absolute bottom-[12.5rem] right-3 top-[calc(max(1rem,env(safe-area-inset-top))+7rem)] z-10 flex flex-col items-center gap-3 overflow-y-auto [scrollbar-width:none]" aria-label="Recorder tools">
            <button type="button" onClick={flipCamera} disabled={isRecording} className={railButtonClass} aria-label={`Flip to ${facingMode === 'environment' ? 'front' : 'rear'} camera`}><RefreshCw size={21} /></button>
            <button type="button" aria-disabled="true" onClick={() => setUnavailableNotice('Playback speed is coming in a later update.')} className={`${railButtonClass} cursor-not-allowed opacity-55`} aria-label="Speed, coming soon" aria-describedby="recorder-upcoming"><Gauge size={21} /></button>
            <button type="button" onClick={() => setSheet('filters')} disabled={isRecording} className={`${railButtonClass} relative`} aria-label="Filters">{project.filter !== 'original' && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-cyan-300" />}<SlidersHorizontal size={21} /></button>
            <button type="button" aria-disabled="true" onClick={() => setUnavailableNotice('Retouch is coming in a later update.')} className={`${railButtonClass} cursor-not-allowed opacity-55`} aria-label="Retouch, coming soon" aria-describedby="recorder-upcoming"><Sparkles size={21} /></button>
            <button type="button" aria-disabled="true" onClick={() => setUnavailableNotice('Countdown timer is coming in a later update.')} className={`${railButtonClass} cursor-not-allowed opacity-55`} aria-label="Timer, coming soon" aria-describedby="recorder-upcoming"><Timer size={21} /></button>
            <button type="button" aria-disabled="true" onClick={() => setUnavailableNotice('Flash is coming in a later update.')} className={`${railButtonClass} cursor-not-allowed opacity-55`} aria-label="Flash, coming soon" aria-describedby="recorder-upcoming"><Zap size={21} /></button>
            <span id="recorder-upcoming" className="sr-only">This control is not available yet.</span>
          </div>

          <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-5 flex max-w-[240px] items-center justify-center gap-2" role="group" aria-label="Recording duration">
              {[{ value: 15, label: '15s' }, { value: 60, label: '60s' }, { value: 180, label: '3m' }].map(option => {
                const available = option.value === MAX_RECORDING_SECONDS
                return <button key={option.value} type="button" aria-disabled={!available || undefined} aria-label={available ? '60 second recording' : `${option.label} recording, coming soon`} onClick={() => !available && setUnavailableNotice(`${option.label} recording is coming in a later update.`)} aria-pressed={available} className={`min-h-11 min-w-[62px] rounded-full px-3 text-xs font-bold transition ${available ? 'bg-white text-black' : 'cursor-not-allowed bg-black/35 text-white/45'}`}>{option.label}</button>
              })}
            </div>
            <div className="mx-auto flex max-w-sm items-center justify-between gap-4">
              <button type="button" onClick={() => setSheet('effects')} disabled={isRecording} className="flex min-h-14 min-w-[62px] flex-col items-center gap-1 text-[10px] font-semibold text-white disabled:opacity-35" aria-label="Effects"><span className="grid h-11 w-11 place-items-center rounded-full border border-[rgba(242,56,104,0.3)] bg-[rgba(242,56,104,0.1)] text-[#FF8FAB] backdrop-blur-xl transition-all hover:border-[rgba(242,56,104,0.55)] hover:text-white hover:shadow-[0_0_16px_rgba(242,56,104,0.3)]"><WandSparkles size={21} /></span>Effects</button>
              {phase === 'ready' ? (
                <button type="button" onClick={startRecording} className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full border-4 transition-transform active:scale-90 focus-visible:outline-none" style={{borderColor:'rgba(255,255,255,0.85)', background:'rgba(5,7,13,0.4)', boxShadow:'0 0 0 4px rgba(242,56,104,0.18), 0 0 28px rgba(242,56,104,0.35)'}} aria-label="Start recording"><span className="h-[54px] w-[54px] rounded-full" style={{background:'var(--lv-grad-pink-hot, linear-gradient(135deg,#F23868,#FF5C9E))', boxShadow:'0 0 20px rgba(242,56,104,0.7)'}} /></button>
              ) : (
                <div className="flex items-center gap-5">
                  <button type="button" onClick={phase === 'paused' ? resumeRecording : pauseRecording} className={railButtonClass} aria-label={phase === 'paused' ? 'Resume recording' : 'Pause recording'}>{phase === 'paused' ? <PlayIcon size="lg" color="inherit" duotone={false} /> : <PauseIcon size="lg" color="inherit" duotone={false} />}</button>
                  <button type="button" onClick={stopRecording} className="grid h-[76px] w-[76px] shrink-0 place-items-center rounded-full border-4 border-white bg-black/15 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Stop recording"><span className="h-6 w-6 rounded-md bg-red-500" /></button>
                </div>
              )}
              <button type="button" onClick={onUpload} disabled={isRecording} className="flex min-h-14 min-w-[62px] flex-col items-center gap-1 text-[10px] font-semibold text-white disabled:opacity-35" aria-label="Upload from device"><span className="grid h-11 w-11 place-items-center rounded-full border border-[rgba(37,244,238,0.3)] bg-[rgba(37,244,238,0.08)] text-[#7DF9F4] backdrop-blur-xl transition-all hover:border-[rgba(37,244,238,0.55)] hover:shadow-[0_0_16px_rgba(37,244,238,0.3)]"><Upload size={21} /></span>Upload</button>
            </div>
            <p className="mt-3 text-center text-[10px] text-white/55">Looks and sound are added when your video is published.</p>
          </div>
        </>
      )}

      {phase === 'review' && recordedFile && (
        <div className="absolute inset-x-0 bottom-0 z-10 border-t border-white/15 bg-neutral-950/95 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur-xl">
          <div className="mx-auto max-w-sm"><div className="mb-2 flex items-center justify-center gap-2 text-xs text-white/65"><RecordingIcon size="sm" color="error" duotone={false} /><span>{timerLabel} recorded</span></div><input type="range" min={0} max={Math.max(1, reviewDuration || elapsedSeconds)} step={0.05} value={Math.min(reviewCurrentTime, reviewDuration || elapsedSeconds)} onChange={event => { const next = Number(event.target.value); if (reviewVideoRef.current) reviewVideoRef.current.currentTime = next; setReviewCurrentTime(next) }} className="h-5 w-full accent-white" aria-label="Recording preview position" /><div className="mt-3 flex gap-3"><Button variant="outline" onClick={() => { setReviewPlaying(false); setReviewCurrentTime(0); retake() }} className="flex-1">Retake</Button><Button onClick={() => onRecorded(recordedFile)} className="flex-1">Use video</Button></div><button type="button" onClick={onClose} className="mt-2 min-h-10 w-full text-sm font-semibold text-white/60">Discard recording</button></div>
        </div>
      )}

      {sheet && phase !== 'review' && (
        <div className="absolute inset-0 z-40 flex items-end bg-black/55" onMouseDown={event => { if (event.target === event.currentTarget) setSheet(null) }}>
          <section className="max-h-[58dvh] w-full overflow-y-auto rounded-t-[28px] border-t px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 text-white shadow-2xl lv-scroll" style={{borderColor:'rgba(255,255,255,0.12)', background:'linear-gradient(180deg, #151824 0%, #0e1019 100%)', animation:'lv-sheet-up 0.4s cubic-bezier(0.34,1.56,0.64,1)'}} role="dialog" aria-modal="true" aria-label={sheet === 'sound' ? 'Add sound' : sheet === 'filters' ? 'Filters' : 'Effects and templates'}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">{sheet === 'sound' ? 'Add sound' : sheet === 'filters' ? 'Filters' : 'Effects & templates'}</h2><p className="mt-0.5 text-xs text-white/45">{sheet === 'sound' ? 'Music is mixed into the final video.' : 'Preview a look, then record or continue.'}</p></div><button type="button" onClick={() => setSheet(null)} className="grid h-11 w-11 place-items-center rounded-full bg-white/8 text-white/70" aria-label="Close tool panel"><X size={20} /></button></div>

            {sheet === 'filters' && <><div className="grid grid-cols-6 gap-2">{FILTERS.map(filter => <button key={filter.id} type="button" onClick={() => setProject(previous => ({ ...previous, filter: filter.id }))} aria-pressed={project.filter === filter.id} className="flex min-w-0 flex-col items-center gap-2 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><span className={`relative grid h-12 w-12 place-items-center rounded-full border-2 ${project.filter === filter.id ? 'border-white' : 'border-white/15'}`} style={{ background: filter.background }}>{project.filter === filter.id && <Check size={19} />}</span><span className={`text-[10px] font-semibold ${project.filter === filter.id ? 'text-white' : 'text-white/50'}`}>{filter.name}</span></button>)}</div><label className="mt-5 block text-xs font-semibold text-white/65">Strength <span className="float-right text-white">{Math.round(project.intensity * 100)}%</span><input type="range" min={0} max={1} step={0.01} value={project.intensity} disabled={project.filter === 'original'} onChange={event => setProject(previous => ({ ...previous, intensity: Number(event.target.value) }))} className="mt-2 h-6 w-full accent-white" /></label></>}

            {sheet === 'effects' && <PresetLibrary project={project} videoRef={videoRef} sourceUrl="" disabled={false} onSelect={presetId => setProject(previous => ({ ...previous, presetId }))} onIntensityChange={presetIntensity => setProject(previous => ({ ...previous, presetIntensity }))} onContinueOriginal={() => { setProject(previous => ({ ...previous, presetId: 'clean', filter: 'original' })); setSheet(null) }} />}

            {sheet === 'sound' && <>
              {project.music && <div className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-300/25 bg-emerald-400/10 p-3"><Volume2 className="text-emerald-300" size={21} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{project.music.title}</p><p className="truncate text-xs text-white/45">{project.music.artist}</p></div><button type="button" onClick={() => setProject(previous => ({ ...previous, music: null }))} className="grid h-10 w-10 place-items-center rounded-full text-white/60" aria-label="Remove selected music"><X size={18} /></button></div>}
              <form onSubmit={searchMusic} className="mb-4 flex gap-2"><label className="relative min-w-0 flex-1"><span className="sr-only">Search music</span><Search className="absolute left-3 top-3.5 text-white/35" size={16} /><input value={musicQuery} onChange={event => setMusicQuery(event.target.value)} placeholder="Search sounds…" className="h-11 w-full rounded-xl border border-white/10 bg-white/6 pl-9 pr-3 text-sm outline-none focus:border-white/40" /></label><button type="submit" disabled={musicLoading} className="grid h-11 w-11 place-items-center rounded-xl bg-white text-black disabled:opacity-50" aria-label="Search music catalog">{musicLoading ? <LoaderCircle className="animate-spin" size={18} /> : <Search size={18} />}</button></form>
              {musicError && <p className="mb-3 text-xs text-amber-200">{musicError}</p>}
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-white/40">TikNP Originals</h3>
              <div className="mb-5 grid grid-cols-2 gap-2">{BUILTIN_MUSIC.map(music => { const selected = project.music?.generatorId === music.id; return <button key={music.id} type="button" onClick={() => selectMusic({ source: 'builtin', id: music.id, title: music.title, artist: music.artist, license: music.license, generatorId: music.id, offset: 0, volume: 0.55, duration: music.duration })} aria-pressed={selected} className={`flex min-h-[58px] items-center gap-2 rounded-xl border p-2.5 text-left ${selected ? 'border-emerald-300/50 bg-emerald-400/10' : 'border-white/10 bg-white/4'}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10"><Music2 size={16} /></span><span className="min-w-0"><span className="block truncate text-xs font-bold">{music.title}</span><span className="block truncate text-[10px] text-white/40">{music.mood}</span></span></button> })}</div>
              <h3 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-white/40">Free catalog</h3>
              <div className="space-y-2">{musicTracks.map(track => { const selected = project.music?.id === track.id; return <button key={track.id} type="button" onClick={() => selectMusic({ source: 'commons', id: track.id, title: track.title, artist: track.artist, audioUrl: track.audioUrl, license: track.license, licenseUrl: track.licenseUrl, sourceUrl: track.sourceUrl, duration: track.duration, offset: 0, volume: 0.5 })} aria-pressed={selected} className={`flex min-h-[58px] w-full items-center gap-3 rounded-xl border p-3 text-left ${selected ? 'border-emerald-300/50 bg-emerald-400/10' : 'border-white/8'}`}><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Music2 size={15} /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{track.title}</span><span className="block truncate text-[10px] text-white/40">{track.artist} · {track.license}</span></span>{selected && <Check size={17} className="text-emerald-300" />}</button> })}{musicLoading && musicTracks.length === 0 && <p className="py-5 text-center text-xs text-white/45">Loading free music…</p>}{!musicLoading && musicTracks.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/40">No catalog tracks found. Try another search.</p>}</div>
            </>}
          </section>
        </div>
      )}
    </div>
  )
}
