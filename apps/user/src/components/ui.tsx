import { type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type ButtonHTMLAttributes, type SelectHTMLAttributes, useEffect, useId, useRef, useState, Fragment } from 'react'
import { ChevronDown } from 'lucide-react'

export function Avatar({ src, size = 40, alt = '', className = '', status }: { src?: string | null; size?: number; alt?: string; className?: string; status?: 'online' | 'offline' }) {
  return (
    <div className={`relative inline-block ${className}`}>
      {src && (
        <img
          src={src}
          alt={alt}
          style={{ width: size, height: size }}
          className="rounded-full object-cover border-2 border-[var(--ds-border)] shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] transition-transform hover:scale-105 duration-300"
        />
      )}
      {status && (
        <span className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-[var(--ds-bg)] shadow-sm ${status === 'online' ? 'bg-[var(--ds-success)]' : 'bg-[var(--ds-text-muted)]'}`} aria-hidden="true" />
      )}
    </div>
  )
}

export function Button({ children, onClick, variant = 'primary', className = '', disabled = false, type = 'button', loading = false, iconLeft, iconRight, ...props }: { children: ReactNode; onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick']; variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'glass'; className?: string; disabled?: boolean; type?: 'button' | 'submit'; loading?: boolean; iconLeft?: ReactNode; iconRight?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const base = 'inline-flex items-center justify-center gap-2 rounded-[var(--ds-radius-xl)] font-semibold transition-all duration-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg)] tn-btn-text'
  const variants: Record<string, string> = {
    primary: 'bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)] px-6 py-3.5 border border-white/30 shadow-[var(--ds-btn-depth-rest)] hover:shadow-[var(--ds-btn-depth-hover),var(--ds-shadow-glow)] hover:-translate-y-[2px] hover:scale-[1.01]',
    secondary: 'bg-[var(--ds-gradient-surface)] text-[var(--ds-text-primary)] px-6 py-3.5 border border-[var(--ds-border)] shadow-[var(--ds-btn-depth-rest)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-gradient-surface-hover)] hover:shadow-[var(--ds-btn-depth-hover)] hover:-translate-y-[2px]',
    outline: 'bg-transparent text-[var(--ds-text-primary)] px-6 py-3.5 border-2 border-[var(--ds-border-hover)] hover:bg-[var(--ds-accent-muted)] hover:border-[var(--ds-accent)] hover:shadow-[0_0_0_1px_var(--ds-accent-border)]',
    ghost: 'text-[var(--ds-text-secondary)] px-4 py-3 hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-tertiary)] hover:shadow-none',
    danger: 'bg-[var(--ds-error)] text-[var(--ds-text-inverse)] px-6 py-3.5 shadow-[var(--ds-btn-depth-rest)] hover:shadow-[var(--ds-btn-depth-hover),0_0_40px_rgba(196,78,82,0.3)] hover:-translate-y-[2px]',
    glass: 'bg-[var(--ds-glass)] text-[var(--ds-text-primary)] px-6 py-3.5 border border-[var(--ds-border)] backdrop-blur-[24px] shadow-[var(--ds-highlight-glass)] hover:bg-[var(--ds-glass-hover)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-glass)] hover:-translate-y-[1px]',
  }
  return (
    <button type={type} onClick={onClick} disabled={disabled || loading} className={`${base} ${variants[variant]} ${className}`} {...props}>
      {loading && <span className="animate-spin" aria-hidden="true">↻</span>}
      {iconLeft && !loading && <span>{iconLeft}</span>}
      {loading ? 'Loading...' : children}
      {iconRight && <span>{iconRight}</span>}
    </button>
  )
}

export function IconButton({ children, onClick, label, className = '', ...props }: { children: ReactNode; onClick?: ButtonHTMLAttributes<HTMLButtonElement>['onClick']; label: string; className?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className={`inline-flex w-11 h-11 shrink-0 items-center justify-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] transition-all duration-300 hover:bg-[var(--ds-surface-hover)] hover:border-[var(--ds-border-hover)] hover:text-[var(--ds-text-primary)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:-translate-y-[1px] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] disabled:opacity-50 disabled:cursor-not-allowed ${className}`} {...props}>{children}</button>
  )
}

export function VerifiedBadge({ className = '' }: { className?: string }) {
  return (
    <svg className={`inline-block w-3.5 h-3.5 flex-shrink-0 ${className}`} viewBox="0 0 24 24" fill="var(--tint-badge-verified)" aria-label="Verified">
      <path d="M12 2l2.4 2.4 3.4-.6.6 3.4L21 10l-2.4 2.4.6 3.4-3.4.6L12 19l-2.4-2.4-3.4.6-.6-3.4L3 10l2.4-2.4-.6-3.4 3.4.6L12 2z" />
      <path d="M9.5 12l1.7 1.7 3.6-3.6" stroke="#0B0C10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  )
}

export function FollowButton({ isFollowing, onClick, className = '' }: { isFollowing: boolean; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick?.() }}
      className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-[var(--ds-radius-pill)] transition-all duration-300 flex-shrink-0 shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] ${isFollowing
          ? 'bg-[var(--tint-follow-following-bg)] text-[var(--tint-follow-following-text)] border border-[var(--ds-border)] hover:bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2)] hover:-translate-y-[1px]'
          : 'bg-[var(--tint-follow-bg)] text-[var(--tint-follow-text)] hover:bg-[var(--tint-follow-hover)] hover:shadow-[var(--ds-elevation-2)] hover:-translate-y-[1px]'
        } ${className}`}
      aria-label={isFollowing ? 'Unfollow' : 'Follow'}
      aria-pressed={isFollowing}
    >
      {isFollowing ? 'Following' : '+ Follow'}
    </button>
  )
}

