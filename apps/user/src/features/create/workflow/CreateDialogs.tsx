import { useEffect, useRef } from 'react'
import { AlertTriangle, LoaderCircle, X } from 'lucide-react'

export function CreateDiscardDialog({
  open,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cancelRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault()
        onCancel()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
      const first = focusable?.[0]
      const last = focusable?.[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [busy, onCancel, open])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[120] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" role="presentation">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-discard-title"
        aria-describedby="create-discard-description"
        className="w-full max-w-sm rounded-3xl border border-white/10 bg-[var(--create-surface)] p-5 text-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-red-500/15 text-red-300">
            <AlertTriangle size={21} />
          </div>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="grid h-11 w-11 place-items-center rounded-full text-white/55 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)] disabled:opacity-40"
            aria-label="Keep editing"
          >
            <X size={19} />
          </button>
        </div>
        <h2 id="create-discard-title" className="mt-4 text-lg font-bold">Discard this Short?</h2>
        <p id="create-discard-description" className="mt-2 text-sm leading-relaxed text-white/60">
          Your selected media and edits will be removed from this device. This cannot be undone.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="min-h-11 flex-1 rounded-xl border border-white/15 bg-white/[0.06] px-4 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)] disabled:opacity-40"
          >
            Keep editing
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="min-h-11 flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--create-primary)] px-4 text-sm font-bold text-white hover:bg-[var(--create-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-secondary)] disabled:opacity-60"
          >
            {busy && <LoaderCircle size={16} className="animate-spin" />}
            Discard
          </button>
        </div>
      </div>
    </div>
  )
}
