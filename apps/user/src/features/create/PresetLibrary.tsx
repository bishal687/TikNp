import { memo, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { Check, ChevronRight, Move, Search, SearchX, Sparkles, X } from 'lucide-react'
import {
  PRESET_CATEGORIES,
  filterPresets,
  getPreset,
  type EditorPresetDefinition,
} from './editor/model'
import { drawPresetThumbnail } from './editor/render'
import type { EditorProject, PresetCategoryFilter, PresetId } from './editor/types'

const THUMBNAIL_WIDTH = 180
const THUMBNAIL_HEIGHT = 225

interface PresetLibraryProps {
  project: EditorProject
  videoRef: RefObject<HTMLVideoElement | null>
  sourceUrl: string
  disabled?: boolean
  onSelect: (id: PresetId) => void
  onIntensityChange: (value: number) => void
  onContinueOriginal: () => void
}

const PresetThumbnail = memo(function PresetThumbnail({
  preset,
  frame,
  strength,
}: {
  preset: EditorPresetDefinition
  frame: HTMLCanvasElement | null
  strength: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    drawPresetThumbnail(context, preset.id, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, frame ?? undefined, strength)
  }, [frame, preset.id, strength])

  return <canvas ref={canvasRef} width={THUMBNAIL_WIDTH} height={THUMBNAIL_HEIGHT} className="h-full w-full object-cover" aria-hidden="true" />
})

export function PresetLibrary({
  project,
  videoRef,
  sourceUrl,
  disabled = false,
  onSelect,
  onIntensityChange,
  onContinueOriginal,
}: PresetLibraryProps) {
  const searchId = useId()
  const strengthId = useId()
  const [category, setCategory] = useState<PresetCategoryFilter>('all')
  const [query, setQuery] = useState('')
  const [frame, setFrame] = useState<HTMLCanvasElement | null>(null)
  const selectedPreset = getPreset(project.presetId)
  const presetStrength = Math.min(1, Math.max(0, project.presetIntensity))
  const [thumbnailStrength, setThumbnailStrength] = useState(presetStrength)

  useEffect(() => {
    const timer = window.setTimeout(() => setThumbnailStrength(presetStrength), 90)
    return () => window.clearTimeout(timer)
  }, [presetStrength])

  const visiblePresets = useMemo(() => {
    const matches = filterPresets(category, query)
    if (category === 'all' && !query.trim()) {
      return [...matches].sort((a, b) => Number(b.featured) - Number(a.featured))
    }
    return matches
  }, [category, query])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    let disposed = false

    const capture = () => {
      if (disposed || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) return
      const canvas = document.createElement('canvas')
      canvas.width = THUMBNAIL_WIDTH
      canvas.height = THUMBNAIL_HEIGHT
      const context = canvas.getContext('2d')
      if (!context) return
      const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight)
      const width = video.videoWidth * scale
      const height = video.videoHeight * scale
      context.drawImage(video, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
      setFrame(canvas)
    }

    const onSeeked = () => capture()

    setFrame(null)
    video.addEventListener('loadeddata', capture)
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('pause', capture)
    capture()

    return () => {
      disposed = true
      video.removeEventListener('loadeddata', capture)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('pause', capture)
    }
  }, [sourceUrl, videoRef])

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-white">Preset studio</h2>
            <span className="rounded-full border border-[var(--ds-accent)]/25 bg-[var(--ds-accent)]/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--ds-accent)]">24 original looks</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-white/55">Preview every treatment on your video, then make it yours.</p>
        </div>
        <Sparkles size={18} className="mt-0.5 shrink-0 text-[var(--ds-accent)]" aria-hidden="true" />
      </div>

      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35" aria-hidden="true" />
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search warm, film, night, portrait…"
          className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.045] pl-9 pr-9 text-xs text-white outline-none placeholder:text-white/30 focus:border-[var(--ds-accent)]/60 focus:ring-2 focus:ring-[var(--ds-accent)]/15"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear preset search" className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg text-white/45 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="group" aria-label="Preset categories">
        {PRESET_CATEGORIES.map(item => (
          <button
            key={item.id}
            type="button"
            onClick={() => setCategory(item.id)}
            aria-pressed={category === item.id}
            className={`min-h-8 shrink-0 rounded-full border px-3 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${category === item.id ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'border-white/10 bg-white/[0.03] text-white/55 hover:border-white/25 hover:text-white'}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visiblePresets.length > 0 ? (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6" aria-label={`${visiblePresets.length} presets`}>
          {visiblePresets.map(preset => {
            const selected = project.presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelect(preset.id)}
                aria-pressed={selected}
                aria-label={`Apply ${preset.label} preset`}
                className={`group min-w-0 overflow-hidden rounded-xl border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${selected ? 'border-[var(--ds-accent)] shadow-[0_0_0_1px_var(--ds-accent)]' : 'border-white/10 hover:border-white/30'}`}
              >
                <span className="relative block aspect-[4/5] overflow-hidden bg-white/[0.04]">
                  <PresetThumbnail preset={preset} frame={frame} strength={thumbnailStrength} />
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
                  {preset.featured && (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/40 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/85 backdrop-blur-md">
                      <Sparkles size={9} /> Featured
                    </span>
                  )}
                  {preset.visualTreatment.motion !== 'none' && (
                    <span className="absolute bottom-1.5 left-1.5 grid h-5 w-5 place-items-center rounded-full bg-black/35 text-white/75 backdrop-blur-md" title={`${preset.visualTreatment.motion} motion`}>
                      <Move size={10} aria-hidden="true" />
                    </span>
                  )}
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] shadow-lg">
                      <Check size={14} strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </span>
                <span className="block px-2 py-2">
                  <span className="block truncate text-[11px] font-bold text-white">{preset.label}</span>
                  <span className="mt-0.5 block truncate text-[9px] capitalize text-white/40">{preset.category}</span>
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="flex min-h-32 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 text-center">
          <SearchX size={24} className="mb-2 text-white/30" aria-hidden="true" />
          <p className="text-xs font-semibold text-white/70">No preset matches “{query}”</p>
          <button type="button" onClick={() => { setQuery(''); setCategory('all') }} className="mt-2 min-h-9 rounded-lg px-3 text-xs font-semibold text-[var(--ds-accent)] hover:bg-[var(--ds-accent)]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Show all looks</button>
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3" aria-live="polite">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: selectedPreset.accent }} aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-sm font-bold text-white">{selectedPreset.label}</h3>
              <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[9px] font-semibold capitalize text-white/45">{selectedPreset.category}</span>
              {selectedPreset.visualTreatment.motion !== 'none' && <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-white/40"><Move size={10} /> {selectedPreset.visualTreatment.motion}</span>}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/55">{selectedPreset.description}</p>
          </div>
        </div>
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <label htmlFor={strengthId} className="font-medium text-white/65">Preset strength</label>
            <output htmlFor={strengthId} className="font-bold tabular-nums text-white">{Math.round(presetStrength * 100)}%</output>
          </div>
          <input
            id={strengthId}
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={presetStrength}
            disabled={disabled}
            onChange={event => onIntensityChange(Number(event.target.value))}
            className="h-6 w-full cursor-pointer accent-[var(--ds-accent)] disabled:cursor-not-allowed disabled:opacity-40"
          />
        </div>
      </div>

      <button type="button" onClick={onContinueOriginal} disabled={disabled} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] text-xs font-semibold text-white/65 transition hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-40">
        Continue with the original video <ChevronRight size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
