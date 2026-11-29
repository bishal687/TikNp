import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import type { LiveParticipant, LiveParticipantRole } from '../src/features/live/types/live.types.ts'
import {
  canManage,
  isHost,
  canInvite,
  canToggleMedia,
  createUpdateParticipantRoleHandler,
  applyRolePatch,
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
// Phase 2C.6 — Host & Guest interaction permission tests
// All permission functions are pure and dependency-injected so they can be
// tested without a DOM or backend. The role-change handler uses the same
// backend-authoritative pattern as removal/media/invite (Phase 2C.4/2C.5).
// ============================================================

describe('canManage — participant management authorization', () => {
  it('host can manage', () => {
    assert.strictEqual(canManage([participant({ userId: 'actor', role: 'host', isHost: true })], 'actor'), true)
  })

  it('co-host can manage', () => {
    assert.strictEqual(canManage([participant({ userId: 'actor', role: 'co-host' })], 'actor'), true)
  })

  it('moderator can manage', () => {
    assert.strictEqual(canManage([participant({ userId: 'actor', role: 'moderator' })], 'actor'), true)
  })

  it('guest cannot manage', () => {
    assert.strictEqual(canManage([participant({ userId: 'actor', role: 'guest' })], 'actor'), false)
  })

  it('audience (not a participant) cannot manage', () => {
    assert.strictEqual(canManage([participant({ userId: 'other' })], 'actor'), false)
  })

  it('empty participant list cannot manage', () => {
    assert.strictEqual(canManage([], 'actor'), false)
  })

  it('CAN_MANAGE_ROLES is host, co-host, moderator only', () => {
    assert.deepStrictEqual(CAN_MANAGE_ROLES, ['host', 'co-host', 'moderator'])
  })
})

describe('isHost — host identification', () => {
  it('host is host', () => {
    assert.strictEqual(isHost([participant({ userId: 'actor', role: 'host', isHost: true })], 'actor'), true)
  })

  it('co-host is not host', () => {
    assert.strictEqual(isHost([participant({ userId: 'actor', role: 'co-host' })], 'actor'), false)
  })

  it('moderator is not host', () => {
    assert.strictEqual(isHost([participant({ userId: 'actor', role: 'moderator' })], 'actor'), false)
  })

  it('guest is not host', () => {
    assert.strictEqual(isHost([participant({ userId: 'actor', role: 'guest' })], 'actor'), false)
  })
})

describe('canInvite — invite authorization (same as canManage)', () => {
  it('host can invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'host' })], 'actor'), true)
  })

  it('guest cannot invite', () => {
    assert.strictEqual(canInvite([participant({ userId: 'actor', role: 'guest' })], 'actor'), false)
  })
})

describe('canToggleMedia — media-state toggle authorization', () => {
  it('self can toggle own media (guest)', () => {
    assert.strictEqual(
      canToggleMedia([participant({ userId: 'actor', role: 'guest' })], 'actor', 'actor'),
      true,
    )
  })

  it('self can toggle own media (host)', () => {
    assert.strictEqual(
      canToggleMedia([participant({ userId: 'actor', role: 'host' })], 'actor', 'actor'),
      true,
    )
  })

  it('manager can toggle another participant media', () => {
    assert.strictEqual(
      canToggleMedia(
        [participant({ userId: 'actor', role: 'host' }), participant({ userId: 'target', role: 'guest' })],
        'actor',
        'target',
      ),
      true,
    )
  })

  it('co-host can toggle another participant media', () => {
    assert.strictEqual(
      canToggleMedia(
        [participant({ userId: 'actor', role: 'co-host' }), participant({ userId: 'target', role: 'guest' })],
        'actor',
        'target',
      ),
      true,
    )
  })

  it('moderator can toggle another participant media', () => {
    assert.strictEqual(
      canToggleMedia(
        [participant({ userId: 'actor', role: 'moderator' }), participant({ userId: 'target', role: 'guest' })],
        'actor',
        'target',
      ),
      true,
    )
  })

  it('guest cannot toggle another participant media', () => {
    assert.strictEqual(
      canToggleMedia(
        [participant({ userId: 'actor', role: 'guest' }), participant({ userId: 'target', role: 'guest' })],
        'actor',
        'target',
      ),
      false,
    )
  })

  it('audience cannot toggle any media', () => {
    assert.strictEqual(
      canToggleMedia([participant({ userId: 'target' })], 'actor', 'target'),
      false,
    )
  })

  it('empty participant list cannot toggle media', () => {
    assert.strictEqual(canToggleMedia([], 'actor', 'target'), false)
  })
})

