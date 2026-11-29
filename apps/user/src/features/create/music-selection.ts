import type { MusicSelection } from './editor/types'
import type { MusicTrack } from './music-api'

export const PENDING_SOUND_STORAGE_KEY = 'tiknp_pending_sound'

export function musicTrackToSelection(track: MusicTrack): MusicSelection {
  return {
    source: 'commons',
    id: track.id,
    title: track.title,
    artist: track.artist,
    audioUrl: track.audioUrl,
    license: track.license,
    licenseUrl: track.licenseUrl,
    sourceUrl: track.sourceUrl,
    duration: track.duration,
    offset: 0,
    volume: 0.5,
  }
}

export function queueSoundForCreate(track: MusicTrack): boolean {
  try {
    sessionStorage.setItem(PENDING_SOUND_STORAGE_KEY, JSON.stringify(musicTrackToSelection(track)))
    return true
  } catch {
    return false
  }
}

export function takePendingSoundForCreate(): MusicSelection | null {
  try {
    const raw = sessionStorage.getItem(PENDING_SOUND_STORAGE_KEY)
    if (!raw) return null
    sessionStorage.removeItem(PENDING_SOUND_STORAGE_KEY)
    const value = JSON.parse(raw) as Partial<MusicSelection>
    if (
      value.source !== 'commons' ||
      typeof value.id !== 'string' || !value.id ||
      typeof value.title !== 'string' ||
      typeof value.artist !== 'string' ||
      typeof value.license !== 'string'
    ) return null
    return {
      source: 'commons',
      id: value.id,
      title: value.title,
      artist: value.artist,
      audioUrl: typeof value.audioUrl === 'string' ? value.audioUrl : undefined,
      license: value.license,
      licenseUrl: typeof value.licenseUrl === 'string' ? value.licenseUrl : undefined,
      sourceUrl: typeof value.sourceUrl === 'string' ? value.sourceUrl : undefined,
      duration: typeof value.duration === 'number' && Number.isFinite(value.duration) ? value.duration : undefined,
      offset: 0,
      volume: 0.5,
    }
  } catch {
    return null
  }
}

export function formatSoundDuration(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0))
  const minutes = Math.floor(total / 60)
  return `${minutes}:${String(total % 60).padStart(2, '0')}`
}
