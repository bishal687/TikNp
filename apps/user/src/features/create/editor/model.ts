import type {
  EditorProject,
  FilterId,
  PresetCategory,
  PresetCategoryFilter,
  PresetId,
  PresetMotion,
  TextOverlay,
} from './types'

export const MIN_TRIM_SECONDS = 1
export const MAX_EXPORT_SECONDS = 60
export const MAX_EXPORT_BYTES = 100 * 1024 * 1024
export const MAX_EXPORT_BITRATE = 6_000_000
export const EXPORT_AUDIO_BITRATE = 128_000
export const DEFAULT_OUTPUT_LONG_EDGE = 1920
export const CONSTRAINED_OUTPUT_LONG_EDGE = 1280

export interface FilterTreatment {
  exposure: number
  contrast: number
  saturation: number
  warmth: number
  fade: number
  monochrome: number
}

export interface EditorFilterDefinition {
  id: FilterId
  label: string
  description: string
  filter: FilterTreatment
  intensity: number
  visualTreatment: string
}

export type PresetGradient =
  | 'none' | 'golden' | 'neon' | 'soft' | 'editorial' | 'peach'
  | 'blue' | 'mono' | 'dream' | 'candy' | 'infrared' | 'chrome'

export interface PresetVisualTreatment {
  gradient: PresetGradient
  vignette: number
  grain: number
  frame: number
  lightLeak: number
  glow: number
  motion: PresetMotion
  zoom: number
  letterbox: number
  frameColor: string
}

export interface EditorPresetDefinition {
  id: PresetId
  label: string
  description: string
  category: PresetCategory
  tags: readonly string[]
  featured: boolean
  accent: string
  filter: FilterTreatment
  intensity: number
  visualTreatment: PresetVisualTreatment
}

export type TrimRange = Pick<EditorProject, 'trimStart'|'trimEnd'>
export type CoverProject = TrimRange & Partial<Pick<EditorProject, 'coverTime'>>

const NEUTRAL_FILTER: FilterTreatment = {
  exposure: 1,
  contrast: 1,
  saturation: 1,
  warmth: 0,
  fade: 0,
  monochrome: 0,
}

export const FILTERS: readonly EditorFilterDefinition[] = [
  {
    id: 'original',
    label: 'Original',
    description: 'Keep the source color and contrast untouched.',
    filter: NEUTRAL_FILTER,
    intensity: 0.65,
    visualTreatment: 'True-to-source color with no added grade.',
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Honeyed highlights and a gentle golden cast.',
    filter: { exposure: 1.04, contrast: 1.03, saturation: 1.06, warmth: 0.82, fade: 0.04, monochrome: 0 },
    intensity: 0.7,
    visualTreatment: 'Amber soft-light wash with lifted highlights.',
  },
  {
    id: 'cool',
    label: 'Cool',
    description: 'Crisp blue shadows with a calm evening tone.',
    filter: { exposure: 1.02, contrast: 1.05, saturation: 0.96, warmth: -0.86, fade: 0.02, monochrome: 0 },
    intensity: 0.7,
    visualTreatment: 'Blue soft-light wash and slightly deeper contrast.',
  },
  {
    id: 'mono',
    label: 'Mono',
    description: 'Timeless black and white with defined midtones.',
    filter: { exposure: 1.01, contrast: 1.12, saturation: 1, warmth: 0, fade: 0, monochrome: 1 },
    intensity: 0.88,
    visualTreatment: 'Luminance-preserving grayscale compositing.',
  },
  {
    id: 'fade',
    label: 'Fade',
    description: 'Soft nostalgic contrast with a creamy finish.',
    filter: { exposure: 1.08, contrast: 0.84, saturation: 0.88, warmth: 0.12, fade: 0.38, monochrome: 0 },
    intensity: 0.72,
    visualTreatment: 'Lifted blacks, reduced contrast, and a warm veil.',
  },
  {
    id: 'vivid',
    label: 'Vivid',
    description: 'Punchy color and crisp contrast for everyday moments.',
    filter: { exposure: 1.02, contrast: 1.18, saturation: 1.48, warmth: 0.04, fade: 0, monochrome: 0 },
    intensity: 0.68,
    visualTreatment: 'Saturation blend with controlled highlight contrast.',
  },
]

