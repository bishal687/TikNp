import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { io, Socket } from 'socket.io-client'
import { TOKEN_KEY, readAuthValue, subscribeAuthState } from '../../../lib/authStorage.ts'
import type {
  LiveParticipantRole,
  LiveParticipantSnapshotEntry,
  LiveUserSummary,
} from '../types/live.types.ts'

export interface LiveParticipantJoinedPayload {
  sessionId: string
  id: string
  publicId: string
  userId: string
  userPublicId?: string | null
  user?: LiveUserSummary | null
  role: LiveParticipantRole
  mediaState: { video: boolean; audio: boolean } | null
  state: string
  joinedAt: string | null
  leftAt: string | null
  isHost: boolean
  newlyCreated?: boolean
  previousMediaState?: { video: boolean; audio: boolean } | null
  previousRole?: LiveParticipantRole | null
}

export interface LiveParticipantLeftPayload {
  sessionId: string
  participantId: string
  userId: string
}

export interface LiveParticipantUpdatedPayload {
  sessionId: string
  participantId: string
  patch: Partial<LiveParticipantJoinedPayload>
}

export interface LiveParticipantMediaStatePayload {
  sessionId: string
  participantId: string
  userId: string
  mediaState: { video?: boolean; audio?: boolean }
}

export interface LiveParticipantRoleChangedPayload {
  sessionId: string
  participantId: string
  userId: string
  previousRole: LiveParticipantRole
  newRole: LiveParticipantRole
}

export interface LiveParticipantCapacityReachedPayload {
  sessionId: string
  count: number
  capacity: number
}

export interface LiveParticipantSnapshotPayload {
  sessionId: string
  participants: LiveParticipantSnapshotEntry[]
  activeParticipantCount: number
  maxVideoParticipants: number
  serverTime: string
}

export interface LiveWsEvents {
  onViewerCount?: (payload: { sessionId: string; count: number; updatedAt?: string }) => void
  onChatMessage?: (payload: any) => void
  onChatSettings?: (payload: { sessionId: string; slowModeSeconds: number; keywordFilters: string[] }) => void
  onChatPinned?: (payload: { sessionId: string; message: any }) => void
  onChatHidden?: (payload: { sessionId: string; messageId: string }) => void
  onReaction?: (payload: { sessionId: string; reaction: string; totalHearts: number; active: boolean }) => void
  onGift?: (payload: any) => void
  onGiftGoal?: (event: string, payload: any) => void
  onLeaderboard?: (payload: any) => void
  onBattle?: (payload: any) => void
  onViewerRestricted?: (payload: { sessionId: string; userId: string; type: 'muted' | 'banned'; expiresAt: string | null }) => void
  onSessionState?: (payload: any) => void
  onJoined?: (payload: any) => void
  onError?: (payload: { message?: string; code?: string; retryAfterSeconds?: number }) => void
  onParticipantJoined?: (payload: LiveParticipantJoinedPayload) => void
  onParticipantLeft?: (payload: LiveParticipantLeftPayload) => void
  onParticipantUpdated?: (payload: LiveParticipantUpdatedPayload) => void
  onParticipantMediaState?: (payload: LiveParticipantMediaStatePayload) => void
  onParticipantRoleChanged?: (payload: LiveParticipantRoleChangedPayload) => void
  onParticipantCapacityReached?: (payload: LiveParticipantCapacityReachedPayload) => void
  onParticipantSnapshot?: (payload: LiveParticipantSnapshotPayload) => void
}

export interface SocketLike {
  on: (event: string, handler: (...args: any[]) => void) => void
  off: (event: string, handler?: (...args: any[]) => void) => void
  emit: (event: string, data: any) => void
  removeAllListeners: () => void
  disconnect: () => void
  connected: boolean
}

function getSocketBase(): string {
  const env = (import.meta as any).env
  const apiUrl = (env?.VITE_API_URL || env?.VITE_API_BASE_URL) as string | undefined
  if (apiUrl) return apiUrl.replace(/\/api\/v\d+\/?$/, '').replace(/\/$/, '')
  if (typeof window !== 'undefined') return window.location.origin
  return 'http://localhost:3001'
}

function getAuthTokenSnapshot(): string | null {
  return readAuthValue(TOKEN_KEY)
}

function getServerAuthTokenSnapshot(): null {
  return null
}

/**
 * Registers all LIVE socket event listeners on the given socket-like object.
 * Returns a cleanup function that removes listeners and disconnects.
 *
 * Exported for unit testing with mock socket objects.
 */
