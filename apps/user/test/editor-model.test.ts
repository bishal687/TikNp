import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  FILTERS,
  PRESETS,
  PRESET_CATEGORIES,
  clampCoverTime,
  clampOverlay,
  clampTrim,
  createInitialProject,
  editorHasVisualEdits,
  filterPresets,
  formatEditorTime,
  getExportExtension,
  getExportMimeType,
  getExportBitrate,
  getOutputDimensions,
  getPreset,
  outputDuration,
} from '../src/features/create/editor/model.ts'
import type { EditorProject, TextOverlay } from '../src/features/create/editor/types.ts'

const overlay: TextOverlay = {
  id: 'caption-1',
  text: 'A little moment',
  x: 0.5,
  y: 0.7,
  size: 42,
  color: '#ffffff',
  style: 'caption',
  start: 1,
  end: 4,
}

describe('editor model trim and timing', () => {
  it('creates a finite initial project and caps long sources at sixty seconds', () => {
    const project = createInitialProject(125)
    assert.equal(project.trimStart, 0)
    assert.equal(project.trimEnd, 60)
    assert.equal(outputDuration(project), 60)
    assert.equal(project.filter, 'original')
    assert.equal(project.presetId, 'clean')
    assert.equal(project.presetIntensity, 1)
    assert.equal(project.originalVolume, 1)
  })

  it('clamps oversized ranges while preserving late trim starts', () => {
    assert.deepEqual(clampTrim({ trimStart: 0, trimEnd: 120 }, 120), { trimStart: 0, trimEnd: 60 })
    assert.deepEqual(clampTrim({ trimStart: 70, trimEnd: 130 }, 120), { trimStart: 70, trimEnd: 120 })
    assert.deepEqual(clampTrim({ trimStart: 10, trimEnd: 80 }, 120), { trimStart: 10, trimEnd: 70 })
    assert.equal(outputDuration({ trimStart: 70, trimEnd: 125 }), 55)
  })

  it('enforces a one-second minimum when the source allows it', () => {
    assert.deepEqual(clampTrim({ trimStart: 10, trimEnd: 10.2 }, 120), { trimStart: 10, trimEnd: 11 })
    assert.deepEqual(clampTrim({ trimStart: 59.6, trimEnd: 59.7 }, 120), { trimStart: 59.6, trimEnd: 60.6 })
    assert.deepEqual(clampTrim({ trimStart: -4, trimEnd: -2 }, 30), { trimStart: 0, trimEnd: 1 })
    assert.deepEqual(clampTrim({ trimStart: 500, trimEnd: 510 }, 120), { trimStart: 119, trimEnd: 120 })
  })

  it('handles non-finite values and sources shorter than one second safely', () => {
    assert.deepEqual(clampTrim({ trimStart: Number.NaN, trimEnd: Number.POSITIVE_INFINITY }, 20), {
      trimStart: 0,
      trimEnd: 20,
    })
    assert.deepEqual(clampTrim({ trimStart: 0, trimEnd: 1 }, 0.5), { trimStart: 0, trimEnd: 0.5 })
    assert.deepEqual(clampTrim({ trimStart: 0, trimEnd: 10 }, Number.NaN), { trimStart: 0, trimEnd: 0 })
  })

  it('clamps overlays to normalized positions and the trimmed duration', () => {
    const clamped = clampOverlay({ ...overlay, x: 2, y: -1, size: 500, start: 12, end: 15 }, 10)
    assert.equal(clamped.x, 1)
    assert.equal(clamped.y, 0)
    assert.equal(clamped.size, 160)
    assert.equal(clamped.start, 10)
    assert.equal(clamped.end, 10)
    assert.equal(clamped.text, overlay.text)
    assert.equal(clampOverlay({ ...overlay, start: 8, end: 2 }, 10).end, 8)
  })

  it('clamps cover time in output-relative seconds', () => {
    const project = { trimStart: 70, trimEnd: 80, coverTime: 4 }
    assert.equal(clampCoverTime(project, 20), 10)
    assert.equal(clampCoverTime(project), 4)
    assert.equal(clampCoverTime(-2, 10), 0)
    assert.equal(clampCoverTime(4, 10), 4)
    assert.equal(clampCoverTime(Number.NaN, 10), 0)
  })

  it('formats finite non-negative editor time', () => {
    assert.equal(formatEditorTime(0), '0:00')
    assert.equal(formatEditorTime(65.9), '1:05')
    assert.equal(formatEditorTime(-4), '0:00')
    assert.equal(formatEditorTime(Number.NaN), '0:00')
  })
})

