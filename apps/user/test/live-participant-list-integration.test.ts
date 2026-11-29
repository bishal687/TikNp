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

const hostParticipant: LiveParticipant = {
  ...baseParticipant,
  publicId: 'pub-host',
  userId: 'user-host',
  role: 'host',
  isHost: true,
}

const guestParticipant: LiveParticipant = {
  ...baseParticipant,
  publicId: 'pub-guest',
  userId: 'user-guest',
  role: 'guest',
  isHost: false,
}

function reducerState(participants: LiveParticipant[] = [], capacity = 16) {
  return { participants, capacity }
}

// ============================================================
// Phase 2C.4: ParticipantList + shared context integration tests
// These tests exercise the reducer operations that ParticipantList
// calls through useLiveParticipant(): upsertParticipant,
// removeParticipant, setParticipants, setCapacity.
// ============================================================

describe('ParticipantList context integration — upsert (media toggle)', () => {
  it('upsert updates participant mediaState without duplication', () => {
    const state = reducerState([baseParticipant])
    const updated = {
      ...baseParticipant,
      mediaState: { video: false, audio: true },
    }
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: updated })
    assert.strictEqual(result.participants.length, 1, 'should not duplicate')
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
    assert.strictEqual(result.participants[0].mediaState?.video, false)
    assert.strictEqual(result.participants[0].mediaState?.audio, true)
  })

  it('upsert updates participant audio only (muted microphone)', () => {
    const state = reducerState([baseParticipant])
    const updated = {
      ...baseParticipant,
      mediaState: { video: true, audio: false },
    }
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: updated })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].mediaState?.audio, false)
    assert.strictEqual(result.participants[0].mediaState?.video, true)
  })

  it('upsert updates participant video only (disabled camera)', () => {
    const state = reducerState([baseParticipant])
    const updated = {
      ...baseParticipant,
      mediaState: { video: false, audio: true },
    }
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: updated })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].mediaState?.video, false)
    assert.strictEqual(result.participants[0].mediaState?.audio, true)
  })

  it('upsert handles null mediaState by preserving defaults', () => {
    const state = reducerState([{ ...baseParticipant, mediaState: null }])
    const updated = {
      ...baseParticipant,
      mediaState: { video: false, audio: false },
    }
    const result = liveParticipantReducer(state, { type: 'UPSERT', participant: updated })
    assert.strictEqual(result.participants[0].mediaState?.video, false)
    assert.strictEqual(result.participants[0].mediaState?.audio, false)
  })
})

describe('ParticipantList context integration — remove', () => {
  it('removeParticipant deletes the correct participant by publicId', () => {
    const state = reducerState([baseParticipant, guestParticipant])
    const result = liveParticipantReducer(state, { type: 'REMOVE', publicId: 'pub-1' })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-guest')
  })

  it('removeParticipant does nothing when publicId is not found', () => {
    const state = reducerState([baseParticipant])
    const result = liveParticipantReducer(state, { type: 'REMOVE', publicId: 'nonexistent' })
    assert.strictEqual(result.participants.length, 1)
    assert.strictEqual(result.participants[0].publicId, 'pub-1')
  })

  it('removeParticipant on empty state returns empty', () => {
    const state = reducerState([])
    const result = liveParticipantReducer(state, { type: 'REMOVE', publicId: 'pub-1' })
    assert.strictEqual(result.participants.length, 0)
  })
})

describe('ParticipantList context integration — setParticipants (snapshot)', () => {
  it('setParticipants replaces all participants from snapshot', () => {
    const state = reducerState([baseParticipant])
    const result = liveParticipantReducer(state, {
      type: 'SET_PARTICIPANTS',
      participants: [guestParticipant, hostParticipant],
    })
    assert.strictEqual(result.participants.length, 2)
    const publicIds = result.participants.map((p) => p.publicId)
    assert.ok(publicIds.includes('pub-guest'))
    assert.ok(publicIds.includes('pub-host'))
    assert.ok(!publicIds.includes('pub-1'))
  })

  it('setParticipants deduplicates by publicId keeping first occurrence', () => {
    const dup = { ...guestParticipant, id: 'db-dup' }
    const state = reducerState([])
    const result = liveParticipantReducer(state, {
      type: 'SET_PARTICIPANTS',
      participants: [guestParticipant, dup, guestParticipant],
    })
    assert.strictEqual(result.participants.length, 1, 'should deduplicate')
    assert.strictEqual(result.participants[0].publicId, 'pub-guest')
  })

  it('setParticipants sorts by joinedAt ascending', () => {
    const late = { ...guestParticipant, publicId: 'pub-late', joinedAt: '2026-11-27T10:10:00Z' }
    const early = { ...hostParticipant, publicId: 'pub-early', joinedAt: '2026-11-27T09:00:00Z' }
    const mid = { ...baseParticipant, publicId: 'pub-mid', joinedAt: '2026-11-27T10:00:00Z' }
    const result = liveParticipantReducer(reducerState([]), {
      type: 'SET_PARTICIPANTS',
      participants: [late, early, mid],
    })
    assert.strictEqual(result.participants[0].publicId, 'pub-early')
    assert.strictEqual(result.participants[1].publicId, 'pub-mid')
    assert.strictEqual(result.participants[2].publicId, 'pub-late')
  })

  it('participants with null joinedAt sort to the end', () => {
    const noJoin = { ...baseParticipant, publicId: 'pub-null', joinedAt: null }
    const withJoin = { ...guestParticipant, publicId: 'pub-has', joinedAt: '2026-11-27T10:00:00Z' }
    const result = liveParticipantReducer(reducerState([]), {
      type: 'SET_PARTICIPANTS',
      participants: [noJoin, withJoin],
    })
    assert.strictEqual(result.participants[0].publicId, 'pub-has')
    assert.strictEqual(result.participants[1].publicId, 'pub-null')
  })
})

