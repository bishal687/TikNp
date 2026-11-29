import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import {
  AlertCircle,
  Captions,
  Check,
  ChevronRight,
  Crop,
  ExternalLink,
  Image,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  WandSparkles,
  X,
} from 'lucide-react'
import type { VisibilityOption } from '../../hooks/useVideoUpload'
import { searchMusicTracks, type MusicTrack } from './music-api'
import { PresetLibrary } from './PresetLibrary'
import { BUILTIN_MUSIC, scheduleBuiltinMusic } from './editor/builtin-music'
import { continueWithoutEditing, exportEditedVideo } from './editor/export'
import {
  MAX_EXPORT_SECONDS,
  clampOverlay,
  clampTrim,
  createInitialProject,
  editorHasVisualEdits,
  formatEditorTime,
  getOutputDimensions,
  outputDuration,
} from './editor/model'
import { drawEditorFrame as renderEditorFrame } from './editor/render'
import type {
  EditorProject,
  EditorResult,
  EditorSource,
  ExportProgress,
  FilterId,
  MusicSelection,
  TextOverlay,
} from './editor/types'

const MAX_UPLOAD_BYTES = 100 * 1024 * 1024
const MAX_LOCAL_AUDIO_BYTES = 50 * 1024 * 1024
const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']

const FILTER_STYLES: Array<{ id: FilterId; name: string; background: string }> = [
  { id: 'original', name: 'Original', background: 'linear-gradient(145deg,#94a3b8,#334155)' },
  { id: 'warm', name: 'Warm', background: 'linear-gradient(145deg,#fde68a,#c2410c)' },
  { id: 'cool', name: 'Cool', background: 'linear-gradient(145deg,#a5f3fc,#2563eb)' },
  { id: 'mono', name: 'Mono', background: 'linear-gradient(145deg,#f3f4f6,#171717)' },
  { id: 'fade', name: 'Fade', background: 'linear-gradient(145deg,#d6c7b5,#756557)' },
  { id: 'vivid', name: 'Vivid', background: 'linear-gradient(145deg,#f472b6,#8b5cf6 50%,#06b6d4)' },
]

const TOOLS = [
  { id: 'trim', label: 'Trim', icon: Scissors },
  { id: 'filters', label: 'Filters', icon: SlidersHorizontal },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'music', label: 'Audio', icon: Music2 },
  { id: 'cover', label: 'Cover', icon: Image },
  { id: 'details', label: 'Details', icon: Captions },
] as const

