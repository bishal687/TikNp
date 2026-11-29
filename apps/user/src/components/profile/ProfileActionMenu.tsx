import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import clsx from 'clsx'
import { MoreIcon } from '../icons'

export type ProfileActionMenuItem = {
  label: string
  icon?: ReactNode
  onClick?: () => void
  disabled?: boolean
  danger?: boolean
  separated?: boolean
  description?: string
}

type ProfileActionMenuProps = {
  items: ProfileActionMenuItem[]
  align?: 'left' | 'right'
  variant?: 'icon' | 'button'
  ariaLabel?: string
  triggerClassName?: string
  menuClassName?: string
}

export function ProfileActionMenu({
  items,
  align = 'right',
  variant = 'icon',
  ariaLabel = 'Profile actions',
  triggerClassName,
  menuClassName,
}: ProfileActionMenuProps) {
  const [open, setOpen] = useState(false)
  const menuId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const initialFocusRef = useRef<'first' | 'last'>('first')

  const enabledItems = () => Array.from(
    menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
  )

  const openMenu = (focus: 'first' | 'last' = 'first') => {
    initialFocusRef.current = focus
    setOpen(true)
  }

  const closeMenu = (restoreFocus = false) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return

    const frame = requestAnimationFrame(() => {
      const buttons = enabledItems()
      const target = initialFocusRef.current === 'last' ? buttons.at(-1) : buttons[0]
      target?.focus()
    })

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeMenu(true)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleEscape)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [open])

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      openMenu('first')
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      openMenu('last')
    }
  }

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeMenu(true)
      return
    }
    if (event.key === 'Tab') {
      setOpen(false)
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return

    event.preventDefault()
    const buttons = enabledItems()
    if (buttons.length === 0) return
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? buttons.length - 1
        : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => open ? closeMenu() : openMenu()}
        onKeyDown={handleTriggerKeyDown}
        className={clsx(
          'inline-flex items-center justify-center text-[var(--ds-text-primary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)]',
          variant === 'icon'
            ? 'h-10 w-10 rounded-full hover:bg-[var(--ds-bg-hover)]'
            : 'h-10 w-full gap-1.5 rounded-lg border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-3 text-xs font-semibold shadow-[var(--ds-elevation-1)] hover:bg-[var(--ds-bg-hover)] md:h-11 md:w-11 md:rounded-xl md:px-0',
          triggerClassName,
        )}
      >
        <MoreIcon size={variant === 'icon' ? 20 : 16} />
        {variant === 'button' && <span className="md:hidden">More</span>}
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={ariaLabel}
          onKeyDown={handleMenuKeyDown}
          className={clsx(
            'absolute top-full z-[80] mt-2 max-h-[min(26rem,70vh)] w-64 overflow-y-auto rounded-2xl border p-1.5 backdrop-blur-xl lv-scroll',
            align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left',
            menuClassName,
          )}
          style={{borderColor:'rgba(242,56,104,0.22)', background:'linear-gradient(160deg, rgba(21,24,36,0.92), rgba(11,14,23,0.96))', boxShadow:'0 16px 48px rgba(0,0,0,0.55), 0 0 40px rgba(242,56,104,0.08)', animation:'lv-sheet-up 0.28s cubic-bezier(0.34,1.56,0.64,1)'}}
        >
          {items.map((item, index) => (
            <div key={`${item.label}-${index}`}>
              {item.separated && <div role="separator" className="my-1 h-px bg-[var(--ds-border)]" />}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                title={item.description}
                onClick={() => {
                  closeMenu(true)
                  item.onClick?.()
                }}
                className={clsx(
                  'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]',
                  item.disabled
                    ? 'cursor-not-allowed text-[var(--ds-text-muted)] opacity-60'
                    : item.danger
                      ? 'text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)]'
                      : 'text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)]',
                )}
              >
                {item.icon && <span className="grid h-4 w-4 shrink-0 place-items-center" aria-hidden="true">{item.icon}</span>}
                <span className="min-w-0 flex-1">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
