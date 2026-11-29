import { useCallback, useEffect, useState } from 'react'
import { liveApi } from '../api/liveApi'
import type { LiveSession } from '../types/live.types'
import { getLiveErrorMessage } from '../utils/liveErrors'

export function useLiveSession(id: string | undefined) {
  const [session, setSession] = useState<LiveSession | null>(null)
  const [loading, setLoading] = useState(!!id)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const data = await liveApi.getSession(id)
      setSession(data)
    } catch (e) {
      setError(getLiveErrorMessage(e, 'Failed to load live session'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { void refresh() }, [refresh])

  return { session, loading, error, refresh, setSession }
}
