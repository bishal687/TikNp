/**
 * TikNP element-level color customization engine.
 *
 * Responsibilities
 * ----------------
 *  - Define the shape of a customization config (per-palette overrides).
 *  - Validate colors strictly (no CSS injection / executable content).
 *  - Compute WCAG contrast ratios for accessibility warnings.
 *  - Provide coordinated presets.
 *  - Apply overrides to the DOM as inline CSS custom properties on <html>
 *    (one write per changed token; no React re-render required to recolor).
 *  - Import / export a config as JSON with validation.
 *
 * A "palette target" is one of:
 *   dark        → overrides applied while the fixed Dark palette is active
 *   light       → overrides applied while the fixed Light palette is active
 *   pink        → overrides applied while the fixed Pink palette is active
 */

import {
  TOKEN_BY_ID,
  TOKEN_IDS,
  cssVarForToken,
  type PaletteKey,
  type PaletteTarget,
} from './color-tokens.ts'
import type { ResolvedTheme } from './theme.ts'

export type { PaletteTarget } from './color-tokens.ts'

/** token-id → color value overrides, scoped to one palette target. */
export type ColorOverrides = Record<string, string>

/** Full persisted customization: independent per palette target. */
export type CustomizationConfig = Record<PaletteTarget, ColorOverrides>

export const PALETTE_TARGETS: PaletteTarget[] = [
  'dark',
  'light',
  'pink',
]

export const CUSTOMIZATION_STORAGE_KEY = 'tiknp_theme_customization'
export const PRESET_STORAGE_KEY = 'tiknp_theme_preset'

export function emptyConfig(): CustomizationConfig {
  return { dark: {}, light: {}, pink: {} }
}

/* ------------------------------------------------------------------ */
/* Color parsing + validation                                         */
/* ------------------------------------------------------------------ */

/** Hex (#rgb, #rgba, #rrggbb, #rrggbbaa), rgb()/rgba(), hsl()/hsla(), or a
 *  small allowlist of CSS keywords. Anything else is rejected. */
const KEYWORDS = new Set([
  'transparent', 'white', 'black', 'red', 'green', 'blue', 'inherit', 'currentcolor',
])

const HEX_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/
const RGB_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(?:,\s*(?:\d{1,3}|\d*\.\d+)\s*)?\)$/
const RGB_SLASH_RE = /^rgba?\(\s*\d{1,3}\s+\d{1,3}\s+\d{1,3}\s*(?:\/\s*(?:\d{1,3}|\d*\.\d+|\d+%)\s*)?\)$/
const HSL_RE = /^hsla?\(\s*-?\d{1,3}(?:\.\d+)?\s*,\s*\d{1,3}%\s*,\s*\d{1,3}%\s*(?:,\s*(?:\d{1,3}|\d*\.\d+)\s*)?\)$/