export function EmptyState({ title, desc, action, icon }: { title: string; desc?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6 text-[var(--ds-text-secondary)]">
      <div className="mb-6 grid h-24 w-24 place-items-center rounded-[var(--ds-radius-xl)] shadow-[0_0_40px_rgba(242,56,104,0.15)]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.14), rgba(179,136,255,0.1))', border:'1px solid rgba(242,56,104,0.3)', backdropFilter:'blur(12px)'}}>
        {icon || (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--ds-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M8 12h8" />
          </svg>
        )}
      </div>
      <h3 className="tn-h3 text-center text-[var(--ds-text-primary)]">{title}</h3>
      {desc && <p className="tn-body-sm mt-2 max-w-sm text-center text-[var(--ds-text-secondary)]">{desc}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function Skeleton({ className = '', variant = 'text' }: { className?: string; variant?: 'text' | 'circle' | 'line' }) {
  const extra = variant === 'circle' ? 'rounded-full' : variant === 'line' ? 'w-3/4' : ''
  return <div className={`animate-pulse bg-[var(--ds-surface-elevated)] rounded-[var(--ds-radius-sm)] shadow-[var(--ds-elevation-1)] ${extra} ${className}`} aria-hidden="true" />
}

export function Toast({ message, onClose, variant = 'default' }: { message: string; onClose: () => void; variant?: 'default' | 'success' | 'error' | 'warning' }) {
  const borderColor = variant === 'success' ? 'var(--ds-success)' : variant === 'error' ? 'var(--ds-error)' : variant === 'warning' ? 'var(--ds-warning)' : 'var(--ds-border)'
  return (
    <div role="status" aria-live="polite" className={`app-toast fixed bottom-6 left-1/2 -translate-x-1/2 bg-[var(--ds-gradient-modal)] border border-[var(--ds-border)] border-l-4 rounded-[var(--ds-radius-xl)] shadow-[var(--ds-elevation-5),var(--ds-highlight-medium)] z-50 flex items-center gap-3 px-4 py-3 animate-slide-up duration-300 ease-out`} style={{ borderLeftColor: borderColor }}>
      <span className="tn-body-sm font-medium">{message}</span>
      <button type="button" onClick={onClose} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:text-[var(--ds-text-primary)] transition-colors" aria-label="Dismiss notification">✕</button>
    </div>
  )
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    const focusable = panelRef.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
    focusable?.[0]?.focus()
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'Tab') return
      const nodes = panelRef.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      if (!nodes || nodes.length === 0) { e.preventDefault(); return }
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus.current?.focus()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="app-dialog fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="absolute inset-0 scrim-overlay-strong backdrop-blur-sm animate-fade-in"
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : 'Dialog'}
        tabIndex={-1}
        className="app-dialog-panel relative bg-[var(--ds-gradient-modal)] border border-[var(--ds-border)] rounded-[var(--ds-radius-2xl)] w-full max-w-[520px] text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-5),var(--ds-highlight-medium)] animate-slide-up animate-in fade-in duration-300 ease-out"
        onClick={e => e.stopPropagation()}
      >
        <div className="app-dialog-handle" aria-hidden="true" />
        <div className="p-4 sm:p-6">
          {title && <h2 id={titleId} className="tn-h3 mb-4 text-[var(--ds-text-primary)]">{title}</h2>}
          {children}
        </div>
      </div>
    </div>
  )
}

