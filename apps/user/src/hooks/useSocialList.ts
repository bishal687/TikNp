import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { api, resolveApiRelativeUrl } from '../services/api'
import { parseFollowState, type FollowState } from '../lib/follow-state'

export type SocialListKind = 'followers' | 'following'
export type { FollowState } from '../lib/follow-state'

export interface SocialUser {
  id: string
  username: string
  name: string
  avatar: string
  verified: boolean
  bio: string
  followState: FollowState
  followsYou: boolean
  isSelf: boolean
  isBlocked: boolean
}

export interface SocialTarget {
  id: string
  username: string
  name: string
  avatar: string
  verified: boolean
  followerCount: number
  followingCount: number
  isMe: boolean
  isPrivate: boolean
}

type RawRecord = Record<string, unknown>

type ListApiResponse = {
  data: {
    users?: RawRecord[]
    pagination?: RawRecord
  }
}

type FollowStatusPayload = RawRecord & {
  data?: RawRecord
}

const PAGE_SIZE = 20
const STATUS_CONCURRENCY = 4

function isRecord(value: unknown): value is RawRecord {
  return typeof value === 'object' && value !== null
}

function textValue(...values: unknown[]) {
  return values.find((value): value is string => typeof value === 'string' && value.length > 0) ?? ''
}

function numberValue(...values: unknown[]) {
  return values.find((value): value is number => typeof value === 'number' && Number.isFinite(value)) ?? 0
}

function booleanValue(...values: unknown[]) {
  return values.some(value => value === true)
}

function normalizePagination(value: RawRecord | undefined) {
  const nextCursor = textValue(value?.next_cursor, value?.nextCursor) || null
  const hasMore = value?.has_more === true || value?.hasMore === true
  return { nextCursor, hasMore: hasMore && !!nextCursor }
}

function normalizeTarget(raw: RawRecord, username: string, viewerId: string | null, viewerUsername: string | null): SocialTarget {
  const profileId = textValue(raw.id, raw.public_id, raw.publicId)
  const profileUsername = textValue(raw.username) || username
  const isMe = !!viewerId && (
    profileId === viewerId
    || profileUsername.toLowerCase() === viewerUsername?.toLowerCase()
  )

  return {
    id: profileId || username,
    username: profileUsername,
    name: textValue(raw.display_name, raw.displayName, raw.name, profileUsername, 'User'),
    avatar: resolveApiRelativeUrl(textValue(raw.avatar_url, raw.avatarUrl, raw.avatar)),
    verified: booleanValue(raw.is_verified, raw.isVerified, raw.verified),
    followerCount: numberValue(raw.follower_count, raw.followerCount),
    followingCount: numberValue(raw.following_count, raw.followingCount),
    isMe,
    isPrivate: booleanValue(raw.is_private, raw.isPrivate),
  }
}

function normalizeUser(
  raw: RawRecord,
  kind: SocialListKind,
  target: SocialTarget,
  viewerId: string | null,
  viewerUsername: string | null,
): SocialUser {
  const id = textValue(raw.id, raw.public_id, raw.publicId, raw.username)
  const username = textValue(raw.username)
  const isSelf = !!viewerId && (id === viewerId || username.toLowerCase() === viewerUsername?.toLowerCase())

  return {
    id,
    username,
    name: textValue(raw.display_name, raw.displayName, raw.name, username, 'User'),
    avatar: resolveApiRelativeUrl(textValue(raw.avatar_url, raw.avatarUrl, raw.avatar)),
    verified: booleanValue(raw.is_verified, raw.isVerified, raw.verified),
    bio: textValue(raw.bio),
    followState: kind === 'following' && target.isMe ? 'following' : parseFollowState(raw),
    followsYou: kind === 'followers' && target.isMe && !isSelf,
    isSelf,
    isBlocked: booleanValue(raw.is_blocked, raw.isBlocked),
  }
}

function errorMessage(error: unknown, fallback: string) {
  return isRecord(error) && typeof error.message === 'string' ? error.message : fallback
}