/** Reject anything that could break out of a CSS value or inject content. */
const FORBIDDEN = /[;{}<>\\]|url\(|expression\(|@import|var\(--|!important/i

export interface ValidationResult {
  ok: boolean
  reason?: string
}

/**
 * Validate a single color value. Strict by design: only hex, rgb(a), hsl(a)
 * and a keyword allowlist pass. Blocks `;`, `{}`, `<>`, `\`, `url()`,
 * `expression()`, `@import` and `!important` so imported JSON can never inject
 * CSS or executable content.
 */
export function validateColor(input: unknown): ValidationResult {
  if (typeof input !== 'string') return { ok: false, reason: 'Not a string' }
  const value = input.trim()
  if (value.length === 0) return { ok: false, reason: 'Empty' }
  if (value.length > 64) return { ok: false, reason: 'Too long' }
  if (FORBIDDEN.test(value)) return { ok: false, reason: 'Disallowed characters' }
  if (KEYWORDS.has(value.toLowerCase())) return { ok: true }
  if (HEX_RE.test(value)) return { ok: true }
  if (RGB_RE.test(value) || RGB_SLASH_RE.test(value)) return { ok: true }
  if (HSL_RE.test(value)) return { ok: true }
  return { ok: false, reason: 'Unrecognized color format' }
}

/** Normalize a color for storage: lowercase hex, trimmed otherwise. */
export function normalizeColor(input: string): string {
  const value = input.trim()
  return HEX_RE.test(value) ? value.toLowerCase() : value
}

/* ------------------------------------------------------------------ */
/* Color math (contrast)                                              */
/* ------------------------------------------------------------------ */

export interface Rgb { r: number; g: number; b: number; a: number }

/** Parse a validated color string to RGBA. Returns null if unparseable. */
export function parseColor(input: string): Rgb | null {
  const value = input.trim().toLowerCase()
  if (value === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
  const named: Record<string, [number, number, number]> = {
    white: [255, 255, 255], black: [0, 0, 0], red: [255, 0, 0],
    green: [0, 128, 0], blue: [0, 0, 255],
  }
  if (named[value]) {
    const [r, g, b] = named[value]
    return { r, g, b, a: 1 }
  }
  if (HEX_RE.test(value)) {
    let hex = value.slice(1)
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.split('').map((c) => c + c).join('')
    }
    const r = parseInt(hex.slice(0, 2), 16)
    const g = parseInt(hex.slice(2, 4), 16)
    const b = parseInt(hex.slice(4, 6), 16)
    const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1
    return { r, g, b, a }
  }
  const rgbMatch = value.match(/^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*(\d*\.?\d+|\d{1,3})\s*)?\)$/)
  if (rgbMatch) {
    const a = rgbMatch[4] !== undefined
      ? (rgbMatch[4].includes('.') ? parseFloat(rgbMatch[4]) : parseInt(rgbMatch[4], 10) / 255)
      : 1
    return { r: +rgbMatch[1], g: +rgbMatch[2], b: +rgbMatch[3], a }
  }
  return null
}

function channelLuminance(c: number): number {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

/** Relative luminance per WCAG 2.1. */
export function relativeLuminance({ r, g, b }: Rgb): number {
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

/** WCAG contrast ratio between two colors (1..21). */
export function contrastRatio(a: string, b: string): number | null {
  const ca = parseColor(a)
  const cb = parseColor(b)
  if (!ca || !cb) return null
  const la = relativeLuminance(ca)
  const lb = relativeLuminance(cb)
  const lighter = Math.max(la, lb)
  const darker = Math.min(la, lb)
  return (lighter + 0.05) / (darker + 0.05)
}

export type ContrastLevel = 'fail' | 'large' | 'aa'

/** Classify a contrast ratio against WCAG thresholds. */
export function classifyContrast(ratio: number | null): ContrastLevel {
  if (ratio === null) return 'fail'
  if (ratio >= 4.5) return 'aa'
  if (ratio >= 3) return 'large'
  return 'fail'
}

export interface ContrastWarning {
  tokenId: string
  label: string
  foreground: string
  background: string
  ratio: number
  level: ContrastLevel
  /** Suggested accessible foreground that clears 4.5:1 against the background. */
  suggestion: string
}

/**
 * Suggest a black or white foreground that clears AA (4.5:1) against `bg`.
 * Returns the better of #000 / #fff, or the original if neither passes (only
 * possible for mid-luminance backgrounds where black/white both land ~4.5).
 */
export function suggestAccessibleForeground(bg: string): string {
  const onBlack = contrastRatio('#000000', bg)
  const onWhite = contrastRatio('#ffffff', bg)
  if (onBlack !== null && onBlack >= 4.5 && (onWhite === null || onBlack >= onWhite)) return '#000000'
  if (onWhite !== null && onWhite >= 4.5) return '#ffffff'
  return (onBlack ?? 0) >= (onWhite ?? 0) ? '#000000' : '#ffffff'
}

/* ------------------------------------------------------------------ */
/* Accessibility checks across a whole config                         */
/* ------------------------------------------------------------------ */

/** Foreground/background token pairs worth contrast-checking when customized. */
const CONTRAST_PAIRS: Array<[string, string, string]> = [
  ['button.primary.text', 'button.primary.bg', 'Primary button'],
  ['button.secondary.text', 'button.secondary.bg', 'Secondary button'],
  ['social.follow.text', 'social.follow.bg', 'Follow button'],
  ['social.follow.followingText', 'social.follow.followingBg', 'Following button'],
  ['input.text', 'input.bg', 'Input text'],
  ['text.primary', 'surface.card', 'Body text on card'],
]

/**
 * Compute contrast warnings for a single palette target's overrides, resolving
 * `var(--ds-*)` references to their default palette values when a token is not
 * overridden (so checks work before/without a live DOM).
 */
export function computeContrastWarnings(
  overrides: ColorOverrides,
  palette: PaletteKey,
  resolveVar: (cssVar: string, palette: PaletteKey) => string | null,
): ContrastWarning[] {
  const warnings: ContrastWarning[] = []
  const resolve = (tokenId: string): string | null => {
    if (overrides[tokenId] && validateColor(overrides[tokenId]).ok) return overrides[tokenId]
    const def = TOKEN_BY_ID[tokenId]
    if (!def) return null
    // Default may itself be a var() reference; resolve through the catalog.
    const raw = palette === 'dark' ? def.dark : def.light
    if (raw.startsWith('var(')) return resolveVar(raw, palette)
    return raw
  }
  for (const [fgId, bgId, label] of CONTRAST_PAIRS) {
    const fg = resolve(fgId)
    const bg = resolve(bgId)
    if (!fg || !bg) continue
    const ratio = contrastRatio(fg, bg)
    if (ratio === null) continue
    if (classifyContrast(ratio) === 'fail') {
      warnings.push({
        tokenId: fgId,
        label,
        foreground: fg,
        background: bg,
        ratio: Math.round(ratio * 100) / 100,
        level: 'fail',
        suggestion: suggestAccessibleForeground(bg),
      })
    }
  }
  return warnings
}

/* ------------------------------------------------------------------ */
/* Palette resolution                                                 */
/* ------------------------------------------------------------------ */

/**
 * Which palette target's overrides should currently be applied, given the
 * resolved theme.
 */
export function resolveActiveTarget(resolved: ResolvedTheme): PaletteTarget {
  if (resolved === 'pink') return 'pink'
  return resolved === 'light' ? 'light' : 'dark'
}

/** The base palette (for default token values) for a resolved theme. */
export function basePaletteFor(resolved: ResolvedTheme): ResolvedTheme {
  return resolved
}

/* ------------------------------------------------------------------ */
/* DOM application                                                  */
/* ------------------------------------------------------------------ */

/**
 * Apply the full set of overrides for one palette target as inline CSS
 * variables on <html>. Only tokens present in `overrides` are written; callers
 * should pass the merged view (defaults + overrides) OR just the overrides.
 *
 * To avoid stale vars when an override is removed, pass `clear` = the set of
 * all token css-vars so removed tokens are reset to their default first.
 */
export function applyOverridesToDom(overrides: ColorOverrides): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const [tokenId, value] of Object.entries(overrides)) {
    const cssVar = cssVarForToken(tokenId)
    if (!cssVar) continue
    if (!validateColor(value).ok) continue
    root.style.setProperty(cssVar, normalizeColor(value))
  }
}

/** Remove every `--tint-*` inline override from <html>. */
export function clearOverridesFromDom(): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  for (const id of TOKEN_IDS) {
    const cssVar = cssVarForToken(id)
    if (cssVar) root.style.removeProperty(cssVar)
  }
}