export function Input({ label, error, helperText, ...props }: { label?: string; error?: string; helperText?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const inputId = props.id || id
  const describedBy = error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined
  return (
    <label className="block" htmlFor={inputId}>
      {label && <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-1.5 block">{label}</span>}
      <input
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full bg-[var(--ds-gradient-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] px-4 py-3 text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-0 focus:border-[var(--ds-accent)] transition-all duration-300 tn-body ${error ? 'border-[var(--ds-error)]' : 'border-[var(--ds-border)] hover:border-[var(--ds-border-hover)]'} ${props.className || ''}`}
      />
      {error && <span id={`${inputId}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
      {!error && helperText && <span id={`${inputId}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
    </label>
  )
}

export function Tabs({ tabs, active, onChange }: { tabs: string[]; active: string; onChange: (t: string) => void }) {
  const id = useId()
  return (
    <div className="overflow-x-auto -mb-px">
      <div
        className="flex gap-1 border-b border-[var(--ds-border)] min-w-max"
        role="tablist"
        aria-label="Tabs"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const current = tabs.indexOf(active)
          const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
          onChange(tabs[next])
          requestAnimationFrame(() => document.getElementById(`${id}-${tabs[next]}`)?.focus())
        }}
      >
        {tabs.map(t => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`${id}-${t}`}
            aria-selected={active === t}
            tabIndex={active === t ? 0 : -1}
            onClick={() => onChange(t)}
            className={`min-h-11 px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors duration-150 tn-body-sm whitespace-nowrap ${active === t ? 'border-[var(--ds-accent)] text-[var(--ds-accent)]' : 'border-transparent text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)] rounded-t-[var(--ds-radius-sm)]'}`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Card({ children, className = '', hover = true }: { children: ReactNode; className?: string; hover?: boolean }) {
  return <div className={`bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)] ${hover ? 'transition-all duration-300 hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] hover:-translate-y-[1px]' : ''} ${className}`}>{children}</div>
}

export function Surface({ children, className = '', elevated = false, hover = false }: { children: ReactNode; className?: string; elevated?: boolean; hover?: boolean }) {
  return <div className={`${elevated ? 'surface-elevated' : 'surface'} ${hover ? 'surface-hover' : ''} ${className}`}>{children}</div>
}

export function Badge({ children, variant = 'default', className = '' }: { children: ReactNode; variant?: 'default' | 'accent' | 'success' | 'warning' | 'error' | 'live'; className?: string }) {
  const variants: Record<string, string> = {
    default: 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-1)]',
    accent: 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[var(--ds-accent)] shadow-[var(--ds-elevation-2)]',
    success: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border border-[var(--ds-success)] shadow-[var(--ds-elevation-1)]',
    warning: 'bg-[var(--ds-warning-muted)] text-[var(--ds-warning)] border border-[var(--ds-warning)] shadow-[var(--ds-elevation-1)]',
    error: 'bg-[var(--ds-error-muted)] text-[var(--ds-error)] border border-[var(--ds-error)] shadow-[var(--ds-elevation-1)]',
    live: 'bg-[var(--ds-error)] text-[var(--ds-text-inverse)] border border-[var(--ds-error)] shadow-[0_0_20px_rgba(196,78,82,0.4)] animate-pulse',
  }
  return <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--ds-radius-pill)] text-xs font-medium ${variants[variant]} ${className}`}>{children}</span>
}

export function Spinner({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={`animate-spin text-[var(--ds-accent)] ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  )
}

export function Progress({ value, className = '' }: { value: number; className?: string }) {
  return (
    <div className={`w-full h-2 bg-[var(--ds-surface-elevated)] rounded-full overflow-hidden ${className}`} role="progressbar" aria-valuenow={Math.min(100, Math.max(0, value))} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full bg-[var(--ds-accent)] transition-all duration-300" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info' | 'warning'; children: ReactNode }) {
  const styles = {
    error: 'bg-[var(--ds-error-muted)] border-[var(--ds-error)]/20 text-[var(--ds-error)] shadow-[var(--ds-elevation-1)]',
    success: 'bg-[var(--ds-success-muted)] border-[var(--ds-success)]/20 text-[var(--ds-success)] shadow-[var(--ds-elevation-1)]',
    info: 'bg-[var(--ds-info-muted)] border-[var(--ds-accent)]/20 text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]',
    warning: 'bg-[var(--ds-warning-muted)] border-[var(--ds-warning)]/20 text-[var(--ds-warning)] shadow-[var(--ds-elevation-1)]',
  }[tone]

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={`flex items-start gap-2 rounded-[var(--ds-radius-xl)] border p-3 tn-body-sm leading-relaxed shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] ${styles}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="mt-0.5 flex-shrink-0">
        {tone === 'success' ? (
          <>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <path d="M22 4L12 14.01l-3-3" />
          </>
        ) : tone === 'error' ? (
          <>
            <circle cx="12" cy="12" r="10" />
            <path d="M15 9l-6 6M9 9l6 6" />
          </>
        ) : tone === 'warning' ? (
          <>
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <path d="M12 9v4M12 17h.01" />
          </>
        ) : (
          <>
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4M12 8h.01" />
          </>
        )}
      </svg>
      <span className="relative">{children}</span>
    </div>
  )
}

export function Divider({ className = '' }: { className?: string }) {
  return <div className={`h-[1px] bg-[var(--ds-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] ${className}`} role="separator" />
}

export function Textarea({ label, error, helperText, className = '', ...props }: { label?: string; error?: string; helperText?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  const inputId = props.id || id
  const describedBy = error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined
  return (
    <label className="block" htmlFor={inputId}>
      {label && <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-1.5 block">{label}</span>}
      <textarea
        {...props}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full bg-[var(--ds-gradient-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] px-4 py-3 text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-0 focus:border-[var(--ds-accent)] transition-all duration-300 resize-none tn-body ${error ? 'border-[var(--ds-error)]' : 'border-[var(--ds-border)] hover:border-[var(--ds-border-hover)]'} ${className}`}
      />
      {error && <span id={`${inputId}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
      {!error && helperText && <span id={`${inputId}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
    </label>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-[var(--ds-radius-pill)] transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] shadow-[var(--ds-elevation-1)] ${checked ? 'bg-[var(--ds-gradient-button)] shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)]' : 'bg-[var(--ds-surface-elevated)]'}`}
    >
      <span className={`block w-5 h-5 bg-white rounded-full shadow-[var(--ds-elevation-2)] transition-transform duration-300 ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  )
}

export function Tooltip({ children, text }: { children: ReactNode; text: string }) {
  return (
    <span className="relative group inline-flex">
      <span tabIndex={0} className="inline-flex outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] rounded-sm">{children}</span>
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 text-xs rounded-[var(--ds-radius-xl)] bg-[var(--ds-gradient-modal)] border border-[var(--ds-border)] text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50 tn-body-sm">
        {text}
      </span>
    </span>
  )
}

/* ===== Logo (minimal) ===== */
export function Logo({ size = 32, className = '', withLabel = true }: { size?: number; className?: string; withLabel?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <div className="rounded-[var(--ds-radius-xl)] bg-[var(--ds-gradient-button)] flex items-center justify-center shrink-0 shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] ring-1 ring-[var(--ds-border-accent)]/20" style={{ width: size, height: size }}>
        <svg width={Math.floor(size * 0.5)} height={Math.floor(size * 0.5)} viewBox="0 0 24 24" fill="none" stroke="var(--ds-accent-foreground)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.5" y="3.5" width="17" height="17" rx="5.5" />
          <path d="M10 8.5 15 12l-5 3.5z" fill="var(--ds-accent-foreground)" stroke="none" />
        </svg>
      </div>
      {withLabel && (
        <div className="min-w-0">
          <div className="text-lg font-bold tracking-tight text-[var(--ds-text-primary)] tn-h3">Tik<span className="text-[var(--ds-accent)] font-extrabold">NP</span></div>
        </div>
      )}
    </div>
  )
}

export function SearchInput({ value, onChange, placeholder = 'Search', className = '' }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={`relative w-full ${className}`}>
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full bg-[var(--ds-gradient-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] pl-10 pr-4 py-3 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-0 focus:border-[var(--ds-accent)] hover:border-[var(--ds-border-hover)] transition-all duration-300 shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)]"
      />
    </div>
  )
}

/* ===== New design components ===== */

export function StatCard({ label, value, change, icon, changePositive = true }: { label: string; value: string; change: string; icon: ReactNode; changePositive?: boolean }) {
  return (
    <div className="bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] p-4 shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)] transition-all duration-300 hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] hover:-translate-y-[1px]">
      <div className="tn-body-sm font-medium text-[var(--ds-text-secondary)] flex items-center gap-2">{icon} {label}</div>
      <div className="tn-h3 font-bold text-[var(--ds-text-primary)] mt-1 tn-nums">{value}</div>
      <div className={`tn-body-sm mt-1 ${changePositive ? 'text-[var(--ds-success)]' : 'text-[var(--ds-error)]'}`}>{change}</div>
    </div>
  )
}

export function SectionHeader({ title, subtitle, action, icon }: { title: string; subtitle?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 mb-4">
      <div className="flex items-center gap-2">
        {icon && <span className="text-[var(--ds-accent)]">{icon}</span>}
        <div>
          <h2 className="tn-h3">{title}</h2>
          {subtitle && <p className="tn-body-sm text-[var(--ds-text-muted)] mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}

export function SectionCard({ children, className = '', title, titleIcon }: { children: ReactNode; className?: string; title?: string; titleIcon?: ReactNode }) {
  return (
    <div className={`bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)] transition-all duration-300 hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] ${className}`}>
      {title && (
        <div className="p-4 border-b border-[var(--ds-border)]">
          <div className="flex items-center gap-2">
            {titleIcon && <span className="text-[var(--ds-accent)]">{titleIcon}</span>}
            <h3 className="tn-h3">{title}</h3>
          </div>
        </div>
      )}
      <div className="p-4">{children}</div>
    </div>
  )
}

export function FollowListItem({ user, onFollow }: { user: { id: string; name: string; username: string; avatar: string; verified?: boolean; isFollowing?: boolean }; onFollow?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-[var(--ds-radius-xl)] bg-[var(--ds-gradient-card)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-1),var(--ds-highlight-medium)] transition-all duration-300 hover:bg-[var(--ds-surface-hover)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:-translate-y-[1px]">
      <div className="flex items-center gap-3">
        <Avatar src={user.avatar} size={36} alt={user.name} status={user.isFollowing ? 'online' : undefined} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="tn-body-sm font-semibold text-[var(--ds-text-primary)] truncate">{user.name}</span>
            {user.verified && <VerifiedBadge className="ml-0.5" />}
          </div>
          <span className="tn-body-sm text-[var(--ds-text-muted)]">@{user.username}</span>
        </div>
      </div>
      <FollowButton isFollowing={user.isFollowing ?? false} onClick={onFollow} className="text-[11px] px-2.5 py-1" />
    </div>
  )
}

/* ===== Form Controls ===== */

export function Select({ label, error, helperText, options, placeholder, className = '', ...props }: { 
  label?: string; 
  error?: string; 
  helperText?: string; 
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
} & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  const selectId = props.id || id
  const describedBy = error ? `${selectId}-error` : helperText ? `${selectId}-help` : undefined
  return (
    <label className="block" htmlFor={selectId}>
      {label && <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-1.5 block">{label}</span>}
      <div className="relative">
        <select
          {...props}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full bg-[var(--ds-gradient-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] px-4 py-3 pr-10 text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-0 focus:border-[var(--ds-accent)] transition-all duration-300 tn-body appearance-none ${error ? 'border-[var(--ds-error)]' : 'border-[var(--ds-border)] hover:border-[var(--ds-border-hover)]'} ${className}`}
        >
          {placeholder && <option value="" disabled>{placeholder}</option>}
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <svg className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </div>
      {error && <span id={`${selectId}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
      {!error && helperText && <span id={`${selectId}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
    </label>
  )
}

export function Checkbox({ label, error, helperText, className = '', ...props }: { 
  label?: string; 
  error?: string; 
  helperText?: string; 
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const inputId = props.id || id
  const describedBy = error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined
  return (
    <label className="flex items-start gap-3 cursor-pointer" htmlFor={inputId}>
      <input
        {...props}
        type="checkbox"
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-4 h-4 mt-0.5 rounded-[var(--ds-radius-sm)] border-[var(--ds-border)] text-[var(--ds-accent)] bg-[var(--ds-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:ring-offset-2 focus:ring-offset-[var(--ds-bg)] transition-colors duration-150 ${error ? 'border-[var(--ds-error)]' : ''} ${className}`}
      />
      <div>
        {label && <span className="tn-body text-[var(--ds-text-primary)]">{label}</span>}
        {error && <span id={`${inputId}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
        {!error && helperText && <span id={`${inputId}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
      </div>
    </label>
  )
}

export function Radio({ label, error, helperText, className = '', ...props }: { 
  label?: string; 
  error?: string; 
  helperText?: string; 
  className?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  const inputId = props.id || id
  const describedBy = error ? `${inputId}-error` : helperText ? `${inputId}-help` : undefined
  return (
    <label className="flex items-center gap-3 cursor-pointer" htmlFor={inputId}>
      <input
        {...props}
        type="radio"
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-4 h-4 rounded-full border-[var(--ds-border)] text-[var(--ds-accent)] bg-[var(--ds-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:ring-offset-2 focus:ring-offset-[var(--ds-bg)] transition-colors duration-150 ${error ? 'border-[var(--ds-error)]' : ''} ${className}`}
      />
      <div>
        {label && <span className="tn-body text-[var(--ds-text-primary)]">{label}</span>}
        {error && <span id={`${inputId}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
        {!error && helperText && <span id={`${inputId}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
      </div>
    </label>
  )
}

export function RadioGroup({ label, options, value, onChange, error, helperText, className = '', orientation = 'vertical' }: {
  label?: string;
  options: { value: string; label: string; hint?: string }[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  helperText?: string;
  className?: string;
  orientation?: 'vertical' | 'horizontal';
}) {
  const id = useId()
  const describedBy = error ? `${id}-error` : helperText ? `${id}-help` : undefined
  return (
    <fieldset className={className} aria-invalid={error ? true : undefined} aria-describedby={describedBy}>
      {label && <legend className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-2">{label}</legend>}
      <div className={orientation === 'horizontal' ? 'flex gap-6' : 'space-y-2'}>
        {options.map(opt => (
          <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name={id}
              value={opt.value}
              checked={value === opt.value}
              onChange={(e) => onChange(e.target.value)}
              className="w-4 h-4 rounded-full border-[var(--ds-border)] text-[var(--ds-accent)] bg-[var(--ds-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:ring-offset-2 focus:ring-offset-[var(--ds-bg)] transition-colors duration-150"
            />
            <div>
              <span className="tn-body text-[var(--ds-text-primary)]">{opt.label}</span>
              {opt.hint && <span className="tn-body-sm text-[var(--ds-text-muted)] ml-2">({opt.hint})</span>}
            </div>
          </label>
        ))}
      </div>
      {error && <span id={`${id}-error`} className="tn-body-sm text-[var(--ds-error)] mt-1 block">{error}</span>}
      {!error && helperText && <span id={`${id}-help`} className="tn-body-sm text-[var(--ds-text-muted)] mt-1 block">{helperText}</span>}
    </fieldset>
  )
}

/* ===== Dropdown / Popover ===== */

type DropdownTrigger = ReactNode | ((state: { open: boolean; onClick: () => void }) => ReactNode)

export function Dropdown({ trigger, items, align = 'right', className = '' }: {
  trigger: DropdownTrigger;
  items: { label: string; onClick?: () => void; icon?: ReactNode; danger?: boolean; disabled?: boolean; dividerBefore?: boolean }[];
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setOpen(false)
      }
      document.addEventListener('keydown', handleKeyDown)
      return () => {
        document.removeEventListener('mousedown', handleClickOutside)
        document.removeEventListener('keydown', handleKeyDown)
      }
    }
  }, [open])

  const itemStyle = 'px-3 py-2 tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-200 flex items-center gap-2 rounded-[var(--ds-radius-sm)]'
  const dangerStyle = 'text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)] hover:shadow-[var(--ds-elevation-1)]'
  const disabledStyle = 'opacity-50 cursor-not-allowed'

  const renderTrigger = () => {
    if (typeof trigger === 'function') {
      return trigger({ open, onClick: () => setOpen(o => !o) })
    }
    return (
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="inline-flex items-center gap-1"
        aria-haspopup="true"
        aria-expanded={open}
      >
        {trigger}
        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
    )
  }

  return (
    <div ref={wrapperRef} className={`relative inline-block ${className}`}>
      <div>{renderTrigger()}</div>
      {open && (
        <div
          className={`bg-[var(--ds-gradient-modal)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] py-2 ${align === 'right' ? 'right-0' : 'left-0'} mt-2 animate-fadein animate-in fade-in duration-200 ease-out`}
          role="menu"
        >
          {items.map((item, index) => (
            <Fragment key={index}>
              {item.dividerBefore && <div className="h-px bg-[var(--ds-border)] my-1" role="separator" />}
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => { item.onClick?.(); setOpen(false) }}
                disabled={item.disabled}
                className={`w-full text-left ${itemStyle} ${item.danger ? dangerStyle : ''} ${item.disabled ? disabledStyle : ''}`}
              >
                {item.icon && <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>}
                {item.label}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}

/* Icons used inline - none currently */

/* ===== Table ===== */

export function Table({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse ${className}`}>
        {children}
      </table>
    </div>
  )
}

export function TableHeader({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <thead className={className}>{children}</thead>
}

export function TableBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <tbody className={className}>{children}</tbody>
}

export function TableRow({ children, className = '', selected = false, striped = false, index }: { children: ReactNode; className?: string; selected?: boolean; striped?: boolean; index?: number }) {
  const isEven = index !== undefined ? index % 2 === 0 : false
  return (
    <tr className={`border-b border-[var(--ds-border)] transition-all duration-200 hover:bg-[var(--ds-surface-hover)] ${selected ? 'bg-[var(--ds-surface-elevated)]' : striped && isEven ? 'bg-[var(--ds-surface-elevated)]' : ''} ${className}`}>
      {children}
    </tr>
  )
}

export function TableHead({ children, className = '', align = 'left', width }: { children: ReactNode; className?: string; align?: 'left' | 'center' | 'right'; width?: string }) {
  return (
    <th className={`tn-body-sm font-semibold text-[var(--ds-text-secondary)] pb-2 text-[var(--ds-text-secondary)] uppercase tracking-wide text-${align} ${className}`} style={{ width }}>
      {children}
    </th>
  )
}

export function TableCell({ children, className = '', align = 'left' }: { children: ReactNode; className?: string; align?: 'left' | 'center' | 'right' }) {
  return <td className={`tn-body text-[var(--ds-text-primary)] py-4 text-${align} ${className}`}>{children}</td>
}

/* ===== Pagination ===== */

export function Pagination({ currentPage, totalPages, onPageChange, className = '', showFirstLast = true, showPrevNext = true, maxVisible = 5 }: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
  showFirstLast?: boolean;
  showPrevNext?: boolean;
  maxVisible?: number;
}) {
  if (totalPages <= 1) return null

  const pages: (number | 'ellipsis')[] = []
  const half = Math.floor(maxVisible / 2)

  let start = Math.max(2, currentPage - half)
  let end = Math.min(totalPages - 1, currentPage + half)

  if (end - start + 1 < maxVisible) {
    if (start === 2) end = Math.min(totalPages - 1, start + maxVisible - 1)
    else if (end === totalPages - 1) start = Math.max(2, end - maxVisible + 1)
  }

  if (showFirstLast) pages.push(1)
  if (start > 2) pages.push('ellipsis')
  for (let i = start; i <= end; i++) pages.push(i)
  if (end < totalPages - 1) pages.push('ellipsis')
  if (showFirstLast && totalPages > 1) pages.push(totalPages)

  const btn = (page: number, label: ReactNode, disabled = false, ariaLabel?: string) => (
    <button
      type="button"
      onClick={() => !disabled && onPageChange(page)}
      disabled={disabled}
      aria-label={ariaLabel}
      aria-current={page === currentPage ? 'page' : undefined}
      className={`px-3 py-1.5 tn-body-sm font-medium rounded-[var(--ds-radius-md)] transition-colors duration-150 ${disabled ? 'opacity-50 cursor-not-allowed' : page === currentPage ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)]'}`}
    >
      {label}
    </button>
  )

  return (
    <nav className={`flex items-center gap-1 ${className}`} aria-label="Pagination">
      {showPrevNext && btn(currentPage - 1, <span aria-hidden="true">«</span>, currentPage === 1, 'Previous page')}
      {pages.map((p, i) => p === 'ellipsis' ? (
        <span key={`ellipsis-${i}`} className="px-2 tn-body-sm text-[var(--ds-text-muted)]" aria-hidden="true">…</span>
      ) : (
        btn(p, p, false, `Page ${p}`)
      ))}
      {showPrevNext && btn(currentPage + 1, <span aria-hidden="true">»</span>, currentPage === totalPages, 'Next page')}
    </nav>
  )
}