describe('editor model export dimensions and formats', () => {
  it('preserves aspect ratio, avoids upscaling, and returns even dimensions', () => {
    assert.deepEqual(getOutputDimensions(1920, 1080), { width: 1920, height: 1080 })
    assert.deepEqual(getOutputDimensions(3840, 2160), { width: 1920, height: 1080 })
    assert.deepEqual(getOutputDimensions(1080, 1920), { width: 1080, height: 1920 })
    assert.deepEqual(getOutputDimensions(320, 240), { width: 320, height: 240 })

    const dimensions = getOutputDimensions(4034, 2160)
    assert.equal(dimensions.width % 2, 0)
    assert.equal(dimensions.height % 2, 0)
    assert.equal(Math.max(dimensions.width, dimensions.height), 1920)
  })

  it('supports a constrained 1280-pixel long edge', () => {
    assert.deepEqual(getOutputDimensions(3840, 2160, 1280), { width: 1280, height: 720 })
    assert.deepEqual(getOutputDimensions(2160, 3840, 1280), { width: 720, height: 1280 })
  })

  it('caps bitrate at six Mbps and adjusts for a size budget', () => {
    const short = getExportBitrate(1)
    const medium = getExportBitrate(20)
    const maximum = getExportBitrate(60)
    const sizeAdjusted = getExportBitrate(600)
    assert.equal(short, 6_000_000)
    assert.equal(maximum, 6_000_000)
    assert.ok(short >= medium)
    assert.ok(medium >= maximum)
    assert.ok(sizeAdjusted < maximum)
    assert.ok(sizeAdjusted >= 250_000)
    assert.ok(Number.isInteger(sizeAdjusted))
  })

  it('prefers MP4 H.264/AAC, then VP9 and VP8 WebM', () => {
    assert.equal(
      getExportMimeType(mime => mime.includes('mp4') || mime.includes('webm')),
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
    )
    assert.equal(
      getExportMimeType(mime => mime.includes('vp9')),
      'video/webm;codecs=vp9,opus',
    )
    assert.equal(
      getExportMimeType(mime => mime.includes('vp8')),
      'video/webm;codecs=vp8,opus',
    )
    assert.equal(getExportMimeType(mime => mime === 'video/webm'), 'video/webm')
    assert.equal(getExportMimeType(mime => mime === 'video/mp4'), 'video/mp4')
  })

  it('returns null for unsupported or throwing codec checks', () => {
    assert.equal(getExportMimeType(() => false), null)
    assert.equal(getExportMimeType(() => { throw new Error('unsupported') }), null)
  })

  it('maps recorder MIME types to safe file extensions', () => {
    assert.equal(getExportExtension('video/mp4;codecs=avc1.640028,mp4a.40.2'), 'mp4')
    assert.equal(getExportExtension('VIDEO/WEBM;codecs=vp9,opus'), 'webm')
    assert.equal(getExportExtension('video/quicktime'), 'bin')
  })
})

