import { FormErrorIcon, FormSuccessIcon, LoadingIcon } from '../icons'
import { Button } from '../ui'
import { formatBytes } from '../../hooks/video-upload-flow'

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

export function UploadProgress({
  percent,
  uploadedBytes,
  totalBytes,
  speed,
  eta,
  step,
  error,
  onRetry,
  onCancel,
}: {
  percent: number
  uploadedBytes: number
  totalBytes: number
  speed: string
  eta: string
  step: 'idle' | 'selecting' | 'uploading' | 'processing' | 'publishing' | 'success' | 'error'
  error: string | null
  onRetry: () => void
  onCancel: () => void
}) {
  const isUploading = step === 'uploading' || step === 'processing' || step === 'publishing'

  if (step === 'success') {
    return (
      <div className={`rounded-[var(--ds-radius-xl)] p-4 sm:p-5 ${panel3d} border-[color-mix(in_srgb,var(--ds-success)_28%,var(--ds-border))]`} role="status" aria-live="polite">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-success-muted)] text-[var(--ds-success)] border border-[color-mix(in_srgb,var(--ds-success)_18%,transparent)] shadow-[var(--ds-elevation-1)]">
            <FormSuccessIcon size={20} color="success" duotone={false} />
          </div>
          <div className="min-w-0">
            <p className="tn-body font-semibold text-[var(--ds-text-primary)]">Upload complete</p>
            <p className="tn-body-sm text-[var(--ds-text-muted)]">Your video was uploaded and processed successfully.</p>
          </div>
        </div>
      </div>
    )
  }

  if (step === 'error') {
    return (
      <div className={`rounded-[var(--ds-radius-xl)] p-4 sm:p-5 ${panel3d} border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))]`} role="alert">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-error-muted)] text-[var(--ds-error)] border border-[color-mix(in_srgb,var(--ds-error)_18%,transparent)] shadow-[var(--ds-elevation-1)]">
            <FormErrorIcon size={20} color="error" duotone={false} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="tn-body font-semibold text-[var(--ds-text-primary)]">Upload failed</p>
            <p className="tn-body-sm text-[var(--ds-text-muted)] break-words">{error || 'An error occurred during upload.'}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={onRetry}>Retry</Button>
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        </div>
      </div>
    )
  }

  if (!isUploading) return null

  const stepLabel = step === 'uploading' ? 'Uploading video' : step === 'processing' ? 'Processing video' : 'Publishing'
  const stepDetail = step === 'uploading'
    ? 'Sending your video securely.'
    : step === 'processing'
      ? 'Processing your media before publishing.'
      : 'Finalizing your post.'

  return (
    <div className={`rounded-[var(--ds-radius-xl)] p-4 sm:p-5 ${panel3d}`} role="status" aria-live="polite">
      <div className="flex items-start justify-between gap-3 mb-3 max-md:flex-col max-md:items-start max-md:gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)] shadow-[var(--ds-elevation-1)] max-md:h-10 max-md:w-10">
            <LoadingIcon size={20} color="accent" className="animate-spin" duotone={false} />
          </div>
          <div className="min-w-0">
            <p className="tn-body font-semibold text-[var(--ds-text-primary)] max-md:text-sm">{stepLabel}</p>
            <p className="tn-body-sm text-[var(--ds-text-muted)] max-md:text-[10px] max-md:hidden">{stepDetail}</p>
          </div>
        </div>
        <span className="tn-body-sm font-mono tn-nums text-[var(--ds-accent)] shrink-0 max-md:text-[10px]">{percent}%</span>
      </div>

      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border-subtle)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.08)]" aria-hidden="true">
        <div className="h-full rounded-full bg-[var(--ds-gradient-primary)] shadow-[var(--ds-shadow-glow)] transition-[width] duration-[var(--ds-motion-base)] ease-out" style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 tn-caption text-[var(--ds-text-muted)] max-md:text-[10px] max-md:justify-center">
        <span>{formatBytes(uploadedBytes)} / {formatBytes(totalBytes)}</span>
        <span className="max-md:hidden flex items-center gap-2">
          <span>{speed !== '--' ? speed : 'Calculating speed...'}</span>
          {eta !== '--' ? <span>· ETA {eta}</span> : null}
        </span>
      </div>

      <div className="mt-4 pt-4 border-t border-[var(--ds-border)]">
        <Button variant="ghost" onClick={onCancel} className="text-[var(--ds-text-secondary)] max-md:min-h-11 max-md:px-4 max-md:py-2 max-md:text-sm">Cancel</Button>
      </div>
    </div>
  )
}
