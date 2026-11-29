import { useState, useRef, useEffect } from 'react'
import { FormUploadIcon, FormCloseIcon, FormSuccessIcon, FormErrorIcon, LoadingIcon, VideoIcon } from '../icons'
import { Button } from '../ui'
import { formatBytes } from '../../hooks/video-upload-flow'

const MAX_FILE_SIZE = 100 * 1024 * 1024
const MAX_DURATION_SECONDS = 60
const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/quicktime', 'video/webm']

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

export function VideoDropzone({
  file,
  duration,
  error,
  step,
  onSelectFile,
  onRemoveFile,
  isUploading,
}: {
  file: File | null
  duration: number | null
  error: string | null
  step: 'idle' | 'selecting' | 'uploading' | 'processing' | 'publishing' | 'success' | 'error'
  onSelectFile: (file: File | null) => Promise<void>
  onRemoveFile: () => void
  isUploading: boolean
}) {
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onDragEnter = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
    const onDragOver = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(true) }
    const onDragLeave = (e: DragEvent) => { e.preventDefault(); e.stopPropagation(); setDragActive(false) }
    const onDrop = async (e: DragEvent) => {
      e.preventDefault(); e.stopPropagation(); setDragActive(false)
      const f = e.dataTransfer?.files?.[0] ?? null
      if (f) await onSelectFile(f)
    }
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [onSelectFile])

  const handleBrowse = () => { inputRef.current?.click() }

  const handleInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    if (f) await onSelectFile(f)
    e.target.value = ''
  }

  const mime = file?.type.toLowerCase() ?? ''
  const validMime = ALLOWED_VIDEO_MIME_TYPES.includes(mime)
  const oversized = !!file && file.size > MAX_FILE_SIZE
  const tooLong = duration !== null && duration > MAX_DURATION_SECONDS

  const dropzoneState = step === 'uploading' || step === 'processing' || step === 'publishing'
    ? 'uploading'
    : step === 'success'
      ? 'success'
      : step === 'error'
        ? 'error'
        : dragActive ? 'drag-over' : 'default'

  const isErrorState = !!error || (file ? (!validMime || oversized || tooLong) : false)

  const zoneClass = {
    'drag-over': 'border-[var(--ds-accent)] bg-[color-mix(in_srgb,var(--ds-accent-muted)_70%,var(--ds-card))] shadow-[var(--ds-card-depth-hover),var(--ds-shadow-glow)] -translate-y-[1px]',
    uploading: 'border-[color-mix(in_srgb,var(--ds-accent)_35%,var(--ds-border))] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]',
    success: 'border-[color-mix(in_srgb,var(--ds-success)_35%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-success-muted)_45%,var(--ds-card))] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]',
    error: 'border-[color-mix(in_srgb,var(--ds-error)_35%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-error-muted)_40%,var(--ds-card))] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]',
    default: `${panel3d} hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:-translate-y-[1px]`,
  }[dropzoneState]

  const badgeClass = {
    uploading: 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_20%,transparent)]',
    success: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)]',
    error: 'bg-[var(--ds-error-muted)] text-[var(--ds-error)] border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)]',
    default: 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_20%,transparent)]',
    'drag-over': 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_20%,transparent)]',
  }[dropzoneState]

  const iconShell = dropzoneState === 'success'
    ? 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)]'
    : dropzoneState === 'error'
      ? 'bg-[var(--ds-error-muted)] text-[var(--ds-error)] border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)]'
      : 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]'

  const label = dropzoneState === 'uploading' ? 'Uploading' : dropzoneState === 'success' ? 'Uploaded' : dropzoneState === 'error' ? 'Needs attention' : dragActive ? 'Drop to upload' : 'Select file'

  return (
    <div className="space-y-4">
      <div
        onDragEnter={(e) => { e.preventDefault(); setDragActive(true) }}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true) }}
        onDragLeave={(e) => { e.preventDefault(); setDragActive(false) }}
        onDrop={async (e) => {
          e.preventDefault(); setDragActive(false)
          const f = e.dataTransfer.files?.[0] ?? null
          if (f) await onSelectFile(f)
        }}
        className={`relative rounded-[var(--ds-radius-2xl)] p-4 sm:p-6 text-center transition-all duration-[var(--ds-motion-base)] ease-out cursor-pointer group border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${zoneClass}`}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleBrowse() } }}
        onClick={handleBrowse}
        aria-label="Drag and drop or browse to select a video file"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--ds-accent)_10%,transparent),transparent_62%)]" />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border tn-caption font-semibold shadow-[var(--ds-elevation-1)] ${badgeClass}`}>
            {dropzoneState === 'uploading' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--ds-accent)] animate-pulse" aria-hidden="true" />}
            {label}
          </span>

          <div className={`w-18 h-18 sm:w-20 sm:h-20 rounded-[var(--ds-radius-xl)] flex items-center justify-center border shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] transition-transform duration-[var(--ds-motion-base)] group-hover:scale-[1.02] ${iconShell}`}>
            {dropzoneState === 'uploading' ? <LoadingIcon size={30} color="accent" className="animate-spin" duotone={false} />
              : dropzoneState === 'success' ? <FormSuccessIcon size={30} color="success" duotone={false} />
              : dropzoneState === 'error' ? <FormErrorIcon size={30} color="error" duotone={false} />
              : <FormUploadIcon size={30} color="accent" />}
          </div>

          {!file && (
            <>
              <div className="space-y-1.5">
                <p className="tn-h4 text-[var(--ds-text-primary)] max-md:text-sm">Select video to upload</p>
                <p className="tn-body-sm text-[var(--ds-text-muted)] max-w-md mx-auto max-md:hidden">Drag and drop your video here, or browse to choose a file from your device.</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 tn-caption text-[var(--ds-text-muted)] max-md:gap-1">
                <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 px-2.5 py-1 shadow-[var(--ds-elevation-1)] max-md:px-2 max-md:py-0.5 max-md:text-[10px]">MP4, MOV, WebM</span>
                <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 px-2.5 py-1 shadow-[var(--ds-elevation-1)] max-md:px-2 max-md:py-0.5 max-md:text-[10px]">Max 60 seconds</span>
                <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 px-2.5 py-1 shadow-[var(--ds-elevation-1)] max-md:px-2 max-md:py-0.5 max-md:text-[10px]">Max 100 MB</span>
              </div>
              <Button variant="secondary" type="button" onClick={(e) => { e.stopPropagation(); handleBrowse() }} className="mt-1 max-md:min-h-11 max-md:px-5 max-md:text-sm">Browse file</Button>
            </>
          )}

          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/*"
            className="hidden"
            onChange={handleInputChange}
            aria-label="Video file input"
          />
        </div>

        {file && (
          <div className="relative z-10 mt-5 flex items-center gap-3 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/75 px-4 py-3 text-left shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] max-md:flex-col max-md:items-start max-md:gap-2 max-md:px-3 max-md:py-2">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)] max-md:h-10 max-md:w-10">
              <VideoIcon size="lg" color="accent" duotone={false} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate tn-body-sm font-medium text-[var(--ds-text-primary)] max-md:text-xs">{file.name}</p>
              <p className="tn-caption text-[var(--ds-text-muted)] max-md:text-[10px]">{formatBytes(file.size)}{duration !== null ? ` · ${Math.floor(duration)}s` : ''}</p>
            </div>
            <div className="flex shrink-0 gap-2 max-md:gap-1">
              <Button
                variant="ghost"
                onClick={(e) => { e.stopPropagation(); onRemoveFile() }}
                className="text-[var(--ds-error)] hover:text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)] max-md:min-h-11 max-md:px-3 max-md:py-2 max-md:text-[10px]"
                aria-label="Remove video"
                disabled={isUploading}
              >
                <FormCloseIcon size={16} duotone={false} />
              </Button>
              <Button
                variant="outline"
                onClick={(e) => { e.stopPropagation(); inputRef.current?.click() }}
                disabled={isUploading}
                className="max-md:min-h-11 max-md:px-3 max-md:py-2 max-md:text-[10px]"
              >
                Replace
              </Button>
            </div>
          </div>
        )}
      </div>

      {file && (
        <div className="flex items-center gap-2 px-1 tn-body-sm text-[var(--ds-text-muted)] max-md:text-xs max-md:px-0">
          <span className={`h-2 w-2 rounded-full ${validMime && !oversized && !tooLong ? 'bg-[var(--ds-success)] shadow-[0_0_0_3px_var(--ds-success-muted)]' : 'bg-[var(--ds-error)] shadow-[0_0_0_3px_var(--ds-error-muted)]'}`} aria-hidden="true" />
          <span>
            {validMime ? 'Valid video format' : 'Invalid format'}
            {duration !== null ? ` · ${Math.floor(duration)}s${duration > MAX_DURATION_SECONDS ? ' (max 60s)' : ''}` : ''}
            {` · ${formatBytes(file.size)}`}
            {oversized ? ' · exceeds 100 MB limit' : ''}
          </span>
        </div>
      )}

      {isErrorState && (
        <div className="rounded-[var(--ds-radius-xl)] border border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))] bg-[var(--ds-error-muted)] px-4 py-3 tn-body-sm text-[var(--ds-error)] shadow-[var(--ds-elevation-1)]" role="alert">
          {error || (!validMime && 'Unsupported file type. Use MP4, MOV, or WebM.') ||
            (oversized && `File exceeds ${formatBytes(MAX_FILE_SIZE)} limit.`) ||
            (tooLong && `Video exceeds ${MAX_DURATION_SECONDS} seconds.`)}
        </div>
      )}
    </div>
  )
}
