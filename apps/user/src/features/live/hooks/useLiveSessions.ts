import { useCallback, useEffect, useRef, useState } from 'react'
import { liveApi } from '../api/liveApi'
import type { LiveSession, LiveSessionListResponse } from '../types/live.types'
import { getLiveErrorMessage } from '../utils/liveErrors'

export interface LiveSessionsParams {
  status?: string
  q?: string
  category?: string
  limit?: number
  offset?: number
  following?: boolean
  scheduled?: boolean
}

const EMPTY_PAGINATION: LiveSessionListResponse['pagination'] = {
  limit: 24,
  offset: 0,
  nextOffset: null,
  hasMore: false,
}

export function useLiveSessions(initial: string | LiveSessionsParams = 'LIVE') {
  const initialParams: LiveSessionsParams = typeof initial === 'string' ? { status: initial } : initial
  const [sessions, setSessionsState] = useState<LiveSession[]>([])
  const [pagination, setPagination] = useState(EMPTY_PAGINATION)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const paramsRef = useRef<LiveSessionsParams>(initialParams)
  const sessionsRef = useRef<LiveSession[]>([])
  const requestIdRef = useRef(0)

  const setSessions = useCallback((items: LiveSession[]) => {
    sessionsRef.current = items
    setSessionsState(items)
  }, [])

  const request = useCallback(async (next: LiveSessionsParams, append: boolean) => {
    const requestId = ++requestIdRef.current
    if (append) setLoadingMore(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await liveApi.listSessions(next)
      if (requestId !== requestIdRef.current) return
      const items = Array.isArray(data.items) ? data.items : []
      if (append) {
        const seen = new Set(sessionsRef.current.map(item => item.id))
        setSessions([...sessionsRef.current, ...items.filter(item => !seen.has(item.id))])
      } else {
        setSessions(items)
      }
      setPagination(data.pagination || EMPTY_PAGINATION)
    } catch (e) {
      if (requestId === requestIdRef.current) setError(getLiveErrorMessage(e, 'Failed to load live sessions'))
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false)
        setLoadingMore(false)
      }
    }
  }, [setSessions])

  const refresh = useCallback(async (next?: string | LiveSessionsParams) => {
    const patch: LiveSessionsParams = typeof next === 'string' ? { status: next } : (next || {})
    const params = { ...paramsRef.current, ...patch, offset: patch.offset ?? 0 }
    paramsRef.current = params
    await request(params, false)
  }, [request])

  const loadMore = useCallback(async () => {
    if (loadingMore || !pagination.hasMore || pagination.nextOffset == null) return
    const params = { ...paramsRef.current, offset: pagination.nextOffset }
    paramsRef.current = params
    await request(params, true)
  }, [loadingMore, pagination, request])

  useEffect(() => { void refresh(initialParams) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return { sessions, pagination, hasMore: pagination.hasMore, loading, loadingMore, error, refresh, loadMore, setSessions }
}
