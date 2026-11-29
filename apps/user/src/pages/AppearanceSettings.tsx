import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  Copy,
  Download,
  Heart,
  LayoutTemplate,
  Monitor,
  Moon,
  MousePointerClick,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react'
import { Button, Dialog } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { useTheme } from '../contexts/ThemeContext'
import {
  TOKEN_CATEGORIES,
  defaultForToken,
  type ColorTokenDef,
  type PaletteKey,
  type PaletteTarget,
  type TokenCategoryId,
} from '../lib/color-tokens'
import {
  PALETTE_TARGETS,
  THEME_PRESETS,
  computeContrastWarnings,
  normalizeColor,
  parseColor,
  validateColor,
  type ContrastWarning,
} from '../lib/color-customizer'
import type { ThemeKey } from '../lib/page-design'

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] motion-reduce:transform-none motion-reduce:transition-none'

const CATEGORY_ICONS: Record<string, ReactNode> = {
  Palette: <Palette size={18} />,
  MousePointerClick: <MousePointerClick size={18} />,
  Heart: <Heart size={18} />,
  Menu: <LayoutTemplate size={18} />,
  Layers: <LayoutTemplate size={18} />,
  Type: <Monitor size={18} />,
  ALargeSmall: <Monitor size={18} />,
  BadgeCheck: <Check size={18} />,
  Play: <Sparkles size={18} />,
  Sliders: <LayoutTemplate size={18} />,
}

const THEME_META: Record<ThemeKey, { label: string; subtitle: string; description: string; icon: ReactNode }> = {
  dark: {
    label: 'Dark',
    subtitle: 'Clean dark appearance',
    description: 'A low-glare charcoal interface with crisp contrast and the signature rose accent.',
    icon: <Moon size={16} />,
  },
  light: {
    label: 'Light',
    subtitle: 'Pure white appearance',
    description: 'A bright neutral canvas with subtle surfaces and accessible dusty-rose accents.',
    icon: <Sun size={16} />,
  },
  pink: {
    label: 'Golden Rose',
    subtitle: 'Warm golden appearance',
    description: 'Warm cream surfaces, rose-brown text, and a golden-rose accent palette.',
    icon: <Heart size={16} />,
  },
}

const PREVIEW_TOKENS: Record<ThemeKey, Record<string, string>> = {
  dark: {
    '--ds-bg': '#0A0714',
    '--ds-surface-elevated': 'rgba(255, 255, 255, 0.08)',
    '--ds-accent': '#F23868',
    '--ds-text-primary': '#F5F5F5',
    '--ds-text-secondary': '#A8A8A8',
    '--ds-text-muted': '#737373',
    '--ds-border': '#2A1F33',
    '--ds-card': 'rgba(255, 255, 255, 0.05)',
    '--ds-glass': 'rgba(255, 255, 255, 0.06)',
  },
  light: {
    '--ds-bg': '#FFF7F9',
    '--ds-surface-elevated': 'rgba(255, 255, 255, 0.92)',
    '--ds-accent': '#E86A92',
    '--ds-text-primary': '#24161D',
    '--ds-text-secondary': '#6E5661',
    '--ds-text-muted': '#9E8590',
    '--ds-border': '#F5D5DE',
    '--ds-card': 'rgba(255, 255, 255, 0.90)',
    '--ds-glass': 'rgba(255, 255, 255, 0.88)',
  },
  pink: {
    '--ds-bg': '#FDF8F1',
    '--ds-surface-elevated': 'rgba(255, 251, 245, 0.90)',
    '--ds-accent': '#C08A5E',
    '--ds-text-primary': '#4A2E23',
    '--ds-text-secondary': '#6E4C3E',
    '--ds-text-muted': '#947162',
    '--ds-border': '#E8D4C0',
    '--ds-card': 'rgba(255, 251, 245, 0.82)',
    '--ds-glass': 'rgba(255, 251, 245, 0.82)',
  },
}

