import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useTheme } from '../contexts/ThemeContext'
import { api } from '../services/api'
import { Avatar, Button, Input, Dialog, Toggle, Alert } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { ThemeSelector } from '../components/ThemeSelector'
import {
  FormUserIcon, FormShieldIcon, FormLockIcon, FormBellIcon, FormSlidersIcon,
  FormLanguagesIcon, FormBanIcon, FormHelpIcon, FormInfoIcon, FormChevronRightIcon,
  FormCheckIcon, FormEyeIcon, FormEyeOffIcon, FormGlobeIcon,
  FormMailIcon, FormWarningIcon, FormSettingsIcon, ActivityIcon,
  LoadingIcon, BackIcon,
} from '../components/icons'

type Category = { id: string; label: string; icon: any; desc: string }

const categories: Category[] = [
  { id: 'account', label: 'Account', icon: FormUserIcon, desc: 'Profile and account details' },
  { id: 'privacy', label: 'Privacy & Safety', icon: FormShieldIcon, desc: 'Visibility and interactions' },
  { id: 'security', label: 'Security', icon: FormLockIcon, desc: 'Password and session actions' },
  { id: 'notifications', label: 'Notifications', icon: FormBellIcon, desc: 'Alert preferences' },
  { id: 'content', label: 'Content', icon: FormSlidersIcon, desc: 'Feed preferences' },
  { id: 'language', label: 'Language & Access', icon: FormLanguagesIcon, desc: 'Language, theme, motion' },
  { id: 'blocked', label: 'Blocked', icon: FormBanIcon, desc: 'Blocked accounts' },
  { id: 'help', label: 'Help & Support', icon: FormHelpIcon, desc: 'Help and policies' },
  { id: 'about', label: 'About', icon: FormInfoIcon, desc: 'App information' },
]

const mobileGroups = [
  { title: 'Account', ids: ['account', 'privacy', 'security'] },
  { title: 'Preferences', ids: ['notifications', 'content', 'language'] },
  { title: 'Safety & support', ids: ['blocked', 'help', 'about'] },
]

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] motion-reduce:transform-none motion-reduce:transition-none'
const row3d = 'flex items-center justify-between gap-2 md:gap-3 p-4 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55 shadow-[inset_0_1px_0_var(--ds-highlight-subtle)]'

function SettingsRow({
  icon: Icon,
  label,
  desc,
  children,
  onClick,
  trailing,
  tone = 'default',
}: {
  icon?: any
  label: string
  desc?: string
  children?: React.ReactNode
  onClick?: () => void
  trailing?: React.ReactNode
  tone?: 'default' | 'danger'
}) {
  const Comp: any = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={clsx(
        'w-full text-left p-4 rounded-[var(--ds-radius-xl)] border transition-all duration-[var(--ds-motion-base)] ease-out',
        'shadow-[inset_0_1px_0_var(--ds-highlight-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
        tone === 'danger'
          ? 'border-[color-mix(in_srgb,var(--ds-error)_20%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-error-muted)_55%,var(--ds-surface-elevated))] hover:border-[color-mix(in_srgb,var(--ds-error)_35%,var(--ds-border))]'
          : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55 hover:bg-[var(--ds-surface-elevated)]/80 hover:border-[var(--ds-border-hover)] hover:-translate-y-[1px] motion-reduce:transform-none',
        onClick && 'cursor-pointer',
      )}
    >
      <div className="flex items-center justify-between gap-2 md:gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {Icon && (
            <span className={clsx('mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]', tone === 'danger' ? 'bg-[var(--ds-error-muted)] border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)] text-[var(--ds-error)]' : 'bg-[var(--ds-gradient-surface)] border-[var(--ds-border)] text-[var(--ds-accent)]')}>
              <Icon size={18} />
            </span>
          )}
          <div className="min-w-0">
            <p className={clsx('tn-body-sm font-semibold', tone === 'danger' ? 'text-[var(--ds-error)]' : 'text-[var(--ds-text-primary)]')}>{label}</p>
            {desc && <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-1 leading-relaxed">{desc}</p>}
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {children}
          {trailing}
          {onClick && !trailing && !children && <FormChevronRightIcon size={16} className="text-[var(--ds-text-muted)]" />}
        </div>
      </div>
    </Comp>
  )
}

