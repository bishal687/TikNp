import { useCallback, useEffect, useRef } from 'react'
import { api } from '../../services/api'

export type FeedEventType = 'impression' | 'progress' | 'complete' | 'replay' | 'skip' | 'not_interested'

interface PendingEvent {
  eventId: string
  postId: string
  type: FeedEventType
  watchSeconds?: number
  completionPct?: number
  mediaDuration?: number
}

const PROGRESS_INTERVAL_MS = 5000
const SKIP_THRESHOLD_SECONDS = 3
const MAX_QUEUE = 50

function uuid(): string {
  return crypto.randomUUID()
}

/**
 * Playback tracking for the feed. One sessionId per feed mount;
 * events are queued and flushed in batches of <=50 to POST /feed/events.
 * Failures never block playback; retries preserve eventIds.
 */
export function useFeedTracking(postId: string | null, mediaDuration: number | null) {
  const sessionIdRef = useRef<string>(uuid())
  const queueRef = useRef<PendingEvent[]>([])
  const flushingRef = useRef(false)
  const activePostRef = useRef<string | null>(null)
  const watchStartRef = useRef<number>(0)
  const lastProgressRef = useRef<number>(0)
  const playedOnceRef = useRef(false)
  const completedRef = useRef(false)
  const durationRef = useRef<number | null>(mediaDuration)
  durationRef.current = mediaDuration && mediaDuration > 0 ? mediaDuration : null

  const flush = useCallback(async () => {
    if (flushingRef.current || queueRef.current.length === 0) return
    flushingRef.current = true
    const batch = queueRef.current.splice(0, 50)
    try {
      await api.post('/feed/events', { sessionId: sessionIdRef.current, events: batch })
    } catch {
      // Requeue at front, preserving eventIds for idempotent retry
      queueRef.current = [...batch, ...queueRef.current].slice(0, MAX_QUEUE)
    } finally {
      flushingRef.current = false
      if (queueRef.current.length > 0) void flush()
    }
  }, [])

  // Flush on interval + visibility hide
  useEffect(() => {
    const t = setInterval(() => void flush(), PROGRESS_INTERVAL_MS)
    const onHide = () => { if (document.visibilityState === 'hidden') void flush() }
    document.addEventListener('visibilitychange', onHide)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onHide); void flush() }
  }, [flush])

  // Post change: impression for new post, skip check for previous
  useEffect(() => {
    const prev = activePostRef.current
    if (prev && prev !== postId) {
      const watched = (Date.now() - watchStartRef.current) / 1000
      // Skip = left before meaningful playback and never completed
      if (!completedRef.current && watched < SKIP_THRESHOLD_SECONDS && !playedOnceRef.current) {
        enqueueForPost(prev, 'skip')
      }
    }
    if (postId && postId !== activePostRef.current) {
      activePostRef.current = postId
      watchStartRef.current = Date.now()
      lastProgressRef.current = 0
      playedOnceRef.current = false
      completedRef.current = false
      sessionPostRef.current = postId
      enqueueForPost(postId, 'impression')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId])

  // Helper that enqueues against an arbitrary postId (for skip on previous post)
  const sessionPostRef = useRef<string | null>(null)
  const enqueueForPost = useCallback((pid: string, type: FeedEventType, watchSeconds?: number, completionPct?: number) => {
    if (queueRef.current.length >= MAX_QUEUE) queueRef.current.shift()
    queueRef.current.push({
      eventId: uuid(),
      postId: pid,
      type,
      ...(watchSeconds != null ? { watchSeconds } : {}),
      ...(completionPct != null ? { completionPct } : {}),
      ...(durationRef.current != null ? { mediaDuration: durationRef.current } : {}),
    })
    void flush()
  }, [flush])

  const reportProgress = useCallback((currentTime: number) => {
    if (!postId || !activePostRef.current) return
    const now = Date.now()
    if (now - lastProgressRef.current < PROGRESS_INTERVAL_MS) return
    lastProgressRef.current = now
    enqueueForPost(postId, 'progress', currentTime, durationRef.current ? Math.min(100, Math.round((currentTime / durationRef.current) * 10000) / 100) : undefined)
  }, [postId, enqueueForPost])

  const reportPlayStart = useCallback(() => {
    if (!postId) return
    if (playedOnceRef.current && !completedRef.current) {
      enqueueForPost(postId, 'replay')
    }
    playedOnceRef.current = true
  }, [postId, enqueueForPost])

  const reportComplete = useCallback((currentTime: number) => {
    if (!postId || completedRef.current) return
    completedRef.current = true
    enqueueForPost(postId, 'complete', currentTime, 100)
  }, [postId, enqueueForPost])

  const reportPause = useCallback((currentTime: number) => {
    if (!postId) return
    enqueueForPost(postId, 'progress', currentTime, durationRef.current ? Math.min(100, Math.round((currentTime / durationRef.current) * 10000) / 100) : undefined)
  }, [postId, enqueueForPost])

  const reportNotInterested = useCallback(() => {
    if (!postId) return
    enqueueForPost(postId, 'not_interested')
    void flush()
  }, [postId, enqueueForPost, flush])

  return { reportProgress, reportPlayStart, reportComplete, reportPause, reportNotInterested, flush }
}
