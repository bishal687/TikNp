export type FilterId = 'original'|'warm'|'cool'|'mono'|'fade'|'vivid'
export type PresetId =
  | 'clean' | 'golden' | 'neon' | 'film' | 'soft' | 'editorial'
  | 'sun-kissed' | 'blue-hour' | 'noir' | 'vintage' | 'disposable' | 'matte'
  | 'dream' | 'peach' | 'haze' | 'silver' | 'candy' | 'infrared'
  | 'pulse' | 'chrome' | 'midnight' | 'romance' | 'minimal' | 'documentary'
export type PresetCategory = 'trending'|'cinematic'|'retro'|'dreamy'|'bold'|'clean'
export type PresetCategoryFilter = 'all'|PresetCategory
export type PresetMotion = 'none'|'push'|'pull'|'drift'

export interface EditorSource {
  file: File
  url: string
  duration: number
  width: number
  height: number
}

export interface TextOverlay {
  id: string
  text: string
  x: number
  y: number
  size: number
  color: string
  style: 'plain'|'outline'|'caption'
  start: number
  end: number
}

export type BuiltinMusicId = 'sunset-drive'|'soft-focus'|'neon-pulse'|'acoustic-bloom'

export interface MusicSelection {
  source: 'builtin'|'commons'|'local'
  id: string
  title: string
  artist: string
  audioUrl?: string
  license: string
  licenseUrl?: string
  sourceUrl?: string
  duration?: number
  offset: number
  volume: number
  generatorId?: BuiltinMusicId
  localFile?: File
}

export interface EditorProject {
  trimStart: number
  trimEnd: number
  filter: FilterId
  intensity: number
  overlays: TextOverlay[]
  music: MusicSelection|null
  originalVolume: number
  coverTime: number
  presetId: PresetId
  presetIntensity: number
}

export interface EditorResult {
  file: File
  cover: File
  duration: number
  width: number
  height: number
  project: EditorProject
}

export interface ExportProgress {
  percent: number
  elapsedSeconds: number
  totalSeconds: number
}
