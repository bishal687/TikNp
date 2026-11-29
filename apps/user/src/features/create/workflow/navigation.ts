import { useEffect, useRef } from 'react'
import type { CreateStage } from './model'

export function shouldGuardCreateExit(
  dirty: boolean,
  stage: CreateStage,
  nextPathname: string,
): boolean {
  return dirty && stage === 'source' && nextPathname !== '/create'
}

type CreateDiscardGuardSnapshot = {
  enabled: boolean
  stage: CreateStage
  currentUrl: string
  currentState: unknown
  onRequestDiscard: (nextPathname: string) => void
}

let activeGuard: { current: CreateDiscardGuardSnapshot } | null = null
let popstateInstalled = false

function onPopState(event: PopStateEvent) {
  const guard = activeGuard?.current
  if (!guard) return
  const nextPathname = window.location.pathname
  if (!shouldGuardCreateExit(guard.enabled, guard.stage, nextPathname)) return
  event.stopImmediatePropagation()
  window.history.pushState(guard.currentState, '', guard.currentUrl)
  guard.onRequestDiscard(nextPathname)
}

function installPopstateGuard() {
  if (popstateInstalled || typeof window === 'undefined') return
  // This must be registered before BrowserRouter can unmount Create on POP.
  window.addEventListener('popstate', onPopState, true)
  popstateInstalled = true
}

installPopstateGuard()

export function useCreateDiscardGuard({
  enabled,
  stage,
  onRequestDiscard,
}: {
  enabled: boolean
  stage: CreateStage
  onRequestDiscard: (nextPathname: string) => void
}) {
  const guardRef = useRef<CreateDiscardGuardSnapshot>({
    enabled,
    stage,
    currentUrl: `${window.location.pathname}${window.location.search}${window.location.hash}`,
    currentState: window.history.state,
    onRequestDiscard,
  })
  guardRef.current = {
    enabled,
    stage,
    currentUrl: `${window.location.pathname}${window.location.search}${window.location.hash}`,
    currentState: window.history.state,
    onRequestDiscard,
  }

  useEffect(() => {
    installPopstateGuard()
    activeGuard = guardRef
    return () => {
      if (activeGuard === guardRef) activeGuard = null
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [enabled])
}
