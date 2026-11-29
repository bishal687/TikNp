import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  canPublishServerDraft,
  type DraftMediaStatus,
  type ServerDraft,
  type ServerDraftMedia,
} from '../src/features/create/drafts-api.ts'

function createMedia(overrides: Partial<ServerDraftMedia> = {}): ServerDraftMedia {
  return {
    mediaId: 'media-1',
    objectKey: 'posts/post-1/video.mp4',
    mediaType: 'video',
    mimeType: 'video/mp4',
    size: 1024,
    displayOrder: 0,
    uploadStatus: 'uploaded',
    processingStatus: 'completed',
    width: 1080,
    height: 1920,
    durationSeconds: 12,
    thumbnailUrl: null,
    url: null,
    error: null,
    ...overrides,
  }
}

function createDraft(media: ServerDraftMedia[], overrides: Partial<ServerDraft> = {}): ServerDraft {
  return {
    postId: 'post-1',
    caption: 'A saved draft',
    visibility: 'public',
    status: 'draft',
    mediaCount: media.length,
    updatedAt: '2026-11-01T12:00:00.000Z',
    media,
    ...overrides,
  }
}

function createStatus(media: ServerDraftMedia[], overrides: Partial<DraftMediaStatus> = {}): DraftMediaStatus {
  return {
    postId: 'post-1',
    allUploaded: media.length > 0 && media.every(item => item.uploadStatus === 'uploaded'),
    allProcessed: media.length > 0 && media.every(item => item.processingStatus === 'completed'),
    media,
    ...overrides,
  }
}

describe('canPublishServerDraft', () => {
  it('allows an uploaded and completed video', () => {
    const media = [createMedia()]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), true)
  })

  it('allows a completed video when every other media item is also ready', () => {
    const media = [
      createMedia(),
      createMedia({
        mediaId: 'cover-1',
        objectKey: 'posts/post-1/cover.jpg',
        mediaType: 'image',
        mimeType: 'image/jpeg',
        displayOrder: 1,
        durationSeconds: null,
        thumbnailUrl: 'https://example.com/cover.jpg',
      }),
    ]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), true)
  })

  it('rejects pending video processing', () => {
    const media = [createMedia({ processingStatus: 'pending' })]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects video processing that is still in progress', () => {
    const media = [createMedia({ processingStatus: 'processing' })]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects failed video processing', () => {
    const media = [createMedia({ processingStatus: 'failed', error: 'Transcode failed' })]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects a failed upload even when another video is completed', () => {
    const media = [
      createMedia(),
      createMedia({ mediaId: 'media-2', uploadStatus: 'failed', error: 'Upload failed' }),
    ]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects a pending upload alongside a completed video', () => {
    const media = [createMedia(), createMedia({ mediaId: 'media-2', uploadStatus: 'pending' })]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects incomplete processing on non-video media', () => {
    const media = [
      createMedia(),
      createMedia({
        mediaId: 'cover-1',
        mediaType: 'image',
        mimeType: 'image/jpeg',
        processingStatus: 'processing',
        durationSeconds: null,
      }),
    ]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects a missing media status', () => {
    const media = [createMedia()]
    assert.equal(canPublishServerDraft(null, createDraft(media)), false)
  })

  it('rejects image-only media', () => {
    const media = [createMedia({ mediaType: 'image', mimeType: 'image/jpeg', durationSeconds: null })]
    assert.equal(canPublishServerDraft(createStatus(media), createDraft(media)), false)
  })

  it('rejects drafts without media', () => {
    assert.equal(canPublishServerDraft(createStatus([]), createDraft([])), false)
  })

  it('does not trust aggregate flags that contradict the media items', () => {
    const media = [createMedia({ processingStatus: 'pending' })]
    const status = createStatus(media, { allUploaded: true, allProcessed: true })
    assert.equal(canPublishServerDraft(status, createDraft(media)), false)
  })

  it('rejects a post that is no longer a draft', () => {
    const media = [createMedia()]
    const draft = createDraft(media, { status: 'published' })
    assert.equal(canPublishServerDraft(createStatus(media), draft), false)
  })
})
