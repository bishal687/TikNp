import { afterEach, beforeEach, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { MusicTrack } from '../src/features/create/music-api.ts'
import {
  formatSoundDuration,
  musicTrackToSelection,
  PENDING_SOUND_STORAGE_KEY,
  queueSoundForCreate,
  takePendingSoundForCreate,
} from '../src/features/create/music-selection.ts'

class MemoryStorage implements Storage {
  private values = new Map<string, string>()

  get length() { return this.values.size }
  clear() { this.values.clear() }
  getItem(key: string) { return this.values.get(key) ?? null }
  key(index: number) { return Array.from(this.values.keys())[index] ?? null }
  removeItem(key: string) { this.values.delete(key) }
  setItem(key: string, value: string) { this.values.set(key, String(value)) }
}

const track: MusicTrack = {
  id: 'aurora',
  title: 'Aurora',
  artist: 'TikNP Catalog',
  duration: 125,
  license: 'CC0',
  licenseUrl: 'https://example.com/license',
  sourceUrl: 'https://example.com/source',
  audioUrl: '/api/music/tracks/aurora/audio',
  mood: 'dreamy',
  provider: 'Wikimedia Commons',
}

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')

beforeEach(() => {
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: new MemoryStorage(),
  })
})

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'sessionStorage', originalStorage)
  else Reflect.deleteProperty(globalThis, 'sessionStorage')
})

describe('sound selection handoff', () => {
  it('maps complete catalog metadata into an editor selection', () => {
    assert.deepEqual(musicTrackToSelection(track), {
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
    })
  })

  it('queues a sound once and consumes it on the create screen', () => {
    assert.equal(queueSoundForCreate(track), true)
    assert.ok(sessionStorage.getItem(PENDING_SOUND_STORAGE_KEY))
    assert.deepEqual(takePendingSoundForCreate(), musicTrackToSelection(track))
    assert.equal(takePendingSoundForCreate(), null)
  })

  it('discards malformed pending selections instead of retrying them', () => {
    sessionStorage.setItem(PENDING_SOUND_STORAGE_KEY, JSON.stringify({ source: 'local', id: 'wrong' }))
    assert.equal(takePendingSoundForCreate(), null)
    assert.equal(sessionStorage.getItem(PENDING_SOUND_STORAGE_KEY), null)
  })

  it('reports when browser storage is unavailable', () => {
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      get() { throw new Error('Storage blocked') },
    })
    assert.equal(queueSoundForCreate(track), false)
    assert.equal(takePendingSoundForCreate(), null)
  })
})

describe('formatSoundDuration', () => {
  it('formats finite durations and clamps invalid or negative values', () => {
    assert.equal(formatSoundDuration(0), '0:00')
    assert.equal(formatSoundDuration(65.4), '1:05')
    assert.equal(formatSoundDuration(600), '10:00')
    assert.equal(formatSoundDuration(-10), '0:00')
    assert.equal(formatSoundDuration(Number.NaN), '0:00')
  })
})