export default function Settings() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { theme } = useTheme()
  const [active, setActive] = useState('account')
  const [mobileSectionOpen, setMobileSectionOpen] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [delOpen, setDelOpen] = useState(false)

  const [name, setName] = useState(user?.fullName ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  const [email, setEmail] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(false)

  const [privacy, setPrivacy] = useState({
    privateAccount: false,
    messages: true,
    comments: true,
    duet: false,
    mentions: true,
    showActivity: true,
  })
  const [privacySaving, setPrivacySaving] = useState(false)

  const [showPwd, setShowPwd] = useState(false)
  const [currentPwd, setCurrentPwd] = useState('')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')

  const [notif, setNotif] = useState({
    likes: true, comments: true, followers: true, mentions: true,
    gifts: true, push: true, email: false,
  })

  const [contentPrefs, setContentPrefs] = useState({
    nepaliContent: true, gaming: false, music: true, education: false,
  })

  const [language, setLanguage] = useState('English')
  const [reducedMotion, setReducedMotion] = useState(false)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to access settings.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  useEffect(() => {
    if (!isAuthenticated || !user) return
    const currentUser = user
    async function loadSettings() {
      setLoadingProfile(true)
      try {
        const [profRes, privRes] = await Promise.allSettled([
          api.get<{ data: { fullName: string | null; username: string; email: string | null } }>(`/users/${currentUser.username}`),
          api.get<{ data: { privateAccount: boolean; messages: boolean; comments: boolean; duet: boolean; mentions: boolean; showActivity: boolean } }>('/users/me/privacy'),
        ])
        if (profRes.status === 'fulfilled') {
          const p = profRes.value.data
          setName(p.fullName ?? currentUser.fullName ?? '')
          setUsername(p.username ?? currentUser.username)
          setEmail(p.email ?? '')
        } else {
          setName(currentUser.fullName ?? '')
          setUsername(currentUser.username)
        }
        if (privRes.status === 'fulfilled') {
          setPrivacy(prev => ({ ...prev, ...privRes.value.data }))
        }
      } finally {
        setLoadingProfile(false)
      }
    }
    void loadSettings()
  }, [isAuthenticated, user])

  const flashSaved = useCallback(() => {
    setSaved(true)
    window.setTimeout(() => setSaved(false), 2200)
  }, [])

  const handleSaveAccount = useCallback(async () => {
    if (!isAuthenticated || !user) return
    setSaving(true)
    setSaveError(null)
    try {
      await api.patch(`/users/me/profile`, {
        fullName: name,
        username: username,
        email: email || null,
      })
      flashSaved()
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save account changes.')
    } finally {
      setSaving(false)
    }
  }, [isAuthenticated, user, name, username, email, flashSaved])

  const toggle = <T extends Record<string, boolean>>(obj: T, key: keyof T, setter: (v: T) => void) => {
    setter({ ...obj, [key]: !obj[key] })
  }

  const savePrivacy = useCallback(async (next: typeof privacy) => {
    if (!isAuthenticated) return
    setPrivacySaving(true)
    setSaveError(null)
    try {
      await api.patch('/users/me/privacy', next)
      flashSaved()
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save privacy settings.')
    } finally {
      setPrivacySaving(false)
    }
  }, [isAuthenticated, flashSaved])

  const handlePrivacyToggle = useCallback((key: keyof typeof privacy) => {
    const next = { ...privacy, [key]: !privacy[key] }
    setPrivacy(next)
    void savePrivacy(next)
  }, [privacy, savePrivacy])

  const activeCategory = useMemo(() => categories.find(c => c.id === active) ?? categories[0], [active])
  const ActiveIcon = activeCategory.icon

  const openMobileSection = (id: string) => {
    setActive(id)
    setSaveError(null)
    setMobileSectionOpen(true)
    document.querySelector('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goBack = () => location.key === 'default' ? navigate('/profile') : navigate(-1)

  const renderContent = () => {
    switch (active) {
      case 'account':
        return (
          <div className="space-y-6">
            <div className="flex flex-col gap-2 md:gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Account</h2>
                <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Manage your profile details and account identity.</p>
              </div>
              <Button variant="secondary" className="h-10 px-4 text-sm w-full sm:w-auto" onClick={() => navigate('/profile/edit')}>
                <FormUserIcon size={16} /> Edit profile
              </Button>
            </div>

            <div className={clsx('p-3 md:p-4 rounded-[var(--ds-radius-2xl)] flex items-center gap-2 md:gap-3', row3d)}>
              <div className="relative shrink-0">
                <Avatar src={user?.avatarUrl ?? undefined} size={64} alt={user?.fullName ?? user?.username ?? 'User'} />
                <span className="absolute -bottom-1 -right-1 grid h-7 w-7 place-items-center rounded-full bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)] shadow-[var(--ds-elevation-2)] border border-[var(--ds-bg)]">
                  <FormUserIcon size={13} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="tn-body font-semibold text-[var(--ds-text-primary)] truncate">{name || user?.fullName || 'Your account'}</p>
                <p className="tn-body-sm text-[var(--ds-text-secondary)] truncate">@{username || user?.username || 'username'}</p>
                <p className="tn-caption text-[var(--ds-text-muted)] mt-1 truncate">{email || 'No email loaded'}</p>
              </div>
              {loadingProfile && <LoadingIcon size="sm" className="animate-spin text-[var(--ds-accent)]" />}
            </div>

            {saveError && active === 'account' && <Alert tone="error">{saveError}</Alert>}

            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4 space-y-4', panel3d, panelHover)}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3">
                <Input label="Full name" value={name} onChange={e => setName(e.target.value)} className="h-11" autoComplete="name" />
                <Input label="Username" value={username} onChange={e => setUsername(e.target.value)} className="h-11" autoComplete="username" />
              </div>
              <Input label="Email address" type="email" value={email} onChange={e => setEmail(e.target.value)} className="h-11" autoComplete="email" />
              <p className="tn-caption text-[var(--ds-text-muted)]">Profile changes are saved through the existing account profile API. Username availability/validation follows backend rules.</p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button onClick={() => void handleSaveAccount()} disabled={saving || !isAuthenticated} className="h-10 px-5 text-sm">
                  {saving ? <><LoadingIcon size="sm" className="animate-spin" /> Saving...</> : 'Save changes'}
                </Button>
                {saved && <span className="tn-body-xs text-[var(--ds-success)] flex items-center gap-1.5 font-medium"><FormCheckIcon size={14} /> Saved</span>}
              </div>
            </div>

            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4 border border-[color-mix(in_srgb,var(--ds-error)_18%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-error-muted)_35%,var(--ds-gradient-card))] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-subtle)]')}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-error-muted)] text-[var(--ds-error)] border border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)]"><FormWarningIcon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base md:text-lg font-semibold text-[var(--ds-error)]">Danger zone</h3>
                  <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Account deletion is not wired to a verified backend action in this screen. No destructive action will be performed.</p>
                  <div className="mt-4">
                    <Button variant="danger" className="h-10 px-4 text-sm" onClick={() => setDelOpen(true)}>Review account deletion</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )

      case 'privacy':
        return (
          <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Privacy & Safety</h2>
                <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Control how others can see and interact with your account.</p>
              </div>
              {privacySaving && <span className="tn-caption text-[var(--ds-text-muted)] inline-flex items-center gap-1.5"><LoadingIcon size="sm" className="animate-spin" /> Saving...</span>}
            </div>
            {saveError && <Alert tone="error">{saveError}</Alert>}
            <div className="space-y-3">
              {([
                { key: 'privateAccount', label: 'Private account', desc: 'Only approved followers can see your content.', icon: FormLockIcon },
                { key: 'messages', label: 'Allow messages', desc: 'Let others send you direct messages.', icon: FormMailIcon },
                { key: 'comments', label: 'Allow comments', desc: 'Let others comment on your videos.', icon: FormBellIcon },
                { key: 'duet', label: 'Allow duets', desc: 'Let others create duets with your videos.', icon: FormSlidersIcon },
                { key: 'mentions', label: 'Allow mentions', desc: 'Let others mention you in comments.', icon: FormUserIcon },
                { key: 'showActivity', label: 'Show activity status', desc: 'Let others see when you are active.', icon: ActivityIcon },
              ] as const).map(item => (
                <div key={item.key} className={clsx(row3d, panelHover)}>
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]"><item.icon size={18} /></span>
                    <div className="min-w-0">
                      <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">{item.label}</p>
                      <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-1">{item.desc}</p>
                    </div>
                  </div>
                  <Toggle checked={privacy[item.key]} onChange={() => handlePrivacyToggle(item.key)} label={item.label} />
                </div>
              ))}
            </div>
            <SettingsRow icon={FormShieldIcon} label="Advanced privacy settings" desc="Open the dedicated privacy and security page for additional controls." onClick={() => navigate('/settings/privacy')} />
          </div>
        )

      case 'security':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Security</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Manage password and security-related actions supported by the current app.</p>
            </div>

            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4 space-y-4', panel3d, panelHover)}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]"><FormLockIcon size={18} /></span>
                <div>
                  <h3 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)]">Password</h3>
                  <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Password change is not wired to a verified API from this settings screen. Use the existing recovery flow or security page where available.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 opacity-70">
                <div className="relative">
                  <Input label="Current password" type={showPwd ? 'text' : 'password'} value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} className="h-11" disabled autoComplete="current-password" />
                  <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-[38px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]" aria-label={showPwd ? 'Hide password fields' : 'Show password fields'}>
                    {showPwd ? <FormEyeOffIcon size={16} /> : <FormEyeIcon size={16} />}
                  </button>
                </div>
                <Input label="New password" type={showPwd ? 'text' : 'password'} value={newPwd} onChange={e => setNewPwd(e.target.value)} className="h-11" disabled autoComplete="new-password" />
                <Input label="Confirm new password" type={showPwd ? 'text' : 'password'} value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)} className="h-11" disabled autoComplete="new-password" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="h-10 px-4 text-sm" onClick={() => openAuthModal('forgot-password')}>Reset via email</Button>
                <Button variant="ghost" className="h-10 px-4 text-sm" onClick={() => navigate('/settings/security')}>Open security page</Button>
              </div>
            </div>

            <div className="space-y-3">
              <SettingsRow icon={ActivityIcon} label="Active sessions" desc="Manage logged-in devices on the dedicated security page." onClick={() => navigate('/settings/security')} />
              <SettingsRow icon={FormShieldIcon} label="Privacy & security details" desc="Review privacy and security controls available in the current app." onClick={() => navigate('/settings/privacy')} />
            </div>
          </div>
        )

      case 'notifications':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Notifications</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Notification preferences shown here are local UI controls unless a backend preference API is connected.</p>
            </div>
            <Alert tone="warning">These notification toggles are currently stored only in this screen state and are not persisted by an existing settings API.</Alert>
            <div className="space-y-3">
              {([
                { key: 'likes', label: 'Likes', desc: 'When someone likes your video.' },
                { key: 'comments', label: 'Comments', desc: 'When someone comments on your content.' },
                { key: 'followers', label: 'Followers', desc: 'When someone follows you.' },
                { key: 'mentions', label: 'Mentions', desc: 'When you are mentioned.' },
                { key: 'gifts', label: 'Gifts', desc: 'When you receive a gift.' },
                { key: 'push', label: 'Push notifications', desc: 'Receive push notifications on supported devices.' },
                { key: 'email', label: 'Email notifications', desc: 'Receive email digests and updates.' },
              ] as const).map(item => (
                <div key={item.key} className={clsx(row3d, panelHover)}>
                  <div className="min-w-0">
                    <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">{item.label}</p>
                    <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-1">{item.desc}</p>
                  </div>
                  <Toggle checked={notif[item.key]} onChange={() => toggle(notif, item.key, setNotif)} label={item.label} />
                </div>
              ))}
            </div>
          </div>
        )

      case 'content':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Content preferences</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Tune content categories you want to see more often.</p>
            </div>
            <Alert tone="warning">Content preferences are local to this screen state in the current implementation and are not persisted to a backend settings API.</Alert>
            <div className="space-y-3">
              {([
                { key: 'nepaliContent', label: 'Prioritize Nepali content', desc: 'Show more Nepal-focused content.' },
                { key: 'gaming', label: 'Gaming content', desc: 'Include gaming streams and videos.' },
                { key: 'music', label: 'Music content', desc: 'Include music and performances.' },
                { key: 'education', label: 'Educational content', desc: 'Include tutorials and talks.' },
              ] as const).map(item => (
                <div key={item.key} className={clsx(row3d, panelHover)}>
                  <div className="min-w-0">
                    <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">{item.label}</p>
                    <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-1">{item.desc}</p>
                  </div>
                  <Toggle checked={contentPrefs[item.key]} onChange={() => toggle(contentPrefs, item.key, setContentPrefs)} label={item.label} />
                </div>
              ))}
            </div>
          </div>
        )

      case 'language':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Language & Accessibility</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Appearance is persisted by the existing theme system. Language and reduced motion controls below are local unless connected to app-wide preferences.</p>
            </div>

            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4 space-y-3', panel3d, panelHover)}>
              <div className="flex items-center gap-2 text-[var(--ds-text-primary)]">
                <FormGlobeIcon size={18} className="text-[var(--ds-accent)]" />
                <h3 className="text-base md:text-lg font-semibold">Language</h3>
              </div>
              <label className="block">
                <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-1.5 block">Display language</span>
                <select
                  value={language}
                  onChange={e => setLanguage(e.target.value)}
                  className="w-full bg-[var(--ds-gradient-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] px-4 py-3 tn-body-sm text-[var(--ds-text-primary)] shadow-[inset_0_1px_0_var(--ds-highlight-subtle)] focus:outline-none focus:border-[var(--ds-border-accent)] focus:ring-2 focus:ring-[var(--ds-ring)] appearance-none cursor-pointer"
                >
                  {['English', 'Nepali'].map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
              <p className="tn-caption text-[var(--ds-text-muted)]">Language selection is currently local to this screen and not persisted by an app-wide localization setting.</p>
            </div>

            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4 space-y-4', panel3d, panelHover)}>
              <div className="flex items-center gap-2 text-[var(--ds-text-primary)]">
                <FormSettingsIcon size={18} className="text-[var(--ds-accent)]" />
                <h3 className="text-base md:text-lg font-semibold">Appearance</h3>
              </div>
              <ThemeSelector ariaLabel="Color theme" />
              <p className="tn-body-sm text-[var(--ds-text-secondary)]">Active theme: <span className="font-semibold text-[var(--ds-text-primary)] capitalize">{theme}</span>. Theme changes apply immediately and persist through the existing theme system.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button type="button" onClick={() => navigate('/settings/appearance')} className="tn-body-sm flex items-center justify-between rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 px-4 py-3 font-medium text-[var(--ds-text-secondary)] transition-all hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                  Customize element colors <FormChevronRightIcon size={14} />
                </button>
                <button type="button" onClick={() => navigate('/settings/appearance/pages')} className="tn-body-sm flex items-center justify-between rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 px-4 py-3 font-medium text-[var(--ds-text-secondary)] transition-all hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                  Page design settings <FormChevronRightIcon size={14} />
                </button>
              </div>
            </div>

            <div className={clsx(row3d, panelHover)}>
              <div className="min-w-0">
                <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">Reduced motion</p>
                <p className="tn-body-xs text-[var(--ds-text-secondary)] mt-1">Local preference for this screen only. The app also respects system <code className="font-mono">prefers-reduced-motion</code> where implemented.</p>
              </div>
              <Toggle checked={reducedMotion} onChange={setReducedMotion} label="Reduced motion" />
            </div>
          </div>
        )

      case 'blocked':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Blocked accounts</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Manage accounts you have blocked.</p>
            </div>
            <SettingsRow icon={FormBanIcon} label="Open blocked accounts" desc="Blocked users are managed on the dedicated blocked accounts page." onClick={() => navigate('/settings/blocked')} />
          </div>
        )

      case 'help':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Help & Support</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">Find help, policies, and reporting tools.</p>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Help Center', to: '/help', icon: FormHelpIcon, desc: 'Browse help articles and support resources.' },
                { label: 'Community Guidelines', to: '/settings/guidelines', icon: FormSlidersIcon, desc: 'Read the rules and community standards.' },
                { label: 'Privacy Policy', to: '/settings/privacy', icon: FormLockIcon, desc: 'Review privacy and policy information.' },
                { label: 'Report a Problem', to: '/settings/report', icon: ActivityIcon, desc: 'Report an issue or abuse.' },
              ].map(item => (
                <SettingsRow key={item.label} icon={item.icon} label={item.label} desc={item.desc} onClick={() => navigate(item.to)} />
              ))}
            </div>
          </div>
        )

      case 'about':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">About TikNP</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">App information and legal references.</p>
            </div>
            <div className={clsx('rounded-[var(--ds-radius-2xl)] overflow-hidden', panel3d)}>
              {[
                { label: 'Version', value: '1.0.0' },
                { label: 'Platform', value: 'Web' },
                { label: 'Region', value: 'Nepal' },
                { label: 'Theme', value: theme.charAt(0).toUpperCase() + theme.slice(1) },
              ].map((row, i, arr) => (
                <div key={row.label} className={clsx('flex items-center justify-between gap-2 md:gap-3 px-4 sm:px-5 py-4', i < arr.length - 1 && 'border-b border-[var(--ds-border)]')}>
                  <span className="tn-body-sm text-[var(--ds-text-secondary)]">{row.label}</span>
                  <span className="tn-body-sm font-medium text-[var(--ds-text-primary)]">{row.value}</span>
                </div>
              ))}
            </div>
            <p className="tn-caption text-[var(--ds-text-muted)]">© 2026 TikNP. All rights reserved.</p>
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[min(72rem,120vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_10%,transparent),transparent_70%)] blur-2xl" />
        <div className="absolute top-40 -right-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--ds-accent)_8%,transparent),transparent_72%)] blur-2xl" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-3 sm:px-4 md:px-6 py-4 md:py-6">
        <section className="md:hidden pb-[var(--ds-mobile-nav-space,72px)]">
          {!mobileSectionOpen ? (
            <>
              <header className="px-1 pb-4 pt-[var(--ds-safe-top)]">
                <div className="flex items-center justify-between gap-3">
                  <button type="button" onClick={goBack} aria-label="Back" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--ds-text-primary)] transition hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                    <BackIcon size="lg" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--ds-text-muted)]">Your account</p>
                    <h1 className="mt-0.5 truncate text-2xl font-bold tracking-tight">Settings &amp; privacy</h1>
                  </div>
                  <span className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] px-3 py-1.5 text-[11px] font-semibold capitalize text-[var(--ds-text-secondary)]">{theme}</span>
                </div>
              </header>
              <button type="button" onClick={() => openMobileSection('account')} className="mb-5 flex w-full items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3 text-left shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]">
                <Avatar src={user?.avatarUrl ?? undefined} size={48} alt={user?.fullName ?? user?.username ?? 'User'} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{name || user?.fullName || 'Your account'}</span>
                  <span className="mt-0.5 block truncate text-xs text-[var(--ds-text-muted)]">@{username || user?.username || 'username'}</span>
                </span>
                <FormChevronRightIcon size={18} className="text-[var(--ds-text-muted)]" />
              </button>
              <div className="space-y-5">
                {mobileGroups.map(group => (
                  <div key={group.title}>
                    <h2 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-[0.13em] text-[var(--ds-text-muted)]">{group.title}</h2>
                    <div className="divide-y divide-[var(--ds-border)] overflow-hidden rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]">
                      {categories.filter(category => group.ids.includes(category.id)).map(category => {
                        const Icon = category.icon
                        return (
                          <button key={category.id} type="button" onClick={() => openMobileSection(category.id)} className="flex min-h-[58px] w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)]">
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)]"><Icon size={17} /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-[13px] font-semibold">{category.label}</span>
                              <span className="mt-0.5 block truncate text-[11px] text-[var(--ds-text-muted)]">{category.desc}</span>
                            </span>
                            <FormChevronRightIcon size={16} className="shrink-0 text-[var(--ds-text-muted)]" />
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="px-2 pt-6 text-center text-[11px] text-[var(--ds-text-muted)]">TikNP · Settings and privacy</p>
            </>
          ) : (
            <>
              <header className="sticky top-0 z-30 -mx-3 mb-4 flex min-h-[68px] items-center gap-2 border-b border-[var(--ds-border)] bg-[var(--ds-bg)]/95 px-3 pt-[var(--ds-safe-top)] backdrop-blur-xl">
                <button type="button" onClick={() => setMobileSectionOpen(false)} aria-label="Back to settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--ds-text-primary)] transition hover:bg-[var(--ds-bg-hover)]">
                  <FormChevronRightIcon size={20} className="rotate-180" />
                </button>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--ds-surface-elevated)] text-[var(--ds-accent)]"><ActiveIcon size={18} /></span>
                <div className="min-w-0 flex-1">
                  <h1 className="truncate text-base font-bold">{activeCategory.label}</h1>
                  {saved && <p className="text-[10px] font-semibold text-[var(--ds-success)]">Changes saved</p>}
                </div>
              </header>
              <div className="px-0.5">{renderContent()}</div>
            </>
          )}
        </section>

        <div className="hidden md:block">
        <PageHero
          variant="orbit"
          compact
          eyebrow="Account & preferences"
          title="Settings"
          subtitle="Manage your account, privacy, security, and app preferences in one place."
          actions={
            <>
              <button type="button" onClick={goBack} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
                <BackIcon size={18} />
              </button>
              {saved && <span className="tn-caption px-3 py-1.5 rounded-full bg-[var(--ds-success-muted)] text-[var(--ds-success)] border border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)] font-medium inline-flex items-center gap-1.5"><FormCheckIcon size={13} /> Saved</span>}
              <span className="tn-caption px-3 py-1.5 rounded-full border border-white/15 bg-white/5 text-white/75 font-medium capitalize">{theme} theme</span>
            </>
          }
        />
        </div>

        <div className="hidden md:flex flex-col lg:flex-row gap-2 md:gap-3 lg:gap-5">
          <nav aria-label="Settings sections" className="lg:w-72 shrink-0">
            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-2 sm:p-3 lg:sticky lg:top-4', panel3d)}>
              <div className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {categories.map(c => {
                  const Icon = c.icon
                  const selected = active === c.id
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setActive(c.id); setSaveError(null) }}
                      aria-current={selected ? 'page' : undefined}
                      className={clsx(
                        'group flex items-center gap-3 px-3 py-3 rounded-[var(--ds-radius-xl)] tn-body-sm font-medium transition-all duration-[var(--ds-motion-base)] ease-out whitespace-nowrap lg:whitespace-normal text-left min-w-[max-content] lg:min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                        selected
                          ? 'bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)] shadow-[var(--ds-btn-depth-rest),var(--ds-highlight-medium)]'
                          : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] hover:shadow-[inset_0_1px_0_var(--ds-highlight-subtle)]',
                      )}
                    >
                      <span className={clsx('grid h-9 w-9 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] border transition-all', selected ? 'bg-white/15 border-white/20 text-[var(--ds-text-inverse)]' : 'bg-[var(--ds-surface-elevated)] border-[var(--ds-border)] text-[var(--ds-text-muted)] group-hover:text-[var(--ds-accent)] group-hover:border-[var(--ds-border-hover)]')}>
                        <Icon size={17} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{c.label}</span>
                        <span className={clsx('hidden lg:block tn-caption truncate mt-0.5', selected ? 'text-white/75' : 'text-[var(--ds-text-muted)]')}>{c.desc}</span>
                      </span>
                      {selected && <FormChevronRightIcon size={14} className="hidden lg:block opacity-80 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </nav>

          <main className="flex-1 min-w-0">
            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-6 md:p-7', panel3d)}>
              <div className="mb-6 pb-5 border-b border-[var(--ds-border)] flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-xl)] bg-[var(--ds-gradient-surface)] border border-[var(--ds-border)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]">
                  <activeCategory.icon size={20} />
                </span>
                <div className="min-w-0">
                  <p className="tn-caption text-[var(--ds-text-muted)] uppercase tracking-[0.12em]">Settings</p>
                  <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)] truncate">{activeCategory.label}</h2>
                  <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-0.5">{activeCategory.desc}</p>
                </div>
              </div>
              {renderContent()}
            </div>
          </main>
        </div>
      </div>

      <Dialog open={delOpen} onClose={() => setDelOpen(false)} title="Delete account">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-xl)] bg-[var(--ds-error-muted)] text-[var(--ds-error)] border border-[color-mix(in_srgb,var(--ds-error)_20%,transparent)]"><FormWarningIcon size={20} /></span>
            <div>
              <h3 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)]">Delete account unavailable</h3>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">This action is not connected to a verified account-deletion API in the current Settings flow. To avoid accidental or fake destructive behavior, no account data will be deleted.</p>
            </div>
          </div>
          <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/50 p-3 tn-body-xs text-[var(--ds-text-muted)]">
            If account deletion is added later, it should require explicit confirmation and a verified backend operation before showing success.
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" className="h-10 px-4 text-sm" onClick={() => setDelOpen(false)}>Close</Button>
            <Button variant="danger" className="h-10 px-4 text-sm" disabled>Delete account</Button>
          </div>
        </div>
      </Dialog>
    </div>
  )
}
