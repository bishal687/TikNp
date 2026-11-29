import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { api, resolveApiRelativeUrl } from '../services/api'
import { Alert, Button } from '../components/ui'
import { SocialAvatar } from '../components/social/SocialList'
import { SocialEmptyState, SocialHeader, SocialPage } from '../components/social-ui'
import {
  BackIcon, CameraIcon, FormCheckIcon, FormExternalLinkIcon, FormFlagIcon,
  FormGlobeIcon, FormImageIcon, FormLockIcon, FormUserCheckIcon, LinkIcon,
  MapPinIcon,
} from '../components/icons'

const MAX_NAME = 50
const MAX_BIO = 150
const MAX_WEBSITE = 2048
const MAX_LOCATION = 255
const MAX_AVATAR_SIZE = 5 * 1024 * 1024
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const panel = 'rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]'
const inputClass = 'w-full rounded-xl border border-[var(--ds-border)] bg-[var(--ds-input)] px-3.5 py-3 text-sm text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-inset),var(--ds-highlight-subtle)] placeholder:text-[var(--ds-text-muted)] transition-all focus:border-[var(--ds-border-focus)] focus:outline-none focus:shadow-[var(--ds-elevation-inset),0_0_0_3px_var(--ds-focus-ring)] hover:border-[var(--ds-border-hover)] disabled:cursor-not-allowed disabled:opacity-70'

type Form = {
  name: string
  username: string
  bio: string
  website: string
  location: string
}

type ProfileDto = {
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  website: string | null
  location: string | null
}

function emptyForm(): Form {
  return { name: '', username: '', bio: '', website: '', location: '' }
}

function formFromProfile(profile: ProfileDto): Form {
  return {
    name: profile.display_name ?? '',
    username: profile.username,
    bio: profile.bio ?? '',
    website: profile.website ?? '',
    location: profile.location ?? '',
  }
}

function isValidUsername(value: string) {
  return /^[a-zA-Z0-9_.]{3,30}$/.test(value)
}

function isValidUrl(value: string) {
  if (!value.trim()) return true
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--ds-error)]">
      <FormFlagIcon size="xs" className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </p>
  )
}