const NO_VISUAL_TREATMENT: PresetVisualTreatment = {
  gradient: 'none',
  vignette: 0,
  grain: 0,
  frame: 0,
  lightLeak: 0,
  glow: 0,
  motion: 'none',
  zoom: 0,
  letterbox: 0,
  frameColor: '#ffffff',
}

export const PRESET_CATEGORIES: readonly { id: PresetCategoryFilter; label: string }[] = [
  { id: 'all', label: 'For you' },
  { id: 'trending', label: 'Trending' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'retro', label: 'Retro' },
  { id: 'dreamy', label: 'Dreamy' },
  { id: 'bold', label: 'Bold' },
  { id: 'clean', label: 'Clean' },
]

export const PRESETS: readonly EditorPresetDefinition[] = [
  {
    id: 'clean',
    label: 'Clean',
    description: 'Balanced color and crisp detail with nothing extra.',
    category: 'clean',
    tags: ['natural', 'bright', 'everyday'],
    featured: false,
    accent: '#e2e8f0',
    filter: NEUTRAL_FILTER,
    intensity: 0.35,
    visualTreatment: NO_VISUAL_TREATMENT,
  },
  {
    id: 'golden',
    label: 'Golden Hour',
    description: 'Sunlit amber, soft highlights, and a warm edge glow.',
    category: 'trending',
    tags: ['warm', 'sunset', 'glow', 'lifestyle'],
    featured: true,
    accent: '#ffd39a',
    filter: { exposure: 1.05, contrast: 1.03, saturation: 1.1, warmth: 0.72, fade: 0.05, monochrome: 0 },
    intensity: 0.72,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'golden', vignette: 0.24, grain: 0.08, frame: 0.16, lightLeak: 0.72, glow: 0.16, motion: 'drift', zoom: 0.018, frameColor: '#ffe4b5' },
  },
  {
    id: 'neon',
    label: 'Neon',
    description: 'Cyan and magenta edge light with electric contrast.',
    category: 'bold',
    tags: ['night', 'electric', 'party', 'color'],
    featured: true,
    accent: '#67e8f9',
    filter: { exposure: 0.99, contrast: 1.17, saturation: 1.32, warmth: -0.08, fade: 0, monochrome: 0 },
    intensity: 0.78,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'neon', vignette: 0.38, grain: 0.12, frame: 0.5, lightLeak: 0.28, glow: 0.24, motion: 'push', zoom: 0.032, frameColor: '#74f5ff' },
  },
  {
    id: 'film',
    label: 'Film',
    description: 'Muted color, fine grain, and a classic framed finish.',
    category: 'cinematic',
    tags: ['classic', 'grain', 'muted', 'portrait'],
    featured: true,
    accent: '#e7d5b7',
    filter: { exposure: 1.03, contrast: 0.88, saturation: 0.74, warmth: 0.24, fade: 0.2, monochrome: 0.04 },
    intensity: 0.76,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'golden', vignette: 0.42, grain: 0.48, frame: 0.55, lightLeak: 0.12, motion: 'drift', zoom: 0.008, frameColor: '#eadcc5' },
  },
  {
    id: 'soft',
    label: 'Soft Glow',
    description: 'Airy pastel light with lifted shadows and a delicate frame.',
    category: 'trending',
    tags: ['pastel', 'airy', 'beauty', 'glow'],
    featured: true,
    accent: '#fff1f2',
    filter: { exposure: 1.09, contrast: 0.9, saturation: 0.9, warmth: 0.06, fade: 0.13, monochrome: 0 },
    intensity: 0.66,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'soft', vignette: 0.1, grain: 0.04, frame: 0.2, glow: 0.62, motion: 'pull', zoom: -0.014, frameColor: '#fff5f7' },
  },
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Graphic contrast, quiet grain, and a magazine-like border.',
    category: 'retro',
    tags: ['magazine', 'contrast', 'graphic', 'fashion'],
    featured: true,
    accent: '#f8fafc',
    filter: { exposure: 1.01, contrast: 1.24, saturation: 0.32, warmth: -0.04, fade: 0.03, monochrome: 0.18 },
    intensity: 0.74,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'editorial', vignette: 0.2, grain: 0.2, frame: 0.82, motion: 'pull', zoom: -0.012, frameColor: '#ffffff' },
  },
  {
    id: 'sun-kissed',
    label: 'Sun Kissed',
    description: 'Honeyed skin tones, creamy light, and a lazy summer drift.',
    category: 'dreamy',
    tags: ['summer', 'warm', 'portrait', 'travel'],
    featured: true,
    accent: '#ffe0a3',
    filter: { exposure: 1.07, contrast: 0.98, saturation: 1.06, warmth: 0.64, fade: 0.08, monochrome: 0 },
    intensity: 0.7,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'golden', vignette: 0.16, grain: 0.06, frame: 0.1, lightLeak: 0.82, glow: 0.24, motion: 'drift', zoom: 0.014, frameColor: '#fff0cf' },
  },
  {
    id: 'blue-hour',
    label: 'Blue Hour',
    description: 'Cool evening shadows with a calm cinematic blue wash.',
    category: 'cinematic',
    tags: ['blue', 'evening', 'calm', 'city'],
    featured: false,
    accent: '#a5d8ff',
    filter: { exposure: 0.97, contrast: 1.1, saturation: 0.88, warmth: -0.58, fade: 0.05, monochrome: 0 },
    intensity: 0.72,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'blue', vignette: 0.34, grain: 0.1, frame: 0.14, glow: 0.14, motion: 'drift', zoom: -0.01, letterbox: 0.025, frameColor: '#b9ddff' },
  },
  {
    id: 'noir',
    label: 'Noir',
    description: 'Deep monochrome shadows with a crisp silver edge.',
    category: 'bold',
    tags: ['black and white', 'dramatic', 'shadow', 'mono'],
    featured: false,
    accent: '#e5e7eb',
    filter: { exposure: 0.96, contrast: 1.3, saturation: 0.12, warmth: 0, fade: 0.02, monochrome: 0.9 },
    intensity: 0.84,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'mono', vignette: 0.56, grain: 0.28, frame: 0.2, motion: 'push', zoom: 0.018, frameColor: '#f3f4f6' },
  },
  {
    id: 'vintage',
    label: 'Vintage',
    description: 'Faded warm tones, textured grain, and an old-film glow.',
    category: 'retro',
    tags: ['old film', 'faded', 'memory', 'grain'],
    featured: false,
    accent: '#dec49d',
    filter: { exposure: 1.04, contrast: 0.86, saturation: 0.7, warmth: 0.3, fade: 0.24, monochrome: 0.02 },
    intensity: 0.8,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'golden', vignette: 0.4, grain: 0.58, frame: 0.38, lightLeak: 0.24, motion: 'drift', zoom: 0.012, frameColor: '#e4cba7' },
  },
  {
    id: 'disposable',
    label: 'Disposable',
    description: 'Direct-flash color, soft grain, and a candid camera feel.',
    category: 'retro',
    tags: ['camera', 'flash', 'candid', 'party'],
    featured: false,
    accent: '#fff2d6',
    filter: { exposure: 1.08, contrast: 1.02, saturation: 0.94, warmth: 0.18, fade: 0.14, monochrome: 0 },
    intensity: 0.76,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'golden', vignette: 0.26, grain: 0.68, frame: 0.3, lightLeak: 0.48, glow: 0.16, motion: 'drift', zoom: 0.02, frameColor: '#fff5df' },
  },
  {
    id: 'matte',
    label: 'Matte',
    description: 'Low-contrast cinema with restrained color and clean bars.',
    category: 'cinematic',
    tags: ['matte', 'minimal', 'cinema', 'desaturated'],
    featured: false,
    accent: '#cbd5e1',
    filter: { exposure: 1, contrast: 0.9, saturation: 0.74, warmth: 0.02, fade: 0.12, monochrome: 0 },
    intensity: 0.78,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'editorial', vignette: 0.18, grain: 0.08, letterbox: 0.055, motion: 'pull', zoom: -0.008, frameColor: '#e2e8f0' },
  },
  {
    id: 'dream',
    label: 'Dream',
    description: 'Pearlescent pastels, soft haze, and a gentle floating move.',
    category: 'dreamy',
    tags: ['ethereal', 'pastel', 'fantasy', 'soft'],
    featured: false,
    accent: '#f5d0fe',
    filter: { exposure: 1.08, contrast: 0.86, saturation: 0.88, warmth: 0.04, fade: 0.16, monochrome: 0 },
    intensity: 0.7,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'dream', vignette: 0.12, grain: 0.05, frame: 0.14, glow: 0.68, motion: 'drift', zoom: 0.016, frameColor: '#fce7f3' },
  },
  {
    id: 'peach',
    label: 'Peach',
    description: 'Warm blush tones and a soft sunset flare for intimate moments.',
    category: 'dreamy',
    tags: ['peach', 'blush', 'romantic', 'warm'],
    featured: false,
    accent: '#ffd1c7',
    filter: { exposure: 1.06, contrast: 0.94, saturation: 0.92, warmth: 0.44, fade: 0.1, monochrome: 0 },
    intensity: 0.68,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'peach', vignette: 0.14, grain: 0.06, frame: 0.12, lightLeak: 0.34, glow: 0.34, motion: 'drift', zoom: 0.012, frameColor: '#ffe5dc' },
  },
  {
    id: 'haze',
    label: 'Haze',
    description: 'Diffused light, lifted blacks, and a quiet cool-toned veil.',
    category: 'dreamy',
    tags: ['fog', 'diffused', 'cool', 'minimal'],
    featured: false,
    accent: '#dbeafe',
    filter: { exposure: 1.05, contrast: 0.78, saturation: 0.68, warmth: -0.08, fade: 0.24, monochrome: 0 },
    intensity: 0.74,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'soft', vignette: 0.08, grain: 0.12, glow: 0.4, motion: 'pull', zoom: -0.016, frameColor: '#eef2ff' },
  },
  {
    id: 'silver',
    label: 'Silver',
    description: 'Bright monochrome with gentle grain and a gallery-frame finish.',
    category: 'retro',
    tags: ['silver', 'monochrome', 'gallery', 'classic'],
    featured: false,
    accent: '#f1f5f9',
    filter: { exposure: 1.03, contrast: 1.18, saturation: 0.18, warmth: 0, fade: 0.05, monochrome: 0.82 },
    intensity: 0.8,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'mono', vignette: 0.24, grain: 0.24, frame: 0.42, motion: 'none', zoom: 0, frameColor: '#ffffff' },
  },
  {
    id: 'candy',
    label: 'Candy',
    description: 'Playful pink and cyan color with a bright social-ready finish.',
    category: 'trending',
    tags: ['colorful', 'pink', 'fun', 'social'],
    featured: false,
    accent: '#fbcfe8',
    filter: { exposure: 1.04, contrast: 1.06, saturation: 1.34, warmth: 0.08, fade: 0.02, monochrome: 0 },
    intensity: 0.76,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'candy', vignette: 0.12, grain: 0.04, frame: 0.16, glow: 0.22, motion: 'push', zoom: 0.026, frameColor: '#ffe4f1' },
  },
  {
    id: 'infrared',
    label: 'Infrared',
    description: 'Surreal magenta foliage and vivid cyan-blue highlights.',
    category: 'bold',
    tags: ['surreal', 'experimental', 'color', 'landscape'],
    featured: false,
    accent: '#f0abfc',
    filter: { exposure: 1.02, contrast: 1.22, saturation: 1.24, warmth: -0.26, fade: 0, monochrome: 0.08 },
    intensity: 0.82,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'infrared', vignette: 0.3, grain: 0.08, frame: 0.18, glow: 0.14, motion: 'drift', zoom: 0.018, frameColor: '#e9d5ff' },
  },
  {
    id: 'pulse',
    label: 'Pulse',
    description: 'A confident slow push with saturated color and neon edges.',
    category: 'trending',
    tags: ['energy', 'dance', 'movement', 'neon'],
    featured: false,
    accent: '#c4b5fd',
    filter: { exposure: 1.01, contrast: 1.16, saturation: 1.3, warmth: -0.12, fade: 0, monochrome: 0 },
    intensity: 0.8,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'neon', vignette: 0.32, grain: 0.06, frame: 0.42, glow: 0.28, motion: 'push', zoom: 0.055, frameColor: '#a5f3fc' },
  },
  {
    id: 'chrome',
    label: 'Chrome',
    description: 'Cool metallic contrast, crisp lines, and a futuristic sheen.',
    category: 'bold',
    tags: ['metallic', 'future', 'cool', 'tech'],
    featured: false,
    accent: '#cffafe',
    filter: { exposure: 1.01, contrast: 1.28, saturation: 0.82, warmth: -0.22, fade: 0.02, monochrome: 0.06 },
    intensity: 0.8,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'chrome', vignette: 0.34, grain: 0.1, frame: 0.3, glow: 0.12, motion: 'pull', zoom: -0.02, letterbox: 0.02, frameColor: '#ecfeff' },
  },
  {
    id: 'midnight',
    label: 'Midnight',
    description: 'Deep navy shadows and widescreen bars for after-dark stories.',
    category: 'cinematic',
    tags: ['night', 'navy', 'widescreen', 'dramatic'],
    featured: false,
    accent: '#93c5fd',
    filter: { exposure: 0.92, contrast: 1.16, saturation: 0.82, warmth: -0.34, fade: 0.04, monochrome: 0 },
    intensity: 0.78,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'blue', vignette: 0.54, grain: 0.14, frame: 0.16, letterbox: 0.065, motion: 'push', zoom: 0.02, frameColor: '#bfdbfe' },
  },
  {
    id: 'romance',
    label: 'Romance',
    description: 'Soft peach light, creamy color, and a tender drifting frame.',
    category: 'trending',
    tags: ['love', 'soft', 'couple', 'warm'],
    featured: false,
    accent: '#fecdd3',
    filter: { exposure: 1.05, contrast: 0.94, saturation: 0.9, warmth: 0.28, fade: 0.08, monochrome: 0 },
    intensity: 0.68,
    visualTreatment: { ...NO_VISUAL_TREATMENT, gradient: 'peach', vignette: 0.18, grain: 0.06, frame: 0.18, lightLeak: 0.22, glow: 0.44, motion: 'drift', zoom: 0.014, frameColor: '#ffe4e6' },
  },
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'A clean, neutral crop with subtle widescreen framing.',
    category: 'clean',
    tags: ['neutral', 'simple', 'product', 'clean'],
    featured: false,
    accent: '#f8fafc',
    filter: { exposure: 1.01, contrast: 1.02, saturation: 0.96, warmth: 0, fade: 0, monochrome: 0 },
    intensity: 0.55,
    visualTreatment: { ...NO_VISUAL_TREATMENT, letterbox: 0.035, frameColor: '#f8fafc' },
  },
  {
    id: 'documentary',
    label: 'Documentary',
    description: 'Honest color, defined midtones, and restrained analog texture.',
    category: 'clean',
    tags: ['real', 'natural', 'story', 'vlog'],
    featured: false,
    accent: '#d6d3d1',
    filter: { exposure: 1.01, contrast: 1.1, saturation: 0.84, warmth: 0.06, fade: 0.04, monochrome: 0 },
    intensity: 0.68,
    visualTreatment: { ...NO_VISUAL_TREATMENT, vignette: 0.14, grain: 0.18, frame: 0.12, motion: 'drift', zoom: 0.006, frameColor: '#e7e5e4' },
  },
]

