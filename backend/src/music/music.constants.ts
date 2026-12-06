import { MusicMood } from './music.types'

export const COMMONS_API_URL = 'https://commons.wikimedia.org/w/api.php'
export const COMMONS_MEDIA_HOST = 'upload.wikimedia.org'
export const COMMONS_PAGE_HOST = 'commons.wikimedia.org'
export const MAX_ORIGINAL_SIZE_BYTES = 30 * 1024 * 1024
export const MIN_DURATION_SECONDS = 15
export const MAX_DURATION_SECONDS = 300
export const MAX_TITLE_LENGTH = 160
export const MAX_ARTIST_LENGTH = 200
export const MAX_CACHE_ENTRIES = 100
export const DEFAULT_API_PREFIX = 'api/v1'
export const DEFAULT_USER_AGENT = 'AVYRA/1.0 (Wikimedia Commons music catalog; self-hosted application)'
export const EXTMETADATA_FILTER = 'Artist|Credit|LicenseShortName|LicenseUrl|UsageTerms|ImageDescription'

export const MOOD_SEARCH_TERMS: Record<MusicMood, string> = {
  [MusicMood.ALL]: '',
  [MusicMood.CHILL]: 'calm relaxing',
  [MusicMood.UPBEAT]: 'upbeat happy energetic',
  [MusicMood.CINEMATIC]: 'cinematic soundtrack',
  [MusicMood.LOFI]: 'lofi',
  [MusicMood.ACOUSTIC]: 'acoustic',
  [MusicMood.AMBIENT]: 'ambient',
}

export const LICENSE_FALLBACK_URLS = {
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
  'Public domain': 'https://commons.wikimedia.org/wiki/Commons:Public_domain',
} as const

export const AUDIO_EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/flac': 'flac',
  'audio/mp4': 'm4a',
}