export default function EditProfile() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [form, setForm] = useState<Form>(emptyForm)
  const [original, setOriginal] = useState<Form>(emptyForm)
  const [originalAvatar, setOriginalAvatar] = useState<string | null>(null)
  const [localAvatarUrl, setLocalAvatarUrl] = useState<string | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [saved, setSaved] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const avatarPreview = localAvatarUrl ?? originalAvatar
  const hasChanges = (['name', 'bio', 'website', 'location'] as const).some(field => form[field] !== original[field])
  const hasLocalChanges = hasChanges || !!localAvatarUrl

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to edit your profile.' }, from)
    }
  }, [isLoading, isAuthenticated, openAuthModal, location])

  useEffect(() => {
    return () => {
      if (localAvatarUrl) URL.revokeObjectURL(localAvatarUrl)
    }
  }, [localAvatarUrl])

  useEffect(() => {
    if (!saved) return
    const timeout = window.setTimeout(() => setSaved(false), 2400)
    return () => window.clearTimeout(timeout)
  }, [saved])

  useEffect(() => {
    let cancelled = false
    async function loadProfile() {
      if (!isAuthenticated) {
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError(null)
      try {
        const response = await api.get<{ data: ProfileDto }>('/users/me')
        if (cancelled) return
        const profile = response.data
        const next = formFromProfile(profile)
        setForm(next)
        setOriginal(next)
        setOriginalAvatar(profile.avatar_url ? resolveApiRelativeUrl(profile.avatar_url) : null)
        setLocalAvatarUrl(null)
        setErrors({})
        setAvatarError('')
        setSaveError(null)
      } catch (error: any) {
        if (!cancelled && !(error?.statusCode === 401 || error?.status === 401)) {
          setLoadError(error?.message ?? 'Failed to load profile')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadProfile()
    return () => { cancelled = true }
  }, [isAuthenticated, reloadKey])

  const validate = (value: Form): Partial<Record<keyof Form, string>> => {
    const nextErrors: Partial<Record<keyof Form, string>> = {}
    if (!value.name.trim()) nextErrors.name = 'Display name is required.'
    else if (value.name.length > MAX_NAME) nextErrors.name = `Name must be ${MAX_NAME} characters or fewer.`
    if (!value.username.trim()) nextErrors.username = 'Username is required.'
    else if (!isValidUsername(value.username)) nextErrors.username = 'Username must be 3-30 characters, letters, numbers, dots, or underscores.'
    if (value.bio.length > MAX_BIO) nextErrors.bio = `Bio must be ${MAX_BIO} characters or fewer.`
    if (value.website.length > MAX_WEBSITE) nextErrors.website = `Website must be ${MAX_WEBSITE} characters or fewer.`
    else if (!isValidUrl(value.website)) nextErrors.website = 'Enter a valid URL (https://...).'
    if (value.location.length > MAX_LOCATION) nextErrors.location = `Location must be ${MAX_LOCATION} characters or fewer.`
    return nextErrors
  }

  const handleChange = (field: keyof Form, value: string) => {
    const next = { ...form, [field]: value }
    setForm(next)
    setErrors(validate(next))
    setSaveError(null)
    setSaved(false)
  }

  const handleAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setAvatarError('')
    setSaveError(null)
    setSaved(false)

    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Unsupported file type. Use JPG, PNG, or WebP.')
      event.target.value = ''
      return
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError(`File too large (max ${Math.round(MAX_AVATAR_SIZE / 1024 / 1024)}MB).`)
      event.target.value = ''
      return
    }

    try {
      setLocalAvatarUrl(URL.createObjectURL(file))
      event.target.value = ''
    } catch {
      setAvatarError('Could not preview this image. Please choose another file.')
      event.target.value = ''
    }
  }

  const clearAvatarPreview = () => {
    setLocalAvatarUrl(null)
    setAvatarError('')
    setSaveError(null)
    setSaved(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const cancel = () => {
    setForm(original)
    setLocalAvatarUrl(null)
    setErrors({})
    setAvatarError('')
    setSaveError(null)
    setSaved(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const save = async () => {
    const nextErrors = validate(form)
    setErrors(nextErrors)
    const firstError = (['name', 'username', 'bio', 'website', 'location'] as const).find(field => nextErrors[field])
    if (firstError) {
      requestAnimationFrame(() => document.getElementById(`ep-${firstError}`)?.focus())
      return
    }
    if (!hasChanges || saving) return

    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      const response = await api.patch<{ data: ProfileDto }>('/users/me/profile', {
        full_name: form.name.trim() || undefined,
        bio: form.bio.trim() || undefined,
        website: form.website.trim() || undefined,
        location: form.location.trim() || undefined,
      })
      const profile = response.data
      const next = formFromProfile(profile)
      setForm(next)
      setOriginal(next)
      setOriginalAvatar(profile.avatar_url ? resolveApiRelativeUrl(profile.avatar_url) : null)
      setErrors({})
      setSaved(true)
    } catch (error: any) {
      if (!(error?.statusCode === 401 || error?.status === 401)) {
        setSaveError(error?.message ?? 'Failed to update profile')
      }
    } finally {
      setSaving(false)
    }
  }

  const backButton = (
    <button
      type="button"
      onClick={() => navigate('/profile')}
      aria-label="Back to profile"
      className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
    >
      <BackIcon size="lg" />
    </button>
  )

  if (isLoading || loading) {
    return (
      <SocialPage>
        <SocialHeader title="Edit Profile" subtitle="Manage your public profile" left={backButton} />
        <div className="space-y-4 px-4 py-6 md:px-6" aria-busy="true" aria-label="Loading profile">
          <div className="h-20 animate-pulse rounded-2xl bg-[var(--ds-surface-elevated)]" />
          <div className="h-64 animate-pulse rounded-2xl bg-[var(--ds-surface-elevated)]" />
          <div className="h-80 animate-pulse rounded-2xl bg-[var(--ds-surface-elevated)]" />
          <p className="sr-only">Loading profile...</p>
        </div>
      </SocialPage>
    )
  }

  if (!isAuthenticated) {
    return (
      <SocialPage>
        <SocialHeader title="Edit Profile" subtitle="Manage your public profile" left={backButton} />
        <SocialEmptyState
          title="Log in to edit your profile"
          description="Your profile details are only available when you are signed in."
          action={<Button className="h-11" onClick={() => openAuthModal('login', { message: 'Please log in to edit your profile.' }, location.pathname)}>Log in</Button>}
        />
      </SocialPage>
    )
  }

  if (loadError) {
    return (
      <SocialPage>
        <SocialHeader title="Edit Profile" subtitle="Manage your public profile" left={backButton} />
        <SocialEmptyState
          title="Couldn't load your profile"
          description={loadError}
          action={<Button variant="secondary" className="h-11" onClick={() => setReloadKey(value => value + 1)}>Retry</Button>}
        />
      </SocialPage>
    )
  }

  return (
    <SocialPage>
      <SocialHeader title="Edit Profile" subtitle="Manage your public profile" left={backButton} />

      <div className="sticky top-[calc(var(--ds-safe-top,0px)+56px)] z-20 border-b border-[var(--ds-border)] bg-[color-mix(in_srgb,var(--ds-bg)_94%,transparent)] px-4 py-2 backdrop-blur-xl md:static md:border-0 md:bg-transparent md:px-6 md:py-4">
        <div className="flex items-center gap-3">
          <p className="hidden min-w-0 flex-1 text-xs text-[var(--ds-text-muted)] md:block">
            {localAvatarUrl
              ? 'Photo preview only — it is not uploaded when you save.'
              : hasChanges
                ? 'You have unsaved changes.'
                : 'All saved changes are up to date.'}
          </p>
          <div className="ml-auto flex shrink-0 items-center gap-2" role="group" aria-label="Profile edit actions">
            <Button variant="secondary" onClick={cancel} disabled={!hasLocalChanges || saving} className="h-10 min-w-20 rounded-full !px-4 !py-0 text-sm">
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!hasChanges || saving} loading={saving} className="h-10 min-w-28 rounded-full !px-4 !py-0 text-sm">
              <FormCheckIcon size="sm" /> Save changes
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-4 px-3 pb-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px)+24px)] pt-4 md:px-6 md:pb-10">
        {saved && (
          <Alert tone="success">
            {localAvatarUrl
              ? 'Profile details updated. The selected photo remains a local preview and was not uploaded.'
              : 'Profile updated successfully.'}
          </Alert>
        )}
        {saveError && <Alert tone="error">{saveError}</Alert>}

        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <section className={clsx(panel, 'p-4 sm:p-5')} aria-labelledby="ep-photo-heading">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.18), rgba(179,136,255,0.12))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 14px rgba(242,56,104,0.15)'}}><CameraIcon size="md" color="accent" /></span>
                <div className="min-w-0">
                  <h2 id="ep-photo-heading" className="text-base font-semibold">Profile photo</h2>
                  <p className="text-xs text-[var(--ds-text-muted)]">Preview how your profile photo will look.</p>
                </div>
              </div>
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <SocialAvatar src={avatarPreview} name={form.name || 'Your name'} size={88} />
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => fileInputRef.current?.click()} className="h-10 rounded-full !px-4 !py-0 text-sm">
                      <CameraIcon size="sm" /> Change photo
                    </Button>
                    {localAvatarUrl && (
                      <Button variant="ghost" onClick={clearAvatarPreview} className="h-10 rounded-full !px-4 !py-0 text-sm">
                        Clear preview
                      </Button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ds-text-muted)]">
                    JPG, PNG, or WebP. Max {Math.round(MAX_AVATAR_SIZE / 1024 / 1024)}MB.
                    <span className="mt-1 block font-medium text-[var(--ds-text-secondary)]">Preview only: photo uploads are not saved by the current profile update flow.</span>
                  </p>
                  {avatarError && <p role="alert" className="flex items-start gap-1.5 text-xs text-[var(--ds-error)]"><FormFlagIcon size="sm" className="mt-0.5 shrink-0" /> {avatarError}</p>}
                </div>
              </div>
              <input ref={fileInputRef} type="file" accept={AVATAR_TYPES.join(',')} onChange={handleAvatar} aria-label="Choose profile photo" className="hidden" />
            </section>

            <section className={clsx(panel, 'space-y-5 p-4 sm:p-5')} aria-labelledby="ep-basic-heading">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.18), rgba(179,136,255,0.12))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 14px rgba(242,56,104,0.15)'}}><FormUserCheckIcon size="md" color="accent" /></span>
                <div className="min-w-0">
                  <h2 id="ep-basic-heading" className="text-base font-semibold">Basic information</h2>
                  <p className="text-xs text-[var(--ds-text-muted)]">These details appear on your public profile.</p>
                </div>
              </div>

              <div>
                <label htmlFor="ep-name" className="mb-1.5 block text-sm font-medium text-[var(--ds-text-secondary)]">Display name</label>
                <input
                  id="ep-name"
                  value={form.name}
                  onChange={event => handleChange('name', event.target.value)}
                  maxLength={MAX_NAME}
                  autoComplete="name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'ep-name-error ep-name-count' : 'ep-name-count'}
                  className={clsx(inputClass, errors.name && 'border-[var(--ds-error)]')}
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  <FieldError id="ep-name-error" message={errors.name} />
                  <span id="ep-name-count" className="tn-nums ml-auto shrink-0 text-xs text-[var(--ds-text-muted)]">{form.name.length}/{MAX_NAME}</span>
                </div>
              </div>

              <div>
                <label htmlFor="ep-username" className="mb-1.5 block text-sm font-medium text-[var(--ds-text-secondary)]">Username</label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[var(--ds-text-muted)]">@</span>
                  <input
                    id="ep-username"
                    value={form.username}
                    readOnly
                    aria-readonly="true"
                    aria-invalid={!!errors.username}
                    aria-describedby={errors.username ? 'ep-username-error ep-username-help' : 'ep-username-help'}
                    className={clsx(inputClass, 'cursor-not-allowed pl-8 text-[var(--ds-text-muted)]')}
                  />
                </div>
                <FieldError id="ep-username-error" message={errors.username} />
                <p id="ep-username-help" className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[var(--ds-text-muted)]">
                  <FormLockIcon size="xs" className="mt-0.5 shrink-0" />
                  Username is read-only and is not changed by this save flow.
                </p>
              </div>

              <div>
                <label htmlFor="ep-bio" className="mb-1.5 block text-sm font-medium text-[var(--ds-text-secondary)]">Bio</label>
                <textarea
                  id="ep-bio"
                  value={form.bio}
                  onChange={event => handleChange('bio', event.target.value)}
                  maxLength={MAX_BIO + 20}
                  rows={4}
                  aria-invalid={!!errors.bio}
                  aria-describedby={errors.bio ? 'ep-bio-error ep-bio-count' : 'ep-bio-count'}
                  className={clsx(inputClass, 'min-h-28 resize-y', errors.bio && 'border-[var(--ds-error)]')}
                />
                <div className="mt-1.5 flex items-start justify-between gap-3">
                  <FieldError id="ep-bio-error" message={errors.bio} />
                  <span id="ep-bio-count" className={clsx('tn-nums ml-auto shrink-0 text-xs', form.bio.length > MAX_BIO ? 'text-[var(--ds-error)]' : 'text-[var(--ds-text-muted)]')}>{form.bio.length}/{MAX_BIO}</span>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="min-w-0">
                  <label htmlFor="ep-website" className="mb-1.5 block text-sm font-medium text-[var(--ds-text-secondary)]">Website</label>
                  <div className="relative">
                    <FormGlobeIcon size="sm" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                    <input
                      id="ep-website"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      value={form.website}
                      onChange={event => handleChange('website', event.target.value)}
                      maxLength={MAX_WEBSITE}
                      placeholder="https://..."
                      aria-invalid={!!errors.website}
                      aria-describedby={errors.website ? 'ep-website-error' : undefined}
                      className={clsx(inputClass, 'pl-10', errors.website && 'border-[var(--ds-error)]')}
                    />
                  </div>
                  <FieldError id="ep-website-error" message={errors.website} />
                  {isValidUrl(form.website) && form.website.trim() && (
                    <a href={form.website} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 rounded-sm text-xs text-[var(--ds-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                      <FormExternalLinkIcon size="xs" /> Preview link
                    </a>
                  )}
                </div>

                <div className="min-w-0">
                  <label htmlFor="ep-location" className="mb-1.5 block text-sm font-medium text-[var(--ds-text-secondary)]">Location</label>
                  <div className="relative">
                    <MapPinIcon size="sm" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                    <input
                      id="ep-location"
                      value={form.location}
                      onChange={event => handleChange('location', event.target.value)}
                      maxLength={MAX_LOCATION}
                      autoComplete="address-level2"
                      placeholder="City, Country"
                      aria-invalid={!!errors.location}
                      aria-describedby={errors.location ? 'ep-location-error' : undefined}
                      className={clsx(inputClass, 'pl-10', errors.location && 'border-[var(--ds-error)]')}
                    />
                  </div>
                  <FieldError id="ep-location-error" message={errors.location} />
                </div>
              </div>
            </section>

            <section className={clsx(panel, 'p-4 sm:p-5')} aria-labelledby="ep-privacy-heading">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--ds-bg-hover)] text-[var(--ds-text-secondary)]"><FormLockIcon size="md" color="secondary" /></span>
                <div className="min-w-0">
                  <h2 id="ep-privacy-heading" className="text-base font-semibold">Privacy</h2>
                  <p className="text-xs leading-relaxed text-[var(--ds-text-muted)]">
                    Manage account privacy in <button type="button" onClick={() => navigate('/settings/privacy')} className="rounded-sm font-medium text-[var(--ds-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">Settings</button>.
                  </p>
                </div>
              </div>
            </section>
          </div>

          <aside className="min-w-0 space-y-4 lg:sticky lg:top-24" aria-label="Profile preview">
            <div className={clsx(panel, 'p-5')} style={{ backgroundImage: 'var(--ds-gradient-card)' }}>
              <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-[var(--ds-text-secondary)]">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]"><FormImageIcon size="sm" color="accent" /></span>
                Live preview
              </p>
              <div className="flex min-w-0 flex-col items-center gap-3 text-center">
                <SocialAvatar src={avatarPreview} name={form.name || 'Your name'} size={96} />
                <div className="w-full min-w-0">
                  <h3 className="truncate text-xl font-bold">{form.name || 'Your name'}</h3>
                  <p className="truncate text-sm text-[var(--ds-text-muted)]">@{form.username || 'username'}</p>
                </div>
                {form.bio && <p className="max-w-sm whitespace-pre-wrap break-words text-left text-sm leading-relaxed text-[var(--ds-text-secondary)]">{form.bio}</p>}
                <div className="flex max-w-full flex-wrap justify-center gap-2 text-xs text-[var(--ds-text-muted)]">
                  {form.location && (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)] px-2.5 py-1.5">
                      <MapPinIcon size="xs" className="shrink-0" /> <span className="truncate">{form.location}</span>
                    </span>
                  )}
                  {form.website && isValidUrl(form.website) && (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)] px-2.5 py-1.5">
                      <LinkIcon size="xs" className="shrink-0" /> <span className="truncate break-all">{form.website.replace(/^https?:\/\//, '')}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className={clsx(panel, 'p-4 text-xs leading-relaxed text-[var(--ds-text-muted)]')}>
              <p><span className="font-semibold text-[var(--ds-text-secondary)]">Saved fields:</span> display name, bio, website, and location.</p>
              <p className="mt-2">Username and avatar/cover uploads are not persisted by the current profile save flow.</p>
              {localAvatarUrl && <p className="mt-2 font-medium text-[var(--ds-text-secondary)]">Your selected photo is a local preview only.</p>}
            </div>
          </aside>
        </div>
      </div>
    </SocialPage>
  )
}