export function useSocialList(kind: SocialListKind, routeId?: string) {
  const { user: viewer, isAuthenticated, isLoading: authLoading } = useAuth()
  const viewerId = viewer?.id ?? null
  const viewerUsername = viewer?.username ?? null
  const username = routeId && routeId !== 'me' ? routeId : viewerUsername

  const [target, setTarget] = useState<SocialTarget | null>(null)
  const [users, setUsers] = useState<SocialUser[]>([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [needsAuth, setNeedsAuth] = useState(false)
  const [statusPending, setStatusPending] = useState<Set<string>>(new Set())
  const [statusUnavailable, setStatusUnavailable] = useState<Set<string>>(new Set())

  const requestIdRef = useRef(0)
  const loadingMoreRef = useRef(false)

  const hydrateStatuses = useCallback(async (candidates: SocialUser[], requestId: number) => {
    const pending = isAuthenticated
      ? candidates.filter(user => !user.isSelf && user.followState === 'unknown')
      : []
    if (pending.length === 0) return

    setStatusPending(previous => {
      const next = new Set(previous)
      pending.forEach(user => next.add(user.id))
      return next
    })

    let index = 0
    const worker = async () => {
      while (index < pending.length) {
        const user = pending[index++]
        try {
          const response = await api.get<FollowStatusPayload>(`/users/${encodeURIComponent(user.id)}/follow-status`)
          if (requestId !== requestIdRef.current) return
          const payload = response.data ?? response
          const followState = parseFollowState(payload)
          setUsers(previous => previous.map(item => item.id === user.id ? {
            ...item,
            followState,
            isBlocked: booleanValue(payload.is_blocked, payload.isBlocked),
          } : item))
          setStatusUnavailable(previous => {
            if (!previous.has(user.id)) return previous
            const next = new Set(previous)
            next.delete(user.id)
            return next
          })
        } catch {
          if (requestId !== requestIdRef.current) return
          setStatusUnavailable(previous => {
            const next = new Set(previous)
            next.add(user.id)
            return next
          })
        } finally {
          if (requestId === requestIdRef.current) {
            setStatusPending(previous => {
              const next = new Set(previous)
              next.delete(user.id)
              return next
            })
          }
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(STATUS_CONCURRENCY, pending.length) }, () => worker()))
  }, [isAuthenticated])

  const load = useCallback(async () => {
    if (authLoading) {
      setInitialLoading(true)
      return
    }

    const requestId = ++requestIdRef.current
    loadingMoreRef.current = false
    setLoadingMore(false)
    setLoadMoreError(null)
    setStatusPending(new Set())
    setStatusUnavailable(new Set())

    if (!username) {
      setTarget(null)
      setUsers([])
      setNextCursor(null)
      setHasMore(false)
      setNeedsAuth(true)
      setError(`Please log in to view ${kind}.`)
      setInitialLoading(false)
      return
    }

    setNeedsAuth(false)
    setError(null)
    setTarget(null)
    setUsers([])
    setNextCursor(null)
    setHasMore(false)
    setInitialLoading(true)

    try {
      const [profileResponse, listResponse] = await Promise.all([
        api.get<{ data: RawRecord }>(`/users/${encodeURIComponent(username)}`),
        api.get<ListApiResponse>(`/users/${encodeURIComponent(username)}/${kind}?limit=${PAGE_SIZE}`),
      ])
      if (requestId !== requestIdRef.current) return

      const nextTarget = normalizeTarget(profileResponse.data, username, viewerId, viewerUsername)
      const pagination = normalizePagination(listResponse.data.pagination)
      const mapped = (listResponse.data.users ?? []).map(user => normalizeUser(
        user,
        kind,
        nextTarget,
        viewerId,
        viewerUsername,
      ))

      setTarget(nextTarget)
      setUsers(mapped)
      setNextCursor(pagination.nextCursor)
      setHasMore(pagination.hasMore)
      setInitialLoading(false)
      void hydrateStatuses(mapped, requestId)
    } catch (loadError) {
      if (requestId !== requestIdRef.current) return
      setError(errorMessage(loadError, `Failed to load ${kind}`))
      setInitialLoading(false)
    }
  }, [authLoading, hydrateStatuses, kind, username, viewerId, viewerUsername])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => () => {
    requestIdRef.current += 1
  }, [])

  const loadMore = useCallback(async () => {
    if (!username || !target || !nextCursor || !hasMore || loadingMoreRef.current) return

    const requestId = requestIdRef.current
    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadMoreError(null)

    try {
      const params = new URLSearchParams({ cursor: nextCursor, limit: String(PAGE_SIZE) })
      const response = await api.get<ListApiResponse>(`/users/${encodeURIComponent(username)}/${kind}?${params}`)
      if (requestId !== requestIdRef.current) return

      const pagination = normalizePagination(response.data.pagination)
      const mapped = (response.data.users ?? []).map(user => normalizeUser(
        user,
        kind,
        target,
        viewerId,
        viewerUsername,
      ))
      setUsers(previous => {
        const seen = new Set(previous.map(user => user.id))
        const unique = mapped.filter(user => {
          if (seen.has(user.id)) return false
          seen.add(user.id)
          return true
        })
        return [...previous, ...unique]
      })
      setNextCursor(pagination.nextCursor)
      setHasMore(pagination.hasMore)
      void hydrateStatuses(mapped, requestId)
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setLoadMoreError(errorMessage(loadError, `Failed to load more ${kind}`))
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingMoreRef.current = false
        setLoadingMore(false)
      }
    }
  }, [hasMore, hydrateStatuses, kind, nextCursor, target, username, viewerId, viewerUsername])

  const removeUser = useCallback((userId: string, adjustCount = false) => {
    setUsers(previous => previous.filter(user => user.id !== userId))
    if (!adjustCount) return
    setTarget(previous => {
      if (!previous?.isMe) return previous
      return kind === 'followers'
        ? { ...previous, followerCount: Math.max(0, previous.followerCount - 1) }
        : { ...previous, followingCount: Math.max(0, previous.followingCount - 1) }
    })
  }, [kind])

  const updateFollowState = useCallback((userId: string, followState: FollowState) => {
    setUsers(previous => previous.map(user => user.id === userId ? { ...user, followState } : user))
    setStatusPending(previous => {
      if (!previous.has(userId)) return previous
      const next = new Set(previous)
      next.delete(userId)
      return next
    })
    setStatusUnavailable(previous => {
      if (!previous.has(userId)) return previous
      const next = new Set(previous)
      next.delete(userId)
      return next
    })
  }, [])

  return {
    target,
    users,
    resolvedUsername: target?.username ?? username ?? null,
    initialLoading,
    loadingMore,
    error,
    loadMoreError,
    hasMore,
    needsAuth,
    statusPending,
    statusUnavailable,
    isAuthenticated,
    refresh: load,
    loadMore,
    removeUser,
    updateFollowState,
  }
}
