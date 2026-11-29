import type { LiveLayout } from '../types/live.types'

export const SUPPORTED_LAYOUTS: LiveLayout[] = ['2', '4', '6', '9', '16']
export const DEFAULT_LAYOUT: LiveLayout = '16'

function storageKey(userId: string | undefined, sessionId: string | undefined): string {
  if (!sessionId) return ''
  const scope = userId ? `u:${userId}` : 'anon'
  return `tiknp_live_layout:${scope}:${sessionId}`
}

/**
 * Reads a persisted layout preference for a (user, session) pair.
 * Returns DEFAULT_LAYOUT when nothing is stored or the stored value is
 * unsupported/invalid. Never throws.
 */
export function getSavedLayout(userId: string | undefined, sessionId: string | undefined): LiveLayout {
  const key = storageKey(userId, sessionId)
  if (!key) return DEFAULT_LAYOUT
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return DEFAULT_LAYOUT
    const parsed = JSON.parse(raw)
    if (typeof parsed === 'string' && SUPPORTED_LAYOUTS.includes(parsed as LiveLayout)) {
      return parsed as LiveLayout
    }
  } catch {}
  return DEFAULT_LAYOUT
}

/**
 * True when the user has explicitly persisted a layout for this (user, session).
 */
export function hasSavedLayout(userId: string | undefined, sessionId: string | undefined): boolean {
  const key = storageKey(userId, sessionId)
  if (!key) return false
  try {
    const raw = window.localStorage.getItem(key)
    return typeof raw === 'string' && SUPPORTED_LAYOUTS.includes(JSON.parse(raw) as LiveLayout)
  } catch {
    return false
  }
}

/**
 * Persists a layout preference for a (user, session) pair. Only supported
 * layouts are written. Never throws.
 */
export function saveLayout(userId: string | undefined, sessionId: string | undefined, layout: LiveLayout): void {
  if (!sessionId) return
  if (!SUPPORTED_LAYOUTS.includes(layout)) return
  try {
    window.localStorage.setItem(storageKey(userId, sessionId), JSON.stringify(layout))
  } catch {}
}

/**
 * Clears a persisted layout preference for a (user, session) pair.
 */
export function clearSavedLayout(userId: string | undefined, sessionId: string | undefined): void {
  const key = storageKey(userId, sessionId)
  if (!key) return
  try {
    window.localStorage.removeItem(key)
  } catch {}
}
