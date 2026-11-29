import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageHero } from '../components/PageArt'
import {
  Palette,
  MousePointerClick,
  Heart,
  Menu,
  Layers,
  Type,
  ALargeSmall,
  BadgeCheck,
  Play,
  SlidersHorizontal,
  RotateCcw,
  Download,
  Upload,
  Copy,
  Check,
  ChevronLeft,
  LayoutTemplate,
  Circle,
} from 'lucide-react'
import { useTheme } from '../contexts/ThemeContext'
import { TOKEN_CATEGORIES, type ColorTokenDef, type TokenCategoryId } from '../lib/color-tokens'
import { validateColor, normalizeColor, parseColor } from '../lib/color-customizer'
import {
  PAGES,
  THEME_KEYS,
  RADIUS_MODES,
  DENSITY_MODES,
  RADIUS_SCALES,
  DENSITY_SCALES,
  designFor,
  hasPageDesign,
  type PageId,
  type PageDesign,
  type RadiusMode,
  type DensityMode,
  type ThemeKey,
} from '../lib/page-design'

/* ------------------------------------------------------------------ */
/* Static maps / helpers                                              */
/* ------------------------------------------------------------------ */

const CATEGORY_ICONS: Record<string, ReactNode> = {
  Palette: <Palette size={18} />,
  MousePointerClick: <MousePointerClick size={18} />,
  Heart: <Heart size={18} />,
  Menu: <Menu size={18} />,
  Layers: <Layers size={18} />,
  Type: <Type size={18} />,
  ALargeSmall: <ALargeSmall size={18} />,
  BadgeCheck: <BadgeCheck size={18} />,
  Play: <Play size={18} />,
  Sliders: <SlidersHorizontal size={18} />,
}

const THEME_LABELS: Record<ThemeKey, string> = {
  dark: 'Dark',
  light: 'Light',
  pink: 'Pink',
}

const RADIUS_LABELS: Record<RadiusMode, string> = {
  sharp: 'Sharp',
  soft: 'Soft',
  round: 'Round',
}

const DENSITY_LABELS: Record<DensityMode, string> = {
  compact: 'Compact',
  comfy: 'Comfy',
  relaxed: 'Relaxed',
}

function paletteForThemeKey(key: ThemeKey): 'dark' | 'light' {
  return key === 'light' || key === 'pink' ? 'light' : 'dark'
}

function toHexInput(color: string): string {
  const rgb = parseColor(color)
  if (!rgb || rgb.a === 0) return '#000000'
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
  return `#${h(rgb.r)}${h(rgb.g)}${h(rgb.b)}`
}