export function getPreset(id: PresetId|string): EditorPresetDefinition {
  return PRESETS.find(preset => preset.id === id) ?? PRESETS[0]
}

export function filterPresets(
  category: PresetCategoryFilter,
  query: string,
): EditorPresetDefinition[] {
  const normalizedQuery = query.trim().toLowerCase()
  return PRESETS.filter(preset => {
    if (category !== 'all' && preset.category !== category) return false
    if (!normalizedQuery) return true
    return [preset.label, preset.description, preset.category, ...preset.tags]
      .some(value => value.toLowerCase().includes(normalizedQuery))
  })
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

export function createInitialProject(sourceDuration: number): EditorProject {
  const safeDuration = Math.max(0, finiteOr(sourceDuration, 0))
  const trim = clampTrim({ trimStart: 0, trimEnd: safeDuration }, safeDuration)
  return {
    ...trim,
    filter: 'original',
    intensity: FILTERS[0].intensity,
    overlays: [],
    music: null,
    originalVolume: 1,
    coverTime: 0,
    presetId: 'clean',
    presetIntensity: 1,
  }
}

export function outputDuration(project: TrimRange): number {
  const start = finiteOr(project.trimStart, 0)
  const end = finiteOr(project.trimEnd, start)
  return clamp(end - start, 0, MAX_EXPORT_SECONDS)
}

export function clampTrim(project: TrimRange, sourceDuration: number): TrimRange {
  const safeSourceDuration = Math.max(0, finiteOr(sourceDuration, 0))
  if (safeSourceDuration <= 0) return { trimStart: 0, trimEnd: 0 }

  const minimumDuration = Math.min(MIN_TRIM_SECONDS, safeSourceDuration)
  const latestStart = Math.max(0, safeSourceDuration - minimumDuration)
  const trimStart = clamp(finiteOr(project.trimStart, 0), 0, latestStart)
  let trimEnd = clamp(finiteOr(project.trimEnd, safeSourceDuration), trimStart, safeSourceDuration)

  if (trimEnd - trimStart < minimumDuration) {
    trimEnd = Math.min(safeSourceDuration, trimStart + minimumDuration)
  }
  if (trimEnd - trimStart > MAX_EXPORT_SECONDS) {
    trimEnd = trimStart + MAX_EXPORT_SECONDS
  }
  return { trimStart, trimEnd }
}

export function clampOverlay(overlay: TextOverlay, duration: number): TextOverlay {
  const safeDuration = Math.max(0, finiteOr(duration, 0))
  const start = clamp(finiteOr(overlay.start, 0), 0, safeDuration)
  const end = clamp(finiteOr(overlay.end, start), start, safeDuration)
  return {
    ...overlay,
    x: clamp(finiteOr(overlay.x, 0.5), 0, 1),
    y: clamp(finiteOr(overlay.y, 0.5), 0, 1),
    size: clamp(finiteOr(overlay.size, 32), 8, 160),
    start,
    end,
  }
}

export function clampCoverTime(project: CoverProject, coverTime?: number): number
export function clampCoverTime(coverTime: number, duration: number): number
export function clampCoverTime(projectOrTime: CoverProject|number, timeOrDuration?: number): number {
  if (typeof projectOrTime === 'number') {
    const duration = Math.max(0, finiteOr(timeOrDuration ?? 0, 0))
    return clamp(finiteOr(projectOrTime, 0), 0, duration)
  }
  const duration = outputDuration(projectOrTime)
  const requested = timeOrDuration ?? projectOrTime.coverTime ?? 0
  return clamp(finiteOr(requested, 0), 0, duration)
}

export function getOutputDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxLongEdge = DEFAULT_OUTPUT_LONG_EDGE,
): { width: number; height: number } {
  const width = Math.max(1, finiteOr(sourceWidth, 1280))
  const height = Math.max(1, finiteOr(sourceHeight, 720))
  const safeMaximum = Math.max(2, finiteOr(maxLongEdge, DEFAULT_OUTPUT_LONG_EDGE))
  const scale = Math.min(1, safeMaximum / Math.max(width, height))
  const evenFloor = (value: number) => Math.max(2, Math.floor(value / 2) * 2)
  return {
    width: evenFloor(width * scale),
    height: evenFloor(height * scale),
  }
}

