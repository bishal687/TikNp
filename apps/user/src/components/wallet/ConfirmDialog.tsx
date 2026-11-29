import { useState, useCallback, type ReactNode } from 'react'
import { Dialog } from '../ui'
import { AlertCircle } from 'lucide-react'

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  children,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void | Promise<void>
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  children?: ReactNode
}) {
  const [confirming, setConfirming] = useState(false)

  const handleConfirm = useCallback(async () => {
    setConfirming(true)
    try {
      await onConfirm()
    } finally {
      setConfirming(false)
    }
  }, [onConfirm])

  if (!open) return null

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {description && (
        <p className="text-sm text-[var(--ds-text-muted)] mb-6">{description}</p>
      )}
      {children}
      <div className="flex items-center justify-end gap-2 pt-4 border-t border-[var(--ds-border)]">
        <button
          onClick={onClose}
          disabled={confirming || loading}
          className="px-4 py-2 rounded-full text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-glass)] transition disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          onClick={handleConfirm}
          disabled={confirming || loading}
          className={`px-5 py-2 rounded-full font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
            danger
              ? 'bg-[var(--ds-error)] text-[var(--ds-text-inverse)] hover:bg-red-600 shadow-lg shadow-[var(--ds-error)]/20'
              : 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] hover:bg-[var(--ds-accent-hover)]'
          }`}
        >
          {confirming ? <AlertCircle size={14} className="animate-spin" /> : confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
