import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { LiveParticipant } from '../src/features/live/types/live.types.ts'
import {
  liveParticipantReducer,
  initialParticipantState,
  validateCapacity,
} from '../src/features/live/contexts/liveParticipantReducer.ts'

const baseParticipant: LiveParticipant = {
  id: 'db-1',
  publicId: 'pub-1',
  userId: 'user-1',
  role: 'guest',
  mediaState: { video: true, audio: true },
  state: 'active',
  joinedAt: '2026-11-27T10:00:00Z',
  leftAt: null,
  isHost: false,
}

const secondParticipant: LiveParticipant = {
  ...baseParticipant,
  id: 'db-2',
  publicId: 'pub-2',
  userId: 'user-2',
  joinedAt: '2026-11-27T10:05:00Z',
}

function createReducerState(participants: LiveParticipant[] = [], capacity = 16) {
  return { participants, capacity }
}

describe('LiveParticipantContext reducer', () => {
  it('initial state has empty participants and default capacity 16', () => {
    assert.deepStrictEqual(initialParticipantState.participants, [])
    assert.strictEqual(initialParticipantState.capacity, 16)
  })

  it('upsert inserts a new participant', () => {
    const state = createReducerState()
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: baseParticipant })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
    assert.strictEqual(result.capacity, 16)
  })

  it('upsert updates existing participant without duplication', () => {
    const state = createReducerState([baseParticipant])
    const updated = { ...baseParticipant, role: 'co-host' as const }
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: updated })
    assert.strictEqual(result.participants.length, 1, 'should not duplicate')
    assert.strictEqual(result.participants[0].role, 'co-host')
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
  })

  it('upsert preserves participants when adding a second distinct one', () => {
    const state = createReducerState([baseParticipant])
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: secondParticipant })
    assert.strictEqual(result.participants.length, 2)
    const publicIds = result.participants.map((p) => p.publicId)
    assert.ok(publicIds.includes('pub-1'))
    assert.ok(publicIds.includes('pub-2'))
  })

  it('remove deletes the correct participant by publicId', () => {
    const state = createReducerState([baseParticipant, secondParticipant])
    const result = liveParticipantReducer(state, { type: 'REMOVE', publicId: 'pub-1' })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-2')
  })

  it('remove does nothing when publicId is not found', () => {
    const state = createReducerState([baseParticipant])
    const result = liveParticipantReducer(state, { type: 'REMOVE', publicId: 'nonexistent' })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
  })

  it('setParticipants replaces all participants', () => {
    const state = createReducerState([baseParticipant])
    const result = liveParticipantReducer(state, {
      type: 'SET_PARTICIPANTS',
      participants: [secondParticipant],
    })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-2')
  })

  it('setParticipants removes participants absent from the new snapshot', () => {
    const state = createReducerState([baseParticipant, secondParticipant])
    const result = liveParticipantReducer(state, {
      type: 'SET_PARTICIPANTS',
      participants: [secondParticipant],
    })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-2')
    const publicIds = result.participants.map((p) => p.publicId)
    assert.ok(!publicIds.includes('pub-1'), 'absent participant should be removed')
  })

  it('setParticipants deduplicates repeated publicIds', () => {
    const dup = { ...secondParticipant, id: 'db-3' }
    const state = createReducerState()
    const result = liveParticipantReducer(state, {
      type: 'SET_PARTICIPANTS',
      participants: [secondParticipant, dup, secondParticipant],
    })
    assert.strictEqual(result.participants.length, 1, 'should deduplicate')
    assert.strictEqual(result.participants[0].publicId, 'pub-2')
  })

  it('setCapacity accepts valid values 1 through 16', () => {
    for (const cap of [1, 8, 16]) {
      const state = createReducerState([], 16)
      const result = liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: cap })
      assert.strictEqual(result.capacity, cap)
    }
  })

  it('setCapacity rejects invalid values below 1', () => {
    const state = createReducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 0 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: -1 }))
  })

  it('setCapacity rejects invalid values above 16', () => {
    const state = createReducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 17 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 100 }))
  })

  it('setCapacity rejects non-integer values', () => {
    const state = createReducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 2.5 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: NaN }))
  })

  it('clear resets participants and capacity to default', () => {
    const state = createReducerState([baseParticipant, secondParticipant], 4)
    const result = liveParticipantReducer(state, { type: 'CLEAR' })
    assert.deepStrictEqual(result.participants, [])
    assert.strictEqual(result.capacity, 16)
  })

  it('reducer does not mutate input state', () => {
    const state = createReducerState([baseParticipant], 16)
    const before = JSON.stringify(state)
    liveParticipantReducer(state, { type: 'UPSERT', participant: secondParticipant })
    assert.strictEqual(JSON.stringify(state), before, 'input state must not be mutated')
  })

  it('participants are sorted by joinedAt ascending', () => {
    const late = { ...secondParticipant, publicId: 'pub-3', joinedAt: '2026-11-27T10:10:00Z' }
    const early = { ...baseParticipant, publicId: 'pub-0', joinedAt: '2026-11-27T09:00:00Z' }
    const mid = { ...baseParticipant, publicId: 'pub-1', joinedAt: '2026-11-27T10:00:00Z' }
    const state = createReducerState([late, early, mid])
    const result = liveParticipantReducer(state, { type: 'SET_PARTICIPANTS', participants: [late, early, mid] })
    assert.strictEqual(result.participants[0].publicId, 'pub-0')
    assert.strictEqual(result.participants[1].publicId, 'pub-1')
    assert.strictEqual(result.participants[2].publicId, 'pub-3')
  })

  it('participants with null joinedAt sort to the end', () => {
    const noJoin = { ...baseParticipant, publicId: 'pub-null', joinedAt: null }
    const withJoin = { ...secondParticipant, publicId: 'pub-has', joinedAt: '2026-11-27T10:00:00Z' }
    const state = createReducerState([noJoin, withJoin])
    const result = liveParticipantReducer(state, { type: 'SET_PARTICIPANTS', participants: [noJoin, withJoin] })
    assert.strictEqual(result.participants[0].publicId, 'pub-has')
    assert.strictEqual(result.participants[1].publicId, 'pub-null')
  })
})

describe('validateCapacity', () => {
  it('returns the value for valid capacities', () => {
    assert.strictEqual(validateCapacity(1), 1)
    assert.strictEqual(validateCapacity(16), 16)
    assert.strictEqual(validateCapacity(8), 8)
  })

  it('throws for non-integer values', () => {
    assert.throws(() => validateCapacity(2.5))
    assert.throws(() => validateCapacity(NaN))
  })

  it('throws for out-of-range values', () => {
    assert.throws(() => validateCapacity(0))
    assert.throws(() => validateCapacity(17))
  })
})
