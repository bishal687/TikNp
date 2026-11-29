import { ArrowRight, Check, Plus } from 'lucide-react'
import type { CreatePersistenceStatus, CreateTerminalResult } from './model'
import { CreateShell } from './CreateShell'

export function CreateResultStage({
  result,
  notice,
  persistenceStatus,
  onView,
  onStartAnother,
  onClose,
}: {
  result: CreateTerminalResult
  notice: string | null
  persistenceStatus: CreatePersistenceStatus
  onView: () => void
  onStartAnother: () => void
  onClose: () => void
}) {
  return (
    <CreateShell
      stage="result"
      onClose={onClose}
      notice={notice}
      persistenceStatus={persistenceStatus}
    >
      <div className="create-v1-enter mx-auto flex min-h-full w-full max-w-xl flex-col items-center justify-center px-5 py-10 text-center" data-post-id={result.postId}>
        <div className="create-v1-success grid h-20 w-20 place-items-center rounded-full border border-emerald-400/25 bg-emerald-400/10 text-emerald-300" style={{boxShadow:'0 0 60px rgba(52,211,153,0.18), 0 0 90px rgba(242,56,104,0.12)'}}>
          <Check size={38} strokeWidth={2.5} />
        </div>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Upload complete</p>
        <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Your Short is published</h2>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/55">
          The video finished processing and publishing. You can watch it now or start another Short.
        </p>
        <div className="mt-8 flex w-full flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onView}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--create-primary)] px-5 text-sm font-bold text-white hover:bg-[var(--create-secondary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-secondary)]"
          >
            View Short <ArrowRight size={17} />
          </button>
          <button
            type="button"
            onClick={onStartAnother}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]"
          >
            <Plus size={17} /> Create another
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-11 px-4 text-sm font-semibold text-white/55 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]"
        >
          Done
        </button>
      </div>
    </CreateShell>
  )
}
