import { createContext, useContext, useCallback, useState, type ReactNode } from 'react'

export type ToastVariant = 'default' | 'success' | 'error' | 'warning'

export interface Toast {
  id: string
  message: string
  variant: ToastVariant
  duration: number
}

interface ToastContextType {
  toasts: Toast[]
  toast: (message: string, options?: { variant?: ToastVariant; duration?: number }) => string
  dismiss: (id: string) => void
  dismissAll: () => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

let nextId = 0

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const toast = useCallback((message: string, options: { variant?: ToastVariant; duration?: number } = {}): string => {
    const id = `toast-${++nextId}`
    const newToast: Toast = {
      id,
      message,
      variant: options.variant ?? 'default',
      duration: options.duration ?? 4000,
    }
    setToasts((prev) => [...prev, newToast])
    const timer = window.setTimeout(() => {
      dismiss(id)
    }, newToast.duration)
    ;(newToast as any).__timer = timer
    return id
  }, [])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => {
      const target = prev.find((t) => t.id === id)
      if (target && (target as any).__timer) {
        window.clearTimeout((target as any).__timer)
      }
      return prev.filter((t) => t.id !== id)
    })
  }, [])

  const dismissAll = useCallback(() => {
    toasts.forEach((t) => {
      if ((t as any).__timer) window.clearTimeout((t as any).__timer)
    })
    setToasts([])
  }, [toasts])

  const value: ToastContextType = { toasts, toast, dismiss, dismissAll }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastList toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

function ToastList({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto glass-elevated text-[var(--ds-text-primary)] px-5 py-3.5 rounded-full shadow-2xl shadow-black/60 flex items-center gap-3 min-w-[260px] border border-[var(--ds-border)]"
          style={{
            borderLeftColor:
              t.variant === 'success' ? 'var(--color-success)' : t.variant === 'error' ? 'var(--color-error)' : t.variant === 'warning' ? 'var(--color-warning)' : 'var(--color-brand)',
            borderLeftWidth: '4px',
          }}
        >
          <span className="text-sm font-medium">{t.message}</span>
          <button
            onClick={() => onDismiss(t.id)}
            className="text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] transition shrink-0"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
