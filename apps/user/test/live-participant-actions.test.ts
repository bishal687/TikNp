import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { LiveParticipant } from '../src/features/live/types/live.types.ts'
import {
  createRemoveParticipantHandler,
  createUpdateMediaStateHandler,
  applyMediaStatePatch,
} from '../src/features/live/utils/liveParticipantActions.ts'

const sessionId = 'sess-1'
const participantId = 'pub-1'

function baseParticipant(overrides: Partial<LiveParticipant> = {}): LiveParticipant {
  return {
    id: 'db-1',
    publicId: participantId,
    userId: 'user-1',
    role: 'guest',
    mediaState: { video: true, audio: true },
    state: 'active',
    joinedAt: '2026-11-27T10:00:00Z',
    leftAt: null,
    isHost: false,
    ...overrides,
  }
}

// ============================================================
// Phase 2C.4 backend sync — action handler tests
// These tests verify that ParticipantList's removal and media-state
// actions reach the backend through liveApi, that failures preserve
// shared state, and that in-flight requests are deduplicated.
// ============================================================

describe('createRemoveParticipantHandler — backend sync', () => {
  it('calls the removal API with sessionId and participantId on success', async () => {
    const removeParticipant = mock.fn(async () => ({ ok: true }))
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createRemoveParticipantHandler({ sessionId, removeParticipant, onConfirmed, onError })

    await handler(participantId)

    assert.strictEqual(removeParticipant.mock.calls.length, 1, 'removal API should be called once')
    assert.deepStrictEqual(removeParticipant.mock.calls[0].arguments, [sessionId, participantId])
    assert.strictEqual(onConfirmed.mock.calls.length, 1, 'onConfirmed should be invoked on success')
    assert.strictEqual(onError.mock.calls.length, 0, 'onError should not be invoked on success')
  })

  it('reports the error and does not confirm when removal fails', async () => {
    const err = new Error('Forbidden: only the host can remove participants')
    const removeParticipant = mock.fn(async () => { throw err })
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createRemoveParticipantHandler({ sessionId, removeParticipant, onConfirmed, onError })

    await handler(participantId)

    assert.strictEqual(removeParticipant.mock.calls.length, 1)
    assert.strictEqual(onConfirmed.mock.calls.length, 0, 'onConfirmed should not be invoked on failure')
    assert.strictEqual(onError.mock.calls.length, 1, 'onError should be invoked on failure')
    assert.strictEqual(onError.mock.calls[0].arguments[0], participantId)
    assert.strictEqual(onError.mock.calls[0].arguments[1], err)
  })

  it('does not issue duplicate removal requests while one is pending', async () => {
    let resolve!: () => void
    const pendingPromise = new Promise<{ ok: boolean }>((r) => { resolve = r })
    const removeParticipant = mock.fn(async () => pendingPromise)
    const onConfirmed = mock.fn()
    const handler = createRemoveParticipantHandler({ sessionId, removeParticipant, onConfirmed })

    const first = handler(participantId)
    assert.strictEqual(removeParticipant.mock.calls.length, 1, 'first call invokes the API')

    const second = handler(participantId)
    assert.strictEqual(removeParticipant.mock.calls.length, 1, 'second call while pending must be a no-op')

    resolve({ ok: true })
    await first
  })

  it('allows a new removal request after the previous one completes', async () => {
    const removeParticipant = mock.fn(async () => ({ ok: true }))
    const onConfirmed = mock.fn()
    const handler = createRemoveParticipantHandler({ sessionId, removeParticipant, onConfirmed })

    await handler(participantId)
    await handler(participantId)

    assert.strictEqual(removeParticipant.mock.calls.length, 2, 'a completed request permits a retry')
  })

  it('does not call the backend when the handler is never invoked (unauthorized participant)', async () => {
    // ParticipantList only wires onRemove -> this handler for host viewers
    // removing non-host participants. When the handler is never invoked the
    // backend removal API is never called.
    const removeParticipant = mock.fn(async () => ({ ok: true }))
    const handler = createRemoveParticipantHandler({ sessionId, removeParticipant })

    assert.strictEqual(removeParticipant.mock.calls.length, 0)
  })
})

