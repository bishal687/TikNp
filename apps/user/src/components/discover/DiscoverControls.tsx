import { useEffect, useRef } from 'react'
import clsx from 'clsx'
import { Logo } from '../ui'
import { CloseIcon, MenuIcon, RefreshIcon, SearchIcon } from '../icons'
import type { DiscoverCategoryItem } from './DiscoverCollections'

export function DiscoverHeader({
    query,
    onQueryChange,
    onOpenFilters,
    filtersOpen,
    selectedCategory,
}: {
    query: string
    onQueryChange: (query: string) => void
    onOpenFilters: () => void
    filtersOpen: boolean
    selectedCategory: string
}) {
    const filtered = selectedCategory !== 'For You'

    return (
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div aria-label="TikNP">
                <Logo size={28} withLabel className="shrink-0" />
            </div>
            <div className="relative min-w-0 flex-1">
                <SearchIcon size="md" className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[var(--ds-text-muted)]" aria-hidden="true" />
                <input
                    type="search"
                    value={query}
                    onChange={event => onQueryChange(event.target.value)}
                    placeholder="Search"
                    aria-label="Search Explore"
                    autoComplete="off"
                    className="h-11 w-full min-w-0 rounded-full border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-tertiary)] pl-10 pr-3 text-base font-medium text-[var(--ds-text-primary)] outline-none transition-[border-color,box-shadow] duration-[var(--ds-motion-fast)] placeholder:text-[var(--ds-text-muted)] hover:border-[var(--ds-border-hover)] focus:border-[var(--ds-border-focus)] focus:shadow-[0_0_0_3px_var(--ds-focus-ring)] [&::-webkit-search-cancel-button]:hidden sm:h-12 sm:bg-[var(--ds-input)] sm:pl-11 sm:text-sm"
                />
            </div>
            <button
                type="button"
                onClick={onOpenFilters}
                aria-label={`Open Discover filters${filtered ? `, ${selectedCategory} selected` : ''}`}
                aria-expanded={filtersOpen}
                aria-controls="discover-filter-panel"
                className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)] sm:h-12 sm:w-12"
            >
                <MenuIcon size="md" aria-hidden="true" />
                {filtered ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--ds-accent)] ring-2 ring-[var(--ds-bg-surface)]" aria-hidden="true" /> : null}
            </button>
        </div>
    )
}

export function DiscoverFilterSheet({
    open,
    categories,
    selectedCategory,
    loading,
    onClose,
    onSelect,
    onRefresh,
}: {
    open: boolean
    categories: DiscoverCategoryItem[]
    selectedCategory: string
    loading: boolean
    onClose: () => void
    onSelect: (category: string) => void
    onRefresh: () => void
}) {
    const panelRef = useRef<HTMLDivElement>(null)
    const closeButtonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!open) return
        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
        const scrollRoot = document.querySelector<HTMLElement>('main')
        const previousOverflow = scrollRoot?.style.overflow
        if (scrollRoot) scrollRoot.style.overflow = 'hidden'
        const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus())

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                onClose()
                return
            }
            if (event.key !== 'Tab' || !panelRef.current) return
            const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'))
            if (!focusable.length) return
            const first = focusable[0]
            const last = focusable[focusable.length - 1]
            if (!panelRef.current.contains(document.activeElement)) {
                event.preventDefault()
                first.focus()
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault()
                last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault()
                first.focus()
            }
        }

        document.addEventListener('keydown', handleKeyDown)
        return () => {
            window.cancelAnimationFrame(frame)
            document.removeEventListener('keydown', handleKeyDown)
            if (scrollRoot) scrollRoot.style.overflow = previousOverflow ?? ''
            previousFocus?.focus()
        }
    }, [open, onClose])

    if (!open) return null

    return (
        <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
            onMouseDown={event => {
                if (event.target === event.currentTarget) onClose()
            }}
        >
            <div
                ref={panelRef}
                id="discover-filter-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="discover-filter-title"
                aria-describedby="discover-filter-description"
                className="tt-sheet-up max-h-[calc(100dvh-24px)] w-full max-w-[480px] overflow-y-auto rounded-t-[26px] border border-[var(--ds-border)] bg-[var(--ds-bg)] p-4 pb-[max(20px,var(--ds-safe-bottom))] shadow-[var(--ds-elevation-5)] sm:rounded-[26px] sm:p-5"
            >
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--ds-border-hover)] sm:hidden" aria-hidden="true" />
                <div className="mb-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                        <h2 id="discover-filter-title" className="tn-h2 text-[var(--ds-text-primary)]">Video Genres</h2>
                        <p id="discover-filter-description" className="tn-small mt-1 text-[var(--ds-text-secondary)]">Choose a genre to filter the video grid.</p>
                    </div>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close Discover filters"
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    >
                        <CloseIcon size="md" aria-hidden="true" />
                    </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                    {categories.map(item => {
                        const Icon = item.icon
                        const active = selectedCategory === item.name
                        return (
                            <button
                                key={item.name}
                                type="button"
                                onClick={() => {
                                    onSelect(item.name)
                                    onClose()
                                }}
                                aria-pressed={active}
                                className={clsx(
                                    'flex min-h-12 min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                                    active
                                        ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]'
                                        : 'border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-secondary)] hover:border-[var(--ds-border-hover)] hover:text-[var(--ds-text-primary)]',
                                )}
                            >
                                <Icon size="md" className="shrink-0" aria-hidden="true" />
                                <span className="truncate">{item.name}</span>
                            </button>
                        )
                    })}
                </div>
                <div className="mt-4 border-t border-[var(--ds-border-subtle)] pt-4">
                    <button
                        type="button"
                        onClick={() => {
                            onRefresh()
                            onClose()
                        }}
                        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-4 text-sm font-bold text-[var(--ds-text-primary)] transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    >
                        <RefreshIcon size="md" className={loading ? 'animate-spin motion-reduce:animate-none' : ''} aria-hidden="true" />
                        {loading ? 'Refreshing Discover...' : 'Refresh Discover'}
                    </button>
                </div>
            </div>
        </div>
    )
}