const PALETTE_VALUES: Record<PaletteKey, Record<string, string>> = {
  dark: {
    ...PREVIEW_TOKENS.dark,
    '--ds-accent-hover': '#FF5C9E',
    '--ds-accent-secondary': '#FF8FAB',
    '--ds-accent-2': '#25F4EE',
    '--ds-accent-muted': 'rgba(242, 56, 104, 0.22)',
    '--ds-surface': 'rgba(255, 255, 255, 0.06)',
    '--ds-bg-sidebar': '#0A0714',
  },
  light: {
    ...PREVIEW_TOKENS.light,
    '--ds-accent-hover': '#D45079',
    '--ds-accent-secondary': '#F1BDCB',
    '--ds-accent-2': '#E895B3',
    '--ds-accent-muted': 'rgba(232, 106, 146, 0.16)',
    '--ds-surface': 'rgba(255, 255, 255, 0.90)',
    '--ds-bg-sidebar': '#FFF7F9',
  },
  pink: {
    ...PREVIEW_TOKENS.pink,
    '--ds-accent-hover': '#A66E4E',
    '--ds-accent-secondary': '#E8B98C',
    '--ds-accent-2': '#D4A97A',
    '--ds-accent-muted': 'rgba(192, 138, 94, 0.22)',
    '--ds-surface': 'rgba(255, 251, 245, 0.78)',
    '--ds-bg-sidebar': '#FDF8F1',
  },
}

const TARGET_LABELS: Record<PaletteTarget, string> = {
  dark: 'Dark',
  light: 'Light',
  pink: 'Golden Rose',
}

function paletteForTarget(target: PaletteTarget): PaletteKey {
  return target
}

function resolveVarValue(raw: string, palette: PaletteKey): string | null {
  const match = raw.trim().match(/^var\((--[a-z0-9-]+)\)$/i)
  if (!match) return raw
  return PALETTE_VALUES[palette][match[1]] ?? null
}

function effectiveColor(token: ColorTokenDef, target: PaletteTarget, config: Record<PaletteTarget, Record<string, string>>): string {
  const override = config[target][token.id]
  if (override !== undefined) return override
  const palette = paletteForTarget(target)
  const fallback = defaultForToken(token.id, palette)
  return (fallback && resolveVarValue(fallback, palette)) || fallback || '#000000'
}

function toHexInput(color: string): string {
  const rgb = parseColor(color)
  if (!rgb || rgb.a === 0) return '#000000'
  const channel = (value: number) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')
  return `#${channel(rgb.r)}${channel(rgb.g)}${channel(rgb.b)}`
}

