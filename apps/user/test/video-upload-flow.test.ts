import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildVideoMediaPayload,
  createUploadStages,
  getNextUploadStage,
  markUploadStageComplete,
  mergeVideoMetadata,
  resetCoverUploadStages,
  type UploadStage,
  type UploadStages,
} from '../src/hooks/video-upload-flow.ts'

function completeStage(stages: UploadStages, stage: UploadStage): UploadStages {
  switch (stage) {
    case 'draft': return markUploadStageComplete(stages, 'draftCreated')
    case 'video': return markUploadStageComplete(stages, 'videoUploaded')
    case 'processing': return markUploadStageComplete(stages, 'videoProcessed')
    case 'cover': return markUploadStageComplete(markUploadStageComplete(stages, 'coverUploaded'), 'coverConfirmed')
    case 'metadata': return markUploadStageComplete(stages, 'metadataUpdated')
    case 'publish': return markUploadStageComplete(stages, 'published')
  }
}

describe('video upload metadata', () => {
  it('builds the backend media payload with duration and dimensions', () => {
    const payload = buildVideoMediaPayload(
      { name: 'recorded.webm', type: 'video/webm', size: 1234 },
      { duration: 12.5, width: 1080, height: 1920 },
    )

    assert.deepEqual(payload, {
      fileName: 'recorded.webm',
      mimeType: 'video/webm',
      size: 1234,
      mediaType: 'video',
      durationSeconds: 12.5,
      width: 1080,
      height: 1920,
    })
  })

  it('prefers valid editor metadata over Infinity from MediaRecorder WebM', () => {
    assert.deepEqual(
      mergeVideoMetadata(
        { duration: 15, width: 720, height: 1280 },
        { duration: Infinity, width: null, height: null },
      ),
      { duration: 15, width: 720, height: 1280 },
    )
  })

  it('falls back field by field when supplied metadata is invalid', () => {
    assert.deepEqual(
      mergeVideoMetadata(
        { duration: Infinity, width: 1080.5, height: 1920 },
        { duration: 9.25, width: 1080, height: 1920 },
      ),
      { duration: 9.25, width: 1080, height: 1920 },
    )
  })

  it('omits unavailable or backend-invalid dimensions', () => {
    const payload = buildVideoMediaPayload(
      { name: 'clip.mp4', type: 'video/mp4', size: 5000 },
      { duration: 20, width: 5000, height: null },
    )

    assert.equal(payload.durationSeconds, 20)
    assert.equal('width' in payload, false)
    assert.equal('height' in payload, false)
  })
})

describe('upload stage transitions', () => {
  it('runs draft, video, processing, cover, metadata, then publish in order', () => {
    let stages = createUploadStages()
    const order: UploadStage[] = []
    let next: UploadStage | null
    while ((next = getNextUploadStage(stages, 'publish', true)) !== null) {
      order.push(next)
      stages = completeStage(stages, next)
    }

    assert.deepEqual(order, ['draft', 'video', 'processing', 'cover', 'metadata', 'publish'])
  })

  it('leaves save-draft flows unpublished and skips an absent cover', () => {
    let stages = createUploadStages()
    const order: UploadStage[] = []
    let next: UploadStage | null
    while ((next = getNextUploadStage(stages, 'draft', false)) !== null) {
      order.push(next)
      stages = completeStage(stages, next)
    }

    assert.deepEqual(order, ['draft', 'video', 'processing', 'metadata'])
    assert.equal(stages.published, false)
  })

  it('resumes at cover confirmation without repeating completed video stages', () => {
    const stages = markUploadStageComplete(
      markUploadStageComplete(
        markUploadStageComplete(
          markUploadStageComplete(createUploadStages(), 'draftCreated'),
          'videoUploaded',
        ),
        'videoProcessed',
      ),
      'coverUploaded',
    )

    assert.equal(getNextUploadStage(stages, 'publish', true), 'cover')
    const confirmed = completeStage(stages, 'cover')
    assert.equal(getNextUploadStage(confirmed, 'publish', true), 'metadata')
    assert.equal(confirmed.videoUploaded, true)
    assert.equal(confirmed.videoProcessed, true)
  })

  it('resumes at publish after metadata succeeds', () => {
    let stages = createUploadStages()
    for (const stage of ['draft', 'video', 'processing', 'metadata'] as const) {
      stages = completeStage(stages, stage)
    }
    assert.equal(getNextUploadStage(stages, 'publish', false), 'publish')
  })

  it('marks stages idempotently and invalidates only cover/downstream work on cover replacement', () => {
    let stages = createUploadStages()
    stages = completeStage(stages, 'draft')
    const alreadyCreated = markUploadStageComplete(stages, 'draftCreated')
    assert.equal(alreadyCreated, stages)

    stages = completeStage(completeStage(completeStage(alreadyCreated, 'video'), 'processing'), 'cover')
    stages = completeStage(completeStage(stages, 'metadata'), 'publish')
    const reset = resetCoverUploadStages(stages)

    assert.equal(reset.draftCreated, true)
    assert.equal(reset.videoUploaded, true)
    assert.equal(reset.videoProcessed, true)
    assert.equal(reset.coverUploaded, false)
    assert.equal(reset.coverConfirmed, false)
    assert.equal(reset.metadataUpdated, false)
    assert.equal(reset.published, false)
  })
})
