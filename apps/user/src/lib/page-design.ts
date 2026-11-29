/**
 * TikNP per-page design system.
 *
 * Complements the global element-color customization (lib/color-customizer.ts)
 * by letting a user override the design of an INDIVIDUAL page for EACH theme,
 * independently of every other page.
 *
 * A "page design" bundles three things for one (page, theme) pair:
 *   - colors  : the same --tint-* token overrides used globally, but scoped to
 *               one page via a `data-page` attribute on <main>.
 *   - radius  : a named corner scale (sharp | soft | round) that overrides the
 *               --ds-radius-* tokens for that page.
 *   - density : a named spacing scale (compact | comfy | relaxed) that sets a
 *               --ds-density multiplier + --ds-space-* tokens for that page.
 *
 * Storage (localStorage `tiknp_page_design`):
 *   { [themeKey]: { [pageId]: PageDesign } }
 * where themeKey is one of 'dark'|'light'|'pink'.
 *
 * Application:
 *   The provider writes the active page's design as inline CSS variables on the
 *   <main data-page="…"> element, so every consumer on that page recolors /
 *   resizes without a React re-render. Editing a page while you are on it
 *   previews live; editing another page stores it for when you visit.
 */

import {
  TOKEN_BY_ID,
  cssVarForToken,
  type PaletteTarget,
} from './color-tokens.ts'
import { normalizeColor, validateColor } from './color-customizer.ts'

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

/** The three theme keys a page design can be stored under. */
export type ThemeKey = 'dark' | 'light' | 'pink'
export const THEME_KEYS: ThemeKey[] = ['dark', 'light', 'pink']

export type RadiusMode = 'sharp' | 'soft' | 'round'
export type DensityMode = 'compact' | 'comfy' | 'relaxed'

export interface PageDesign {
  /** tokenId → color override (same token ids as the global catalog). */
  colors: Record<string, string>
  radius: RadiusMode
  density: DensityMode
}

/** All page designs: themeKey → pageId → design. */
export type PageDesignStore = Record<ThemeKey, Record<string, PageDesign>>

/* ------------------------------------------------------------------ */
/* Page catalog                                                       */
/* ------------------------------------------------------------------ */

export type PageId =
  | 'home'
  | 'explore'
  | 'following'
  | 'search'
  | 'hashtag'
  | 'live'
  | 'profile'
  | 'followers'
  | 'post'
  | 'upload'
  | 'inbox'
  | 'notifications'
  | 'sound'
  | 'saved'
  | 'wallet'
  | 'settings'
  | 'auth'

export interface PageDef {
  id: PageId
  label: string
  /** Path prefixes (after the leading slash) that map to this page. */
  match: string[]
}

export const PAGES: PageDef[] = [
  { id: 'home', label: 'Home / For You', match: [''] },
  { id: 'explore', label: 'Explore', match: ['explore'] },
  { id: 'following', label: 'Following', match: ['following'] },
  { id: 'search', label: 'Search', match: ['search'] },
  { id: 'hashtag', label: 'Hashtag', match: ['hashtag'] },
  { id: 'live', label: 'Live', match: ['live'] },
  { id: 'profile', label: 'Profile', match: ['profile'] },
  { id: 'followers', label: 'Followers', match: ['followers'] },
  { id: 'post', label: 'Post / Comments', match: ['post', 'watch'] },
  { id: 'upload', label: 'Upload', match: ['upload'] },
  { id: 'inbox', label: 'Inbox / Messages', match: ['inbox'] },
  { id: 'notifications', label: 'Notifications', match: ['notifications'] },
  { id: 'sound', label: 'Sound detail', match: ['sound'] },
  { id: 'saved', label: 'Saved', match: ['saved'] },
  { id: 'wallet', label: 'Wallet', match: ['wallet'] },
  { id: 'settings', label: 'Settings', match: ['settings'] },
  { id: 'auth', label: 'Auth', match: ['auth'] },
]

export const PAGE_IDS: PageId[] = PAGES.map((p) => p.id)
export const PAGE_BY_ID: Record<string, PageDef> = Object.fromEntries(
  PAGES.map((p) => [p.id, p]),
)