function ThemePreview({ themeKey, compact = false }: { themeKey: ThemeKey; compact?: boolean }) {
  const tokens = PREVIEW_TOKENS[themeKey]
  return (
    <div
      className={clsx('overflow-hidden rounded-[var(--ds-radius-xl)] border', compact ? 'h-32' : 'min-h-64')}
      style={{ backgroundColor: tokens['--ds-bg'], borderColor: tokens['--ds-border'], color: tokens['--ds-text-primary'] }}
    >
      <div className="flex items-center justify-between border-b px-3 py-2" style={{ borderColor: tokens['--ds-border'] }}>
        <span className="text-xs font-bold">TikNP</span>
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((item) => <span key={item} className="h-1.5 w-5 rounded-full" style={{ backgroundColor: tokens['--ds-text-muted'], opacity: 0.45 }} />)}
        </div>
      </div>
      <div className={clsx('grid gap-3 p-3', compact ? 'grid-cols-[1fr_0.8fr]' : 'sm:grid-cols-[1.2fr_0.8fr]')}>
        <div className="relative flex items-end overflow-hidden rounded-[var(--ds-radius-lg)] p-3" style={{ background: `linear-gradient(145deg, ${tokens['--ds-accent']}, ${tokens['--ds-card']})`, minHeight: compact ? 76 : 150 }}>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-white/80">Featured LIVE</p>
            <p className="mt-1 text-sm font-bold text-white">Create your moment</p>
          </div>
          <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/90 text-xs" style={{ color: tokens['--ds-accent'] }} aria-hidden="true">▶</span>
        </div>
        <div className="space-y-2">
          <div className="rounded-[var(--ds-radius-lg)] border p-2.5" style={{ backgroundColor: tokens['--ds-surface-elevated'], borderColor: tokens['--ds-border'] }}>
            <div className="mb-2 h-6 w-6 rounded-full" style={{ backgroundColor: tokens['--ds-accent'] }} />
            <div className="h-2 w-3/4 rounded-full" style={{ backgroundColor: tokens['--ds-text-primary'], opacity: 0.8 }} />
            <div className="mt-1.5 h-1.5 w-1/2 rounded-full" style={{ backgroundColor: tokens['--ds-text-muted'] }} />
          </div>
          <div className="rounded-[var(--ds-radius-lg)] p-2.5" style={{ backgroundColor: tokens['--ds-accent'], color: '#FFFFFF' }}>
            <p className="text-[10px] font-semibold">Discover creators</p>
            <p className="mt-0.5 text-[9px] text-white/80">Find your community</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function TokenRow({
  token,
  value,
  isOverride,
  onCommit,
  onReset,
}: {
  token: ColorTokenDef
  value: string
  isOverride: boolean
  onCommit: (value: string) => void
  onReset: () => void
}) {
  const [draft, setDraft] = useState(value)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDraft(value)
    setError(null)
  }, [value])

  const commit = () => {
    const next = draft.trim()
    const result = validateColor(next)
    if (!result.ok) {
      setError(result.reason ?? 'Invalid color')
      return
    }
    setError(null)
    onCommit(normalizeColor(next))
  }

  return (
    <div className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="tn-body-sm font-medium text-[var(--ds-text-primary)]">{token.label}</span>
          {isOverride && <span className="tn-body-xs rounded-full bg-[var(--ds-accent-muted)] px-1.5 py-0.5 text-[var(--ds-accent)]">Custom</span>}
        </div>
        {token.description && <p className="tn-body-xs mt-0.5 text-[var(--ds-text-muted)]">{token.description}</p>}
        <code className="tn-body-xs mt-0.5 block text-[var(--ds-text-muted)]">{token.cssVar}</code>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        <label className="relative h-9 w-9 flex-shrink-0 cursor-pointer overflow-hidden rounded-[var(--ds-radius-md)] border border-[var(--ds-border)]" style={{ backgroundColor: toHexInput(value) }} title={value}>
          <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={toHexInput(value)} aria-label={`${token.label} color picker`} onChange={(event) => { setError(null); onCommit(event.target.value) }} />
        </label>
        <input
          type="text"
          value={draft}
          spellCheck={false}
          aria-label={`${token.label} value`}
          aria-invalid={error ? true : undefined}
          onChange={(event) => { setDraft(event.target.value); if (error) setError(null) }}
          onBlur={commit}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); commit() } }}
          className={clsx('tn-body-xs w-28 rounded-[var(--ds-radius-md)] border bg-[var(--ds-gradient-input)] px-2 py-1.5 font-mono text-[var(--ds-text-primary)] outline-none transition-colors focus:border-[var(--ds-border-accent)]', error ? 'border-[var(--ds-error)]' : 'border-[var(--ds-border)]')}
        />
        <button type="button" onClick={onReset} disabled={!isOverride} aria-label={`Reset ${token.label}`} title={isOverride ? 'Reset to default' : 'Already default'} className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] disabled:cursor-not-allowed disabled:opacity-40">
          <RotateCcw size={15} />
        </button>
      </div>
      {error && <p className="tn-body-xs text-[var(--ds-error)] sm:hidden" role="alert">{error}</p>}
    </div>
  )
}

