import { FormGlobeIcon, FormUsersIcon, FormLockIcon, FormInfoIcon, FormSparklesIcon } from '../icons'
import { Button, Textarea, Badge } from '../ui'

const MAX_CAPTION_LENGTH = 4000

type VisibilityOption = 'public' | 'followers_only' | 'private'

const VISIBILITY_OPTIONS: Array<{ value: VisibilityOption; label: string; icon: typeof FormGlobeIcon; description: string }> = [
  { value: 'public', label: 'Everyone', icon: FormGlobeIcon, description: 'Anyone on TikNP can view this video.' },
  { value: 'followers_only', label: 'Followers', icon: FormUsersIcon, description: 'Only your followers can view this video.' },
  { value: 'private', label: 'Private', icon: FormLockIcon, description: 'Only you can view this video.' },
]

interface VideoDetailsFormProps {
  caption: string
  visibility: VisibilityOption
  step: 'idle' | 'selecting' | 'uploading' | 'processing' | 'publishing' | 'success' | 'error'
  error: string | null
  canPublish: boolean
  onSaveDraft: () => void
  onPublish: () => void
  onSetCaption: (v: string) => void
  onSetVisibility: (v: VisibilityOption) => void
}

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'

export function VideoDetailsForm({
  caption,
  visibility,
  step,
  error,
  canPublish,
  onSaveDraft,
  onPublish,
  onSetCaption,
  onSetVisibility,
}: VideoDetailsFormProps) {
  const isPublishing = step === 'uploading' || step === 'processing' || step === 'publishing'
  const charCount = caption.length
  const overLimit = charCount > MAX_CAPTION_LENGTH
  const mentionCount = (caption.match(/@\w+/g) || []).length
  const hashtagCount = (caption.match(/#\w+/g) || []).length

  return (
    <div className="space-y-5">
      <section className={`rounded-[var(--ds-radius-xl)] p-5 ${panel3d}`} aria-label="Caption">
        <div className="flex items-center justify-between gap-3 mb-4 max-md:flex-col max-md:items-start max-md:gap-1.5">
          <div>
            <h3 className="tn-body font-semibold text-[var(--ds-text-primary)] max-md:text-xs">Caption</h3>
            <p className="tn-caption text-[var(--ds-text-muted)] mt-0.5 max-md:hidden max-md:text-[10px]">Tell viewers what your video is about.</p>
          </div>
          <Badge variant={overLimit ? 'error' : 'default'} className="shrink-0 max-md:text-xs">
            {charCount}/{MAX_CAPTION_LENGTH}
          </Badge>
        </div>

        <Textarea
          label={undefined}
          placeholder="Write a caption... Use #hashtags and @mentions if you'd like."
          value={caption}
          onChange={(e) => onSetCaption(e.target.value)}
          maxLength={MAX_CAPTION_LENGTH + 100}
          rows={4}
          className={`min-h-[120px] ${overLimit ? 'border-[var(--ds-error)] focus:border-[var(--ds-error)]' : ''}`}
        />

        {overLimit && (
          <p className="tn-body-sm text-[var(--ds-error)] mt-2 flex items-center gap-1.5" role="alert">
            <FormInfoIcon size={14} /> Caption exceeds {MAX_CAPTION_LENGTH} characters.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 tn-caption text-[var(--ds-text-muted)] max-md:hidden max-md:mt-0">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 px-2.5 py-1 shadow-[var(--ds-elevation-1)] max-md:px-2 max-md:py-0.5 max-md:text-[10px]">
            <span className="text-[var(--ds-accent)] font-semibold">#</span> {hashtagCount} hashtag{hashtagCount === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 px-2.5 py-1 shadow-[var(--ds-elevation-1)] max-md:px-2 max-md:py-0.5 max-md:text-[10px]">
            <span className="text-[var(--ds-accent)] font-semibold">@</span> {mentionCount} mention{mentionCount === 1 ? '' : 's'}
          </span>
          <span className="sm:ml-auto max-md:hidden">Hashtags and mentions are detected from your caption.</span>
        </div>
      </section>

      <section className={`rounded-[var(--ds-radius-xl)] p-5 ${panel3d}`} aria-label="Visibility settings">
        <div className="mb-4">
          <h3 className="tn-body font-semibold text-[var(--ds-text-primary)] max-md:text-xs">Visibility</h3>
          <p className="tn-caption text-[var(--ds-text-muted)] mt-0.5 max-md:hidden max-md:text-[10px]">Choose who can see this video.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-md:gap-2" role="radiogroup" aria-label="Video visibility">
          {VISIBILITY_OPTIONS.map((opt) => {
            const Icon = opt.icon
            const isActive = visibility === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => onSetVisibility(opt.value)}
                className={`flex flex-col items-start gap-1 max-md:gap-0.5 rounded-[var(--ds-radius-xl)] px-4 py-3.5 max-md:px-3 max-md:py-2.5 text-left transition-all duration-[var(--ds-motion-base)] ease-out border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] ${
                  isActive
                    ? 'border-[color-mix(in_srgb,var(--ds-accent)_30%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-accent-muted)_72%,var(--ds-card))] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] -translate-y-[1px]'
                    : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55 hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-elevated)] hover:shadow-[var(--ds-elevation-1)]'
                }`}
              >
                <span className={`flex h-9 w-9 max-md:h-8 max-md:w-8 items-center justify-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1)] ${isActive ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]'}`}>
                  <Icon size={16} max-md:size={14} aria-hidden="true" />
                </span>
                <span className="block min-w-0">
                  <span className={`block tn-body-sm font-semibold max-md:text-xs max-md:leading-tight ${isActive ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-primary)]'}`}>{opt.label}</span>
                  <span className="block tn-caption text-[var(--ds-text-muted)] mt-0.5 max-md:mt-0 max-md:text-[10px] max-md:leading-none max-md:hidden">{opt.description}</span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className={`rounded-[var(--ds-radius-xl)] p-5 ${panel3d} max-md:hidden`} aria-label="Publishing details">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)] shadow-[var(--ds-elevation-1)]">
            <FormSparklesIcon size={16} aria-hidden="true" />
          </div>
          <div>
            <h3 className="tn-body font-semibold text-[var(--ds-text-primary)]">Publishing details</h3>
            <p className="tn-caption text-[var(--ds-text-muted)]">Review what will be applied when you publish.</p>
          </div>
        </div>
        <div className="space-y-2.5 tn-body-sm text-[var(--ds-text-secondary)]">
          <div className="flex items-center justify-between gap-3 rounded-[var(--ds-radius-lg)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/45 px-3 py-2.5">
            <span>Hashtags & mentions</span>
            <span className="text-[var(--ds-text-muted)]">Detected from caption</span>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-[var(--ds-radius-lg)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/45 px-3 py-2.5">
            <span>Audio</span>
            <span className="text-[var(--ds-text-muted)]">Original video sound</span>
          </div>
          <p className="tn-caption text-[var(--ds-text-muted)] pt-1">
            Comment, share, and download permissions follow your existing account/privacy settings.
          </p>
        </div>
      </section>

      <div className="flex flex-col-reverse sm:flex-row gap-2 max-md:gap-1 pt-1 max-md:hidden">
        <Button
          variant="outline"
          onClick={onSaveDraft}
          disabled={isPublishing || !canPublish}
          className="sm:flex-1 max-md:w-full max-md:min-h-11 max-md:px-4 max-md:py-2 max-md:text-sm"
        >
          Save draft
        </Button>
        <Button
          onClick={onPublish}
          disabled={!canPublish || isPublishing || overLimit}
          className="sm:flex-1 max-md:w-full max-md:min-h-11 max-md:px-4 max-md:py-2 max-md:text-sm"
          loading={isPublishing}
        >
          Publish video
        </Button>
      </div>

      {error && (
        <div className="rounded-[var(--ds-radius-xl)] border border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))] bg-[var(--ds-error-muted)] px-4 py-3 tn-body-sm text-[var(--ds-error)] shadow-[var(--ds-elevation-1)]" role="alert">
          {error}
        </div>
      )}
    </div>
  )
}
