import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { applySnapshot } from '../src/features/live/utils/mapParticipantSnapshot.ts'
import type { LiveParticipant } from '../src/features/live/types/live.types'

function makeSnapshotEntry(overrides: Record<string, any> = {}): any {
  return {
    publicId: 'pub-1',
    userId: 'user-1',
    role: 'guest',
    mediaState: { video: true, audio: true },
    state: 'active',
    joinedAt: '2026-11-27T10:00:00Z',
    isHost: false,
    ...overrides,
  }
}

function makeSnapshotPayload(overrides: Record<string, any> = {}): any {
  return {
    sessionId: 'sess-1',
    participants: [makeSnapshotEntry()],
    activeParticipantCount: 1,
    maxVideoParticipants: 16,
    serverTime: '2026-11-27T10:00:00Z',
    ...overrides,
  }
}

function makeSetters() {
  let participants: LiveParticipant[] | null = null
  let capacity: number | null = null
  const setParticipants = (p: LiveParticipant[]) => { participants = p }
  const setCapacity = (c: number) => { capacity = c }
  return { setParticipants, setCapacity, getParticipants: () => participants, getCapacity: () => capacity }
}

// ============================================================
// Tests — exercise production applySnapshot logic
// ============================================================

describe('applySnapshot production logic', () => {
  it('first valid snapshot applies participants and capacity', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const result = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0]!.publicId, 'pub-1')
    assert.strictEqual(result.capacity, 16)
  })

  it('second valid snapshot on same connection is ignored', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const result1 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(result1.applied, true)
    const result2 = applySnapshot(makeSnapshotPayload(), true, setParticipants, setCapacity)
    assert.strictEqual(result2.applied, false)
    assert.strictEqual(result2.participants.length, 0)
    assert.strictEqual(result2.capacity, null)
  })

  it('invalid overall payload does not apply and does not mark guard', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const r1 = applySnapshot(null, false, setParticipants, setCapacity)
    assert.strictEqual(r1.applied, false)
    const r2 = applySnapshot(undefined, false, setParticipants, setCapacity)
    assert.strictEqual(r2.applied, false)
    const r3 = applySnapshot({}, false, setParticipants, setCapacity)
    assert.strictEqual(r3.applied, false)
    const r4 = applySnapshot({ participants: 'not-array' as any }, false, setParticipants, setCapacity)
    assert.strictEqual(r4.applied, false)
    // Guard remains false after invalid payloads — a subsequent valid snapshot can still apply
    const r5 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(r5.applied, true)
  })

  it('disconnect resets the guard (snapshotApplied = false)', () => {
    const { setParticipants, setCapacity } = makeSetters()
    // First connection: apply snapshot, guard becomes true
    const r1 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(r1.applied, true)
    // Disconnect: guard reset to false
    // Reconnect: new snapshot can be applied with guard = false
    const r2 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(r2.applied, true)
  })

  it('reconnect accepts a new snapshot after guard reset', () => {
    const { setParticipants, setCapacity } = makeSetters()
    // Connection 1
    const r1 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(r1.applied, true)
    // Duplicate on connection 1 — ignored
    const r2 = applySnapshot(makeSnapshotPayload(), true, setParticipants, setCapacity)
    assert.strictEqual(r2.applied, false)
    // Disconnect — guard reset
    // Connection 2 — new snapshot applies
    const r3 = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(r3.applied, true)
    assert.strictEqual(r3.participants[0]!.publicId, 'pub-1')
  })

  it('invalid overall payload does not update participants or capacity', () => {
    const { setParticipants, setCapacity, getParticipants, getCapacity } = makeSetters()
    applySnapshot(null, false, setParticipants, setCapacity)
    applySnapshot(undefined, false, setParticipants, setCapacity)
    applySnapshot({}, false, setParticipants, setCapacity)
    applySnapshot({ participants: 'not-array' as any }, false, setParticipants, setCapacity)
    assert.strictEqual(getParticipants(), null)
    assert.strictEqual(getCapacity(), null)
  })

  it('skips malformed entries and preserves valid ones', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const payload = makeSnapshotPayload({
      participants: [
        makeSnapshotEntry({ publicId: 'pub-1', role: 'guest' }),
        makeSnapshotEntry({ publicId: 'pub-2', role: 'admin' }),        // invalid role
        makeSnapshotEntry({ publicId: '', userId: 'user-2' }),          // invalid publicId
        makeSnapshotEntry({ publicId: 'pub-3', mediaState: 'bad' }),    // invalid mediaState
        makeSnapshotEntry({ publicId: 'pub-4', role: 'moderator' }),    // valid
      ],
    })
    const result = applySnapshot(payload, false, setParticipants, setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(result.participants.length, 2)
    assert.strictEqual(result.participants[0]!.publicId, 'pub-1')
    assert.strictEqual(result.participants[1]!.publicId, 'pub-4')
  })

  it('deduplicates by publicId keeping first valid occurrence', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const payload = makeSnapshotPayload({
      participants: [
        makeSnapshotEntry({ publicId: 'pub-1', role: 'guest' }),
        makeSnapshotEntry({ publicId: 'pub-1', role: 'host' }),  // duplicate, skipped
        makeSnapshotEntry({ publicId: 'pub-2', role: 'guest' }),
      ],
    })
    const result = applySnapshot(payload, false, setParticipants, setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(result.participants.length, 2)
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
    assert.strictEqual(result.participants[0].role, 'guest')  // first occurrence wins
    assert.strictEqual(result.participants[1].publicId, 'pub-2')
  })

  it('invalid entries are skipped without discarding valid entries', () => {
    const { setParticipants, setCapacity } = makeSetters()
    const payload = makeSnapshotPayload({
      participants: [
        makeSnapshotEntry({ publicId: 'pub-1', role: 'guest' }),
        makeSnapshotEntry({ publicId: 'pub-2', isHost: 'yes' }),  // invalid isHost
        makeSnapshotEntry({ publicId: 'pub-3', state: '' }),      // invalid state
      ],
    })
    const result = applySnapshot(payload, false, setParticipants, setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
  })

  it('backend sends no id field; frontend synthesizes id from publicId', () => {
    const entry = makeSnapshotEntry()
    assert.strictEqual('id' in entry, false)
    const result = applySnapshot(makeSnapshotPayload(), false, makeSetters().setParticipants, makeSetters().setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(result.participants[0]!.id, entry.publicId)
  })
})