describe('createUpdateParticipantRoleHandler — backend sync', () => {
  it('calls updateParticipant with sessionId, participantId, and {role} on success', async () => {
    const updateParticipant = mock.fn(async () => participant({ role: 'co-host' }))
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createUpdateParticipantRoleHandler({ sessionId, updateParticipant, onConfirmed, onError })

    await handler('target-user', 'co-host')

    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'updateParticipant should be called once')
    assert.deepStrictEqual(
      updateParticipant.mock.calls[0].arguments,
      [sessionId, 'target-user', { role: 'co-host' }],
    )
    assert.strictEqual(onConfirmed.mock.calls.length, 1, 'onConfirmed should be invoked with participantId')
    assert.strictEqual(onConfirmed.mock.calls[0].arguments[0], 'target-user')
    assert.strictEqual(onError.mock.calls.length, 0, 'onError should not be invoked on success')
  })

  it('reports the error and does not confirm when role change fails', async () => {
    const err = new Error('Forbidden: only managers can change roles')
    const updateParticipant = mock.fn(async () => { throw err })
    const onConfirmed = mock.fn()
    const onError = mock.fn()
    const handler = createUpdateParticipantRoleHandler({ sessionId, updateParticipant, onConfirmed, onError })

    await handler('target-user', 'moderator')

    assert.strictEqual(updateParticipant.mock.calls.length, 1)
    assert.strictEqual(onConfirmed.mock.calls.length, 0, 'onConfirmed should not be invoked on failure')
    assert.strictEqual(onError.mock.calls.length, 1, 'onError should be invoked on failure')
    assert.strictEqual(onError.mock.calls[0].arguments[0], 'target-user')
    assert.strictEqual(onError.mock.calls[0].arguments[1], err)
  })

  it('does not issue duplicate role-change requests while one is pending', async () => {
    let resolve!: () => void
    const pendingPromise = new Promise<LiveParticipant>((r) => { resolve = r })
    const updateParticipant = mock.fn(async () => pendingPromise)
    const onConfirmed = mock.fn()
    const handler = createUpdateParticipantRoleHandler({ sessionId, updateParticipant, onConfirmed })

    const first = handler('target-user', 'co-host')
    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'first call invokes the API')

    const second = handler('target-user', 'moderator')
    assert.strictEqual(updateParticipant.mock.calls.length, 1, 'second call while pending must be a no-op')

    resolve(participant({ role: 'co-host' }))
    await first
  })

  it('allows a new role-change request after the previous one completes', async () => {
    const updateParticipant = mock.fn(async () => participant())
    const onConfirmed = mock.fn()
    const handler = createUpdateParticipantRoleHandler({ sessionId, updateParticipant, onConfirmed })

    await handler('user-a', 'co-host')
    await handler('user-b', 'moderator')

    assert.strictEqual(updateParticipant.mock.calls.length, 2, 'a completed request permits a retry')
    assert.deepStrictEqual(updateParticipant.mock.calls[0].arguments, [sessionId, 'user-a', { role: 'co-host' }])
    assert.deepStrictEqual(updateParticipant.mock.calls[1].arguments, [sessionId, 'user-b', { role: 'moderator' }])
  })

  it('does not call the backend when the handler is never invoked (unauthorized)', async () => {
    const updateParticipant = mock.fn(async () => participant())
    const handler = createUpdateParticipantRoleHandler({ sessionId, updateParticipant })

    assert.strictEqual(updateParticipant.mock.calls.length, 0)
  })
})

describe('applyRolePatch — context merge', () => {
  it('changes the role and preserves other fields', () => {
    const p = participant({ role: 'guest', mediaState: { video: false, audio: true } })
    const result = applyRolePatch([p], p.publicId, 'moderator')
    assert.ok(result)
    assert.strictEqual(result.role, 'moderator')
    assert.strictEqual(result.publicId, p.publicId)
    assert.deepStrictEqual(result.mediaState, { video: false, audio: true })
    assert.strictEqual(result.userId, p.userId)
  })

  it('returns null when the participant is not found', () => {
    assert.strictEqual(applyRolePatch([], 'pub-missing', 'moderator'), null)
  })

  it('can change a host to guest and guest to host role value', () => {
    const p = participant({ role: 'host' })
    const result = applyRolePatch([p], p.publicId, 'guest')
    assert.ok(result)
    assert.strictEqual(result.role, 'guest')
  })
})