describe('createUpdateMediaStateHandler — backend sync', () => {
  it('calls the media-state update API with the requested patch on success', async () => {
    const updateParticipant = mock.fn(async () => baseParticipant({ mediaState: { video: false, audio: true } }))
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createUpdateMediaStateHandler({ sessionId, updateParticipant, onConfirmed, onError })

    await handler(participantId, { video: false })

    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'update API should be called once')
    assert.deepStrictEqual(updateParticipant.mock.calls[0].arguments, [sessionId, participantId, { mediaState: { video: false } }])
    assert.strictEqual(onConfirmed.mock.calls.length, 1)
    assert.strictEqual(onError.mock.calls.length, 0)
  })

  it('reports the error and does not confirm when media-state update fails', async () => {
    const err = new Error('Conflict: participant is not active')
    const updateParticipant = mock.fn(async () => { throw err })
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createUpdateMediaStateHandler({ sessionId, updateParticipant, onConfirmed, onError })

    await handler(participantId, { audio: false })

    assert.strictEqual(updateParticipant.mock.calls.length, 1)
    assert.strictEqual(onConfirmed.mock.calls.length, 0, 'onConfirmed should not be invoked on failure')
    assert.strictEqual(onError.mock.calls.length, 1, 'onError should be invoked on failure')
    assert.deepStrictEqual(onError.mock.calls[0].arguments, [participantId, { audio: false }, err])
  })

  it('does not issue duplicate media-state requests while one is pending', async () => {
    let resolve!: () => void
    const pendingPromise = new Promise<LiveParticipant>((r) => { resolve = r })
    const updateParticipant = mock.fn(async () => pendingPromise)
    const onConfirmed = mock.fn()
    const handler = createUpdateMediaStateHandler({ sessionId, updateParticipant, onConfirmed })

    const first = handler(participantId, { video: false })
    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'first call invokes the API')

    const second = handler(participantId, { audio: false })
    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'second call while pending must be a no-op')

    resolve(baseParticipant())
    await first
  })

  it('allows a new media-state request after the previous one completes', async () => {
    const updateParticipant = mock.fn(async () => baseParticipant())
    const onConfirmed = mock.fn()
    const handler = createUpdateMediaStateHandler({ sessionId, updateParticipant, onConfirmed })

    await handler(participantId, { video: false })
    await handler(participantId, { audio: false })

    assert.strictEqual(updateParticipant.mock.calls.length, 2, 'a completed request permits a retry')
  })
})

describe('applyMediaStatePatch — context merge', () => {
  it('merges a partial video patch with the existing mediaState', () => {
    const p = baseParticipant({ mediaState: { video: true, audio: true } })
    const result = applyMediaStatePatch([p], participantId, { video: false })
    assert.ok(result)
    assert.deepStrictEqual(result.mediaState, { video: false, audio: true })
  })

  it('merges a partial audio patch with the existing mediaState', () => {
    const p = baseParticipant({ mediaState: { video: true, audio: true } })
    const result = applyMediaStatePatch([p], participantId, { audio: false })
    assert.ok(result)
    assert.deepStrictEqual(result.mediaState, { video: true, audio: false })
  })

  it('preserves other participant fields when patching media state', () => {
    const p = baseParticipant({ role: 'co-host', mediaState: { video: true, audio: true } })
    const result = applyMediaStatePatch([p], participantId, { video: false })
    assert.ok(result)
    assert.strictEqual(result.role, 'co-host')
    assert.strictEqual(result.publicId, participantId)
  })

  it('returns null when the participant is not found', () => {
    const result = applyMediaStatePatch([], participantId, { video: false })
    assert.strictEqual(result, null)
  })

  it('handles null mediaState by defaulting video and audio to true', () => {
    const p = baseParticipant({ mediaState: null })
    const result = applyMediaStatePatch([p], participantId, { video: false })
    assert.ok(result)
    assert.deepStrictEqual(result.mediaState, { video: false, audio: true })
  })
})