/* ------------------------------------------------------------------ */
/* Presets                                                            */
/* ------------------------------------------------------------------ */

export interface ThemePreset {
  id: string
  label: string
  description: string
  /** Swatch colors for the preset card preview. */
  swatches: [string, string, string]
  /** Token-id → value overrides applied on top of the active palette defaults.
   *  Values are concrete colors (same in dark/light unless specified). */
  accent: { primary: string; hover: string; secondary: string }
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'tiknp',
    label: 'TikNP Signature Pink',
    description: 'The default TikNP pink accent.',
    swatches: ['#F23868', '#FF6B91', '#E02B58'],
    accent: { primary: '#F23868', hover: '#E02B58', secondary: '#FF6B91' },
  },
  {
    id: 'ocean',
    label: 'Ocean Blue',
    description: 'Cool blue accent with a teal highlight.',
    swatches: ['#2563EB', '#38BDF8', '#1D4ED8'],
    accent: { primary: '#2563EB', hover: '#1D4ED8', secondary: '#38BDF8' },
  },
  {
    id: 'emerald',
    label: 'Emerald',
    description: 'Fresh green accent.',
    swatches: ['#10B981', '#34D399', '#059669'],
    accent: { primary: '#10B981', hover: '#059669', secondary: '#34D399' },
  },
  {
    id: 'violet',
    label: 'Violet',
    description: 'Deep violet with a soft lilac highlight.',
    swatches: ['#7C3AED', '#A78BFA', '#6D28D9'],
    accent: { primary: '#7C3AED', hover: '#6D28D9', secondary: '#A78BFA' },
  },
  {
    id: 'sunset',
    label: 'Sunset',
    description: 'Warm orange-to-pink accent.',
    swatches: ['#F97316', '#FB7185', '#EA580C'],
    accent: { primary: '#F97316', hover: '#EA580C', secondary: '#FB7185' },
  },
  {
    id: 'mono',
    label: 'Monochrome',
    description: 'Neutral grayscale accent.',
    swatches: ['#52525B', '#A1A1AA', '#3F3F46'],
    accent: { primary: '#52525B', hover: '#3F3F46', secondary: '#A1A1AA' },
  },
]

