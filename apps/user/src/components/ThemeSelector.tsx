import { type ReactNode } from 'react'
import { useTheme } from '../contexts/ThemeContext'
import { FormMoonIcon, FormSunIcon, FormHeartIcon } from './icons'
import type { ThemePreference } from '../lib/theme'

/**
 * ThemeSelector — a reusable, accessible three-mode appearance control.
 *
 * Renders Dark / Light / System as a radio group (arrow-key navigable, screen
 * reader friendly). The active option uses the TikNP pink accent. Works on
 * desktop and mobile; supports a compact `iconOnly` variant for tight chrome
 * (e.g. a header/settings menu).
 */

interface ThemeOption {
  value: ThemePreference
  label: string
  description: string
  icon: ReactNode
}

const OPTIONS: ThemeOption[] = [
  {
    value: 'dark',
    label: 'Dark',
    description: 'Clean dark appearance',
    icon: <FormMoonIcon size="lg" />,
  },
  {
    value: 'light',
    label: 'Light',
    description: 'Pure white appearance',
    icon: <FormSunIcon size="lg" />,
  },
  {
    value: 'pink',
    label: 'Pink',
    description: 'Golden rose appearance',
    icon: <FormHeartIcon size="lg" />,
  },
]

export interface ThemeSelectorProps {
  /** Hide the text labels, keep icons only (for headers/menus). */
  iconOnly?: boolean
  /** Additional class name on the root element. */
  className?: string
  /** Optional label override; defaults to "Appearance". */
  ariaLabel?: string
  /** Render as a vertical stack (useful in menus/settings rails). */
  orientation?: 'horizontal' | 'vertical'
}

export function ThemeSelector({
  iconOnly = false,
  className = '',
  ariaLabel = 'Appearance',
  orientation = 'horizontal',
}: ThemeSelectorProps) {
  const { theme, setTheme } = useTheme()

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
      return
    }
    e.preventDefault()
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    let nextIndex = index
    if (e.key === 'Home') nextIndex = 0
    else if (e.key === 'End') nextIndex = OPTIONS.length - 1
    else nextIndex = (index + dir + OPTIONS.length) % OPTIONS.length
    const next = OPTIONS[nextIndex]
    setTheme(next.value)
    /* Focus the newly selected radio. */
    const group = e.currentTarget.parentElement
    const radios = group?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    radios?.[nextIndex]?.focus()
  }

  const layout =
    orientation === 'vertical'
      ? 'flex flex-col gap-2 w-full'
      : 'flex flex-wrap gap-2 w-full'

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`${layout} ${className}`}
    >
      {OPTIONS.map((opt, i) => {
        const selected = theme === opt.value
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${opt.label} — ${opt.description}`}
            tabIndex={selected ? 0 : -1}
            onKeyDown={(e) => handleKeyDown(e, i)}
            onClick={() => setTheme(opt.value)}
            title={opt.description}
            className={[
              'theme-option group relative flex items-center justify-center gap-2.5',
              'rounded-xl border font-semibold tn-body-sm',
              'transition-all duration-[var(--ds-motion-base)] ease-out',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)]',
              iconOnly ? 'h-11 w-11 p-0' : 'flex-1 min-w-[4.5rem] px-4 py-3',
              selected
                ? 'border-[var(--ds-border-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] -translate-y-px'
                : 'border-[var(--ds-border)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-secondary)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)]',
            ].join(' ')}
          >
            <span
              className="theme-option-icon flex-shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-110"
              aria-hidden="true"
            >
              {opt.icon}
            </span>
            {!iconOnly && <span className="truncate">{opt.label}</span>}
            {selected && !iconOnly && (
              <span
                className="absolute right-2.5 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-[var(--ds-accent)]"
                aria-hidden="true"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

export default ThemeSelector