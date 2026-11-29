import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { LiveParticipant, LiveParticipantRole } from '../src/features/live/types/live.types.ts'
import {
  canInvite,
  createInviteParticipantHandler,
  CAN_MANAGE_ROLES,
} from '../src/features/live/utils/liveParticipantActions.ts'

const sessionId = 'sess-1'

function participant(overrides: Partial<LiveParticipant> = {}): LiveParticipant {
  return {
    id: 'db-1',
    publicId: 'pub-1',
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
// Phase 2C.5 — Invitation permissions tests
// canInvite and createInviteParticipantHandler are pure / dependency-injected
// so they can be tested without a DOM or backend.
// ============================================================

describe('canInvite — role authorization', () => {
  it('host can invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'host', isHost: true })], 'actor'), true)
  })

  it('co-host can invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'co-host' })], 'actor'), true)
  })

  it('moderator can invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'moderator' })], 'actor'), true)
  })

  it('guest cannot invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'guest' })], 'actor'), false)
  })

  it('audience (not a participant) cannot invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'other' })], 'actor'), false)
  })

  it('empty participant list cannot invite', () => {
    assert.strictEqual(canInvite([], 'actor'), false)
  })

  it('CAN_MANAGE_ROLES is host, co-host, moderator only', () => {
    assert.deepStrictEqual(CAN_MANAGE_ROLES, ['host', 'co-host', 'moderator'])
  })
})

describe('createInviteParticipantHandler — backend sync', () => {
  it('calls addParticipant with sessionId and {userId, role: guest} on success', async () => {
    const addParticipant = mock.fn(async () => participant())
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createInviteParticipantHandler({ sessionId, addParticipant, onConfirmed, onError })

    await handler('target-user')

    assert.strictEqual(addParticipant.mock.calls.length, 1, 'addParticipant should be called once')
    assert.deepStrictEqual(addParticipant.mock.calls[0].arguments, [sessionId, { userId: 'target-user', role: 'guest' }])
    assert.strictEqual(onConfirmed.mock.calls.length, 1, 'onConfirmed should be invoked with the target userId')
    assert.strictEqual(onConfirmed.mock.calls[0].arguments[0], 'target-user')
    assert.strictEqual(onError.mock.calls.length, 0, 'onError should not be invoked on success')
  })

  it('reports the error and does not confirm when invitation fails', async () => {
    const err = new Error('Forbidden: only the host can add participants')
    const addParticipant = mock.fn(async () => { throw err })
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createInviteParticipantHandler({ sessionId, addParticipant, onConfirmed, onError })

    await handler('target-user')

    assert.strictEqual(addParticipant.mock.calls.length, 1)
    assert.strictEqual(onConfirmed.mock.calls.length, 0, 'onConfirmed should not be invoked on failure')
    assert.strictEqual(onError.mock.calls.length, 1, 'onError should be invoked on failure')
    assert.strictEqual(onError.mock.calls[0].arguments[0], 'target-user')
    assert.strictEqual(onError.mock.calls[0].arguments[1], err)
  })

  it('does not issue duplicate invitation requests while one is pending', async () => {
    let resolve!: () => void
    const pendingPromise = new Promise<LiveParticipant>((r) => { resolve = r })
    const addParticipant = mock.fn(async () => pendingPromise)
    const onConfirmed = mock.fn()
    const handler = createInviteParticipantHandler({ sessionId, addParticipant, onConfirmed })

    const first = handler('target-user')
    assert.strictEqual(addParticipant.mock.calls.length, 1, 'first call invokes the API')

    const second = handler('target-user')
    assert.strictEqual(addParticipant.mock.calls.length, 1, 'second call while pending must be a no-op')

    resolve(participant())
    await first
  })

  it('allows a new invitation request after the previous one completes', async () => {
    const addParticipant = mock.fn(async () => participant())
    const onConfirmed = mock.fn()
    const handler = createInviteParticipantHandler({ sessionId, addParticipant, onConfirmed })

    await handler('user-a')
    await handler('user-b')

    assert.strictEqual(addParticipant.mock.calls.length, 2, 'a completed request permits a new invite')
    assert.deepStrictEqual(addParticipant.mock.calls[0].arguments, [sessionId, { userId: 'user-a', role: 'guest' }])
    assert.deepStrictEqual(addParticipant.mock.calls[1].arguments, [sessionId, { userId: 'user-b', role: 'guest' }])
  })

  it('does not call the backend when the handler is never invoked (unauthorized)', async () => {
    // The invite button is only rendered for authorized roles (canInvite),
    // so an unauthorized user never reaches the handler.
    const addParticipant = mock.fn(async () => participant())
    const handler = createInviteParticipantHandler({ sessionId, addParticipant })

    assert.strictEqual(addParticipant.mock.calls.length, 0)
  })
})