export function setupLiveSocketListeners(
  socket: SocketLike,
  sessionId: string,
  events: LiveWsEvents,
  cancelledRef: { current: boolean },
  setConnected: (connected: boolean) => void,
  getEvents: () => LiveWsEvents = () => events,
): () => void {
  const registered: Array<[string, (...args: any[]) => void]> = []

  const on = (event: string, handler: (...args: any[]) => void) => {
    socket.on(event, handler)
    registered.push([event, handler])
  }

  // Connect: join viewer room and participant room
  on('connect', () => {
    if (cancelledRef.current) return
    setConnected(true)
    socket.emit('live.session.join', { sessionId })
    socket.emit('participant:room.join', { sessionId })
  })

  on('disconnect', () => {
    if (!cancelledRef.current) setConnected(false)
  })

  on('connect_error', (err: any) => {
    if (!cancelledRef.current) setConnected(false)
    const msg = String(err?.message || '').toLowerCase()
    if (msg.includes('unauthorized') || msg.includes('forbidden') || msg.includes('jwt') || msg.includes('token') || msg.includes('cors')) {
      try { ;(socket as any).io.opts.reconnection = false; socket.disconnect() } catch {}
    }
  })

  // Viewer events (preserved unchanged)
  on('live.session.joined', (p) => getEvents().onJoined?.(p))
  on('live.viewer.count.updated', (p) => getEvents().onViewerCount?.(p))
  on('live.viewer.joined', (p) => getEvents().onViewerCount?.({ sessionId: p?.sessionId, count: p?.viewerCount, updatedAt: new Date().toISOString() }))
  on('live.viewer.left', (p) => getEvents().onViewerCount?.({ sessionId: p?.sessionId, count: p?.viewerCount, updatedAt: new Date().toISOString() }))
  on('live.chat.message', (p) => getEvents().onChatMessage?.(p))
  on('live.chat.settings.updated', (p) => getEvents().onChatSettings?.(p))
  on('live.chat.pinned', (p) => getEvents().onChatPinned?.(p))
  on('live.chat.hidden', (p) => getEvents().onChatHidden?.(p))
  on('live.reaction.updated', (p) => getEvents().onReaction?.(p))
  on('live.gift.received', (p) => getEvents().onGift?.(p))
  on('live.gift_goal.created', (p) => getEvents().onGiftGoal?.('live.gift_goal.created', p))
  on('live.gift_goal.progress', (p) => getEvents().onGiftGoal?.('live.gift_goal.progress', p))
  on('live.gift_goal.completed', (p) => getEvents().onGiftGoal?.('live.gift_goal.completed', p))
  on('live.gift_goal.cancelled', (p) => getEvents().onGiftGoal?.('live.gift_goal.cancelled', p))
  on('live.gift_goal.expired', (p) => getEvents().onGiftGoal?.('live.gift_goal.expired', p))
  on('live.leaderboard.updated', (p) => getEvents().onLeaderboard?.(p))
  on('live.battle.updated', (p) => getEvents().onBattle?.(p))
  on('live.viewer.restricted', (p) => getEvents().onViewerRestricted?.(p))
  on('live.session.updated', (p) => getEvents().onSessionState?.(p))
  on('live.error', (p) => getEvents().onError?.(p))

  // Legacy names (compat)
  on('live.viewer_count', (p) => getEvents().onViewerCount?.(p))
  on('live.chat_message', (p) => getEvents().onChatMessage?.(p))
  on('live.session_state', (p) => getEvents().onSessionState?.(p))

  // Phase 2B participant events (all participantId values are publicId, not internal db id)
  on('participant:joined', (p) => getEvents().onParticipantJoined?.(p))
  on('participant:left', (p) => getEvents().onParticipantLeft?.(p))
  on('participant:updated', (p) => getEvents().onParticipantUpdated?.(p))
  on('participant:media-state', (p) => getEvents().onParticipantMediaState?.(p))
  on('participant:role-changed', (p) => getEvents().onParticipantRoleChanged?.(p))
  on('participant:capacity-reached', (p) => getEvents().onParticipantCapacityReached?.(p))
  on('participant:snapshot', (p) => getEvents().onParticipantSnapshot?.(p))

  let cleanedUp = false
  return () => {
    if (cleanedUp) return
    cleanedUp = true
    cancelledRef.current = true
    try { if (socket.connected) socket.emit('live.session.leave', { sessionId }) } catch {}
    try { if (socket.connected) socket.emit('participant:room.leave', { sessionId }) } catch {}
    for (const [event, handler] of registered) {
      try { socket.off(event, handler) } catch {}
    }
    try { socket.disconnect() } catch {}
    setConnected(false)
  }
}

export function useLiveSocket(sessionId: string | undefined, events: LiveWsEvents) {
  const [connected, setConnected] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const socketTokenRef = useRef<string | null>(null)
  const eventsRef = useRef(events)
  eventsRef.current = events
  const cancelledRef = useRef(false)
  const token = useSyncExternalStore(subscribeAuthState, getAuthTokenSnapshot, getServerAuthTokenSnapshot)

  useEffect(() => {
    if (!sessionId || !token) {
      cancelledRef.current = true
      setConnected(false)
      return
    }
    cancelledRef.current = false

    const base = getSocketBase()
    const socket = io(`${base}/live`, {
      transports: ['websocket', 'polling'],
      auth: { token },
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000,
    })
    socketRef.current = socket
    socketTokenRef.current = token

    const cleanup = setupLiveSocketListeners(
      socket,
      sessionId,
      eventsRef.current,
      cancelledRef,
      setConnected,
      () => eventsRef.current,
    )

    return () => {
      cleanup()
      if (socketRef.current === socket) {
        socketRef.current = null
        socketTokenRef.current = null
      }
    }
  }, [sessionId, token])

  const currentSocket = socketTokenRef.current === token ? socketRef.current : null
  return { socket: currentSocket, connected: currentSocket ? connected : false }
}
