/**
 * Access-token + user persistence shared by the API client and AuthContext.
 *
 * "Remember me" decides where the session lives:
 *   - remember  -> localStorage  (survives a browser restart)
 *   - otherwise -> sessionStorage (cleared when the tab closes)
 *
 * A key is only ever held in one of the two stores. Writing to one always
 * removes it from the other, so a stale token from an earlier session can
 * never shadow the current one.
 */

export const TOKEN_KEY = 'tiknp_access_token'
export const USER_KEY = 'tiknp_user'

export const SESSION_KEYS = [TOKEN_KEY, USER_KEY] as const

const authListeners = new Set<() => void>()

/** Subscribe to same-tab auth writes, including API-driven silent refreshes. */
export function subscribeAuthState(listener: () => void): () => void {
  authListeners.add(listener)
  return () => {
    authListeners.delete(listener)
  }
}

function notifyAuthState(): void {
  for (const listener of authListeners) listener()
}

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

/** The store that currently owns the session, defaulting to localStorage. */
function ownerStore(): Storage | null {
  if (!isBrowser()) return null
  if (window.sessionStorage.getItem(TOKEN_KEY) !== null) return window.sessionStorage
  return window.localStorage
}

function otherStore(store: Storage): Storage | null {
  if (!isBrowser()) return null
  return store === window.sessionStorage ? window.localStorage : window.sessionStorage
}

/** Session store first, then persistent store. */
export function readAuthValue(key: string): string | null {
  if (!isBrowser()) return null
  return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key)
}

/** Write a fresh session (used on login/signup) into the chosen store. */
export function writeAuthValues(entries: Record<string, string>, remember: boolean): void {
  if (!isBrowser()) return
  const target = remember ? window.localStorage : window.sessionStorage
  const other = otherStore(target)
  for (const [key, value] of Object.entries(entries)) {
    target.setItem(key, value)
    other?.removeItem(key)
  }
  notifyAuthState()
}

/**
 * Update one key in place, keeping the session where it already lives.
 * Used for silent refreshes so a refresh never silently promotes a
 * session-only login into a persistent one.
 */
export function updateAuthValue(key: string, value: string | null): void {
  if (!isBrowser()) return
  if (value === null) {
    clearAuthValues([key])
    return
  }
  const owner = ownerStore()
  if (!owner) return
  owner.setItem(key, value)
  otherStore(owner)?.removeItem(key)
  notifyAuthState()
}

export function clearAuthValues(keys: readonly string[] = SESSION_KEYS): void {
  if (!isBrowser()) return
  let changed = false
  for (const store of [window.sessionStorage, window.localStorage]) {
    for (const key of keys) {
      if (store.getItem(key) !== null) changed = true
      store.removeItem(key)
    }
  }
  if (changed) notifyAuthState()
}