export function getExportBitrate(duration: number): number {
  const safeDuration = finiteOr(duration, 0)
  if (safeDuration <= 0) return MAX_EXPORT_BITRATE
  const targetVideoBits = MAX_EXPORT_BYTES * 8 * 0.9 - safeDuration * EXPORT_AUDIO_BITRATE
  const sizeAdjustedBitrate = Math.floor(targetVideoBits / safeDuration)
  return clamp(sizeAdjustedBitrate, 250_000, MAX_EXPORT_BITRATE)
}

const EXPORT_MIME_TYPES = [
  'video/mp4;codecs=avc1.640028,mp4a.40.2',
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a',
  'video/mp4',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm',
] as const

export function getExportMimeType(isSupported: (mimeType: string) => boolean): string|null {
  for (const mimeType of EXPORT_MIME_TYPES) {
    try {
      if (isSupported(mimeType)) return mimeType
    } catch { }
  }
  return null
}

export function getExportExtension(mimeType: string): 'mp4'|'webm'|'bin' {
  const normalized = mimeType.trim().toLowerCase()
  if (normalized.startsWith('video/mp4')) return 'mp4'
  if (normalized.startsWith('video/webm')) return 'webm'
  return 'bin'
}

export function editorHasVisualEdits(project: EditorProject): boolean {
  const filterEdited = project.filter !== 'original'
    && clamp(finiteOr(project.intensity, 0), 0, 1) > 0
  const presetEdited = getPreset(project.presetId).id !== 'clean'
    && clamp(finiteOr(project.presetIntensity, 1), 0, 1) > 0
  return filterEdited
    || presetEdited
    || project.overlays.some(overlay => overlay.text.trim().length > 0)
}

export function formatEditorTime(seconds: number): string {
  const wholeSeconds = Math.max(0, Math.floor(finiteOr(seconds, 0)))
  const minutes = Math.floor(wholeSeconds / 60)
  return `${minutes}:${(wholeSeconds % 60).toString().padStart(2, '0')}`
}