describe('editor model styles and edit detection', () => {
  it('defines every filter once with valid finite treatment values', () => {
    const expected = ['original', 'warm', 'cool', 'mono', 'fade', 'vivid']
    assert.deepEqual(FILTERS.map(filter => filter.id), expected)
    assert.equal(new Set(FILTERS.map(filter => filter.id)).size, expected.length)
    for (const definition of FILTERS) {
      assert.ok(definition.label.length > 0)
      assert.ok(definition.description.length > 0)
      assert.ok(definition.visualTreatment.length > 0)
      assert.ok(definition.intensity >= 0 && definition.intensity <= 1)
      assert.ok(definition.filter.exposure > 0)
      assert.ok(definition.filter.contrast > 0)
      assert.ok(definition.filter.saturation >= 0)
      assert.ok(definition.filter.warmth >= -1 && definition.filter.warmth <= 1)
      assert.ok(definition.filter.fade >= 0 && definition.filter.fade <= 1)
      assert.ok(definition.filter.monochrome >= 0 && definition.filter.monochrome <= 1)
    }
  })

  it('defines a complete categorized catalog of distinct original looks', () => {
    const expected = [
      'clean', 'golden', 'neon', 'film', 'soft', 'editorial',
      'sun-kissed', 'blue-hour', 'noir', 'vintage', 'disposable', 'matte',
      'dream', 'peach', 'haze', 'silver', 'candy', 'infrared',
      'pulse', 'chrome', 'midnight', 'romance', 'minimal', 'documentary',
    ]
    const categories = PRESET_CATEGORIES.filter(category => category.id !== 'all').map(category => category.id)
    assert.deepEqual(PRESETS.map(preset => preset.id), expected)
    assert.equal(new Set(PRESETS.map(preset => preset.id)).size, expected.length)
    assert.equal(new Set(PRESETS.map(preset => JSON.stringify(preset.visualTreatment))).size, expected.length)
    assert.deepEqual(new Set(PRESETS.map(preset => preset.category)), new Set(categories))
    for (const preset of PRESETS) {
      assert.ok(preset.label.length > 0)
      assert.ok(preset.description.length > 0)
      assert.ok(categories.includes(preset.category))
      assert.ok(preset.tags.length > 0 && preset.tags.every(tag => tag.length > 0))
      assert.equal(typeof preset.featured, 'boolean')
      assert.match(preset.accent, /^#[0-9a-f]{6}$/i)
      assert.ok(preset.intensity >= 0 && preset.intensity <= 1)
      assert.ok(['none', 'push', 'pull', 'drift'].includes(preset.visualTreatment.motion))
      assert.ok(Math.abs(preset.visualTreatment.zoom) <= 0.08)
      assert.ok(preset.visualTreatment.letterbox >= 0 && preset.visualTreatment.letterbox <= 0.08)
      assert.match(preset.visualTreatment.frameColor, /^#[0-9a-f]{6}$/i)
      for (const value of [
        preset.visualTreatment.vignette,
        preset.visualTreatment.grain,
        preset.visualTreatment.frame,
        preset.visualTreatment.lightLeak,
        preset.visualTreatment.glow,
      ]) {
        assert.ok(Number.isFinite(value) && value >= 0 && value <= 1)
      }
    }
  })

  it('searches presets by name, description, category, and tags', () => {
    assert.equal(filterPresets('all', '').length, 24)
    assert.equal(filterPresets('all', '  GOLDEN  ')[0].id, 'golden')
    assert.ok(filterPresets('cinematic', '').every(preset => preset.category === 'cinematic'))
    assert.ok(filterPresets('retro', 'camera').some(preset => preset.id === 'disposable'))
    assert.ok(filterPresets('all', 'portrait').some(preset => preset.id === 'sun-kissed'))
    assert.deepEqual(filterPresets('bold', 'a look that does not exist'), [])
    assert.equal(getPreset('unknown').id, 'clean')
  })

  it('detects visible filter, preset, and text edits only', () => {
    const base = createInitialProject(20)
    assert.equal(editorHasVisualEdits(base), false)
    assert.equal(editorHasVisualEdits({ ...base, filter: 'warm' }), true)
    assert.equal(editorHasVisualEdits({ ...base, filter: 'warm', intensity: 0 }), false)
    assert.equal(editorHasVisualEdits({ ...base, presetId: 'golden' }), true)
    assert.equal(editorHasVisualEdits({ ...base, presetId: 'golden', presetIntensity: 0 }), false)
    assert.equal(editorHasVisualEdits({ ...base, overlays: [overlay] }), true)
    assert.equal(editorHasVisualEdits({ ...base, overlays: [{ ...overlay, text: '   ' }] }), false)

    const audioOnly: EditorProject = {
      ...base,
      originalVolume: 0.4,
      music: {
        source: 'builtin',
        id: 'soft-focus',
        title: 'Soft Focus',
        artist: 'TikNP Studio',
        license: 'Original procedural instrumental',
        offset: 0,
        volume: 0.8,
      },
    }
    assert.equal(editorHasVisualEdits(audioOnly), false)
  })
})
