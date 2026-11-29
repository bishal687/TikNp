import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  applyPreference,
  readStoredPreference,
  resolveTheme,
  writeStoredPreference,
  DEFAULT_THEME_PREFERENCE,
  TRANSITION_ATTRIBUTE,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme'
import {
  applyOverridesToDom,
  clearOverridesFromDom,
  countOverrides,
  emptyConfig,
  parseImportConfig,
  presetOverrides,
  readStoredConfig,
  readStoredPreset,
  resolveActiveTarget,
  serializeConfig,
  writeStoredConfig,
  writeStoredPreset,
  type CustomizationConfig,
  type PaletteTarget,
  type ImportResult,
} from '../lib/color-customizer'
import {
  applyDesignToElement,
  clearDesignFromElement,
  countPageDesigns,
  designFor,
  emptyStore,
  pageIdForPath,
  parseStore,
  readStoredStore,
  serializeStore,
  writeStoredStore,
  type PageDesign,
  type PageDesignStore,
  type PageId,
  type ThemeKey,
} from '../lib/page-design'

export interface ThemeContextValue {
  /* ---- appearance mode (existing) ---- */
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  setTheme: (next: ThemePreference) => void
  toggleTheme: () => void
  isDark: boolean
  isLight: boolean

  /* ---- element-level color customization ---- */
  /** The full per-palette customization config. */
  config: CustomizationConfig
  /** Which palette target is currently active (mode + OS resolved). */
  activeTarget: PaletteTarget
  /** The active preset id, if any. */
  preset: string | null
  /** Number of override entries across all palettes. */
  overrideCount: number
  /** Set one token color for a palette target (validates + persists + applies). */
  setColor: (target: PaletteTarget, tokenId: string, value: string) => boolean
  /** Remove one token override for a palette target. */
  resetColor: (target: PaletteTarget, tokenId: string) => void
  /** Remove every override in a category for a palette target. */
  resetCategory: (target: PaletteTarget, categoryId: string, tokenIds: string[]) => void
  /** Clear all overrides for one palette target. */
  resetTarget: (target: PaletteTarget) => void
  /** Clear overrides for every palette target (does not touch the mode). */
  resetAll: () => void
  /** Apply a coordinated preset to a palette target. */
  applyPreset: (presetId: string, target?: PaletteTarget) => void
  /** Import a config object (already parsed JSON); returns validation summary. */
  importConfig: (input: unknown) => ImportResult
  /** Serialize the current config for export. */
  exportConfig: () => string

  /* ---- per-page design (colors + radius + density, per theme) ---- */
  /** Full store: themeKey → pageId → design. */
  pageDesign: PageDesignStore
  /** The page id currently on screen (from the route). */
  activePage: PageId
  /** The theme key whose page design is currently applied (mode + OS resolved). */
  activeThemeKey: ThemeKey
  /** The design applied to the current page right now (for the editor). */
  activePageDesign: PageDesign
  /** Replace one page's design under one theme key. */
  setPageDesign: (themeKey: ThemeKey, pageId: PageId, design: PageDesign) => void
  /** Reset one page's design under one theme key to defaults. */
  resetPageDesign: (themeKey: ThemeKey, pageId: PageId) => void
  /** Reset every page design under one theme key. */
  resetThemePageDesigns: (themeKey: ThemeKey) => void
  /** Reset all page designs across every theme. */
  resetAllPageDesigns: () => void
  /** Import a page-design store; returns a summary. */
  importPageDesign: (input: unknown) => { ok: boolean; error?: string; count: number }
  /** Serialize the page-design store for export. */
  exportPageDesign: () => string
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/** How long the cross-fade transition class stays on <html>. */
const TRANSITION_MS = 320

export function ThemeProvider({
  children,
  initialPreference,
}: {
  children: ReactNode
  /** Optional override (tests / SSR hydration). Defaults to stored value. */
  initialPreference?: ThemePreference
}) {
  const [theme, setThemeState] = useState<ThemePreference>(() =>
    initialPreference ?? readStoredPreference(),
  )
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(initialPreference ?? readStoredPreference()),
  )

  const [config, setConfig] = useState<CustomizationConfig>(() => readStoredConfig())
  const [preset, setPreset] = useState<string | null>(() => readStoredPreset())
  const [pageDesignStore, setPageDesignStore] = useState<PageDesignStore>(() => readStoredStore())

  const transitionTimer = useRef<number | null>(null)

  /** The palette target whose overrides should currently be on screen. */
  const activeTarget = resolveActiveTarget(resolvedTheme)

