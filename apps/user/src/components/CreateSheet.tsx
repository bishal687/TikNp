import { useEffect, useId, useRef } from 'react'
import { CloseIcon, ForwardIcon, LiveIcon, VideoIcon } from './icons'

export function CreateSheet({
  open,
  onClose,
  onCreate,
  onGoLive,
}: {
  open: boolean
  onClose: () => void
  onCreate: () => void
  onGoLive: () => void
}) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const getFocusable = () => Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])') ?? [],
    )
    getFocusable()[0]?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = getFocusable()
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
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
  }, [open, onClose])

  if (!open) return null

  const actionClass = 'group flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-left transition duration-200 hover:border-[#F23868]/35 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F23868]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#14161C] active:scale-[0.98]'

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-sm md:hidden" onClick={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="max-h-[90dvh] w-full max-w-md animate-slide-up overflow-y-auto rounded-t-3xl border border-white/10 bg-[#14161C] p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-2xl"
        onClick={event => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 id={titleId} className="text-base font-black tracking-wide text-white">Create</h2>
            <p id={descriptionId} className="mt-1 text-xs text-white/50">Share a moment or start a stream</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F23868]/70"
            aria-label="Close create menu"
          >
            <CloseIcon size="lg" color="inherit" duotone={false} className="text-white/80" />
          </button>
        </div>

        <div className="space-y-2">
          <button type="button" className={actionClass} onClick={onCreate}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#F23868]/25 bg-[#F23868]/10 text-[#F23868]">
              <VideoIcon size="xl" color="inherit" duotone={false} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-white">Create short</span>
              <span className="mt-0.5 block text-[11px] text-white/50">Record a video, then publish</span>
            </span>
            <ForwardIcon size="md" color="inherit" duotone={false} className="shrink-0 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-[#F23868]" />
          </button>

          <button type="button" className={actionClass} onClick={onGoLive}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#F23868]/25 bg-[#F23868]/10 text-[#F23868]">
              <LiveIcon size="xl" color="inherit" duotone={false} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-white">Go LIVE</span>
              <span className="mt-0.5 block text-[11px] text-white/50">Set up your camera and start streaming</span>
            </span>
            <ForwardIcon size="md" color="inherit" duotone={false} className="shrink-0 text-white/30 transition group-hover:translate-x-0.5 group-hover:text-[#F23868]" />
          </button>
        </div>
      </div>
    </div>
  )
}