/** Expand a preset into concrete token overrides for a palette target. */
export function presetOverrides(presetId: string, _palette: PaletteKey): ColorOverrides | null {
  const preset = THEME_PRESETS.find((p) => p.id === presetId)
  if (!preset) return null
  return {
    'brand.primary': preset.accent.primary,
    'brand.hover': preset.accent.hover,
    'brand.secondary': preset.accent.secondary,
    'button.primary.bg': preset.accent.primary,
    'button.primary.hover': preset.accent.hover,
    'button.primary.active': preset.accent.hover,
    'button.focus': preset.accent.primary,
    'social.like.hover': preset.accent.primary,
    'social.like.active': preset.accent.primary,
    'social.comment.hover': preset.accent.primary,
    'social.share.hover': preset.accent.primary,
    'social.save.hover': preset.accent.primary,
    'social.follow.bg': preset.accent.primary,
    'social.follow.hover': preset.accent.hover,
    'social.follow.border': preset.accent.primary,
    'nav.active.icon': preset.accent.primary,
    'nav.active.text': preset.accent.primary,
    'nav.indicator': preset.accent.primary,
    'nav.badge': preset.accent.primary,
    'input.focusBorder': preset.accent.primary,
    'text.link': preset.accent.primary,
    'badge.live': preset.accent.primary,
    'badge.notification': preset.accent.primary,
    'media.fill': preset.accent.primary,
    'media.active': preset.accent.primary,
  }
}

/* ------------------------------------------------------------------ */
/* Import / export                                                    */
/* ------------------------------------------------------------------ */

export interface ExportPayload {
  version: 1
  app: 'tiknp'
  kind: 'theme-customization'
  exportedAt: string
  preset?: string | null
  config: CustomizationConfig
}

export interface ImportResult {
  ok: boolean
  config?: CustomizationConfig
  error?: string
  /** Number of override entries accepted. */
  accepted: number
  /** Number of entries rejected (unknown token or invalid color). */
  rejected: number
}

/**
 * Validate + sanitize an imported config. Rejects unknown token ids and any
 * value that fails validateColor, so imported JSON can never inject CSS or
 * executable content. Partial configs are accepted; invalid entries are
 * dropped (and counted) rather than failing the whole import.
 */
export function parseImportConfig(input: unknown): ImportResult {
  const result: ImportResult = { ok: false, accepted: 0, rejected: 0 }
  if (typeof input !== 'object' || input === null) {
    return { ...result, error: 'Config must be an object' }
  }

  // Accept either a raw config (Record<target, overrides>) or an ExportPayload.
  const root = input as Record<string, unknown>
  let configRaw: unknown = root
  if ('config' in root && typeof root.config === 'object' && root.config !== null) {
    if (root.kind !== undefined && root.kind !== 'theme-customization') {
      return { ...result, error: 'Unrecognized export kind' }
    }
    configRaw = root.config
  }

  if (typeof configRaw !== 'object' || configRaw === null) {
    return { ...result, error: 'Config body must be an object' }
  }

  const config = emptyConfig()
  for (const target of PALETTE_TARGETS) {
    const bucket = (configRaw as Record<string, unknown>)[target]
    if (bucket === undefined || bucket === null) continue
    if (typeof bucket !== 'object') {
      return { ...result, error: `Palette "${target}" must be an object` }
    }
    for (const [tokenId, value] of Object.entries(bucket as Record<string, unknown>)) {
      if (!TOKEN_BY_ID[tokenId]) {
        result.rejected += 1
        continue
      }
      const check = validateColor(value)
      if (!check.ok) {
        result.rejected += 1
        continue
      }
      config[target][tokenId] = normalizeColor(value as string)
      result.accepted += 1
    }
  }

  result.ok = true
  result.config = config
  return result
}

/** Serialize a config to a pretty JSON string for download. */
export function serializeConfig(config: CustomizationConfig, preset?: string | null): string {
  const payload: ExportPayload = {
    version: 1,
    app: 'tiknp',
    kind: 'theme-customization',
    exportedAt: new Date().toISOString(),
    preset: preset ?? null,
    config,
  }
  return JSON.stringify(payload, null, 2)
}

/* ------------------------------------------------------------------ */
/* Persistence                                                        */
/* ------------------------------------------------------------------ */

export function readStoredConfig(): CustomizationConfig {
  if (typeof window === 'undefined') return emptyConfig()
  try {
    const raw = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY)
    if (!raw) return emptyConfig()
    const parsed = parseImportConfig(JSON.parse(raw))
    return parsed.ok && parsed.config ? parsed.config : emptyConfig()
  } catch {
    return emptyConfig()
  }
}

export function writeStoredConfig(config: CustomizationConfig): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CUSTOMIZATION_STORAGE_KEY, JSON.stringify(config))
  } catch {
    /* quota / private mode — non-fatal */
  }
}

export function readStoredPreset(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(PRESET_STORAGE_KEY)
  } catch {
    return null
  }
}

export function writeStoredPreset(presetId: string | null): void {
  if (typeof window === 'undefined') return
  try {
    if (presetId === null) window.localStorage.removeItem(PRESET_STORAGE_KEY)
    else window.localStorage.setItem(PRESET_STORAGE_KEY, presetId)
  } catch {
    /* ignore */
  }
}

/** Count of override entries across all palettes (for the settings badge). */
export function countOverrides(config: CustomizationConfig): number {
  return PALETTE_TARGETS.reduce((sum, t) => sum + Object.keys(config[t]).length, 0)
}