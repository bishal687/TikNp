import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatRecordingTime,
  getRecordingExtension,
  getRecordingFileType,
  selectRecordingMimeType,
} from '../src/features/create/recording-utils.ts'

describe('recording utils', () => {
  it('prefers MP4 when the browser supports it', () => {
    assert.equal(
      selectRecordingMimeType(mimeType => mimeType.startsWith('video/mp4')),
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    )
  })

  it('falls back to WebM VP9 before VP8', () => {
    assert.equal(
      selectRecordingMimeType(mimeType => mimeType.includes('vp9')),
      'video/webm;codecs=vp9,opus',
    )
    assert.equal(
      selectRecordingMimeType(mimeType => mimeType.includes('vp8')),
      'video/webm;codecs=vp8,opus',
    )
  })

  it('accepts generic WebM as a final fallback', () => {
    assert.equal(selectRecordingMimeType(mimeType => mimeType === 'video/webm'), 'video/webm')
  })

  it('returns null for unsupported or throwing MIME checks', () => {
    assert.equal(selectRecordingMimeType(() => false), null)
    assert.equal(selectRecordingMimeType(() => { throw new Error('unsupported') }), null)
  })

  it('maps recorded codecs to upload-compatible MIME types and extensions', () => {
    assert.equal(getRecordingFileType('video/mp4;codecs=avc1.42E01E,mp4a.40.2'), 'video/mp4')
    assert.equal(getRecordingExtension('video/mp4'), 'mp4')
    assert.equal(getRecordingFileType('video/webm;codecs=vp9,opus'), 'video/webm')
    assert.equal(getRecordingExtension('video/webm;codecs=vp8,opus'), 'webm')
    assert.equal(getRecordingFileType('video/quicktime'), null)
  })

  it('formats and clamps the recording timer', () => {
    assert.equal(formatRecordingTime(0), '0:00')
    assert.equal(formatRecordingTime(59.9), '0:59')
    assert.equal(formatRecordingTime(60), '1:00')
    assert.equal(formatRecordingTime(-5), '0:00')
    assert.equal(formatRecordingTime(Number.NaN), '0:00')
  })
})
