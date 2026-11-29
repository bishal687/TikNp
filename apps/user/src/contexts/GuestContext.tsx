import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { DEFAULT_GUEST_CONFIG, GUEST_SESSION_KEY, type GuestConfig } from '../config/guestConfig'

interface GuestSession {
  videosViewed: number
  lastViewedAt: number
  invitationShown: boolean
  invitationDismissed: boolean
  dismissalTime: number | null
  sessionStart: number
}

interface GuestContextType {
  isGuest: boolean
  videosViewed: number
  shouldShowInvitation: boolean
  isLargeInvitation: boolean
  recordVideoView: () => void
  dismissInvitation: () => void
  resetSession: () => void
  config: GuestConfig
}

const GuestContext = createContext<GuestContextType | undefined>(undefined)

const DEFAULT_SESSION: GuestSession = {
  videosViewed: 0,
  lastViewedAt: Date.now(),
  invitationShown: false,
  invitationDismissed: false,
  dismissalTime: null,
  sessionStart: Date.now(),
}

function loadSession(): GuestSession {
  try {
    const stored = localStorage.getItem(GUEST_SESSION_KEY)
    if (stored) {
      const session = JSON.parse(stored) as GuestSession
      // Check if session should reset (older than configured hours)
      const hoursSinceStart = (Date.now() - session.sessionStart) / (1000 * 60 * 60)
      if (hoursSinceStart > DEFAULT_GUEST_CONFIG.sessionResetHours) {
        return { ...DEFAULT_SESSION, sessionStart: Date.now() }
      }
      return session
    }
  } catch {
    // ignore parse errors
  }
  return { ...DEFAULT_SESSION, sessionStart: Date.now() }
}

function saveSession(session: GuestSession) {
  try {
    localStorage.setItem(GUEST_SESSION_KEY, JSON.stringify(session))
  } catch {
    // ignore storage errors
  }
}

export function GuestProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth()
  const [config] = useState<GuestConfig>(DEFAULT_GUEST_CONFIG)
  const [session, setSession] = useState<GuestSession>(() => loadSession())

  const isGuest = !isAuthenticated

  const recordVideoView = useCallback(() => {
    setSession(prev => {
      const newSession = {
        ...prev,
        videosViewed: prev.videosViewed + 1,
        lastViewedAt: Date.now(),
      }
      saveSession(newSession)
      return newSession
    })
  }, [])

  const dismissInvitation = useCallback(() => {
    setSession(prev => {
      const newSession = {
        ...prev,
        invitationShown: true,
        invitationDismissed: true,
        dismissalTime: Date.now(),
      }
      saveSession(newSession)
      return newSession
    })
  }, [])

  const resetSession = useCallback(() => {
    const newSession = { ...DEFAULT_SESSION, sessionStart: Date.now() }
    setSession(newSession)
    saveSession(newSession)
  }, [])

  // Determine if invitation should be shown
  const shouldShowInvitation = (() => {
    const { videosViewed, invitationShown, invitationDismissed, dismissalTime } = session

    // Check dismissal cooldown
    if (invitationDismissed && dismissalTime) {
      const minutesSinceDismissal = (Date.now() - dismissalTime) / (1000 * 60)
      if (minutesSinceDismissal < config.invitationDismissalCooldownMinutes) {
        return false
      }
      // Cooldown expired, reset dismissal
    }

    // Check thresholds
    if (videosViewed >= config.thresholds.firstInvitation && !invitationShown) {
      return true
    }

    return false
  })()

  const isLargeInvitation = session.videosViewed >= config.thresholds.secondInvitation

  const value: GuestContextType = {
    isGuest,
    videosViewed: session.videosViewed,
    shouldShowInvitation,
    isLargeInvitation,
    recordVideoView,
    dismissInvitation,
    resetSession,
    config,
  }

  return <GuestContext.Provider value={value}>{children}</GuestContext.Provider>
}

export const useGuest = () => {
  const context = useContext(GuestContext)
  if (context === undefined) {
    throw new Error('useGuest must be used within a GuestProvider')
  }
  return context
}