  /** The page currently on screen (from the route). */
  const activePage: PageId =
    typeof window !== 'undefined' ? pageIdForPath(window.location.pathname) : 'home'
  /** The theme key whose page design applies right now. */
  const activeThemeKey: ThemeKey = theme
  /** The design for the active page under the active theme key. */
  const activePageDesign = designFor(pageDesignStore, activeThemeKey, activePage)

  /**
   * Apply a concrete theme, animating the swap only when it actually changes
   * (and only after mount, so the first paint is never transitioned).
   */
  const applyTheme = useCallback((next: ResolvedTheme, animate: boolean) => {
    const root = document.documentElement
    const previous = root.getAttribute('data-theme')
    if (previous === next && root.getAttribute('data-theme') !== null) {
      setResolvedTheme(next)
      return
    }

    if (animate) {
      root.setAttribute(TRANSITION_ATTRIBUTE, '')
      if (transitionTimer.current !== null) {
        window.clearTimeout(transitionTimer.current)
      }
      transitionTimer.current = window.setTimeout(() => {
        root.removeAttribute(TRANSITION_ATTRIBUTE)
        transitionTimer.current = null
      }, TRANSITION_MS)
    }

    applyPreference(next)
    setResolvedTheme(next)
  }, [])

  /**
   * Push the active target's overrides onto <html> as inline CSS vars. Called
   * whenever the active target changes or the config changes. Clears every
   * --tint-* var first so switching targets never leaks stale colors.
   */
  const applyActiveOverrides = useCallback((target: PaletteTarget, cfg: CustomizationConfig) => {
    clearOverridesFromDom()
    applyOverridesToDom(cfg[target])
  }, [])

  /* Apply overrides on mount and whenever target/config change. */
  useEffect(() => {
    applyActiveOverrides(activeTarget, config)
  }, [activeTarget, config, applyActiveOverrides])

  /**
   * Apply the active page's design (colors + radius + density) to the page's
   * <main data-page> scope. Runs on mount, on route change, and whenever the
   * active page's design changes — so editing the page you're on previews live.
   */
  const applyPageDesign = useCallback(
    (design: PageDesign) => {
      if (typeof document === 'undefined') return
      const el = document.querySelector<HTMLElement>('main[data-page]')
      if (!el) return
      clearDesignFromElement(el)
      applyDesignToElement(el, design)
    },
    [],
  )

  useEffect(() => {
    applyPageDesign(activePageDesign)
  }, [activePageDesign, activePage, applyPageDesign])

  /* Re-apply when navigating (the <main> element persists but its page scope
     changes; the effect above already keys on activePage, but the DOM <main>
     may remount, so also listen to popstate/pushState via route). */
  useEffect(() => {
    applyPageDesign(activePageDesign)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage])