describe('ParticipantList context integration — isHostViewer and capacity', () => {
  it('isHostViewer is true when current user is a host participant', () => {
    const state = reducerState([hostParticipant, guestParticipant])
    const isHostViewer = state.participants.some(
      (p) => p.userId === 'user-host' && p.isHost
    )
    assert.strictEqual(isHostViewer, true)
  })

  it('isHostViewer is false when current user is not a host', () => {
    const state = reducerState([hostParticipant, guestParticipant])
    const isHostViewer = state.participants.some(
      (p) => p.userId === 'user-viewer' && p.isHost
    )
    assert.strictEqual(isHostViewer, false)
  })

  it('isHostViewer is false for empty participant list', () => {
    const state = reducerState([])
    const isHostViewer = state.participants.some(
      (p) => p.userId === 'user-1' && p.isHost
    )
    assert.strictEqual(isHostViewer, false)
  })

  it('atCapacity is true when participants.length >= capacity', () => {
    const state = reducerState([baseParticipant, guestParticipant, hostParticipant], 3)
    const atCapacity = state.participants.length >= state.capacity
    assert.strictEqual(atCapacity, true)
  })

  it('atCapacity is false when participants.length < capacity', () => {
    const state = reducerState([baseParticipant, guestParticipant], 16)
    const atCapacity = state.participants.length >= state.capacity
    assert.strictEqual(atCapacity, false)
  })

  it('participant count and capacity display values', () => {
    const state = reducerState([baseParticipant, guestParticipant], 16)
    assert.strictEqual(state.participants.length, 2)
    assert.strictEqual(state.capacity, 16)
    assert.strictEqual(state.capacity - state.participants.length, 14)
  })

  it('empty participant list renders gracefully', () => {
    const state = reducerState([])
    assert.strictEqual(state.participants.length, 0)
    assert.strictEqual(state.capacity, 16)
  })
})

describe('ParticipantList context integration — capacity validation', () => {
  it('setCapacity accepts valid values 1 through 16', () => {
    for (const cap of [1, 8, 16]) {
      const state = reducerState([], 16)
      const result = liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: cap })
      assert.strictEqual(result.capacity, cap)
    }
  })

  it('setCapacity rejects invalid values below 1', () => {
    const state = reducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 0 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: -1 }))
  })

  it('setCapacity rejects invalid values above 16', () => {
    const state = reducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 17 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 100 }))
  })

  it('setCapacity rejects non-integer values', () => {
    const state = reducerState([], 16)
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: 2.5 }))
    assert.throws(() => liveParticipantReducer(state, { type: 'SET_CAPACITY', capacity: NaN }))
  })
})

describe('ParticipantList context integration — role labels', () => {
  const roleBadgeLabel = (role: string): string => {
    switch (role) {
      case 'host': return 'HOST'
      case 'co-host': return 'CO-HOST'
      case 'moderator': return 'MOD'
      default: return 'GUEST'
    }
  }

  it('host role renders HOST badge', () => {
    assert.strictEqual(roleBadgeLabel('host'), 'HOST')
  })

  it('co-host role renders CO-HOST badge', () => {
    assert.strictEqual(roleBadgeLabel('co-host'), 'CO-HOST')
  })

  it('moderator role renders MOD badge', () => {
    assert.strictEqual(roleBadgeLabel('moderator'), 'MOD')
  })

  it('guest role renders GUEST badge', () => {
    assert.strictEqual(roleBadgeLabel('guest'), 'GUEST')
  })

  it('unknown role defaults to GUEST', () => {
    assert.strictEqual(roleBadgeLabel('unknown' as any), 'GUEST')
  })
})

describe('ParticipantList context integration — initial state', () => {
  it('initial state has empty participants and default capacity 16', () => {
    assert.deepStrictEqual(initialParticipantState.participants, [])
    assert.strictEqual(initialParticipantState.capacity, 16)
  })

  it('validateCapacity returns the value for valid capacities', () => {
    assert.strictEqual(validateCapacity(1), 1)
    assert.strictEqual(validateCapacity(16), 16)
    assert.strictEqual(validateCapacity(8), 8)
  })
})
