import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api } from '../services/api'
import { useAuth } from './AuthContext'

type SidebarCounts = {
  notificationsUnreadCount: number
  messagesUnreadCount: number
}

export type FollowingAccount = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  is_verified: boolean
}

type SidebarContextValue = {
  notificationsUnread: number
  messagesUnread: number
  following: FollowingAccount[]
  loading: boolean
  refresh: () => Promise<void>
  setNotificationsUnread: (n: number) => void
  setMessagesUnread: (n: number) => void
  bumpNotifications: (delta: number) => void
  bumpMessages: (delta: number) => void
}

const SidebarDataContext = createContext<SidebarContextValue | undefined>(undefined)

const clampCount = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0)

function resolveChatSocketUrl() {
  const base = (import.meta as any).env.VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'
  try {
    const u = new URL(base)
    return u.origin
  } catch {
    return 'http://localhost:3001'
  }
}

export function SidebarDataProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, token, user } = useAuth()
  const [notificationsUnread, setNotificationsUnreadState] = useState(0)
  const [messagesUnread, setMessagesUnreadState] = useState(0)
  const [following, setFollowingState] = useState<FollowingAccount[]>([])
  const [loading, setLoading] = useState(false)
  const socketRef = useRef<Socket | null>(null)
  const mountedRef = useRef(true)
  const inflightRef = useRef<Promise<void> | null>(null)

  const setNotificationsUnread = useCallback((n: number) => setNotificationsUnreadState(clampCount(n)), [])
  const setMessagesUnread = useCallback((n: number) => setMessagesUnreadState(clampCount(n)), [])
  const setFollowing = useCallback((list: FollowingAccount[]) => setFollowingState(list), [])
  const bumpNotifications = useCallback((delta: number) => setNotificationsUnreadState(c => clampCount(c + delta)), [])
  const bumpMessages = useCallback((delta: number) => setMessagesUnreadState(c => clampCount(c + delta)), [])

  const fetchSummary = useCallback(async () => {
    if (!isAuthenticated || !token) {
      setNotificationsUnreadState(0)
      setMessagesUnreadState(0)
      setFollowingState([])
      return
    }
    if (inflightRef.current) return inflightRef.current
    const run = (async () => {
      setLoading(true)
      try {
        const res = await api.get<{ data: SidebarCounts }>('/sidebar/summary')
        if (!mountedRef.current) return
        setNotificationsUnreadState(clampCount(res.data?.notificationsUnreadCount ?? 0))
        setMessagesUnreadState(clampCount(res.data?.messagesUnreadCount ?? 0))
      } catch (e: any) {
        if (e?.status === 401 || e?.statusCode === 401) {
          if (mountedRef.current) {
            setNotificationsUnreadState(0)
            setMessagesUnreadState(0)
            setFollowingState([])
          }
          return
        }
        // fallback to individual endpoints if summary unavailable
        try {
          const [nRes, mRes] = await Promise.all([
            api.get<{ data: { unreadCount: number } }>('/notifications/unread-count').catch(() => null),
            api.get<{ data: { unreadCount: number } }>('/conversations/unread-count').catch(() => null),
          ])
          if (!mountedRef.current) return
          if (nRes) setNotificationsUnreadState(clampCount(nRes.data?.unreadCount ?? 0))
          if (mRes) setMessagesUnreadState(clampCount(mRes.data?.unreadCount ?? 0))
        } catch {
          // keep previous values on transient failures
        }
      } finally {
        try {
          const fRes = await api.get<{ data: FollowingAccount[] }>('/sidebar/following').catch((e: any) => {
            if (e?.status === 401 || e?.statusCode === 401) return null
            return null
          })
          if (mountedRef.current && fRes) setFollowing(fRes.data ?? [])
        } catch {
          // keep previous following list on transient failures
        }
        if (mountedRef.current) setLoading(false)
        inflightRef.current = null
      }
    })()
    inflightRef.current = run
    return run
  }, [isAuthenticated, token])

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Reset on auth/user change and fetch fresh counts
  useEffect(() => {
    setNotificationsUnreadState(0)
    setMessagesUnreadState(0)
    setFollowingState([])
    if (isAuthenticated) void fetchSummary()
  }, [isAuthenticated, user?.id, token, fetchSummary])

  // Reconcile on reconnect/visibility focus
  useEffect(() => {
    if (!isAuthenticated) return
    const onFocus = () => { void fetchSummary() }
    const onVisible = () => { if (document.visibilityState === 'visible') void fetchSummary() }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [isAuthenticated, fetchSummary])

  // Chat socket for message-related unread updates (best-effort, reconcile with server counts)
  useEffect(() => {
    if (!isAuthenticated || !token) {
      if (socketRef.current) { socketRef.current.disconnect(); socketRef.current = null }
      return
    }
    const socket = io(`${resolveChatSocketUrl()}/chat`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
    })
    socketRef.current = socket

    const reconcile = () => { void fetchSummary() }
    // When a new message arrives in any joined/related context or read events fire, reconcile authoritative count
    socket.on('message:new', reconcile)
    socket.on('message:read', reconcile)
    socket.on('sidebar:messages', reconcile)
    socket.on('connect', reconcile)
    socket.on('reconnect', reconcile)

    return () => {
      socket.off('message:new', reconcile)
      socket.off('message:read', reconcile)
      socket.off('sidebar:messages', reconcile)
      socket.off('connect', reconcile)
      socket.off('reconnect', reconcile)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [isAuthenticated, token, fetchSummary])

  // Allow pages to trigger refresh via custom event (e.g. after marking notifications read)
  useEffect(() => {
    const handler = () => { if (isAuthenticated) void fetchSummary() }
    window.addEventListener('tiknp:sidebar-refresh', handler)
    return () => window.removeEventListener('tiknp:sidebar-refresh', handler)
  }, [isAuthenticated, fetchSummary])

  const value = useMemo<SidebarContextValue>(() => ({
    notificationsUnread,
    messagesUnread,
    following,
    loading,
    refresh: fetchSummary,
    setNotificationsUnread,
    setMessagesUnread,
    setFollowing,
    bumpNotifications,
    bumpMessages,
  }), [notificationsUnread, messagesUnread, following, loading, fetchSummary, setNotificationsUnread, setMessagesUnread, setFollowing, bumpNotifications, bumpMessages])

  return <SidebarDataContext.Provider value={value}>{children}</SidebarDataContext.Provider>
}

export function useSidebarData() {
  const ctx = useContext(SidebarDataContext)
  if (!ctx) throw new Error('useSidebarData must be used within SidebarDataProvider')
  return ctx
}

export function formatBadgeCount(n: number): string | null {
  if (!n || n <= 0) return null
  return n > 99 ? '99+' : String(n)
}
