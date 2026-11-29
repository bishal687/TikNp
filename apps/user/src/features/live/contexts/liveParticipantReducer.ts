import type { LiveParticipant } from '../types/live.types'

const MIN_CAPACITY = 1
const MAX_CAPACITY = 16
const DEFAULT_CAPACITY = 16

export interface ParticipantState {
  participants: LiveParticipant[]
  capacity: number
}

export type ParticipantAction =
  | { type: 'UPSERT'; participant: LiveParticipant }
  | { type: 'REMOVE'; publicId: string }
  | { type: 'SET_PARTICIPANTS'; participants: LiveParticipant[] }
  | { type: 'SET_CAPACITY'; capacity: number }
  | { type: 'CLEAR' }

export const initialParticipantState: ParticipantState = {
  participants: [],
  capacity: DEFAULT_CAPACITY,
}

export function validateCapacity(capacity: number): number {
  if (!Number.isInteger(capacity)) {
    throw new Error(`Capacity must be an integer, got ${capacity}`)
  }
  if (capacity < MIN_CAPACITY || capacity > MAX_CAPACITY) {
    throw new Error(`Capacity must be between ${MIN_CAPACITY} and ${MAX_CAPACITY}, got ${capacity}`)
  }
  return capacity
}

function sortParticipants(participants: LiveParticipant[]): LiveParticipant[] {
  return [...participants].sort((a, b) => {
    const aJoined = a.joinedAt ?? ''
    const bJoined = b.joinedAt ?? ''
    if (aJoined === '' && bJoined === '') return 0
    if (aJoined === '') return 1
    if (bJoined === '') return -1
    return aJoined.localeCompare(bJoined)
  })
}

export function liveParticipantReducer(state: ParticipantState, action: ParticipantAction): ParticipantState {
  switch (action.type) {
    case 'UPSERT': {
      const existingIndex = state.participants.findIndex((p) => p.publicId === action.participant.publicId)
      if (existingIndex === -1) {
        return {
          ...state,
          participants: sortParticipants([...state.participants, action.participant]),
        }
      }
      const next = [...state.participants]
      next[existingIndex] = action.participant
      return {
        ...state,
        participants: sortParticipants(next),
      }
    }
    case 'REMOVE': {
      return {
        ...state,
        participants: state.participants.filter((p) => p.publicId !== action.publicId),
      }
    }
    case 'SET_PARTICIPANTS': {
      const seen = new Set<string>()
      const deduped: LiveParticipant[] = []
      for (const p of action.participants) {
        if (!seen.has(p.publicId)) {
          seen.add(p.publicId)
          deduped.push(p)
        }
      }
      return {
        ...state,
        participants: sortParticipants(deduped),
      }
    }
    case 'SET_CAPACITY': {
      return { ...state, capacity: validateCapacity(action.capacity) }
    }
    case 'CLEAR': {
      return { participants: [], capacity: DEFAULT_CAPACITY }
    }
  }
}
