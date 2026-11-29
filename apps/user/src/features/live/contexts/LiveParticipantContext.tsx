import { createContext, useContext, useMemo, useReducer } from 'react'
import type { ReactNode } from 'react'
import type { LiveParticipant } from '../types/live.types'
import {
  initialParticipantState,
  liveParticipantReducer,
} from './liveParticipantReducer.ts'

export interface LiveParticipantContextValue {
  participants: LiveParticipant[]
  capacity: number
  upsertParticipant: (participant: LiveParticipant) => void
  removeParticipant: (publicId: string) => void
  setParticipants: (participants: LiveParticipant[]) => void
  setCapacity: (capacity: number) => void
  clear: () => void
}

const LiveParticipantContext = createContext<LiveParticipantContextValue | undefined>(undefined)

export function useLiveParticipant(): LiveParticipantContextValue {
  const ctx = useContext(LiveParticipantContext)
  if (!ctx) {
    throw new Error('useLiveParticipant must be used within a LiveParticipantProvider')
  }
  return ctx
}

export function LiveParticipantProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(liveParticipantReducer, initialParticipantState)

  const value = useMemo(() => {
    const upsertParticipant = (participant: LiveParticipant) => {
      dispatch({ type: 'UPSERT', participant })
    }
    const removeParticipant = (publicId: string) => {
      dispatch({ type: 'REMOVE', publicId })
    }
    const setParticipants = (participants: LiveParticipant[]) => {
      dispatch({ type: 'SET_PARTICIPANTS', participants })
    }
    const setCapacity = (capacity: number) => {
      dispatch({ type: 'SET_CAPACITY', capacity })
    }
    const clear = () => {
      dispatch({ type: 'CLEAR' })
    }

    return {
      participants: state.participants,
      capacity: state.capacity,
      upsertParticipant,
      removeParticipant,
      setParticipants,
      setCapacity,
      clear,
    }
  }, [state, dispatch])

  return (
    <LiveParticipantContext.Provider value={value}>
      {children}
    </LiveParticipantContext.Provider>
  )
}
