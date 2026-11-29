import { api } from '../../services/api'

const API_BASE_URL = (import.meta as any).env.VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'

export interface MusicTrack {
  id: string
  title: string
  artist: string
  duration: number
  license: 'CC0' | 'Public domain'
  licenseUrl: string
  sourceUrl: string
  audioUrl: string
  mood: string
  provider: 'Wikimedia Commons'
}

interface MusicCatalogResponse {
  data: {
    items: MusicTrack[]
    provider: string
    warning?: string
  }
}

function resolveAudioUrl(audioUrl: string): string {
  try {
    const base = /^https?:\/\//.test(API_BASE_URL)
      ? API_BASE_URL
      : new URL(API_BASE_URL, globalThis.location?.origin ?? 'http://localhost:3001').href
    return new URL(audioUrl, base).href
  } catch {
    return audioUrl
  }
}

export async function searchMusicTracks(query = '', limit = 18): Promise<MusicCatalogResponse['data']> {
  const params = new URLSearchParams({ limit: String(Math.min(50, Math.max(1, Math.trunc(limit)))) })
  if (query.trim()) params.set('q', query.trim())
  const response = await api.get<MusicCatalogResponse>(`/music/tracks?${params.toString()}`)
  return {
    ...response.data,
    items: response.data.items.map(track => ({ ...track, audioUrl: resolveAudioUrl(track.audioUrl) })),
  }
}