/** Resolve a pathname to a page id (longest / most specific match wins). */
export function pageIdForPath(pathname: string): PageId {
  const clean = pathname.replace(/^\/+/, '')
  if (clean === '') return 'home'
  const first = clean.split('/')[0]
  for (const page of PAGES) {
    if (page.id === 'home') continue
    if (page.match.includes(first)) return page.id
  }
  return 'home'
}

/* ------------------------------------------------------------------ */
/* Radius / density maps                                              */
/* ------------------------------------------------------------------ */

/** Radius mode → concrete --ds-radius-* scale. */
export const RADIUS_SCALES: Record<RadiusMode, Record<string, string>> = {
  sharp: {
    '--ds-radius-sm': '2px',
    '--ds-radius-md': '4px',
    '--ds-radius-lg': '6px',
    '--ds-radius-xl': '8px',
    '--ds-radius-2xl': '12px',
  },
  soft: {
    '--ds-radius-sm': '4px',
    '--ds-radius-md': '8px',
    '--ds-radius-lg': '12px',
    '--ds-radius-xl': '16px',
    '--ds-radius-2xl': '24px',
  },
  round: {
    '--ds-radius-sm': '8px',
    '--ds-radius-md': '14px',
    '--ds-radius-lg': '20px',
    '--ds-radius-xl': '28px',
    '--ds-radius-2xl': '36px',
  },
}

export const RADIUS_MODES: RadiusMode[] = ['sharp', 'soft', 'round']

/** Density mode → multiplier + spacing tokens. */
export interface DensityScale {
  /** Unitless multiplier applied to --ds-space-* consumers. */
  density: string
  space: Record<string, string>
}

export const DENSITY_SCALES: Record<DensityMode, DensityScale> = {
  compact: {
    density: '0.85',
    space: {
      '--ds-space-1': '4px',
      '--ds-space-2': '8px',
      '--ds-space-3': '12px',
      '--ds-space-4': '16px',
      '--ds-space-6': '24px',
      '--ds-section-gap': '20px',
      '--ds-card-pad': '14px',
    },
  },
  comfy: {
    density: '1',
    space: {
      '--ds-space-1': '6px',
      '--ds-space-2': '10px',
      '--ds-space-3': '14px',
      '--ds-space-4': '20px',
      '--ds-space-6': '30px',
      '--ds-section-gap': '28px',
      '--ds-card-pad': '18px',
    },
  },
  relaxed: {
    density: '1.15',
    space: {
      '--ds-space-1': '8px',
      '--ds-space-2': '12px',
      '--ds-space-3': '18px',
      '--ds-space-4': '26px',
      '--ds-space-6': '38px',
      '--ds-section-gap': '38px',
      '--ds-card-pad': '24px',
    },
  },
}

export const DENSITY_MODES: DensityMode[] = ['compact', 'comfy', 'relaxed']

/* ------------------------------------------------------------------ */
/* Storage                                                            */
/* ------------------------------------------------------------------ */

export const PAGE_DESIGN_STORAGE_KEY = 'tiknp_page_design'

export function emptyStore(): PageDesignStore {
  return { dark: {}, light: {}, pink: {} }
}

export function defaultDesign(): PageDesign {
  return { colors: {}, radius: 'soft', density: 'comfy' }
}

function sanitizeDesign(raw: unknown): PageDesign {
  const design = defaultDesign()
  if (typeof raw !== 'object' || raw === null) return design
  const obj = raw as Record<string, unknown>

  if (RADIUS_MODES.includes(obj.radius as RadiusMode)) {
    design.radius = obj.radius as RadiusMode
  }
  if (DENSITY_MODES.includes(obj.density as DensityMode)) {
    design.density = obj.density as DensityMode
  }
  const colors = obj.colors
  if (typeof colors === 'object' && colors !== null) {
    for (const [tokenId, value] of Object.entries(colors as Record<string, unknown>)) {
      if (!TOKEN_BY_ID[tokenId]) continue
      if (!validateColor(value).ok) continue
      design.colors[tokenId] = normalizeColor(value as string)
    }
  }
  return design
}