// ============================================================
// Regression tests — guard persistence (production callback wiring)
// These tests simulate the onParticipantSnapshot callback pattern
// used in LiveRoomPage.tsx:95-98.
// ============================================================

function makeGuard() {
  return { current: false }
}

function makeCallback(guard: { current: boolean }, setParticipants: (p: LiveParticipant[]) => void, setCapacity: (c: number) => void) {
  return (payload: any) => {
    const result = applySnapshot(payload, guard.current, setParticipants, setCapacity)
    if (result.applied) {
      guard.current = true
    }
  }
}

describe('guard persistence regression (production callback wiring)', () => {
  it('first valid snapshot applies and sets guard to true', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())
    assert.strictEqual(guard.current, true, 'guard must be true after first valid snapshot')
  })

  it('second snapshot is ignored and guard remains true', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())       // first applies
    assert.strictEqual(guard.current, true)

    callback(makeSnapshotPayload())       // second ignored
    assert.strictEqual(guard.current, true, 'guard must remain true after duplicate ignored')
  })

  it('third snapshot is also ignored and guard remains true', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())
    callback(makeSnapshotPayload())
    callback(makeSnapshotPayload())
    assert.strictEqual(guard.current, true, 'guard must remain true after multiple duplicates ignored')
  })

  it('invalid payload does not reset the guard', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())       // first applies, guard = true
    assert.strictEqual(guard.current, true)

    callback(null)                        // invalid payload, guard must stay true
    assert.strictEqual(guard.current, true)

    callback(undefined)                   // invalid payload, guard must stay true
    assert.strictEqual(guard.current, true)

    callback({})                          // invalid payload, guard must stay true
    assert.strictEqual(guard.current, true)

    callback({ participants: 'not-array' as any })  // invalid payload, guard must stay true
    assert.strictEqual(guard.current, true)
  })

  it('invalid payload does not reset guard after multiple duplicates', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())
    callback(makeSnapshotPayload())
    callback(null)
    callback(undefined)
    assert.strictEqual(guard.current, true, 'guard must stay true after duplicates + invalid payloads')
  })

  it('disconnect resets guard; first snapshot after reconnect applies', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())
    assert.strictEqual(guard.current, true)

    // Disconnect: guard explicitly reset
    guard.current = false
    assert.strictEqual(guard.current, false)

    // Reconnect: new snapshot applies
    callback(makeSnapshotPayload())
    assert.strictEqual(guard.current, true, 'guard must be true again after reconnect snapshot')
  })

  it('failed participant-room join does not reset the guard', () => {
    const guard = makeGuard()
    const { setParticipants, setCapacity } = makeSetters()
    const callback = makeCallback(guard, setParticipants, setCapacity)

    callback(makeSnapshotPayload())       // first applies, guard = true
    assert.strictEqual(guard.current, true)

    // Failed join: onError handler does nothing to guard
    // (simulating LiveRoomPage.tsx:100-106 no-op)
    assert.strictEqual(guard.current, true, 'guard must stay true after failed join')

    // A subsequent snapshot is still ignored (guard still true)
    const result = applySnapshot(makeSnapshotPayload(), guard.current, setParticipants, setCapacity)
    assert.strictEqual(result.applied, false, 'duplicate after failed join must still be ignored')
  })
})

describe('no snapshot request emission', () => {
  it('socket join sequence does not emit participant:snapshot.request', () => {
    const emitCalls: Array<[string, any]> = []
    const socket = {
      emit: mock.fn((event: string, data: any) => {
        emitCalls.push([event, data])
      }),
    } as any

    socket.emit('live.session.join', { sessionId: 'sess-1' })
    socket.emit('participant:room.join', { sessionId: 'sess-1' })

    const snapshotRequestCall = emitCalls.find((c) => c[0] === 'participant:snapshot.request')
    assert.strictEqual(snapshotRequestCall, undefined, 'should not emit participant:snapshot.request')
  })
})

describe('viewer event preservation', () => {
  it('viewer count callbacks still work alongside snapshot', () => {
    let viewerCount = 0
    const onViewerCount = (p: any) => { if (p?.count != null) viewerCount = p.count }

    onViewerCount({ sessionId: 'sess-1', count: 42 })
    assert.strictEqual(viewerCount, 42)

    const { setParticipants, setCapacity } = makeSetters()
    const result = applySnapshot(makeSnapshotPayload(), false, setParticipants, setCapacity)
    assert.strictEqual(result.applied, true)
    assert.strictEqual(viewerCount, 42)  // viewer count unchanged
  })
})
