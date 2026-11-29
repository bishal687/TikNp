import { CheckCircle2, Clock, XCircle, Ban } from 'lucide-react'

interface StatusBadgeProps {
  status: string
  className?: string
}

const ICONS: Record<string, React.ReactNode> = {
  completed: <CheckCircle2 size={12} className="text-[var(--ds-success)]" />,
  pending: <Clock size={12} className="text-[var(--ds-warning)]" />,
  failed: <XCircle size={12} className="text-[var(--ds-error)]" />,
  cancelled: <Ban size={12} className="text-[var(--ds-text-muted)]" />,
  refunded: <CheckCircle2 size={12} className="text-[var(--ds-success)]" />,
}

const BGS: Record<string, string> = {
  completed: 'bg-[var(--ds-success)]/10',
  pending: 'bg-[var(--ds-warning)]/10',
  failed: 'bg-[var(--ds-error)]/10',
  cancelled: 'bg-[var(--ds-surface-elevated)]',
  refunded: 'bg-[var(--ds-success)]/10',
}

const TEXTS: Record<string, string> = {
  completed: 'text-[var(--ds-success)]',
  pending: 'text-[var(--ds-warning)]',
  failed: 'text-[var(--ds-error)]',
  cancelled: 'text-[var(--ds-text-muted)]',
  refunded: 'text-[var(--ds-success)]',
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const key = status.toLowerCase()
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${BGS[key] || 'bg-[var(--ds-glass)]'} ${TEXTS[key] || 'text-[var(--ds-text-muted)]'} border-[var(--ds-border)] ${className}`}
    >
      {ICONS[key]}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  )
}
