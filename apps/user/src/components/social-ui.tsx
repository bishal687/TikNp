import { useId, useRef, type ReactNode } from 'react'
import clsx from 'clsx'

export interface SocialTab {
  id: string
  label: string
}

export function SocialPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={clsx('min-h-full bg-[var(--ds-bg)] text-[var(--ds-text-primary)]', className)}>
      <div className="mx-auto w-full max-w-5xl">{children}</div>
    </div>
  )
}

export function SocialHeader({
  title,
  subtitle,
  left,
  right,
}: {
  title: string
  subtitle?: string
  left?: ReactNode
  right?: ReactNode
}) {
  return (
    <header className="sticky top-0 z-30 grid min-h-14 grid-cols-[48px_minmax(0,1fr)_48px] items-center border-b px-2 pt-[var(--ds-safe-top)] backdrop-blur-xl md:min-h-16 md:px-5" style={{borderColor:'rgba(242,56,104,0.18)', background:'linear-gradient(180deg, rgba(10,8,18,0.82), rgba(10,8,18,0.6))', boxShadow:'0 1px 0 rgba(242,56,104,0.08), 0 8px 24px rgba(0,0,0,0.3)'}}>
      <div className="flex min-w-0 items-center justify-start">{left}</div>
      <div className="min-w-0 text-center">
        <h1 className="truncate text-[17px] font-bold tracking-[-0.02em] text-[var(--ds-text-primary)] md:text-left md:text-xl">{title}</h1>
        {subtitle && <p className="mt-0.5 truncate text-[11px] text-[var(--ds-text-muted)] md:text-xs">{subtitle}</p>}
      </div>
      <div className="flex min-w-0 items-center justify-end">{right}</div>
    </header>
  )
}

export function SocialTabs({
  tabs,
  active,
  onChange,
  label,
  className = '',
}: {
  tabs: readonly SocialTab[]
  active: string
  onChange: (id: string) => void
  label: string
  className?: string
}) {
  const id = useId()
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const moveFocus = (index: number) => {
    const nextIndex = (index + tabs.length) % tabs.length
    onChange(tabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div className={clsx('overflow-x-auto border-b border-[var(--ds-border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}>
      <div className="flex min-w-max gap-5 px-4 md:gap-8 md:px-6" role="tablist" aria-label={label}>
        {tabs.map((tab, index) => {
          const selected = tab.id === active
          return (
            <button
              key={tab.id}
              ref={node => { tabRefs.current[index] = node }}
              id={`${id}-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={event => {
                if (event.key === 'ArrowRight') { event.preventDefault(); moveFocus(index + 1) }
                if (event.key === 'ArrowLeft') { event.preventDefault(); moveFocus(index - 1) }
                if (event.key === 'Home') { event.preventDefault(); moveFocus(0) }
                if (event.key === 'End') { event.preventDefault(); moveFocus(tabs.length - 1) }
              }}
              className={clsx(
                'relative min-h-12 whitespace-nowrap pb-3 pt-3 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:text-sm',
                selected ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]',
              )}
            >
              {tab.label}
              <span
                aria-hidden="true"
                className={clsx(
                  'absolute inset-x-0 bottom-0 h-0.5 origin-center transition-all duration-200',
                  selected ? 'scale-x-100' : 'scale-x-0',
                )}
                style={selected ? {background:'linear-gradient(90deg, #F23868, #FF5C9E, #B388FF)', boxShadow:'0 0 10px rgba(242,56,104,0.7)'} : undefined}
              />
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function SocialEmptyState({
  artwork,
  title,
  description,
  action,
  compact = false,
}: {
  artwork?: string
  title: string
  description: string
  action?: ReactNode
  compact?: boolean
}) {
  return (
    <div className={clsx('flex flex-col items-center justify-center px-6 text-center', compact ? 'py-10' : 'py-14 md:py-20')}>
      {artwork && (
        <img
          src={artwork}
          alt=""
          className={clsx('mb-5 object-contain dark:brightness-90', compact ? 'h-28 w-28' : 'h-40 w-40 md:h-48 md:w-48')}
        />
      )}
      <h2 className="text-base font-bold tracking-[-0.02em] text-[var(--ds-text-primary)] md:text-lg">{title}</h2>
      <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-[var(--ds-text-muted)]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
