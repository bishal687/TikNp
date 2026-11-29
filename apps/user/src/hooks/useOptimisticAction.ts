import { useCallback } from 'react'

export interface UseOptimisticActionConfig {
  pendingRef: { current: Set<string> }
  pendingKey: (post: any) => string
  action: string
  isAuthenticated: boolean
  requireAuth: (opts: { action: string }) => void
  currentPost: any
  setPosts: (updater: (prev: any[]) => any[]) => void
  setFeedError: (msg: string | null) => void
  getWasState: (post: any) => Record<string, any>
  patchOptimistic: (post: any, was: Record<string, any>) => any
  request: (was: Record<string, any>) => Promise<any>
  handleResponse: (post: any, was: Record<string, any>, data: any) => Record<string, any>
  handleRollback: (post: any, was: Record<string, any>) => Record<string, any>
  errorMessage: string
}

export function useOptimisticAction(config: UseOptimisticActionConfig) {
  const {
    pendingRef, pendingKey, action, isAuthenticated, requireAuth,
    currentPost, setPosts, setFeedError, getWasState, patchOptimistic,
    request, handleResponse, handleRollback, errorMessage,
  } = config

  return useCallback(() => {
    if (!isAuthenticated) { requireAuth({ action }); return }

    const p = currentPost
    if (!p || pendingRef.current.has(pendingKey(p))) return

    const was = getWasState(p)
    pendingRef.current.add(pendingKey(p))

    setPosts((prev: any[]) => prev.map((x: any) =>
      x.id === p.id ? patchOptimistic(x, was) : x
    ))

    const req = request(was)
    req.then((res: any) => {
      pendingRef.current.delete(pendingKey(p))
      if (pendingRef.current.has(pendingKey(p))) return
      const data = res?.data?.data ?? res?.data
      setPosts((prev: any[]) => prev.map((x: any) =>
        x.id === p.id ? handleResponse(x, was, data) : x
      ))
    }).catch((e: any) => {
      pendingRef.current.delete(pendingKey(p))
      setPosts((prev: any[]) => prev.map((x: any) =>
        x.id === p.id ? handleRollback(x, was) : x
      ))
      setFeedError(e?.message ?? errorMessage)
    })
  }, [
    isAuthenticated, currentPost, requireAuth,
    pendingRef, pendingKey, setPosts, setFeedError,
    getWasState, patchOptimistic, request, handleResponse, handleRollback, errorMessage,
  ])
}
