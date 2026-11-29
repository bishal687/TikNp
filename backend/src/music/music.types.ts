import type { Readable } from 'node:stream'

export enum MusicMood {
  ALL = 'all',
  CHILL = 'chill',
  UPBEAT = 'upbeat',
  CINEMATIC = 'cinematic',
  LOFI = 'lofi',
  ACOUSTIC = 'acoustic',
  AMBIENT = 'ambient',
}

export type MusicLicense = 'CC0' | 'Public domain'

export interface MusicTrack {
  id: string
  title: string
  artist: string
  duration: number
  license: MusicLicense
  licenseUrl: string
  sourceUrl: string
  audioUrl: string
  mood: MusicMood
  provider: 'Wikimedia Commons'
}

export interface MusicCatalogResult {
  items: MusicTrack[]
  provider: 'wikimedia-commons'
  warning?: string
}

export interface NormalizedCommonsTrack {
  track: MusicTrack
  mediaUrl: string
  mimeType: AllowedAudioMime
}

export type AllowedAudioMime = 'audio/mpeg' | 'audio/ogg' | 'audio/wav' | 'audio/flac' | 'audio/mp4'

export interface AudioStreamResult {
  status: 200 | 206
  headers: Record<string, string>
  body: Readable
  contentLength: number
}
