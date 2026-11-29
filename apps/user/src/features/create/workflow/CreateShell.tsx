import type { ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, Check, LoaderCircle, X } from 'lucide-react'
import { CREATE_STAGES, type CreatePersistenceStatus, type CreateStage } from './model'

const STAGE_COPY: Record<CreateStage, { title: string; label: string }> = {
  source: { title: 'Create a Short', label: 'Choose your video' },
  editor: { title: 'Edit your Short', label: 'Make it yours' },
  preview: { title: 'Preview your Short', label: 'Review the export' },
  details: { title: 'Post your Short', label: 'Caption and visibility' },
  result: { title: 'Short published', label: 'Your video is live' },
}

export function CreateStageProgress({ stage }: { stage: CreateStage }) {
  const currentIndex = CREATE_STAGES.indexOf(stage)
  return (
    <div className="create-v1-progress flex shrink-0 items-center gap-1" aria-label={`Creation progress: step ${currentIndex + 1} of ${CREATE_STAGES.length}`}>
      {CREATE_STAGES.map((item, index) => (
        <span
          key={item}
          aria-hidden="true"
          className={`h-1 rounded-full transition-colors ${index === currentIndex ? 'w-5 bg-[var(--create-primary)]' : index < currentIndex ? 'w-3 bg-[var(--create-secondary)]' : 'w-3 bg-white/15'}`}
        />
      ))}
    </div>
  )
}

export function CreateShell({
  stage,
  children,
  onBack,
  onClose,
  notice,
  error,
  persistenceStatus = 'idle',
}: {
  stage: CreateStage
  children: ReactNode
  onBack?: () => void
  onClose: () => void
  notice?: string | null
  error?: string | null
  persistenceStatus?: CreatePersistenceStatus
}) {
  const copy = STAGE_COPY[stage]
  return (
    <div className="create-v1 create-workflow-shell flex h-dvh min-h-0 flex-col overflow-hidden bg-[var(--create-bg)] text-white">
      <header className="relative z-20 flex min-h-[calc(72px+var(--ds-safe-top))] shrink-0 items-center gap-3 border-b border-white/10 bg-[var(--create-bg)] px-3 pt-[var(--ds-safe-top)] sm:px-5">
        <button
          type="button"
          onClick={onBack ?? onClose}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]"
          aria-label={stage === 'source' ? 'Close Create' : 'Go back'}
        >
          <ArrowLeft size={21} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[13px] font-bold leading-tight sm:truncate sm:text-base">{copy.title}</h1>
            {persistenceStatus === 'saving' && <LoaderCircle size={13} className="animate-spin text-white/45" aria-label="Saving session" />}
            {persistenceStatus === 'saved' && <Check size={13} className="text-emerald-400" aria-label="Session saved on this device" />}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-white/50">Step {CREATE_STAGES.indexOf(stage) + 1} of {CREATE_STAGES.length} · {copy.label}</p>
        </div>
        <CreateStageProgress stage={stage} />
        <button
          type="button"
          onClick={onClose}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] text-white transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--create-primary)]"
          aria-label="Close Create"
        >
          <X size={20} />
        </button>
      </header>

      {notice && (
        <div role="status" className="flex shrink-0 items-start gap-2 border-b border-amber-400/20 bg-amber-950/70 px-4 py-2.5 text-xs leading-relaxed text-amber-100">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div role="alert" className="flex shrink-0 items-start gap-2 border-b border-red-400/20 bg-red-950/70 px-4 py-2.5 text-xs leading-relaxed text-red-100">
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(20px+var(--ds-safe-bottom))]">
        {children}
      </main>
    </div>
  )
}