export default function AppearanceSettings() {
  const { theme, setTheme, resolvedTheme, config, activeTarget, preset, overrideCount, setColor, resetColor, resetCategory, resetTarget, resetAll, applyPreset, importConfig, exportConfig } = useTheme()
  const [selectedTarget, setSelectedTarget] = useState<PaletteTarget>(activeTarget)
  const [selectedCategory, setSelectedCategory] = useState<TokenCategoryId>('brand')
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [importText, setImportText] = useState('')
  const [copied, setCopied] = useState(false)
  const [resetDialog, setResetDialog] = useState<null | 'target' | 'all'>(null)

  useEffect(() => { setSelectedTarget(activeTarget) }, [activeTarget])

  const category = useMemo(() => TOKEN_CATEGORIES.find(c => c.id === selectedCategory) ?? TOKEN_CATEGORIES[0], [selectedCategory])
  const palette = paletteForTarget(selectedTarget)
  const targetOverrides = config[selectedTarget]
  const targetOverrideCount = Object.keys(targetOverrides).length
  const isEditingActive = selectedTarget === activeTarget
  const warnings = useMemo<ContrastWarning[]>(() => computeContrastWarnings(config[selectedTarget], palette, (raw, paletteKey) => resolveVarValue(raw, paletteKey)), [config, selectedTarget, palette, resolvedTheme])
  const exportText = useMemo(() => exportConfig(), [exportConfig, config, preset])

  const handleCopy = async () => {
    try { await navigator.clipboard?.writeText(exportText); setCopied(true); window.setTimeout(() => setCopied(false), 1500) }
    catch { setStatus({ tone: 'error', text: 'Could not copy to clipboard.' }) }
  }
  const handleDownload = () => {
    const blob = new Blob([exportText], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = 'tiknp-appearance.json'
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url)
  }
  const handleImport = () => {
    const trimmed = importText.trim()
    if (!trimmed) { setStatus({ tone: 'error', text: 'Paste a config JSON to import.' }); return }
    let parsed: unknown
    try { parsed = JSON.parse(trimmed) } catch { setStatus({ tone: 'error', text: 'Invalid JSON — check the syntax.' }); return }
    const result = importConfig(parsed)
    if (!result.ok) { setStatus({ tone: 'error', text: result.error ?? 'Import failed.' }); return }
    const skipped = result.rejected > 0 ? ` (${result.rejected} invalid entries skipped)` : ''
    setStatus({ tone: 'ok', text: `Imported ${result.accepted} color${result.accepted === 1 ? '' : 's'}${skipped}.` })
    setImportText('')
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[min(72rem,120vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_10%,transparent),transparent_70%)] blur-2xl" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-6xl px-3 sm:px-4 md:px-6 py-4 md:py-6">
        <Link to="/settings" className="tn-body-sm mb-4 inline-flex items-center gap-1.5 text-[var(--ds-text-secondary)] transition-colors hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] rounded-[var(--ds-radius-sm)]">
          <ChevronLeft size={16} /> Settings
        </Link>

        <PageHero
          variant="spark"
          compact
          eyebrow="Appearance studio"
          title="Appearance"
          subtitle="Personalize how TikNP looks and feels. Theme changes apply instantly across the app and persist through the existing theme system."
          actions={
            <>
              <span className="tn-caption px-3 py-1.5 rounded-full border border-white/15 bg-white/5 text-white/75 font-medium capitalize">{THEME_META[theme].label}</span>
              <span className="tn-caption px-3 py-1.5 rounded-full border border-white/15 bg-white/5 text-white/75 font-medium">{overrideCount} custom color{overrideCount === 1 ? '' : 's'}</span>
              <Button variant="secondary" className="h-9 px-3 text-xs" onClick={() => setResetDialog('all')} disabled={overrideCount === 0}><RotateCcw size={14} /> Reset all</Button>
            </>
          }
        />

        <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6 mb-5', panel3d)}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)] flex items-center gap-2"><Monitor size={18} className="text-[var(--ds-accent)]" /> Theme selection</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Choose a theme. Previews use actual TikNP theme tokens and update the live app immediately.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-3">
            {(Object.keys(THEME_META) as ThemeKey[]).map(key => {
              const meta = THEME_META[key]
              const selected = theme === key
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${meta.label} theme`}
                  onClick={() => setTheme(key)}
                  className={clsx(
                    'group text-left rounded-[var(--ds-radius-2xl)] border p-3 sm:p-4 transition-all duration-[var(--ds-motion-base)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                    selected
                      ? 'border-[var(--ds-border-accent)] bg-[color-mix(in_srgb,var(--ds-accent-muted)_55%,var(--ds-surface-elevated))] shadow-[var(--ds-elevation-3),0_0_0_1px_color-mix(in_srgb,var(--ds-accent)_22%,transparent),var(--ds-highlight-medium)] -translate-y-[1px]'
                      : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/45 hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-elevated)]/70 hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] hover:-translate-y-[1px]',
                    'motion-reduce:transform-none'
                  )}
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[var(--ds-text-primary)] font-semibold tn-body-sm">{meta.icon}{meta.label}</div>
                      <p className="tn-caption text-[var(--ds-text-muted)] mt-0.5 capitalize">{meta.subtitle}</p>
                    </div>
                    <span className={clsx('grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-all', selected ? 'bg-[var(--ds-accent)] border-[var(--ds-accent)] text-[var(--ds-text-inverse)] shadow-[var(--ds-elevation-1)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface)] text-transparent')}>
                      <Check size={13} />
                    </span>
                  </div>
                  <ThemePreview themeKey={key} compact />
                  <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-3 leading-relaxed">{meta.description}</p>
                  <div className="mt-3 flex items-center gap-1.5">
                    {[PREVIEW_TOKENS[key]['--ds-bg'], PREVIEW_TOKENS[key]['--ds-surface-elevated'], PREVIEW_TOKENS[key]['--ds-accent'], PREVIEW_TOKENS[key]['--ds-text-primary']].map((swatch, i) => (
                      <span key={i} className="h-5 w-5 rounded-full border border-[var(--ds-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]" style={{ background: swatch }} />
                    ))}
                    {selected && <span className="ml-auto tn-caption font-medium text-[var(--ds-accent)]">Active</span>}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-5 mb-5">
          <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6', panel3d)}>
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Live preview</h2>
                <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Representative TikNP interface using the currently selected theme tokens.</p>
              </div>
              <span className="tn-caption px-2.5 py-1 rounded-full bg-[var(--ds-success-muted)] text-[var(--ds-success)] border border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)]">Live</span>
            </div>
            <ThemePreview themeKey={theme} />
          </section>

          <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6 space-y-4', panel3d, panelHover)}>
            <div>
              <h2 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)] flex items-center gap-2"><LayoutTemplate size={17} className="text-[var(--ds-accent)]" /> Appearance preferences</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Supported appearance controls available in the current app.</p>
            </div>
            <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 p-4">
              <p className="tn-body-sm font-medium text-[var(--ds-text-primary)]">Theme mode</p>
              <p className="tn-caption text-[var(--ds-text-muted)] mt-1 mb-3">Managed by the existing theme provider and persisted locally.</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(THEME_META) as ThemeKey[]).map(key => (
                  <button key={key} type="button" onClick={() => setTheme(key)} className={clsx('px-3 py-2 rounded-full tn-caption font-medium border transition-all', theme === key ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_25%,transparent)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)] hover:text-[var(--ds-text-primary)]')}>{THEME_META[key].label}</button>
                ))}
              </div>
            </div>
            <Link to="/settings/appearance/pages" className="block rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 p-4 transition-all hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="tn-body-sm font-medium text-[var(--ds-text-primary)]">Per-page design</p>
                  <p className="tn-caption text-[var(--ds-text-muted)] mt-1">Customize per-page colors, radius, and density for each theme.</p>
                </div>
                <ChevronLeft size={16} className="rotate-180 text-[var(--ds-text-muted)]" />
              </div>
            </Link>
            <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/35 p-4">
              <p className="tn-body-sm font-medium text-[var(--ds-text-primary)]">Unsupported options</p>
              <p className="tn-caption text-[var(--ds-text-muted)] mt-1">Display density/font-size/reduced-motion controls are not exposed as global appearance settings here unless already implemented by the existing app settings. No fake controls added.</p>
            </div>
          </section>
        </div>
        <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6 mb-5', panel3d)}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-4">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Advanced color customization</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Fine-tune element tokens for the selected palette. Changes preview live, persist locally, and can be imported/exported.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {PALETTE_TARGETS.map(target => {
                const count = Object.keys(config[target]).length
                const selected = selectedTarget === target
                const active = activeTarget === target
                return (
                  <button key={target} type="button" onClick={() => setSelectedTarget(target)} aria-pressed={selected} className={clsx('tn-caption flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-all', selected ? 'border-[var(--ds-border-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)]')}>
                    {TARGET_LABELS[target]}{active && <span className="rounded-full bg-[var(--ds-accent)] px-1.5 text-[10px] font-bold text-[var(--ds-text-inverse)]">live</span>}{count > 0 && <span className="tn-nums rounded-full bg-[var(--ds-surface)] px-1.5 text-[10px]">{count}</span>}
                  </button>
                )
              })}
            </div>
          </div>
          {!isEditingActive && <p className="tn-caption text-[var(--ds-text-muted)] mb-4">Editing {TARGET_LABELS[selectedTarget]}. Switch to that theme to preview these token overrides live.</p>}

          <div className="mb-5">
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">Quick presets</h3>{preset && <span className="tn-caption text-[var(--ds-text-muted)]">Active: {THEME_PRESETS.find(p => p.id === preset)?.label ?? preset}</span>}</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {THEME_PRESETS.map(p => {
                const selected = preset === p.id
                return (
                  <button key={p.id} type="button" onClick={() => { applyPreset(p.id, selectedTarget); setStatus({ tone: 'ok', text: `Applied "${p.label}" to ${TARGET_LABELS[selectedTarget]}.` }) }} aria-pressed={selected} className={clsx('flex items-center gap-3 rounded-[var(--ds-radius-xl)] border p-3 text-left transition-all', selected ? 'border-[var(--ds-border-accent)] bg-[var(--ds-accent-muted)]/60 shadow-[var(--ds-elevation-1)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/40 hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-elevated)]/70')}>
                    <span className="flex flex-shrink-0 -space-x-1">{p.swatches.map(swatch => <span key={swatch} className="h-6 w-6 rounded-full border border-[var(--ds-bg)]" style={{ backgroundColor: swatch }} />)}</span>
                    <span className="min-w-0"><span className="tn-body-xs block font-semibold text-[var(--ds-text-primary)]">{p.label}</span><span className="tn-caption block text-[var(--ds-text-muted)]">{p.description}</span></span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 md:gap-3 lg:flex-row">
            <nav aria-label="Color categories" className="flex flex-row gap-1 overflow-x-auto lg:w-56 lg:flex-col lg:overflow-visible pb-1 lg:pb-0">
              {TOKEN_CATEGORIES.map(cat => {
                const selected = cat.id === selectedCategory
                const count = cat.tokens.filter(tk => tk.id in targetOverrides).length
                return (
                  <button key={cat.id} type="button" onClick={() => setSelectedCategory(cat.id)} aria-current={selected ? 'true' : undefined} className={clsx('tn-body-xs flex flex-shrink-0 items-center gap-2 rounded-[var(--ds-radius-lg)] px-3 py-2.5 text-left font-medium transition-all', selected ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] border border-transparent')}>
                    <span aria-hidden="true">{CATEGORY_ICONS[cat.icon] ?? <Palette size={18} />}</span>
                    <span className="whitespace-nowrap lg:whitespace-normal">{cat.label}</span>
                    {count > 0 && <span className="tn-nums ml-auto rounded-full bg-[var(--ds-surface)] px-1.5 text-[10px]">{count}</span>}
                  </button>
                )
              })}
            </nav>

            <div className="min-w-0 flex-1 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/35 p-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <div><h3 className="tn-body font-semibold text-[var(--ds-text-primary)]">{category.label}</h3><p className="tn-caption text-[var(--ds-text-muted)]">{category.description}</p></div>
                <Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => { resetCategory(selectedTarget, category.id, category.tokens.map(tk => tk.id)); setStatus({ tone: 'ok', text: `Reset "${category.label}" to defaults.` }) }} disabled={!category.tokens.some(tk => tk.id in targetOverrides)}>Reset group</Button>
              </div>
              <div className="divide-y divide-[var(--ds-border)]">
                {category.tokens.map(token => <TokenRow key={token.id} token={token} value={effectiveColor(token, selectedTarget, config)} isOverride={token.id in targetOverrides} onCommit={value => setColor(selectedTarget, token.id, value)} onReset={() => resetColor(selectedTarget, token.id)} />)}
              </div>
            </div>
          </div>
        </section>

        {warnings.length > 0 && (
          <section className="mb-5 rounded-[var(--ds-radius-2xl)] border border-[color-mix(in_srgb,var(--ds-warning)_35%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-warning-muted)_55%,var(--ds-surface-elevated))] p-3 md:p-4 shadow-[var(--ds-elevation-1)]">
            <h2 className="tn-body-sm mb-2 flex items-center gap-2 font-semibold text-[var(--ds-warning)]"><AlertTriangle size={16} /> Accessibility warnings</h2>
            <p className="tn-caption mb-3 text-[var(--ds-text-secondary)]">Some color combinations have low contrast and may be hard to read.</p>
            <ul className="flex flex-col gap-2">{warnings.map(w => <li key={w.tokenId} className="tn-caption text-[var(--ds-text-secondary)]"><span className="font-semibold text-[var(--ds-text-primary)]">{w.label}</span> — contrast <span className="font-mono">{w.ratio}:1</span>. Suggested foreground: <span className="font-mono">{w.suggestion}</span>.</li>)}</ul>
          </section>
        )}

        <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6 mb-5', panel3d)}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><h2 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)]">Reset customization</h2><p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Clear custom colors for the selected palette, or reset all palettes. Theme mode and unrelated app state are preserved.</p></div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" className="h-9 px-3 text-xs" onClick={() => setResetDialog('target')} disabled={targetOverrideCount === 0}>Reset {TARGET_LABELS[selectedTarget]}</Button>
              <Button variant="danger" className="h-9 px-3 text-xs" onClick={() => setResetDialog('all')} disabled={overrideCount === 0}>Reset all palettes</Button>
            </div>
          </div>
        </section>

        <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-3 md:p-4 lg:p-6', panel3d)}>
          <h2 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)] mb-3">Import / Export</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 md:gap-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between"><label className="tn-caption font-medium text-[var(--ds-text-secondary)]" htmlFor="export-json">Export</label><div className="flex gap-1.5"><Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={() => void handleCopy()}>{copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}</Button><Button variant="ghost" className="h-8 px-2.5 text-xs" onClick={handleDownload}><Download size={13} /> Download</Button></div></div>
              <textarea id="export-json" readOnly value={exportText} spellCheck={false} rows={8} className="tn-caption w-full resize-none rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-input)] p-3 font-mono text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-border-accent)] focus:ring-2 focus:ring-[var(--ds-ring)]" />
            </div>
            <div>
              <label className="tn-caption mb-1.5 block font-medium text-[var(--ds-text-secondary)]" htmlFor="import-json">Import</label>
              <textarea id="import-json" value={importText} onChange={e => setImportText(e.target.value)} placeholder="Paste an exported appearance JSON here…" spellCheck={false} rows={8} className="tn-caption w-full resize-none rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-input)] p-3 font-mono text-[var(--ds-text-primary)] outline-none placeholder:text-[var(--ds-text-muted)] focus:border-[var(--ds-border-accent)] focus:ring-2 focus:ring-[var(--ds-ring)]" />
              <Button variant="primary" className="mt-2 h-9 px-4 text-xs" onClick={handleImport}><Upload size={14} /> Apply import</Button>
            </div>
          </div>
          <div aria-live="polite" className="min-h-[1.25rem] mt-3">{status && <p className={clsx('tn-caption', status.tone === 'ok' ? 'text-[var(--ds-success)]' : 'text-[var(--ds-error)]')}>{status.text}</p>}</div>
        </section>

        <div className="h-16 md:hidden" aria-hidden="true" />
      </div>

      <Dialog open={resetDialog !== null} onClose={() => setResetDialog(null)} title={resetDialog === 'all' ? 'Reset all color customizations?' : `Reset ${TARGET_LABELS[selectedTarget]} colors?`}>
        <div className="space-y-4">
          <p className="tn-body-sm text-[var(--ds-text-secondary)]">{resetDialog === 'all' ? 'This clears custom color overrides for Dark, Light, and Golden Rose palettes. Theme mode and unrelated preferences are not changed.' : `This clears custom color overrides for the ${TARGET_LABELS[selectedTarget]} palette only.`}</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" className="h-9 px-4 text-sm" onClick={() => setResetDialog(null)}>Cancel</Button>
            <Button variant="danger" className="h-9 px-4 text-sm" onClick={() => { if (resetDialog === 'all') { resetAll(); setStatus({ tone: 'ok', text: 'All custom colors reset to defaults.' }) } else { resetTarget(selectedTarget); setStatus({ tone: 'ok', text: `Cleared ${TARGET_LABELS[selectedTarget]} custom colors.` }) } setResetDialog(null) }}>Reset</Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
