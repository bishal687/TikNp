/**
 * Theme persistence + resolution for the global appearance system.
 *
 * Preference model
 * ----------------
 * The user selects one of three preferences: "dark" | "light" | "pink".
 * The *resolved* theme ("dark" | "light" | "pink") is what CSS actually renders.
 *
 * Persistence
 * -----------
 * The preference is stored in localStorage under `tiknp_theme`. It is a
 * non-sensitive, device-local UI preference, so it never touches the auth
 * stores (tiknp_access_token / tiknp_user) and therefore survives login,
 * logout and navigation without being reset by auth state changes.
 *
 * Flash prevention
 * ----------------
 * `applyThemeAttribute()` is also inlined into index.html so the correct
 * `data-theme` is written to <html> before first paint. See index.html.
 */

export type ThemePreference = 'dark' | 'light' | 'pink'
export type ResolvedTheme = 'dark' | 'light' | 'pink'

export const THEME_STORAGE_KEY = 'tiknp_theme'
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark'

/** Attributes written to <html>. */
export const THEME_ATTRIBUTE = 'data-theme'
export const TRANSITION_ATTRIBUTE = 'data-theme-transitioning'

/** Browser chrome color per resolved theme (theme-color meta). */
export const THEME_COLORS: Record<ResolvedTheme, string> = {
  dark: '#121212',
  light: '#FFFFFF',
  pink: '#FDF8F1',
}

/** Whether a resolved theme uses a dark color scheme (native form controls). */
export function isDarkScheme(resolved: ResolvedTheme): boolean {
  return resolved === 'dark'
}

const VALID_PREFERENCES: readonly ThemePreference[] = ['dark', 'light', 'pink']

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

/** Guard against corrupt/legacy storage values. */
export function normalizePreference(value: unknown): ThemePreference {
  return VALID_PREFERENCES.includes(value as ThemePreference)
    ? (value as ThemePreference)
    : DEFAULT_THEME_PREFERENCE
}

/** Read the stored preference, falling back to the default (dark). */
export function readStoredPreference(): ThemePreference {
  if (!isBrowser()) return DEFAULT_THEME_PREFERENCE
  try {
    return normalizePreference(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return DEFAULT_THEME_PREFERENCE
  }
}

/** Persist a preference. No-op when storage is unavailable (private mode). */
export function writeStoredPreference(preference: ThemePreference): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalizePreference(preference))
  } catch {
    /* ignore quota / private-mode failures */
  }
}

/** Resolve a preference to the concrete theme to render right now. */
export function resolveTheme(preference: ThemePreference): ResolvedTheme {
  return preference
}

/**
 * Write the resolved theme to <html data-theme="...">. Returns the theme that
 * was applied. Also keeps <meta name="color-scheme"> in sync so native form
 * controls (scrollbars, date pickers) match.
 */
export function applyResolvedTheme(resolved: ResolvedTheme): ResolvedTheme {
  if (!isBrowser()) return resolved
  const root = document.documentElement
  root.setAttribute(THEME_ATTRIBUTE, resolved)
  const scheme = isDarkScheme(resolved) ? 'dark' : 'light'
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) meta.setAttribute('content', scheme)
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (themeColor) themeColor.setAttribute('content', THEME_COLORS[resolved])
  return resolved
}

/**
 * Resolve + apply a preference in one call. Used by the init script and the
 * provider's mount effect.
 */
export function applyPreference(preference: ThemePreference): ResolvedTheme {
  return applyResolvedTheme(resolveTheme(preference))
}

/**
 * Source string for the inline init script in index.html. Kept as a function
 * so the same logic is unit-testable and cannot drift from the module.
 * Must be fully self-contained (no imports / TS syntax) because it is
 * stringified into the HTML head.
 */
export function themeInitScriptSource(): string {
  return `(()=>{try{var k='tiknp_theme';var p=localStorage.getItem(k);if(p!=='dark'&&p!=='light'&&p!=='pink')p='dark';var r=p;var el=document.documentElement;el.setAttribute('data-theme',r);var scheme=r==='dark'?'dark':'light';var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute('content',scheme);  var tm=document.querySelector('meta[name="theme-color"]');var tc=r==='dark'?'#121212':r==='pink'?'#FDF8F1':'#FFFFFF';if(tm)tm.setAttribute('content',tc);}catch(e){}})();`
}