/** Parse + validate an untrusted store object (import / storage read). */
export function parseStore(input: unknown): { ok: boolean; store: PageDesignStore; error?: string } {
  const store = emptyStore()
  if (typeof input !== 'object' || input === null) {
    return { ok: false, store, error: 'Store must be an object' }
  }
  const root = input as Record<string, unknown>
  for (const themeKey of THEME_KEYS) {
    const byPage = root[themeKey]
    if (byPage === undefined || byPage === null) continue
    if (typeof byPage !== 'object') {
      return { ok: false, store, error: `Theme "${themeKey}" must be an object` }
    }
    for (const [pageId, design] of Object.entries(byPage as Record<string, unknown>)) {
      if (!PAGE_BY_ID[pageId]) continue
      store[themeKey][pageId] = sanitizeDesign(design)
    }
  }
  return { ok: true, store }
}

export function readStoredStore(): PageDesignStore {
  if (typeof window === 'undefined') return emptyStore()
  try {
    const raw = window.localStorage.getItem(PAGE_DESIGN_STORAGE_KEY)
    if (!raw) return emptyStore()
    return parseStore(JSON.parse(raw)).store
  } catch {
    return emptyStore()
  }
}

export function writeStoredStore(store: PageDesignStore): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PAGE_DESIGN_STORAGE_KEY, JSON.stringify(store))
  } catch {
    /* quota / private mode — non-fatal */
  }
}

export function serializeStore(store: PageDesignStore): string {
  return JSON.stringify(
    { version: 1, app: 'tiknp', kind: 'page-design', pages: store },
    null,
    2,
  )
}

/* ------------------------------------------------------------------ */
/* Lookups + counts                                                   */
/* ------------------------------------------------------------------ */

export function designFor(store: PageDesignStore, themeKey: ThemeKey, pageId: string): PageDesign {
  return store[themeKey]?.[pageId] ?? defaultDesign()
}

/** True when a page has any non-default design under a theme. */
export function hasPageDesign(design: PageDesign): boolean {
  return (
    Object.keys(design.colors).length > 0 ||
    design.radius !== 'soft' ||
    design.density !== 'comfy'
  )
}

/** Count of page designs (page+theme pairs) that differ from defaults. */
export function countPageDesigns(store: PageDesignStore): number {
  let n = 0
  for (const themeKey of THEME_KEYS) {
    for (const design of Object.values(store[themeKey] ?? {})) {
      if (hasPageDesign(design)) n += 1
    }
  }
  return n
}

/* ------------------------------------------------------------------ */
/* DOM application                                                    */
/* ------------------------------------------------------------------ */

/**
 * Resolve a theme key + OS to the concrete palette target whose global
 * color tokens apply. Mirrors color-customizer.resolveActiveTarget but keyed
 * off ThemeKey so callers can pass a stored theme key directly.
 */
export function paletteForThemeKey(
  themeKey: ThemeKey,
): PaletteTarget {
  return themeKey
}

/**
 * Apply one page's design as inline CSS variables on a scope element (the
 * <main data-page>). Colors → --tint-*, radius → --ds-radius-*, density →
 * --ds-density + --ds-space-*. Only explicitly-set values are written; the
 * caller clears the element first to drop stale vars.
 */
export function applyDesignToElement(el: HTMLElement, design: PageDesign): void {
  // Colors
  for (const [tokenId, value] of Object.entries(design.colors)) {
    const cssVar = cssVarForToken(tokenId)
    if (!cssVar) continue
    if (!validateColor(value).ok) continue
    el.style.setProperty(cssVar, normalizeColor(value))
  }
  // Radius
  const radius = RADIUS_SCALES[design.radius]
  for (const [prop, value] of Object.entries(radius)) {
    el.style.setProperty(prop, value)
  }
  // Density
  const density = DENSITY_SCALES[design.density]
  el.style.setProperty('--ds-density', density.density)
  for (const [prop, value] of Object.entries(density.space)) {
    el.style.setProperty(prop, value)
  }
}

/** Remove every per-page design variable from an element. */
export function clearDesignFromElement(el: HTMLElement): void {
  const unique = new Set<string>()
  // Radius props (union across all scales).
  for (const scale of Object.values(RADIUS_SCALES)) {
    for (const prop of Object.keys(scale)) unique.add(prop)
  }
  // Density.
  unique.add('--ds-density')
  for (const scale of Object.values(DENSITY_SCALES)) {
    for (const prop of Object.keys(scale.space)) unique.add(prop)
  }
  // Every color token the catalog knows about.
  for (const token of Object.values(TOKEN_BY_ID)) {
    unique.add(token.cssVar)
  }
  for (const prop of unique) {
    el.style.removeProperty(prop)
  }
}