type ToolId = (typeof TOOLS)[number]['id'] | 'templates'
type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function makeOverlayId() {
  return globalThis.crypto?.randomUUID?.() ?? `text-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function timeFromPointer(event: ReactPointerEvent<HTMLElement>, duration: number, track = event.currentTarget) {
  const bounds = track.getBoundingClientRect()
  if (bounds.width <= 0 || duration <= 0) return 0
  return clamp((event.clientX - bounds.left) / bounds.width, 0, 1) * duration
}

function ToolHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h2 className="text-base font-bold text-white">{title}</h2>
        <p className="mt-0.5 text-xs leading-relaxed text-white/55">{description}</p>
      </div>
      <Sparkles size={17} className="mt-0.5 shrink-0 text-[var(--ds-accent)]" aria-hidden="true" />
    </div>
  )
}

function RangeControl({
  label,
  value,
  min,
  max,
  step = 0.1,
  display,
  onChange,
  disabled = false,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  display: string
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className={disabled ? 'opacity-45' : ''}>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs">
        <label htmlFor={id} className="font-medium text-white/70">{label}</label>
        <span className="font-semibold tabular-nums text-white">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={event => onChange(Number(event.target.value))}
        className="h-6 w-full cursor-pointer accent-[var(--ds-accent)] disabled:cursor-not-allowed"
      />
    </div>
  )
}

export function VideoEditor({
  source,
  initialProject,
  onClose,
  onContinue,
  onProjectChange,
  initialDetails,
  onDetailsChange,
  statusMessage,
}: {
  source: EditorSource
  initialProject?: EditorProject
  onClose: () => void
  onContinue: (result: EditorResult) => void
  onProjectChange?: (project: EditorProject) => void
  initialDetails?: { caption: string; visibility: VisibilityOption }
  onDetailsChange?: (details: { caption: string; visibility: VisibilityOption }) => void
  statusMessage?: string | null
}) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const audioInputRef = useRef<HTMLInputElement>(null)
  const exportControllerRef = useRef<AbortController | null>(null)
  const previewContextRef = useRef<AudioContext | null>(null)
  const stopBuiltinRef = useRef<(() => void) | null>(null)
  const previewTimerRef = useRef<number | null>(null)
  const lastPreviewTimeUpdateRef = useRef(0)
  const musicPreviewTokenRef = useRef(0)
  const musicRequestRef = useRef(0)
  const dragRef = useRef<{ id: string; pointerId: number } | null>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const timelineDragRef = useRef<{ edge: 'playhead' | 'start' | 'end'; pointerId: number } | null>(null)
  const [filmstrip, setFilmstrip] = useState<string[]>([])
  const [project, setProject] = useState<EditorProject>(() => initialProject ?? createInitialProject(source.duration))
  useEffect(() => {
    onProjectChange?.(project)
  }, [onProjectChange, project])

  useEffect(() => {
    const selectedMusic = initialProject?.music
    if (!selectedMusic) return
    setProject(previous => (
      previous.music?.source === selectedMusic.source && previous.music.id === selectedMusic.id
        ? previous
        : { ...previous, music: selectedMusic }
    ))
  }, [initialProject])
  const [activeTool, setActiveTool] = useState<ToolId | null>(null)
  const [caption, setCaption] = useState(initialDetails?.caption ?? '')
  const [visibility, setVisibility] = useState<VisibilityOption>(initialDetails?.visibility ?? 'public')
  useEffect(() => {
    onDetailsChange?.({ caption, visibility })
  }, [caption, onDetailsChange, visibility])
  const [currentTime, setCurrentTime] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null)
  const [previewError, setPreviewError] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportProgress, setExportProgress] = useState<ExportProgress>({ percent: 0, elapsedSeconds: 0, totalSeconds: outputDuration(project) })
  const [exportError, setExportError] = useState('')
  const [musicQuery, setMusicQuery] = useState('')
  const [musicTracks, setMusicTracks] = useState<MusicTrack[]>([])
  const [musicLoading, setMusicLoading] = useState(false)
  const [musicLoaded, setMusicLoaded] = useState(false)
  const [musicWarning, setMusicWarning] = useState('')
  const [musicError, setMusicError] = useState('')
  const [previewingMusic, setPreviewingMusic] = useState(false)
  const [localAudioUrl, setLocalAudioUrl] = useState<string | null>(null)
  const duration = outputDuration(project)
  const outputSize = useMemo(() => getOutputDimensions(source.width, source.height), [source.width, source.height])
  const selectedOverlay = project.overlays.find(overlay => overlay.id === selectedOverlayId) ?? null
  const activeMusic = project.music
  const musicAudioUrl = activeMusic?.source === 'local' ? localAudioUrl ?? undefined : activeMusic?.audioUrl

  const stopMusicPreview = useCallback(() => {
    musicPreviewTokenRef.current += 1
    if (previewTimerRef.current !== null) window.clearTimeout(previewTimerRef.current)
    previewTimerRef.current = null
    stopBuiltinRef.current?.()
    stopBuiltinRef.current = null
    if (audioRef.current) audioRef.current.pause()
    const context = previewContextRef.current
    previewContextRef.current = null
    if (context && context.state !== 'closed') void context.close().catch(() => {})
    setPreviewingMusic(false)
  }, [])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])

  useEffect(() => {
    const focusRoot = exporting ? panelRef.current?.querySelector<HTMLElement>('[data-export-dialog]') : panelRef.current
    const firstButton = focusRoot?.querySelector<HTMLElement>('button:not([disabled])')
    if (firstButton) firstButton.focus()
    else focusRoot?.focus()
  }, [exporting])

  const closeToolPanel = useCallback(() => {
    const selectedTab = panelRef.current?.querySelector<HTMLButtonElement>('[role="tab"][aria-selected="true"]')
    if (selectedTab) selectedTab.focus()
    else panelRef.current?.querySelector<HTMLButtonElement>('button[aria-label="Templates"]')?.focus()
    setActiveTool(null)
  }, [])

  useEffect(() => {
    const focusRoot = exporting ? panelRef.current?.querySelector<HTMLElement>('[data-export-dialog]') : panelRef.current
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !exporting) {
        event.preventDefault()
        if (activeTool) closeToolPanel()
        else onClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = Array.from(focusRoot?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ) ?? []).filter(element => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden')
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
  }, [activeTool, closeToolPanel, exporting, onClose])

  useEffect(() => () => {
    exportControllerRef.current?.abort()
    musicRequestRef.current += 1
    stopMusicPreview()
  }, [stopMusicPreview])

  useEffect(() => {
    stopMusicPreview()
    if (!activeMusic?.localFile) {
      setLocalAudioUrl(null)
      return
    }
    const url = URL.createObjectURL(activeMusic.localFile)
    setLocalAudioUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [activeMusic?.id, activeMusic?.localFile, stopMusicPreview])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const scale = Math.min(1, 1080 / Math.max(outputSize.width, outputSize.height))
    canvas.width = Math.max(2, Math.round((outputSize.width * scale) / 2) * 2)
    canvas.height = Math.max(2, Math.round((outputSize.height * scale) / 2) * 2)
  }, [outputSize.height, outputSize.width])

  useEffect(() => {
    setFilmstrip([])
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.src = source.url
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 100
    const context = canvas.getContext('2d')
    const frameCount = 10
    let frameIndex = 0
    let disposed = false

    const captureFrame = () => {
      if (disposed || !context || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return
      const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight)
      const width = video.videoWidth * scale
      const height = video.videoHeight * scale
      context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
      try {
        const frame = canvas.toDataURL('image/webp', 0.58)
        setFilmstrip(previous => previous.length >= frameCount ? previous : [...previous, frame])
      } catch {
        disposed = true
        return
      }
      frameIndex += 1
      if (frameIndex < frameCount) {
        const duration = Number.isFinite(video.duration) ? video.duration : source.duration
        video.currentTime = Math.min(Math.max(0, duration - 0.05), duration * frameIndex / (frameCount - 1))
      }
    }

    const onLoadedData = () => captureFrame()
    const onSeeked = () => captureFrame()
    const onError = () => setFilmstrip([])
    video.addEventListener('loadeddata', onLoadedData)
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onError)

    return () => {
      disposed = true
      video.pause()
      video.removeEventListener('loadeddata', onLoadedData)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
      video.removeAttribute('src')
      video.load()
    }
  }, [source.duration, source.url])

  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current as VideoWithFrames | null
    if (!canvas || !video) return
    const context = canvas.getContext('2d')
    if (!context) return
    let disposed = false
    let frameHandle = 0

    const render = () => {
      if (disposed || video.readyState < 2) return
      const outputTime = clamp(video.currentTime - project.trimStart, 0, outputDuration(project))
      renderEditorFrame(context, video, project, outputTime, canvas.width, canvas.height)
      const now = performance.now()
      if (video.paused || now - lastPreviewTimeUpdateRef.current >= 100) {
        lastPreviewTimeUpdateRef.current = now
        setCurrentTime(outputTime)
      }
      if (!video.paused && video.currentTime >= project.trimEnd - 0.025) {
        video.pause()
        setPlaying(false)
      }
    }

    const schedule = () => {
      if (disposed || video.paused) return
      const nextFrame = () => {
        render()
        schedule()
      }
      if ('requestVideoFrameCallback' in video) frameHandle = video.requestVideoFrameCallback(nextFrame)
      else frameHandle = window.requestAnimationFrame(nextFrame)
    }

    const onSeeked = () => render()
    video.addEventListener('loadeddata', render)
    video.addEventListener('seeked', onSeeked)
    render()
    if (!video.paused) schedule()

    return () => {
      disposed = true
      video.removeEventListener('loadeddata', render)
      video.removeEventListener('seeked', onSeeked)
      if ('cancelVideoFrameCallback' in video) video.cancelVideoFrameCallback?.(frameHandle)
      else window.cancelAnimationFrame(frameHandle)
    }
  }, [project, playing, source.url])

  const loadMusic = useCallback(async (query: string) => {
    const requestId = ++musicRequestRef.current
    setMusicLoading(true)
    setMusicError('')
    try {
      const result = await searchMusicTracks(query)
      if (requestId !== musicRequestRef.current) return
      setMusicTracks(result.items)
      setMusicWarning(result.warning ?? '')
      setMusicLoaded(true)
    } catch {
      if (requestId !== musicRequestRef.current) return
      setMusicWarning('The live music catalog is unavailable. TikNP Originals and your own audio still work.')
      setMusicLoaded(true)
    } finally {
      if (requestId === musicRequestRef.current) setMusicLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeTool === 'music' && !musicLoaded) void loadMusic('')
  }, [activeTool, loadMusic, musicLoaded])

  const seekOutput = (time: number) => {
    const video = videoRef.current
    if (!video) return
    const next = clamp(time, 0, duration)
    video.currentTime = project.trimStart + next
    setCurrentTime(next)
  }

  const togglePlayback = () => {
    const video = videoRef.current
    if (!video) return
    if (!video.paused) {
      video.pause()
      return
    }
    if (video.currentTime < project.trimStart || video.currentTime >= project.trimEnd - 0.05) {
      video.currentTime = project.trimStart
    }
    void video.play().catch(() => setPreviewError('Playback could not start. Try another video format.'))
  }

  const updateTrim = (edge: 'start' | 'end', value: number) => {
    const minimumDuration = Math.min(1, source.duration)
    const safeValue = edge === 'start'
      ? clamp(value, 0, Math.max(0, project.trimEnd - minimumDuration))
      : clamp(value, Math.min(source.duration, project.trimStart + minimumDuration), Math.min(source.duration, project.trimStart + MAX_EXPORT_SECONDS))
    const trim = clampTrim({
      trimStart: edge === 'start' ? safeValue : project.trimStart,
      trimEnd: edge === 'end' ? safeValue : project.trimEnd,
    }, source.duration)
    const coverTime = clamp(project.coverTime, 0, outputDuration(trim))
    setProject(previous => ({ ...previous, ...trim, coverTime }))
    const video = videoRef.current
    if (video && (video.currentTime < trim.trimStart || video.currentTime >= trim.trimEnd)) {
      video.currentTime = trim.trimStart
      setCurrentTime(0)
    }
  }

  const onTimelinePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = timelineDragRef.current
    const timeline = timelineRef.current
    if (!drag || drag.pointerId !== event.pointerId || !timeline) return
    const bounds = timeline.getBoundingClientRect()
    const ratio = bounds.width > 0 ? clamp((event.clientX - bounds.left) / bounds.width, 0, 1) : 0
    if (drag.edge === 'playhead') seekOutput(ratio * duration)
    else updateTrim(drag.edge, ratio * source.duration)
  }

  const stopTimelineDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (timelineDragRef.current?.pointerId !== event.pointerId) return
    timelineDragRef.current = null
  }

  const onTimelineKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, edge: 'playhead' | 'start' | 'end') => {
    const step = event.shiftKey ? 1 : 0.1
    const value = edge === 'playhead' ? currentTime : edge === 'start' ? project.trimStart : project.trimEnd
    let next: number | null = null
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = value - step
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = value + step
    if (event.key === 'Home') next = 0
    if (event.key === 'End') next = edge === 'playhead' ? duration : source.duration
    if (next === null) return
    event.preventDefault()
    if (edge === 'playhead') seekOutput(next)
    else updateTrim(edge, next)
  }

  const updateOverlay = (id: string, patch: Partial<TextOverlay>) => {
    setProject(previous => ({
      ...previous,
      overlays: previous.overlays.map(overlay => overlay.id === id ? clampOverlay({ ...overlay, ...patch }, outputDuration(previous)) : overlay),
    }))
  }

  const addOverlay = () => {
    const start = clamp(currentTime, 0, Math.max(0, duration - 0.5))
    const overlay: TextOverlay = {
      id: makeOverlayId(),
      text: 'Your story',
      x: 0.5,
      y: 0.76,
      size: 42,
      color: '#ffffff',
      style: 'caption',
      start,
      end: duration,
    }
    setProject(previous => ({ ...previous, overlays: [...previous.overlays, overlay] }))
    setSelectedOverlayId(overlay.id)
  }

  const onOverlayPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'text' || !selectedOverlay) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { id: selectedOverlay.id, pointerId: event.pointerId }
  }

  const onOverlayPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const bounds = event.currentTarget.getBoundingClientRect()
    updateOverlay(drag.id, {
      x: clamp((event.clientX - bounds.left) / bounds.width, 0.06, 0.94),
      y: clamp((event.clientY - bounds.top) / bounds.height, 0.06, 0.94),
    })
  }

  const onOverlayPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.pointerId !== event.pointerId) return
    dragRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  const onOverlayKeyDown = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'text' || !selectedOverlay) return
    const horizontal = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    const vertical = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
    if (horizontal === 0 && vertical === 0) return
    event.preventDefault()
    const step = event.shiftKey ? 0.05 : 0.02
    updateOverlay(selectedOverlay.id, {
      x: clamp(selectedOverlay.x + horizontal * step, 0.06, 0.94),
      y: clamp(selectedOverlay.y + vertical * step, 0.06, 0.94),
    })
  }

  const selectMusic = (music: MusicSelection) => {
    setProject(previous => ({ ...previous, music }))
    setMusicError('')
  }

  const toggleMusicPreview = () => {
    if (previewingMusic) {
      stopMusicPreview()
      return
    }
    if (!activeMusic) return
    setPreviewError('')
    const previewToken = ++musicPreviewTokenRef.current
    if (activeMusic.source === 'builtin' && activeMusic.generatorId) {
      if (typeof AudioContext === 'undefined') {
        setPreviewError('Music preview is not supported in this browser. You can still export in a supported browser.')
        return
      }
      try {
        const context = new AudioContext()
        previewContextRef.current = context
        stopBuiltinRef.current = scheduleBuiltinMusic(context, context.destination, activeMusic.generatorId, context.currentTime + 0.05, 15, activeMusic.offset)
        void context.resume().then(() => {
          if (previewToken === musicPreviewTokenRef.current) setPreviewingMusic(true)
        }).catch(() => {
          if (previewToken !== musicPreviewTokenRef.current) return
          stopMusicPreview()
          setPreviewError('Music preview could not start.')
        })
        previewTimerRef.current = window.setTimeout(stopMusicPreview, 15000)
      } catch {
        stopMusicPreview()
        setPreviewError('Music preview could not start. Try another track.')
      }
      return
    }
    const audio = audioRef.current
    if (!audio || !musicAudioUrl) {
      setPreviewError('This audio cannot be previewed. Choose another track.')
      return
    }
    audio.currentTime = clamp(activeMusic.offset, 0, Number.isFinite(audio.duration) ? audio.duration : activeMusic.offset)
    void audio.play().then(() => {
      if (previewToken === musicPreviewTokenRef.current) setPreviewingMusic(true)
    }).catch(() => {
      if (previewToken === musicPreviewTokenRef.current) setPreviewError('Music preview could not start. Try another track or use TikNP Originals.')
    })
  }

  const chooseLocalAudio = (file: File) => {
    if (!file.type.startsWith('audio/')) {
      setMusicError('Choose an audio file such as MP3, M4A, WAV, or OGG.')
      return
    }
    if (file.size > MAX_LOCAL_AUDIO_BYTES) {
      setMusicError('Local audio must be 50 MB or smaller.')
      return
    }
    selectMusic({
      source: 'local',
      id: makeOverlayId(),
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'From your device',
      license: 'User-provided audio',
      offset: 0,
      volume: 0.55,
      localFile: file,
    })
  }

  const prepareWithoutEditing = async (editorProject: EditorProject) => {
    setExporting(true)
    setExportError('')
    setExportProgress({ percent: 0, elapsedSeconds: 0, totalSeconds: outputDuration(editorProject) })
    try {
      onContinue(await continueWithoutEditing(source, editorProject))
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'The original video could not be prepared.')
    } finally {
      setExporting(false)
    }
  }

  const handleContinueOriginal = () => {
    if (source.file.size > MAX_UPLOAD_BYTES || !ACCEPTED_VIDEO_TYPES.includes(source.file.type)) {
      setExportError('This original needs format conversion. Use Next to export a compatible video.')
      return
    }
    void prepareWithoutEditing(createInitialProject(source.duration))
  }

  const handleExport = async () => {
    if (exporting) return
    const video = videoRef.current
    video?.pause()
    stopMusicPreview()
    setExportError('')
    setExportProgress({ percent: 0, elapsedSeconds: 0, totalSeconds: duration })
    const needsExport = editorHasVisualEdits(project)
      || activeMusic !== null
      || project.originalVolume < 1
      || Math.abs(duration - source.duration) > 0.05
      || source.file.size > MAX_UPLOAD_BYTES
      || !ACCEPTED_VIDEO_TYPES.includes(source.file.type)
    if (!needsExport) {
      await prepareWithoutEditing(project)
      return
    }
    const controller = new AbortController()
    exportControllerRef.current = controller
    setExporting(true)
    try {
      const result = await exportEditedVideo(source, project, {
        signal: controller.signal,
        onProgress: setExportProgress,
      })
      onContinue(result)
    } catch (error) {
      if (!controller.signal.aborted) setExportError(error instanceof Error ? error.message : 'Video export failed. Try again.')
    } finally {
      exportControllerRef.current = null
      setExporting(false)
    }
  }

  const handleToolKeys = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    const backward = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    if (!forward && !backward) return
    event.preventDefault()
    const next = (index + (forward ? 1 : -1) + TOOLS.length) % TOOLS.length
    setActiveTool(TOOLS[next].id)
    panelRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div
      ref={panelRef}
      className="create-workflow-scope video-editor-scope fixed inset-0 z-[100] flex h-dvh flex-col overflow-hidden bg-[var(--create-bg)] text-white"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <video ref={videoRef} src={source.url} muted playsInline preload="auto" className="hidden" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      <audio
        ref={audioRef}
        src={musicAudioUrl}
        preload="metadata"
        onEnded={() => setPreviewingMusic(false)}
        onError={() => {
          if (previewingMusic) {
            setPreviewingMusic(false)
            setPreviewError('This track could not be played. Try TikNP Originals or local audio.')
          }
        }}
      />

      <header className="editor-header relative z-20 flex shrink-0 items-center justify-between gap-2 border-b px-2.5 sm:px-4" style={{borderColor:'rgba(242,56,104,0.14)', background:'linear-gradient(180deg, rgba(21,24,36,0.95), rgba(14,16,25,0.95))', boxShadow:'0 1px 0 rgba(255,255,255,0.04), 0 8px 24px rgba(0,0,0,0.3)'}}>
        <div className="flex min-w-0 items-center gap-1">
          <button type="button" onClick={onClose} disabled={exporting} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-30" aria-label="Close editor">
            <X size={21} />
          </button>
          <div className="min-w-0 pl-0.5">
            <h1 id={titleId} className="truncate text-[13px] font-bold tracking-tight text-white sm:text-sm">Edit video</h1>
            <p className="hidden text-[9px] font-medium tracking-wide text-white/35 sm:block">Make every frame yours</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <span className="flex h-8 items-center rounded-lg border border-white/10 bg-white/[0.045] px-2 text-[10px] font-bold tabular-nums text-white/65" aria-label={`Output resolution ${outputSize.width} by ${outputSize.height}`}>
            {outputSize.width}×{outputSize.height}
          </span>
          <button type="button" onClick={() => { if (caption.length <= 4000) void handleExport() }} disabled={exporting || caption.length > 4000} className="flex h-11 shrink-0 items-center justify-center gap-1 rounded-xl px-3 text-xs font-black text-white transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-40 sm:px-4" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.22)'}} aria-label="Next">
            {exporting ? <LoaderCircle size={17} className="animate-spin" /> : <>Next <ChevronRight size={16} /></>}
          </button>
        </div>
      </header>

      {statusMessage && (
        <div role="status" className="relative z-30 flex items-start gap-2 border-b border-amber-400/20 bg-amber-950/90 px-4 py-2.5 text-xs leading-relaxed text-amber-100">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{statusMessage}</span>
        </div>
      )}

      {(previewError || exportError) && (
        <div role="alert" className="relative z-30 flex items-start gap-2 border-b border-red-400/20 bg-red-950/90 px-4 py-2.5 text-xs leading-relaxed text-red-100">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span className="flex-1">{exportError || previewError}</span>
          <button type="button" onClick={() => { setPreviewError(''); setExportError('') }} className="grid h-11 w-11 shrink-0 place-items-center rounded" aria-label="Dismiss error"><X size={14} /></button>
        </div>
      )}

      <div className="editor-workspace relative flex min-h-0 flex-1">
        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col" aria-label="Editor preview and timeline">
          <main className="editor-preview relative flex min-h-[132px] flex-1 flex-col overflow-hidden bg-[#050608]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 to-transparent" />
            <button type="button" onClick={() => setActiveTool('templates')} className={`absolute left-2.5 top-2.5 z-10 flex h-11 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold backdrop-blur-md transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] sm:left-4 sm:top-4 ${activeTool === 'templates' ? 'border-[var(--create-primary)]/60 bg-[var(--create-primary)]/20 text-white' : 'border-white/10 bg-black/35 text-white/65 hover:bg-black/55 hover:text-white'}`} aria-label="Templates">
              <WandSparkles size={16} className="text-[var(--create-secondary)]" /> Templates
            </button>
            <button type="button" onClick={() => { stopMusicPreview(); setProject(createInitialProject(source.duration)); setSelectedOverlayId(null) }} disabled={exporting} className="absolute right-2.5 top-2.5 z-10 grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-black/35 text-white/55 backdrop-blur-md transition hover:bg-black/55 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:opacity-30 sm:right-4 sm:top-4" aria-label="Reset all edits">
              <RotateCcw size={17} />
            </button>
            <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-1 pt-12 sm:px-6 sm:pt-14">
              <canvas
                ref={canvasRef}
                onPointerDown={onOverlayPointerDown}
                onPointerMove={onOverlayPointerMove}
                onPointerUp={onOverlayPointerUp}
                onPointerCancel={onOverlayPointerUp}
                onKeyDown={onOverlayKeyDown}
                tabIndex={activeTool === 'text' && selectedOverlay ? 0 : undefined}
                className={`editor-canvas block max-h-full max-w-full rounded-lg bg-black object-contain shadow-[0_18px_60px_rgba(0,0,0,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${activeTool === 'text' && selectedOverlay ? 'cursor-move touch-none ring-2 ring-[var(--ds-accent)]/70' : ''}`}
                aria-label={activeTool === 'text' && selectedOverlay ? 'Video edit preview. Use arrow keys to move the selected caption; hold Shift for larger steps.' : 'Video edit preview'}
              />
            </div>
            <div className="flex h-12 shrink-0 items-center gap-2 px-3 sm:px-5">
              <button type="button" onClick={togglePlayback} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/85 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={playing ? 'Pause preview' : 'Play preview'}>
                {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
              </button>
              <span className="shrink-0 text-[10px] font-bold tabular-nums text-white/85">{formatEditorTime(currentTime)} <span className="font-medium text-white/30">/ {formatEditorTime(duration)}</span></span>
              <input type="range" aria-label="Preview position" min={0} max={duration} step={0.05} value={clamp(currentTime, 0, duration)} onChange={event => seekOutput(Number(event.target.value))} className="h-11 min-w-0 flex-1 cursor-pointer accent-[var(--create-primary)]" />
            </div>
          </main>

          <section className="editor-timeline shrink-0 border-t px-3 pb-2.5 pt-2 sm:px-5" style={{borderColor:'rgba(242,56,104,0.14)', background:'linear-gradient(180deg, rgba(14,16,25,0.95), rgba(9,11,18,0.98))'}} aria-label="Video timeline">
            <div className="mb-1 flex h-5 items-center justify-between text-[9px] font-bold uppercase tracking-[0.12em] text-white/35">
              <span>Timeline</span>
              <span className="tabular-nums text-white/55">{formatEditorTime(duration)} selected</span>
            </div>
            <div className="relative ml-1 mr-1 h-5" aria-hidden="true">
              {[0, 0.25, 0.5, 0.75, 1].map(ratio => (
                <span key={ratio} className="absolute top-0 flex -translate-x-1/2 flex-col items-center gap-0.5 text-[8px] font-medium tabular-nums text-white/30" style={{ left: `${ratio * 100}%` }}>
                  {formatEditorTime(source.duration * ratio)}
                  <span className="h-1.5 w-px bg-white/15" />
                </span>
              ))}
            </div>
            <div
              ref={timelineRef}
              role="group"
              aria-label="Trim and playhead controls"
              onPointerDown={event => {
                if (exporting) return
                event.currentTarget.setPointerCapture(event.pointerId)
                timelineDragRef.current = { edge: 'playhead', pointerId: event.pointerId }
                seekOutput(timeFromPointer(event, duration, timelineRef.current ?? event.currentTarget))
              }}
              onPointerMove={onTimelinePointerMove}
              onPointerUp={stopTimelineDrag}
              onPointerCancel={stopTimelineDrag}
              className="relative h-[62px] touch-none select-none"
            >
              <div className="pointer-events-none absolute inset-0 flex overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
                {filmstrip.length > 0
                  ? filmstrip.map((frame, index) => <img key={`${frame.slice(-24)}-${index}`} src={frame} alt="" draggable={false} className="h-full min-w-0 flex-1 object-cover" />)
                  : Array.from({ length: 10 }, (_, index) => <span key={index} className="h-full min-w-0 flex-1 border-r border-white/5 bg-[linear-gradient(145deg,#263043,#111827)]" />)}
              </div>
              <div className="pointer-events-none absolute inset-y-0 bg-black/65" style={{ left: 0, width: `${source.duration > 0 ? project.trimStart / source.duration * 100 : 0}%` }} />
              <div className="pointer-events-none absolute inset-y-0 bg-black/65" style={{ right: 0, width: `${source.duration > 0 ? (1 - project.trimEnd / source.duration) * 100 : 0}%` }} />
              <div className="pointer-events-none absolute inset-y-0 border-y-2 border-[var(--create-primary)] bg-[var(--create-primary)]/10" style={{ left: `${source.duration > 0 ? project.trimStart / source.duration * 100 : 0}%`, right: `${source.duration > 0 ? (1 - project.trimEnd / source.duration) * 100 : 0}%` }} />
              <button
                type="button"
                role="slider"
                aria-label="Trim start"
                aria-valuemin={0}
                aria-valuemax={Number(Math.max(0, project.trimEnd - Math.min(1, source.duration)).toFixed(2))}
                aria-valuenow={Number(project.trimStart.toFixed(2))}
                aria-valuetext={`${formatEditorTime(project.trimStart)} source time`}
                disabled={exporting}
                onPointerDown={event => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); timelineDragRef.current = { edge: 'start', pointerId: event.pointerId } }}
                onKeyDown={event => onTimelineKeyDown(event, 'start')}
                className="absolute inset-y-0 z-20 flex h-full w-11 cursor-col-resize items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                style={{ left: `${source.duration > 0 ? project.trimStart / source.duration * 100 : 0}%` }}
              >
                <span className="pointer-events-none absolute inset-y-0 left-0 flex w-3.5 items-center justify-center rounded-l-lg bg-[var(--create-primary)] shadow-[0_0_16px_rgba(242,56,104,0.35)]"><span className="h-5 w-0.5 rounded-full bg-white/80" /></span>
              </button>
              <button
                type="button"
                role="slider"
                aria-label="Trim end"
                aria-valuemin={Number(Math.min(source.duration, project.trimStart + Math.min(1, source.duration)).toFixed(2))}
                aria-valuemax={Number(Math.min(source.duration, project.trimStart + MAX_EXPORT_SECONDS).toFixed(2))}
                aria-valuenow={Number(project.trimEnd.toFixed(2))}
                aria-valuetext={`${formatEditorTime(project.trimEnd)} source time`}
                disabled={exporting}
                onPointerDown={event => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); timelineDragRef.current = { edge: 'end', pointerId: event.pointerId } }}
                onKeyDown={event => onTimelineKeyDown(event, 'end')}
                className="absolute inset-y-0 z-20 flex h-full w-11 cursor-col-resize items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                style={{ left: `calc(${source.duration > 0 ? project.trimEnd / source.duration * 100 : 0}% - 44px)` }}
              >
                <span className="pointer-events-none absolute inset-y-0 right-0 flex w-3.5 items-center justify-center rounded-r-lg bg-[var(--create-primary)] shadow-[0_0_16px_rgba(242,56,104,0.35)]"><span className="h-5 w-0.5 rounded-full bg-white/80" /></span>
              </button>
              <button
                type="button"
                role="slider"
                aria-label="Timeline playhead"
                aria-valuemin={0}
                aria-valuemax={Number(duration.toFixed(2))}
                aria-valuenow={Number(currentTime.toFixed(2))}
                aria-valuetext={`${formatEditorTime(currentTime)} of ${formatEditorTime(duration)}`}
                disabled={exporting}
                onPointerDown={event => { event.stopPropagation(); event.currentTarget.setPointerCapture(event.pointerId); timelineDragRef.current = { edge: 'playhead', pointerId: event.pointerId }; seekOutput(timeFromPointer(event, duration, timelineRef.current ?? event.currentTarget)) }}
                onKeyDown={event => onTimelineKeyDown(event, 'playhead')}
                className="absolute inset-y-0 z-30 h-full w-11 -translate-x-1/2 cursor-col-resize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-40"
                style={{ left: `${source.duration > 0 ? (project.trimStart + clamp(currentTime, 0, duration)) / source.duration * 100 : 0}%` }}
              >
                <span className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.65)]" />
                <span className="pointer-events-none absolute left-1/2 top-0 h-2.5 w-2.5 -translate-x-1/2 rounded-b-md bg-white" />
              </button>
            </div>
            <button type="button" onClick={() => setActiveTool('music')} className={`mt-2 flex h-11 w-full items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${activeMusic ? 'border-[var(--create-primary)]/30 bg-[var(--create-primary)]/[0.08]' : 'border-white/10 bg-white/[0.035] hover:border-white/20 hover:bg-white/[0.055]'}`} aria-label={activeMusic ? `Audio track: ${activeMusic.title}` : 'Add audio'}>
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${activeMusic ? 'bg-[var(--create-primary)]/20 text-[var(--create-secondary)]' : 'bg-white/[0.07] text-white/55'}`}><Music2 size={14} /></span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[10px] font-bold ${activeMusic ? 'text-white' : 'text-white/60'}`}>{activeMusic?.title ?? 'Add audio'}</span>
                {activeMusic && <span className="block truncate text-[8px] text-white/35">{activeMusic.artist} · {Math.round(activeMusic.volume * 100)}%</span>}
              </span>
              {activeMusic ? (
                <span className="flex h-5 shrink-0 items-end gap-[2px]" aria-hidden="true">{[5, 9, 14, 8, 17, 11, 6, 13, 18, 9, 15, 7].map((height, index) => <span key={index} className="w-[2px] rounded-full bg-[var(--create-secondary)]/65" style={{ height }} />)}</span>
              ) : <Plus size={16} className="shrink-0 text-white/40" />}
            </button>
          </section>

          <nav className="editor-tool-dock relative z-20 shrink-0 border-t px-1.5" style={{borderColor:'rgba(242,56,104,0.14)', background:'linear-gradient(180deg, rgba(21,24,36,0.95), rgba(14,16,25,0.95))'}} aria-label="Editing tools">
            <div className="mx-auto grid max-w-2xl grid-cols-6 gap-0.5" role="tablist" aria-label="Video editing tools" aria-orientation="horizontal">
              {TOOLS.map((tool, index) => {
                const Icon = tool.icon
                const active = activeTool === tool.id
                return (
                  <button
                    key={tool.id}
                    type="button"
                    role="tab"
                    id={`${titleId}-${tool.id}`}
                    aria-controls={`${titleId}-panel`}
                    aria-selected={active}
                    tabIndex={active || (index === 0 && (!activeTool || activeTool === 'templates')) ? 0 : -1}
                    onClick={() => setActiveTool(active ? null : tool.id)}
                    onKeyDown={event => handleToolKeys(event, index)}
                    className={`relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[9px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${active ? 'bg-[var(--create-primary)]/12 text-[var(--create-secondary)]' : 'text-white/45 hover:bg-white/[0.05] hover:text-white/80'}`}
                  >
                    <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
                    {tool.label}
                    {tool.id === 'music' && activeMusic && <span className="absolute right-[22%] top-2.5 h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />}
                  </button>
                )
              })}
            </div>
          </nav>
        </section>

        <section id={`${titleId}-panel`} role={activeTool ? 'tabpanel' : 'region'} aria-labelledby={activeTool && activeTool !== 'templates' ? `${titleId}-${activeTool}` : undefined} aria-label={activeTool === 'templates' ? 'Preset studio' : 'Editing tools'} data-open={Boolean(activeTool)} className={`editor-tool-panel relative z-30 flex flex-col overflow-hidden ${activeTool ? 'is-open' : ''}`} style={{borderColor:'rgba(255,255,255,0.1)', background:'linear-gradient(180deg, #151824 0%, #0e1019 100%)', boxShadow:'0 -12px 40px rgba(0,0,0,0.45)'}}>
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/[0.06] px-4 md:hidden">
            <span className="h-1 w-9 rounded-full bg-white/15" aria-hidden="true" />
            <button type="button" onClick={closeToolPanel} className="grid h-11 w-11 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Close tool panel"><X size={18} /></button>
          </div>
          <div className="editor-tool-content min-h-0 flex-1 overflow-y-auto px-4 py-4 [scrollbar-width:none] sm:px-5">
        <div className="mx-auto max-w-2xl">
          {(activeTool === 'templates' || activeTool === null) && (
            <PresetLibrary
              project={project}
              videoRef={videoRef}
              sourceUrl={source.url}
              disabled={exporting}
              onSelect={presetId => setProject(previous => ({ ...previous, presetId }))}
              onIntensityChange={presetIntensity => setProject(previous => ({ ...previous, presetIntensity }))}
              onContinueOriginal={handleContinueOriginal}
            />
          )}

          {activeTool === 'trim' && (
            <>
              <ToolHeading title="Trim your moment" description="Keep the best part. Exports are limited to 60 seconds." />
              <div className="relative mb-5 h-16 overflow-hidden rounded-xl border border-white/10 bg-[repeating-linear-gradient(90deg,#263043_0px,#263043_34px,#111827_35px,#111827_70px)]">
                <div className="absolute inset-y-0 bg-[var(--ds-accent)]/20" style={{ left: `${(project.trimStart / source.duration) * 100}%`, right: `${100 - (project.trimEnd / source.duration) * 100}%` }} />
                <div className="absolute inset-y-0 w-1 bg-[var(--ds-accent)]" style={{ left: `calc(${(project.trimStart / source.duration) * 100}% - 2px)` }} />
                <div className="absolute inset-y-0 w-1 bg-[var(--ds-accent)]" style={{ left: `calc(${(project.trimEnd / source.duration) * 100}% - 2px)` }} />
                <span className="absolute inset-x-0 bottom-1 text-center text-[10px] font-semibold text-white/70">{formatEditorTime(duration)} selected</span>
              </div>
              <div className="space-y-3">
                <RangeControl label="Start" value={project.trimStart} min={0} max={Math.max(0, source.duration - Math.min(1, source.duration))} display={formatEditorTime(project.trimStart)} onChange={value => updateTrim('start', value)} />
                <RangeControl label="End" value={project.trimEnd} min={Math.min(source.duration, project.trimStart + Math.min(1, source.duration))} max={Math.min(source.duration, project.trimStart + MAX_EXPORT_SECONDS)} display={formatEditorTime(project.trimEnd)} onChange={value => updateTrim('end', value)} />
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl bg-white/[0.04] px-3 py-2 text-xs text-white/55">
                <span>Source length</span><span className="font-semibold tabular-nums text-white/75">{formatEditorTime(source.duration)}</span>
              </div>
            </>
          )}

          {activeTool === 'filters' && (
            <>
              <ToolHeading title="Set the mood" description="Layer a filter with any template, then fine-tune the strength." />
              <div className="grid grid-cols-3 gap-x-1.5 gap-y-3 sm:grid-cols-6">
                {FILTER_STYLES.map(filter => (
                  <button key={filter.id} type="button" onClick={() => setProject(previous => ({ ...previous, filter: filter.id }))} aria-pressed={project.filter === filter.id} className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                    <span className={`relative grid h-12 w-12 place-items-center rounded-full border-2 transition sm:h-14 sm:w-14 ${project.filter === filter.id ? 'border-[var(--ds-accent)]' : 'border-white/10'}`} style={{ background: filter.background }}>
                      {project.filter === filter.id && <Check size={19} className="text-white drop-shadow" />}
                    </span>
                    <span className={`text-[10px] font-semibold ${project.filter === filter.id ? 'text-[var(--ds-accent)]' : 'text-white/55'}`}>{filter.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-5">
                <RangeControl label="Filter strength" value={project.intensity} min={0} max={1} step={0.01} display={`${Math.round(project.intensity * 100)}%`} onChange={value => setProject(previous => ({ ...previous, intensity: value }))} disabled={project.filter === 'original'} />
              </div>
            </>
          )}

          {activeTool === 'text' && (
            <>
              <ToolHeading title="Say it on screen" description="Add a caption, choose its timing, then drag it on the preview." />
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                <button type="button" onClick={addOverlay} className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[var(--ds-accent)] px-4 text-xs font-bold text-[var(--ds-text-inverse)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><Plus size={16} /> Add text</button>
                {project.overlays.map((overlay, index) => (
                  <button key={overlay.id} type="button" onClick={() => setSelectedOverlayId(overlay.id)} aria-pressed={selectedOverlayId === overlay.id} className={`flex h-11 max-w-[150px] shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${selectedOverlayId === overlay.id ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)]/15 text-white' : 'border-white/10 bg-white/[0.03] text-white/60'}`}>
                    <span className="truncate">{overlay.text || `Text ${index + 1}`}</span>
                  </button>
                ))}
              </div>
              {selectedOverlay ? (
                <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.035] p-3.5">
                  <div className="flex items-center gap-2">
                    <input value={selectedOverlay.text} maxLength={80} onChange={event => updateOverlay(selectedOverlay.id, { text: event.target.value })} aria-label="Caption text" placeholder="Type your caption" className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-black/25 px-3 text-sm text-white placeholder-white/30 focus:border-[var(--ds-accent)] focus:outline-none" />
                    <button type="button" onClick={() => { setProject(previous => ({ ...previous, overlays: previous.overlays.filter(overlay => overlay.id !== selectedOverlay.id) })); setSelectedOverlayId(null) }} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-red-400/20 text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Delete selected text"><Trash2 size={17} /></button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex gap-1.5">
                      {(['plain', 'outline', 'caption'] as const).map(style => (
                        <button key={style} type="button" onClick={() => updateOverlay(selectedOverlay.id, { style })} aria-pressed={selectedOverlay.style === style} className={`h-10 min-w-[62px] rounded-lg border px-2 text-[11px] font-bold capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${selectedOverlay.style === style ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)]/15 text-white' : 'border-white/10 text-white/55'}`} style={style === 'outline' ? { WebkitTextStroke: '0.5px white' } : undefined}>{style}</button>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      {['#ffffff', '#fef08a', '#67e8f9', '#f9a8d4', '#111827'].map(color => (
                        <button key={color} type="button" onClick={() => updateOverlay(selectedOverlay.id, { color })} aria-label={`Text color ${color}`} aria-pressed={selectedOverlay.color === color} className="grid h-11 w-11 place-items-center rounded-full border border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" style={{ backgroundColor: color }}>
                          {selectedOverlay.color === color && <Check size={13} className={color === '#111827' ? 'text-white' : 'text-black'} />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <RangeControl label="Text size" value={selectedOverlay.size} min={8} max={160} step={1} display={`${Math.round(selectedOverlay.size)} px`} onChange={value => updateOverlay(selectedOverlay.id, { size: value })} />
                  <div className="grid grid-cols-2 gap-4">
                    <RangeControl label="Appears" value={selectedOverlay.start} min={0} max={Math.max(0, selectedOverlay.end - 0.2)} display={formatEditorTime(selectedOverlay.start)} onChange={value => updateOverlay(selectedOverlay.id, { start: value })} />
                    <RangeControl label="Disappears" value={selectedOverlay.end} min={Math.min(duration, selectedOverlay.start + 0.2)} max={duration} display={formatEditorTime(selectedOverlay.end)} onChange={value => updateOverlay(selectedOverlay.id, { end: value })} />
                  </div>
                </div>
              ) : (
                <button type="button" onClick={addOverlay} className="flex min-h-[88px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] text-white/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><Type size={22} /><span className="text-xs font-semibold">Add your first caption</span></button>
              )}
            </>
          )}

          {activeTool === 'music' && (
            <>
              <ToolHeading title="Find your sound" description="Keyless CC0/public-domain tracks plus original TikNP music." />
              <form onSubmit={event => { event.preventDefault(); void loadMusic(musicQuery) }} className="mb-4 flex gap-2">
                <label className="relative min-w-0 flex-1">
                  <span className="sr-only">Search music</span>
                  <Search size={16} className="absolute left-3 top-3.5 text-white/35" />
                  <input value={musicQuery} onChange={event => setMusicQuery(event.target.value)} placeholder="Try chill, ambient, upbeat…" className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 text-xs text-white placeholder-white/30 focus:border-[var(--ds-accent)] focus:outline-none" />
                </label>
                <button type="submit" disabled={musicLoading} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Search music catalog">{musicLoading ? <LoaderCircle size={17} className="animate-spin" /> : <Search size={17} />}</button>
                <button type="button" onClick={() => audioInputRef.current?.click()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-white/10 text-white/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Choose audio from device"><Upload size={17} /></button>
                <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" aria-label="Choose audio from your device" onChange={event => { const file = event.target.files?.[0]; if (file) chooseLocalAudio(file); event.target.value = '' }} />
              </form>

              {musicError && <p role="alert" className="mb-3 rounded-xl border border-red-400/20 bg-red-950/40 p-3 text-xs text-red-200">{musicError}</p>}
              {musicWarning && <p className="mb-3 rounded-xl border border-amber-300/15 bg-amber-950/25 p-3 text-[11px] leading-relaxed text-amber-100/75">{musicWarning}</p>}

              {activeMusic && (
                <div className="mb-4 rounded-2xl border border-[var(--ds-accent)]/30 bg-[var(--ds-accent)]/10 p-3">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={toggleMusicPreview} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={previewingMusic ? 'Pause music preview' : 'Play music preview'}>{previewingMusic ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}</button>
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-white">{activeMusic.title}</p><p className="mt-0.5 truncate text-[10px] text-white/50">{activeMusic.artist} · {activeMusic.license}</p></div>
                    <button type="button" onClick={() => { stopMusicPreview(); setProject(previous => ({ ...previous, music: null })) }} className="grid h-11 w-11 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="Remove selected music"><X size={17} /></button>
                  </div>
                  <div className="mt-3 grid grid-cols-[1fr_80px] items-end gap-3">
                    <RangeControl label="Music volume" value={activeMusic.volume} min={0} max={1} step={0.01} display={`${Math.round(activeMusic.volume * 100)}%`} onChange={value => setProject(previous => ({ ...previous, music: previous.music ? { ...previous.music, volume: value } : null }))} />
                    <RangeControl label="Start" value={activeMusic.offset} min={0} max={Math.max(0, (activeMusic.duration ?? duration) - 0.5)} display={`${Math.round(activeMusic.offset)}s`} onChange={value => setProject(previous => ({ ...previous, music: previous.music ? { ...previous.music, offset: value } : null }))} />
                  </div>
                  <RangeControl label="Original audio" value={project.originalVolume} min={0} max={1} step={0.01} display={`${Math.round(project.originalVolume * 100)}%`} onChange={value => setProject(previous => ({ ...previous, originalVolume: value }))} />
                  {(activeMusic.licenseUrl || activeMusic.sourceUrl) && (
                    <div className="mt-1 flex flex-wrap gap-3 text-[10px] font-semibold text-[var(--ds-accent)]">
                      {activeMusic.sourceUrl && <a href={activeMusic.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 hover:underline"><ExternalLink size={11} /> Track source</a>}
                      {activeMusic.licenseUrl && <a href={activeMusic.licenseUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 hover:underline"><ExternalLink size={11} /> License</a>}
                    </div>
                  )}
                </div>
              )}

              <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">TikNP Originals</h3><span className="text-[10px] text-white/30">No fees · no attribution</span></div>
              <div className="mb-5 grid grid-cols-2 gap-2">
                {BUILTIN_MUSIC.map(music => {
                  const selected = activeMusic?.generatorId === music.id
                  return (
                    <button key={music.id} type="button" onClick={() => selectMusic({ source: 'builtin', id: music.id, title: music.title, artist: music.artist, license: music.license ?? 'Original TikNP music', generatorId: music.id, offset: 0, volume: 0.55, duration: music.duration })} aria-pressed={selected} className={`flex min-h-[62px] items-center gap-2.5 rounded-xl border p-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${selected ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)]/10' : 'border-white/10 bg-white/[0.03] hover:border-white/20'}`}>
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)]"><Music2 size={16} /></span>
                      <span className="min-w-0"><span className="block truncate text-[11px] font-bold text-white">{music.title}</span><span className="mt-0.5 block truncate text-[9px] text-white/40">{music.mood ?? music.artist}</span></span>
                    </button>
                  )
                })}
              </div>

              <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/45">Free catalog</h3><span className="text-[10px] text-white/30">Wikimedia Commons</span></div>
              <div className="space-y-1.5">
                {musicTracks.map(track => {
                  const selected = activeMusic?.id === track.id
                  return (
                    <div key={track.id} className={`flex items-center gap-2 rounded-xl border p-2 ${selected ? 'border-[var(--ds-accent)]/50 bg-[var(--ds-accent)]/10' : 'border-white/[0.07] bg-white/[0.025]'}`}>
                      <button type="button" onClick={() => selectMusic({ source: 'commons', id: track.id, title: track.title, artist: track.artist, audioUrl: track.audioUrl, license: track.license, licenseUrl: track.licenseUrl, sourceUrl: track.sourceUrl, duration: track.duration, offset: 0, volume: 0.5 })} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-white/70"><Play size={13} fill="currentColor" className="ml-0.5" /></span>
                        <span className="min-w-0"><span className="block truncate text-[11px] font-semibold text-white">{track.title}</span><span className="mt-0.5 block truncate text-[9px] text-white/40">{track.artist} · {track.license}</span></span>
                      </button>
                      <a href={track.sourceUrl} target="_blank" rel="noreferrer" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-white/35 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label={`Source and license for ${track.title}`}><ExternalLink size={13} /></a>
                    </div>
                  )
                })}
                {!musicLoading && musicTracks.length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[11px] text-white/40">No catalog tracks found. Try a broader search or use an original.</p>}
                {musicLoading && <div className="flex items-center justify-center gap-2 py-5 text-xs text-white/45"><LoaderCircle size={16} className="animate-spin" /> Loading free music…</div>}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-white/30">Only use local audio you own or have permission to publish. Catalog license details remain attached to selected tracks.</p>
            </>
          )}

          {activeTool === 'details' && (
            <>
              <ToolHeading title="Post details" description="Add a caption and choose who can watch. You can review everything before posting." />
              <label className="block text-xs font-semibold text-white/60">Caption
                <textarea value={caption} onChange={event => setCaption(event.target.value)} maxLength={4100} rows={3} placeholder="Describe your video… #hashtag @mention" className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 p-3 text-sm text-white outline-none placeholder:text-white/30 focus:border-white/35" />
              </label>
              <div className="mt-1 flex justify-between text-[10px] text-white/35"><span>Hashtags and mentions are detected</span><span>{caption.length}/4000</span></div>
              <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Video visibility">
                {([{ value: 'public', label: 'Everyone' }, { value: 'followers_only', label: 'Followers' }, { value: 'private', label: 'Private' }] as const).map(option => (
                  <button key={option.value} type="button" role="radio" aria-checked={visibility === option.value} onClick={() => setVisibility(option.value)} className={`min-h-11 rounded-xl border text-xs font-bold ${visibility === option.value ? 'border-white/45 bg-white/12 text-white' : 'border-white/10 text-white/50'}`}>{option.label}</button>
                ))}
              </div>
              {caption.length > 4000 && <p role="alert" className="mt-2 text-xs text-red-300">Caption must be 4,000 characters or fewer.</p>}
            </>
          )}

          {activeTool === 'cover' && (
            <>
              <ToolHeading title="Choose the first impression" description="Pick a frame from your trimmed video for the feed thumbnail." />
              <div className="mb-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <div className="grid h-20 w-14 shrink-0 place-items-center rounded-lg border border-white/10 bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)]"><Crop size={22} /></div>
                <div className="min-w-0"><p className="text-sm font-bold text-white">Frame at {formatEditorTime(project.coverTime)}</p><p className="mt-1 text-xs leading-relaxed text-white/45">A clear, bright frame usually works best. You can also use the current preview frame.</p></div>
              </div>
              <RangeControl label="Cover frame" value={project.coverTime} min={0} max={duration} step={0.1} display={formatEditorTime(project.coverTime)} onChange={value => { setProject(previous => ({ ...previous, coverTime: value })); const video = videoRef.current; if (video) { video.currentTime = project.trimStart + value; setCurrentTime(value) } }} />
              <button type="button" onClick={() => { setProject(previous => ({ ...previous, coverTime: currentTime })); setActiveTool('templates') }} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white/[0.06] text-xs font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"><Check size={16} /> Use current preview frame</button>
            </>
          )}
        </div>
          </div>
        </section>
      </div>

      {exporting && (
        <div data-export-dialog tabIndex={-1} className="absolute inset-0 z-50 grid place-items-center bg-[#08090d]/90 p-6 backdrop-blur-xl focus:outline-none" role="dialog" aria-modal="true" aria-labelledby={`${titleId}-export-title`}>
          <div className="w-full max-w-xs text-center" role="status" aria-live="polite">
            <div className="relative mx-auto mb-6 grid h-32 w-32 place-items-center rounded-full" style={{ background: `conic-gradient(var(--ds-accent) ${exportProgress.percent * 3.6}deg,rgba(255,255,255,0.09) 0deg)` }}>
              <div className="grid h-[116px] w-[116px] place-items-center rounded-full bg-[#0d0f16]">
                <div><p className="text-3xl font-black tabular-nums text-white">{Math.round(exportProgress.percent)}%</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/40">Rendering</p></div>
              </div>
            </div>
            <h2 id={`${titleId}-export-title`} className="text-lg font-bold text-white">Polishing your video</h2>
            <p className="mt-2 text-xs leading-relaxed text-white/50">Keep this screen open. Export runs in real time to preserve audio and edits.</p>
            <div className="mt-4 flex justify-center gap-4 text-[11px] tabular-nums text-white/40"><span>{formatEditorTime(exportProgress.elapsedSeconds)} elapsed</span><span>{formatEditorTime(exportProgress.totalSeconds)} total</span></div>
            <button type="button" onClick={() => exportControllerRef.current?.abort()} disabled={!exportControllerRef.current} className="mt-7 h-11 rounded-full border border-white/15 px-6 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-35">Cancel export</button>
          </div>
        </div>
      )}
    </div>
  )
}