  const setTheme = useCallback(
    (next: ThemePreference) => {
      setThemeState(next)
      writeStoredPreference(next)
      applyTheme(resolveTheme(next), true)
    },
    [applyTheme],
  )

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }, [resolvedTheme, setTheme])

  /* ---- customization mutators ---- */

  const commit = useCallback((next: CustomizationConfig, nextPreset?: string | null) => {
    setConfig(next)
    writeStoredConfig(next)
    if (nextPreset !== undefined) {
      setPreset(nextPreset)
      writeStoredPreset(nextPreset)
    }
  }, [])

  const setColor = useCallback(
    (target: PaletteTarget, tokenId: string, value: string): boolean => {
      const current = config[target][tokenId]
      if (current === value) return true
      const next: CustomizationConfig = {
        ...config,
        [target]: { ...config[target], [tokenId]: value },
      }
      commit(next, null)
      return true
    },
    [config, commit],
  )

  const resetColor = useCallback(
    (target: PaletteTarget, tokenId: string) => {
      const bucket = { ...config[target] }
      if (!(tokenId in bucket)) return
      delete bucket[tokenId]
      commit({ ...config, [target]: bucket }, null)
    },
    [config, commit],
  )

  const resetCategory = useCallback(
    (target: PaletteTarget, _categoryId: string, tokenIds: string[]) => {
      const bucket = { ...config[target] }
      let changed = false
      for (const id of tokenIds) {
        if (id in bucket) {
          delete bucket[id]
          changed = true
        }
      }
      if (changed) commit({ ...config, [target]: bucket }, null)
    },
    [config, commit],
  )

  const resetTarget = useCallback(
    (target: PaletteTarget) => {
      commit({ ...config, [target]: {} }, null)
    },
    [config, commit],
  )

  const resetAll = useCallback(() => {
    commit(emptyConfig(), null)
  }, [commit])

  const applyPreset = useCallback(
    (presetId: string, target?: PaletteTarget) => {
      const palette = target === 'light' ? 'light' : 'dark'
      const overrides = presetOverrides(presetId, palette)
      if (!overrides) return
      const dest = target ?? activeTarget
      const next: CustomizationConfig = { ...config, [dest]: { ...overrides } }
      commit(next, presetId)
    },
    [config, activeTarget, commit],
  )

  const importConfig = useCallback(
    (input: unknown): ImportResult => {
      const result = parseImportConfig(input)
      if (result.ok && result.config) {
        commit(result.config, null)
      }
      return result
    },
    [commit],
  )

  const exportConfig = useCallback(() => serializeConfig(config, preset), [config, preset])

  /* ---- per-page design mutators ---- */

  const commitPageDesign = useCallback((next: PageDesignStore) => {
    setPageDesignStore(next)
    writeStoredStore(next)
  }, [])

  const setPageDesign = useCallback(
    (themeKey: ThemeKey, pageId: PageId, design: PageDesign) => {
      setPageDesignStore((prev) => {
        const next: PageDesignStore = {
          ...prev,
          [themeKey]: { ...(prev[themeKey] ?? {}), [pageId]: design },
        }
        writeStoredStore(next)
        return next
      })
    },
    [],
  )

  const resetPageDesign = useCallback((themeKey: ThemeKey, pageId: PageId) => {
    setPageDesignStore((prev) => {
      const bucket = { ...(prev[themeKey] ?? {}) }
      if (!(pageId in bucket)) return prev
      delete bucket[pageId]
      const next: PageDesignStore = { ...prev, [themeKey]: bucket }
      writeStoredStore(next)
      return next
    })
  }, [])

  const resetThemePageDesigns = useCallback((themeKey: ThemeKey) => {
    setPageDesignStore((prev) => {
      const next: PageDesignStore = { ...prev, [themeKey]: {} }
      writeStoredStore(next)
      return next
    })
  }, [])

  const resetAllPageDesigns = useCallback(() => {
    commitPageDesign(emptyStore())
  }, [commitPageDesign])

  const importPageDesign = useCallback(
    (input: unknown): { ok: boolean; error?: string; count: number } => {
      let parsed: unknown = input
      // Accept an export payload ({ kind, pages }) or a raw store.
      if (typeof input === 'object' && input !== null) {
        const root = input as Record<string, unknown>
        if ('pages' in root) parsed = root.pages
      }
      const result = parseStore(parsed)
      if (!result.ok) return { ok: false, error: result.error, count: 0 }
      commitPageDesign(result.store)
      return { ok: true, count: countPageDesigns(result.store) }
    },
    [commitPageDesign],
  )

  const exportPageDesign = useCallback(
    () => serializeStore(pageDesignStore),
    [pageDesignStore],
  )

  /* Clear any lingering transition flag on unmount. */
  useEffect(() => {
    return () => {
      if (transitionTimer.current !== null) {
        window.clearTimeout(transitionTimer.current)
      }
      document.documentElement.removeAttribute(TRANSITION_ATTRIBUTE)
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      setTheme,
      toggleTheme,
      isDark: resolvedTheme === 'dark',
      isLight: resolvedTheme === 'light',
      config,
      activeTarget,
      preset,
      overrideCount: countOverrides(config),
      setColor,
      resetColor,
      resetCategory,
      resetTarget,
      resetAll,
      applyPreset,
      importConfig,
      exportConfig,
      pageDesign: pageDesignStore,
      activePage,
      activeThemeKey,
      activePageDesign,
      setPageDesign,
      resetPageDesign,
      resetThemePageDesigns,
      resetAllPageDesigns,
      importPageDesign,
      exportPageDesign,
    }),
    [
      theme, resolvedTheme, setTheme, toggleTheme,
      config, activeTarget, preset,
      setColor, resetColor, resetCategory, resetTarget, resetAll, applyPreset, importConfig, exportConfig,
      pageDesignStore, activePage, activeThemeKey, activePageDesign,
      setPageDesign, resetPageDesign, resetThemePageDesigns, resetAllPageDesigns, importPageDesign, exportPageDesign,
    ],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return ctx
}

/** Non-throwing variant for optional consumers (e.g. presentational leaves). */
export function useOptionalTheme(): ThemeContextValue | null {
  return useContext(ThemeContext)
}

export const THEME_DEFAULT = DEFAULT_THEME_PREFERENCE
export type { ThemePreference, ResolvedTheme }