import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { BUILTIN_MUSIC } from '../src/features/create/editor/builtin-music.ts'
import {
  CONSTRAINED_OUTPUT_LONG_EDGE,
  DEFAULT_OUTPUT_LONG_EDGE,
  EXPORT_AUDIO_BITRATE,
  MAX_EXPORT_BITRATE,
  MAX_EXPORT_BYTES,
  MAX_EXPORT_SECONDS,
  MIN_TRIM_SECONDS,
  getExportBitrate,
  getExportExtension,
  getExportMimeType,
  getOutputDimensions,
} from '../src/features/create/editor/model.ts'
import type { BuiltinMusicId } from '../src/features/create/editor/types.ts'

describe('editor export limits and bitrate budget', () => {
  it('exposes the mobile export limits', () => {
    assert.equal(MIN_TRIM_SECONDS, 1)
    assert.equal(MAX_EXPORT_SECONDS, 60)
    assert.equal(MAX_EXPORT_BYTES, 100 * 1024 * 1024)
    assert.equal(MAX_EXPORT_BITRATE, 6_000_000)
    assert.equal(EXPORT_AUDIO_BITRATE, 128_000)
  })

  it('reserves audio budget before adjusting the video bitrate', () => {
    const duration = 600
    const expected = Math.floor((MAX_EXPORT_BYTES * 8 * 0.9 - duration * EXPORT_AUDIO_BITRATE) / duration)
    assert.equal(getExportBitrate(duration), expected)
    assert.ok(getExportBitrate(duration) < MAX_EXPORT_BITRATE)
    assert.equal(getExportBitrate(Number.NaN), MAX_EXPORT_BITRATE)
    assert.equal(getExportBitrate(0), MAX_EXPORT_BITRATE)
  })

  it('keeps constrained output dimensions even and within the mobile long edge', () => {
    assert.equal(DEFAULT_OUTPUT_LONG_EDGE, 1920)
    assert.equal(CONSTRAINED_OUTPUT_LONG_EDGE, 1280)
    const landscape = getOutputDimensions(4000, 3000, CONSTRAINED_OUTPUT_LONG_EDGE)
    assert.deepEqual(landscape, { width: 1280, height: 960 })
    assert.equal(landscape.width % 2, 0)
    assert.equal(landscape.height % 2, 0)
  })
})

describe('editor export codec negotiation', () => {
  it('chooses H.264/AAC before generic MP4 and WebM', () => {
    assert.equal(
      getExportMimeType(mime => mime === 'video/mp4' || mime === 'video/webm'),
      'video/mp4',
    )
    assert.equal(
      getExportMimeType(mime => mime.includes('avc1.42E01E')),
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    )
  })

  it('uses supported WebM codecs when MP4 is unavailable', () => {
    assert.equal(
      getExportMimeType(mime => mime.includes('vp8')),
      'video/webm;codecs=vp8,opus',
    )
    assert.equal(getExportMimeType(() => false), null)
  })

  it('derives upload-friendly MIME extensions', () => {
    assert.equal(getExportExtension('video/mp4'), 'mp4')
    assert.equal(getExportExtension('video/mp4;codecs=avc1,mp4a'), 'mp4')
    assert.equal(getExportExtension('video/webm;codecs=vp8,opus'), 'webm')
    assert.equal(getExportExtension('application/octet-stream'), 'bin')
  })
})

describe('original built-in music catalog', () => {
  it('provides four unique licensed original moods', () => {
    const expected: BuiltinMusicId[] = ['sunset-drive', 'soft-focus', 'neon-pulse', 'acoustic-bloom']
    assert.deepEqual(BUILTIN_MUSIC.map(track => track.id), expected)
    assert.equal(new Set(BUILTIN_MUSIC.map(track => track.id)).size, 4)
    assert.equal(new Set(BUILTIN_MUSIC.map(track => track.mood)).size, 4)
    for (const track of BUILTIN_MUSIC) {
      assert.equal(track.artist, 'TikNP Studio')
      assert.match(track.license, /original procedural instrumental/i)
      assert.equal(track.duration, 60)
      assert.ok(track.bpm >= 60 && track.bpm <= 140)
      assert.ok(track.title.length > 0)
    }
  })
})