/* ------------------------------------------------------------------ */
/* Token row                                                          */
/* ------------------------------------------------------------------ */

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
          {isOverride && (
            <span className="tn-body-xs rounded-full bg-[var(--ds-accent-muted)] px-1.5 py-0.5 text-[var(--ds-accent)]">
              Custom
            </span>
          )}
        </div>
        {token.description && (
          <p className="tn-body-xs mt-0.5 text-[var(--ds-text-muted)]">{token.description}</p>
        )}
        <code className="tn-body-xs mt-0.5 block text-[var(--ds-text-muted)]">{token.cssVar}</code>
      </div>

      <div className="flex flex-shrink-0 items-center gap-2">
        <label
          className="relative h-9 w-9 flex-shrink-0 cursor-pointer overflow-hidden rounded-[var(--ds-radius-md)] border border-[var(--ds-border)]"
          style={{ backgroundColor: toHexInput(value) }}
          title={value}
        >
          <input
            type="color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            value={toHexInput(value)}
            aria-label={`${token.label} color picker`}
            onChange={(e) => {
              setError(null)
              onCommit(e.target.value)
            }}
          />
        </label>

        <input
          type="text"
          value={draft}
          spellCheck={false}
          aria-label={`${token.label} value`}
          aria-invalid={error ? true : undefined}
          onChange={(e) => {
            setDraft(e.target.value)
            if (error) setError(null)
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
          className={`tn-body-xs w-28 rounded-[var(--ds-radius-md)] border bg-[var(--tint-input-bg)] px-2 py-1.5 font-mono text-[var(--tint-input-text)] outline-none transition-colors focus:border-[var(--tint-input-border-focus)] ${
            error ? 'border-[var(--tint-input-border-error)]' : 'border-[var(--tint-input-border)]'
          }`}
        />

        <button
          type="button"
          onClick={onReset}
          disabled={!isOverride}
          aria-label={`Reset ${token.label}`}
          title={isOverride ? 'Reset to default' : 'Already default'}
          className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={15} />
        </button>
      </div>

      {error && (
        <p className="tn-body-xs text-[var(--ds-error)] sm:hidden" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                               */
/* ------------------------------------------------------------------ */

export default function PageDesignSettings() {
  const {
    pageDesign,
    activePage,
    activeThemeKey,
    setPageDesign,
    resetPageDesign,
    resetThemePageDesigns,
    resetAllPageDesigns,
    importPageDesign,
    exportPageDesign,
  } = useTheme()

  const [pageId, setPageId] = useState<PageId>(activePage)
  const [themeKey, setThemeKey] = useState<ThemeKey>(activeThemeKey)
  const [selectedCategory, setSelectedCategory] = useState<TokenCategoryId>('brand')
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const design = designFor(pageDesign, themeKey, pageId)
  const isDefault = !hasPageDesign(design)
  const palette = paletteForThemeKey(themeKey)

  const category = useMemo(
    () => TOKEN_CATEGORIES.find((c) => c.id === selectedCategory) ?? TOKEN_CATEGORIES[0],
    [selectedCategory],
  )

  const exportText = useMemo(() => exportPageDesign(), [exportPageDesign, pageDesign])
  const [importText, setImportText] = useState('')
  const [copied, setCopied] = useState(false)

  const commitDesign = (next: PageDesign) => setPageDesign(themeKey, pageId, next)

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(exportText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setStatus({ tone: 'error', text: 'Could not copy to clipboard.' })
    }
  }

  const handleDownload = () => {
    const blob = new Blob([exportText], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'tiknp-page-design.json'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const handleImport = () => {
    const trimmed = importText.trim()
    if (!trimmed) {
      setStatus({ tone: 'error', text: 'Paste a page-design JSON to import.' })
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      setStatus({ tone: 'error', text: 'Invalid JSON — check the syntax.' })
      return
    }
    const result = importPageDesign(parsed)
    if (!result.ok) {
      setStatus({ tone: 'error', text: result.error ?? 'Import failed.' })
      return
    }
    setStatus({ tone: 'ok', text: `Imported ${result.count} page design(s).` })
    setImportText('')
  }

  const isLivePage = pageId === activePage && themeKey === activeThemeKey

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <Link
        to="/settings/appearance"
        className="tn-body-sm mb-4 inline-flex items-center gap-1 text-[var(--ds-text-secondary)] transition-colors hover:text-[var(--ds-text-primary)]"
      >
        <ChevronLeft size={16} /> Appearance
      </Link>

      <PageHero
        variant="spark"
        compact
        eyebrow="Appearance"
        title="Per-page design"
        subtitle="Customize the colors, corner radius and spacing of each page, independently for every theme. Editing the page you are on previews live; other pages apply when you visit them."
        className="mb-6"
      />

      {/* ---- Page picker ---- */}
      <section className="surface mb-6 p-3 md:p-4">
        <h2 className="tn-body-sm mb-2 font-semibold text-[var(--ds-text-primary)]">Page</h2>
        <div className="flex flex-wrap gap-2">
          {PAGES.map((page) => {
            const selected = page.id === pageId
            const active = page.id === activePage
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => setPageId(page.id)}
                aria-pressed={selected}
                className={[
                  'tn-body-xs flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-colors',
                  selected
                    ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]'
                    : 'border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:border-[var(--ds-border-hover)] hover:text-[var(--ds-text-primary)]',
                ].join(' ')}
              >
                {page.label}
                {active && (
                  <span className="rounded-full bg-[var(--ds-accent)] px-1.5 text-[10px] font-bold text-[var(--ds-text-inverse)]">
                    here
                  </span>
                )}
              </button>
            )
          })}
        </div>
        {!isLivePage && (
          <p className="tn-body-xs mt-3 text-[var(--ds-text-muted)]">
            You are editing{' '}
            <span className="font-semibold text-[var(--ds-text-secondary)]">
              {PAGES.find((p) => p.id === pageId)?.label}
            </span>
            . Navigate there to preview these changes live.
          </p>
        )}
        {isLivePage && (
          <p className="tn-body-xs mt-3 text-[var(--ds-success)]">
            Live preview is on — changes to this page appear immediately.
          </p>
        )}
      </section>

      {/* ---- Theme target ---- */}
      <section className="mb-6">
        <h2 className="tn-body-sm mb-2 font-semibold text-[var(--ds-text-primary)]">Theme</h2>
        <div className="flex flex-wrap gap-2">
          {THEME_KEYS.map((key) => {
            const selected = themeKey === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setThemeKey(key)}
                aria-pressed={selected}
                className={[
                  'tn-body-xs rounded-full border px-3 py-1.5 font-medium transition-colors',
                  selected
                    ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]'
                    : 'border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] hover:border-[var(--ds-border-hover)] hover:text-[var(--ds-text-primary)]',
                ].join(' ')}
              >
                {THEME_LABELS[key]}
                {key === activeThemeKey && (
                  <span className="ml-1.5 rounded-full bg-[var(--ds-accent)] px-1.5 text-[10px] font-bold text-[var(--ds-text-inverse)]">
                    live
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      {/* ---- Radius + density ---- */}
      <section className="surface mb-6 p-3 md:p-4">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div>
            <h2 className="tn-body-sm mb-2 flex items-center gap-2 font-semibold text-[var(--ds-text-primary)]">
              <Circle size={16} /> Corner radius
            </h2>
            <div className="flex flex-wrap gap-2">
              {RADIUS_MODES.map((mode) => {
                const selected = design.radius === mode
                const scale = RADIUS_SCALES[mode]
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => commitDesign({ ...design, radius: mode })}
                    aria-pressed={selected}
                    className={[
                      'flex items-center gap-2 rounded-[var(--ds-radius-md)] border px-3 py-2 text-left transition-colors',
                      selected
                        ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)]'
                        : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)]',
                    ].join(' ')}
                  >
                    <span
                      className="h-5 w-5 flex-shrink-0 border border-[var(--ds-border-hover)]"
                      style={{ borderRadius: scale['--ds-radius-lg'] }}
                    />
                    <span className="tn-body-xs font-medium text-[var(--ds-text-primary)]">
                      {RADIUS_LABELS[mode]}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <h2 className="tn-body-sm mb-2 flex items-center gap-2 font-semibold text-[var(--ds-text-primary)]">
              <LayoutTemplate size={16} /> Spacing density
            </h2>
            <div className="flex flex-wrap gap-2">
              {DENSITY_MODES.map((mode) => {
                const selected = design.density === mode
                const density = DENSITY_SCALES[mode]
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => commitDesign({ ...design, density: mode })}
                    aria-pressed={selected}
                    className={[
                      'flex flex-col gap-1 rounded-[var(--ds-radius-md)] border px-3 py-2 text-left transition-colors',
                      selected
                        ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)]'
                        : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)]',
                    ].join(' ')}
                  >
                    <span className="tn-body-xs font-medium text-[var(--ds-text-primary)]">
                      {DENSITY_LABELS[mode]}
                    </span>
                    <span className="flex items-end gap-[2px]" aria-hidden="true">
                      {[0, 1, 2].map((i) => (
                        <span
                          key={i}
                          className="w-1.5 rounded-sm bg-[var(--ds-text-muted)]"
                          style={{
                            height: `${6 + i * parseFloat(density.density) * 6}px`,
                            opacity: 0.5 + i * 0.2,
                          }}
                        />
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---- Colors ---- */}
      <section className="surface mb-6 p-3 md:p-4">
        <div className="flex flex-col gap-2 md:gap-3 lg:flex-row">
          <nav
            aria-label="Color categories"
            className="flex flex-row gap-1 overflow-x-auto lg:w-52 lg:flex-col lg:overflow-visible"
          >
            {TOKEN_CATEGORIES.map((cat) => {
              const selected = cat.id === selectedCategory
              const count = cat.tokens.filter((tk) => tk.id in design.colors).length
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  aria-current={selected ? 'true' : undefined}
                  className={[
                    'tn-body-xs flex flex-shrink-0 items-center gap-2 rounded-[var(--ds-radius-md)] px-3 py-2 text-left font-medium transition-colors',
                    selected
                      ? 'bg-[var(--tint-nav-bg-active)] text-[var(--tint-nav-text-active)]'
                      : 'text-[var(--tint-nav-text)] hover:bg-[var(--tint-nav-bg-hover)] hover:text-[var(--tint-nav-text-hover)]',
                  ].join(' ')}
                >
                  <span aria-hidden="true">{CATEGORY_ICONS[cat.icon] ?? <Palette size={18} />}</span>
                  <span className="whitespace-nowrap lg:whitespace-normal">{cat.label}</span>
                  {count > 0 && (
                    <span className="tn-nums ml-auto rounded-full bg-[var(--ds-surface-elevated)] px-1.5 text-[10px]">
                      {count}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div>
                <h3 className="tn-body font-semibold text-[var(--ds-text-primary)]">{category.label}</h3>
                <p className="tn-body-xs text-[var(--ds-text-muted)]">{category.description}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next: PageDesign = { ...design, colors: { ...design.colors } }
                  for (const tk of category.tokens) delete next.colors[tk.id]
                  commitDesign(next)
                  setStatus({ tone: 'ok', text: `Reset “${category.label}” colors to global defaults.` })
                }}
                disabled={!category.tokens.some((tk) => tk.id in design.colors)}
                className="tn-body-xs flex-shrink-0 rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] px-2.5 py-1.5 text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Reset group
              </button>
            </div>

            <div className="divide-y divide-[var(--ds-border)]">
              {category.tokens.map((token) => {
                const override = design.colors[token.id]
                return (
                  <TokenRow
                    key={token.id}
                    token={token}
                    value={override ?? token[palette]}
                    isOverride={override !== undefined}
                    onCommit={(value) => {
                      const next: PageDesign = { ...design, colors: { ...design.colors, [token.id]: value } }
                      commitDesign(next)
                    }}
                    onReset={() => {
                      const next: PageDesign = { ...design, colors: { ...design.colors } }
                      delete next.colors[token.id]
                      commitDesign(next)
                    }}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---- Reset ---- */}
      <section className="surface mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <h2 className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">Reset</h2>
          <p className="tn-body-xs text-[var(--ds-text-muted)]">
            {isDefault
              ? 'This page uses global defaults for this theme.'
              : 'Reset this page, this theme, or everything to defaults.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              resetPageDesign(themeKey, pageId)
              setStatus({ tone: 'ok', text: 'Page design reset to defaults.' })
            }}
            disabled={isDefault}
            className="tn-body-xs rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] px-3 py-2 font-medium text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Reset this page
          </button>
          <button
            type="button"
            onClick={() => {
              resetThemePageDesigns(themeKey)
              setStatus({ tone: 'ok', text: `Cleared all page designs for ${THEME_LABELS[themeKey]}.` })
            }}
            className="tn-body-xs rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] px-3 py-2 font-medium text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]"
          >
            Reset this theme
          </button>
          <button
            type="button"
            onClick={() => {
              resetAllPageDesigns()
              setStatus({ tone: 'ok', text: 'All page designs reset to defaults.' })
            }}
            className="tn-body-xs rounded-[var(--ds-radius-md)] border border-[var(--ds-error)] px-3 py-2 font-medium text-[var(--ds-error)] transition-colors hover:bg-[var(--ds-error-muted)]"
          >
            Reset all
          </button>
        </div>
      </section>

      {/* ---- Import / Export ---- */}
      <section className="surface p-3 md:p-4">
        <h2 className="tn-body-sm mb-3 font-semibold text-[var(--ds-text-primary)]">Import / Export</h2>
        <div className="grid grid-cols-1 gap-2 md:gap-3 lg:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="tn-body-xs font-medium text-[var(--ds-text-secondary)]" htmlFor="pd-export">
                Export
              </label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="tn-body-xs flex items-center gap-1 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border)] px-2 py-1 text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]"
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="tn-body-xs flex items-center gap-1 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border)] px-2 py-1 text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]"
                >
                  <Download size={13} /> Download
                </button>
              </div>
            </div>
            <textarea
              id="pd-export"
              readOnly
              value={exportText}
              spellCheck={false}
              rows={8}
              className="tn-body-xs w-full resize-none rounded-[var(--ds-radius-md)] border border-[var(--tint-input-border)] bg-[var(--tint-input-bg)] p-2.5 font-mono text-[var(--tint-input-text)] outline-none focus:border-[var(--tint-input-border-focus)]"
            />
          </div>

          <div>
            <label className="tn-body-xs mb-1.5 block font-medium text-[var(--ds-text-secondary)]" htmlFor="pd-import">
              Import
            </label>
            <textarea
              id="pd-import"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Paste an exported page-design JSON here…"
              spellCheck={false}
              rows={8}
              className="tn-body-xs w-full resize-none rounded-[var(--ds-radius-md)] border border-[var(--tint-input-border)] bg-[var(--tint-input-bg)] p-2.5 font-mono text-[var(--tint-input-text)] outline-none placeholder:text-[var(--tint-input-placeholder)] focus:border-[var(--tint-input-border-focus)]"
            />
            <button
              type="button"
              onClick={handleImport}
              className="tn-body-xs mt-1.5 inline-flex items-center gap-1.5 rounded-[var(--ds-radius-md)] bg-[var(--tint-btn-primary-bg)] px-3 py-2 font-semibold text-[var(--tint-btn-primary-text)] transition-colors hover:bg-[var(--tint-btn-primary-hover)]"
            >
              <Upload size={14} /> Apply import
            </button>
          </div>
        </div>

        <div aria-live="polite" className="min-h-[1.25rem]">
          {status && (
            <p
              className={`tn-body-xs mt-3 ${
                status.tone === 'ok' ? 'text-[var(--ds-success)]' : 'text-[var(--ds-error)]'
              }`}
            >
              {status.text}
            </p>
          )}
        </div>
      </section>

      {/* Spacer so the fixed mobile nav never overlaps the last card. */}
      <div className="h-16 md:hidden" aria-hidden="true" />
    </div>
  )
}