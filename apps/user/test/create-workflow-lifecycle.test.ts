import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  releaseCreateMediaElement,
  revokeCreateObjectUrl,
  stopCreateMediaTracks,
} from '../src/features/create/workflow/lifecycle.ts'
import { shouldGuardCreateExit } from '../src/features/create/workflow/navigation.ts'

describe('Create workflow resource lifecycle', () => {
  it('stops every camera and microphone track even when one stop call throws', () => {
    const stopped: string[] = []
    const stream = {
      getTracks: () => [
        { stop: () => { stopped.push('camera') } },
        { stop: () => { stopped.push('microphone'); throw new Error('Already stopped') } },
      ],
    }
    stopCreateMediaTracks(stream as unknown as MediaStream)
    assert.deepEqual(stopped, ['camera', 'microphone'])
    stopCreateMediaTracks(null)
  })

  it('revokes owned object URLs and ignores absent URLs', () => {
    const revoked: string[] = []
    revokeCreateObjectUrl('blob:one', value => revoked.push(value))
    revokeCreateObjectUrl(null, value => revoked.push(value))
    assert.deepEqual(revoked, ['blob:one'])
  })

  it('pauses and releases a media element during cleanup', () => {
    const calls: string[] = []
    const element = {
      pause: () => calls.push('pause'),
      removeAttribute: (name: string) => calls.push(`remove:${name}`),
      load: () => calls.push('load'),
    }
    releaseCreateMediaElement(element as unknown as HTMLMediaElement)
    releaseCreateMediaElement(null)
    assert.deepEqual(calls, ['pause', 'remove:src', 'load'])
  })
})

describe('Create workflow exit guard', () => {
  it('guards only a dirty source-stage exit from Create', () => {
    assert.equal(shouldGuardCreateExit(true, 'source', '/'), true)
    assert.equal(shouldGuardCreateExit(true, 'source', '/wallet'), true)
    assert.equal(shouldGuardCreateExit(true, 'source', '/create'), false)
    assert.equal(shouldGuardCreateExit(false, 'source', '/'), false)
    assert.equal(shouldGuardCreateExit(true, 'editor', '/'), false)
    assert.equal(shouldGuardCreateExit(true, 'preview', '/'), false)
    assert.equal(shouldGuardCreateExit(true, 'details', '/'), false)
  })
})
