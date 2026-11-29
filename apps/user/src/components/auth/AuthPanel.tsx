import {
  useEffect,
  useId,
  useState,
  type FormEvent,
} from 'react'
import {
  BackIcon,
  FormAtSignIcon,
  FormCalendarIcon,
  FormKeyIcon,
  FormLockIcon,
  FormMailIcon,
  FormUserIcon,
  FormCloseIcon,
} from '../icons'
import { useAuth } from '../../contexts/AuthContext'
import { api } from '../../services/api'
import { Logo } from '../ui'
import { Alert, Divider } from '../ui'
import {
  AuthInput,
  PasswordInput,
  AuthPrimaryButton,
  SocialAuthButtons,
  AuthFooter,
} from './new'

export type PanelMode = 'login' | 'signup' | 'forgot-password' | 'reset'

const COPY: Record<PanelMode, { title: string; subtitle: string; submit: string; busy: string }> = {
  login: {
    title: 'Welcome back',
    subtitle: 'Sign in to pick up right where you left off.',
    submit: 'Sign In',
    busy: 'Signing in…',
  },
  signup: {
    title: 'Create your account',
    subtitle: 'Join TikNP and start sharing your world.',
    submit: 'Create Account',
    busy: 'Creating account…',
  },
  'forgot-password': {
    title: 'Reset your password',
    subtitle: 'We\'ll email you a secure link to choose a new one.',
    submit: 'Send reset link',
    busy: 'Sending…',
  },
  reset: {
    title: 'Set a new password',
    subtitle: 'Paste the token from your email, then pick a new password.',
    submit: 'Update password',
    busy: 'Updating…',
  },
}

export function OrDivider() {
  return (
    <div className="auth-divider" role="separator">
      or continue with
    </div>
  )
}

export interface AuthPanelProps {
  mode: PanelMode
  onModeChange: (mode: PanelMode) => void
  onSuccess?: () => void
  message?: string
  onClose?: () => void
  initialResetToken?: string
}

interface FormState {
  name: string
  username: string
  email: string
  password: string
  confirm: string
  dob: string
  token: string
}

const EMPTY: FormState = {
  name: '',
  username: '',
  email: '',
  password: '',
  confirm: '',
  dob: '',
  token: '',
}

/**
 * The sign-in card body — logo, heading, alerts and the four panels.
 * Rendered inside the popup dialog (`components/AuthModal.tsx`) and as the
 * `/auth` page, so the two surfaces cannot drift apart.
 */
export function AuthPanel({
  mode,
  onModeChange,
  onSuccess,
  message,
  onClose,
  initialResetToken = '',
}: AuthPanelProps) {
  const { login } = useAuth()
  const uid = useId().replace(/:/g, '')
  const fid = (name: string) => `${uid}-${name}`

const [form, setForm] = useState<FormState>({ ...EMPTY, token: initialResetToken })
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [remember, setRemember] = useState(false)
  const [resetToken, setResetToken] = useState(initialResetToken)

  useEffect(() => {
    setForm({ ...EMPTY, token: resetToken })
    setError('')
    setSuccessMessage('')
  }, [mode])

  useEffect(() => {
    const firstInput = document.querySelector(
      '[data-auth-first-input]',
    ) as HTMLInputElement | null
    firstInput?.focus()
  }, [mode])

  useEffect(() => {
    if (!initialResetToken) return
    setResetToken(initialResetToken)
    setForm((prev) => ({ ...prev, token: initialResetToken }))
  }, [initialResetToken])

  const set = (key: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccessMessage('')

    if (mode === 'login') {
      if (!form.email && !form.username) {
        setError('Email or username is required.')
        return
      }
      if (!form.password) {
        setError('Password is required.')
        return
      }
    } else if (mode === 'signup') {
      if (!form.name || !form.username || !form.email || !form.password) {
        setError('All fields are required.')
        return
      }
      if (form.password !== form.confirm) {
        setError('Passwords do not match.')
        return
      }
      if (form.password.length < 6) {
        setError('Password must be at least 6 characters.')
        return
      }
      if (!/^[a-z0-9_]{3,30}$/.test(form.username.trim().toLowerCase())) {
        setError('Username must be 3-30 lowercase letters, numbers, or underscores.')
        return
      }
    } else if (mode === 'forgot-password') {
      if (!form.email) {
        setError('Email is required.')
        return
      }
    } else if (mode === 'reset') {
      if (!form.token.trim()) {
        setError('Reset token is required.')
        return
      }
      if (!form.password) {
        setError('New password is required.')
        return
      }
      if (form.password !== form.confirm) {
        setError('Passwords do not match.')
        return
      }
    }

    setLoading(true)
    try {
      if (mode === 'signup') {
        const res = await api.post<{
          data: { user: any; access_token: string; refresh_token?: string }
        }>('/auth/register', {
          fullName: form.name,
          username: form.username,
          email: form.email,
          password: form.password,
          dateOfBirth: form.dob || undefined,
        })
        const u = res.data.user
        login(res.data.access_token, {
          id: u.public_id ?? u.id,
          username: u.username,
          fullName: u.full_name ?? null,
          avatarUrl: u.avatar_storage_key ?? null,
          isVerified: !!u.is_verified,
          isPrivate: !!u.is_private,
        })
        onSuccess?.()
      } else if (mode === 'login') {
        const res = await api.post<{
          data: { user: any; access_token: string; refresh_token?: string }
        }>('/auth/login', {
          identifier: form.email || form.username,
          password: form.password,
        })
        const u = res.data.user
        login(
          res.data.access_token,
          {
            id: u.public_id ?? u.id,
            username: u.username,
            fullName: u.full_name ?? null,
            avatarUrl: u.avatar_storage_key ?? null,
            isVerified: !!u.is_verified,
            isPrivate: !!u.is_private,
          },
          remember,
        )
        onSuccess?.()
      } else if (mode === 'forgot-password') {
        const res = await api.post<{ data: { resetToken?: string } }>('/auth/forgot-password', {
          email: form.email,
        })
        if (res.data?.resetToken) setResetToken(res.data.resetToken)
        setSuccessMessage('If the email exists, a reset link has been sent.')
      } else if (mode === 'reset') {
        await api.post('/auth/reset-password', {
          token: form.token.trim(),
          newPassword: form.password,
        })
        setSuccessMessage('Password updated. You can sign in now.')
      }
    } catch (err: any) {
      setError(err?.message ?? 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSocialLogin = (provider: 'google' | 'facebook') => {
    setError(`${provider === 'google' ? 'Google' : 'Facebook'} login is coming soon.`)
  }

  const copy = COPY[mode]

  const renderHeader = () => (
    <div className="text-center mb-4">
      <div className="mb-6 flex justify-center">
        <div className="relative">
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--ds-accent)]/20 via-transparent to-[var(--ds-accent-2)]/20 blur-xl rounded-full opacity-50" aria-hidden="true" />
          <Logo size={56} withLabel={true} className="relative z-10" />
        </div>
      </div>
      <h2 id="auth-panel-title" className="tn-h2 mb-1 font-bold tracking-tight text-[var(--ds-text-primary)]">
        {copy.title}
      </h2>
      <p className="tn-body text-[var(--ds-text-secondary)] leading-relaxed">{copy.subtitle}</p>
    </div>
  )

  const renderForm = () => {
    switch (mode) {
      case 'login':
        return (
          <>
            <AuthInput
              id={fid('identifier')}
              data-auth-first-input
              label="Email or username"
              icon={<FormMailIcon size={18} />}
              type="text"
              value={form.email}
              onChange={(e) => set('email')(e.target.value)}
              placeholder="you@example.com"
              autoComplete="username"
            />

            <PasswordInput
              id={fid('password')}
              label="Password"
              icon={<FormLockIcon size={18} />}
              value={form.password}
              onChange={(e) => set('password')(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              showStrength={false}
            />

            <div className="flex items-center justify-between pt-1">
              <label className="flex cursor-pointer items-center gap-2 tn-body-sm text-[var(--ds-text-secondary)]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded-[var(--ds-radius-sm)] border-[var(--ds-auth-border)] text-[var(--ds-accent)] bg-[var(--ds-auth-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:ring-offset-2 focus:ring-offset-[var(--ds-auth-bg)] transition-colors duration-150"
                />
                <span className="transition-colors hover:text-[var(--ds-text-primary)]">
                  Remember me
                </span>
              </label>
              <button
                type="button"
                onClick={() => onModeChange('forgot-password')}
                className="tn-body-sm font-semibold text-[var(--ds-accent)] underline-offset-[3px] hover:text-[var(--ds-accent-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-auth-surface)] rounded"
              >
                Forgot password?
              </button>
            </div>

            <AuthPrimaryButton type="submit" loading={loading} className="mt-2">
              {loading ? 'Signing in...' : 'Sign In'}
            </AuthPrimaryButton>

            <SocialAuthButtons
              onGoogleClick={() => handleSocialLogin('google')}
              onFacebookClick={() => handleSocialLogin('facebook')}
              disabled={loading}
            />

            <AuthFooter
              text="Don't have an account?"
              actionText="Sign up"
              onActionClick={() => onModeChange('signup')}
            />
          </>
        )

      case 'signup':
        return (
          <>
            <AuthInput
              id={fid('name')}
              data-auth-first-input
              label="Full name"
              icon={<FormUserIcon size={18} />}
              type="text"
              value={form.name}
              onChange={(e) => set('name')(e.target.value)}
              placeholder="Your full name"
              autoComplete="name"
            />

            <AuthInput
              id={fid('username')}
              label="Username"
              icon={<FormAtSignIcon size={18} />}
              type="text"
              value={form.username}
              onChange={(e) => set('username')(e.target.value)}
              placeholder="username"
              autoComplete="username"
            />

            <AuthInput
              id={fid('email')}
              label="Email"
              icon={<FormMailIcon size={18} />}
              type="email"
              value={form.email}
              onChange={(e) => set('email')(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />

            <AuthInput
              id={fid('dob')}
              label="Date of birth"
              icon={<FormCalendarIcon size={18} />}
              type="date"
              value={form.dob}
              onChange={(e) => set('dob')(e.target.value)}
              autoComplete="bday"
              className="[color-scheme:dark]"
            />

            <PasswordInput
              id={fid('new-password')}
              label="Password"
              icon={<FormLockIcon size={18} />}
              value={form.password}
              onChange={(e) => set('password')(e.target.value)}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              showStrength
            />

            <PasswordInput
              id={fid('confirm')}
              label="Confirm password"
              icon={<FormLockIcon size={18} />}
              value={form.confirm}
              onChange={(e) => set('confirm')(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />

            <AuthPrimaryButton type="submit" loading={loading} className="mt-2">
              {loading ? 'Creating account...' : 'Create Account'}
            </AuthPrimaryButton>

            <SocialAuthButtons
              onGoogleClick={() => handleSocialLogin('google')}
              onFacebookClick={() => handleSocialLogin('facebook')}
              disabled={loading}
            />

            <AuthFooter
              text="Already have an account?"
              actionText="Log in"
              onActionClick={() => onModeChange('login')}
            />
          </>
        )

      case 'forgot-password':
        return (
          <>
            <AuthInput
              id={fid('forgot-email')}
              data-auth-first-input
              label="Email"
              icon={<FormMailIcon size={18} />}
              type="email"
              value={form.email}
              onChange={(e) => set('email')(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />

            <AuthPrimaryButton type="submit" loading={loading} className="mt-2">
              {loading ? 'Sending...' : 'Send reset link'}
            </AuthPrimaryButton>

            {resetToken && (
              <button
                type="button"
                onClick={() => {
                  set('token')(resetToken)
                  onModeChange('reset')
                }}
                className="mt-4 w-full text-center tn-body-sm font-semibold uppercase tracking-wider text-[var(--ds-accent)] transition-colors hover:text-[var(--ds-accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] rounded py-2"
              >
                Use the reset token now
              </button>
            )}

            {successMessage && (
              <p className="auth-success-text text-center" role="status">
                {successMessage}
              </p>
            )}

            <AuthFooter
              text=""
              actionText={<><BackIcon size={15} aria-hidden="true" className="inline mr-1" /> Back to login</>}
              onActionClick={() => onModeChange('login')}
            />
          </>
        )

      case 'reset':
        return (
          <>
            <AuthInput
              id={fid('token')}
              data-auth-first-input
              label="Reset token"
              icon={<FormKeyIcon size={18} />}
              type="text"
              value={form.token}
              onChange={(e) => set('token')(e.target.value)}
              placeholder="Paste the token from your email"
              autoComplete="one-time-code"
            />

            <PasswordInput
              id={fid('reset-password')}
              label="New password"
              icon={<FormLockIcon size={18} />}
              value={form.password}
              onChange={(e) => set('password')(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
              showStrength
            />

            <PasswordInput
              id={fid('reset-confirm')}
              label="Confirm new password"
              icon={<FormLockIcon size={18} />}
              value={form.confirm}
              onChange={(e) => set('confirm')(e.target.value)}
              placeholder="••••••••"
              autoComplete="new-password"
            />

            <AuthPrimaryButton type="submit" loading={loading} className="mt-2">
              {loading ? 'Updating...' : 'Update password'}
            </AuthPrimaryButton>

            {successMessage && (
              <p className="auth-success-text text-center" role="status">
                {successMessage}
              </p>
            )}

            <AuthFooter
              text=""
              actionText={<><BackIcon size={15} aria-hidden="true" className="inline mr-1" /> Back to login</>}
              onActionClick={() => onModeChange('login')}
            />
          </>
        )

      default:
        return null
    }
  }

  return (
    <>
      {onClose && (
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 p-2 rounded-[var(--ds-radius-md)] bg-[var(--ds-auth-surface)] text-[var(--ds-text-muted)] transition-all duration-200 hover:bg-[var(--ds-auth-surface-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
          aria-label="Close"
        >
          <FormCloseIcon size={18} />
        </button>
      )}

      <div className="flex flex-col" style={{ maxHeight: '92dvh', overflow: 'auto' }}>
        {/* Header */}
        <div className="px-6 pb-4 pt-6 text-center sm:px-8 relative">
          {renderHeader()}
        </div>

        <Divider className="mx-6 sm:mx-8" />

        {/* Body */}
        <div className="px-6 pb-8 pt-6 sm:px-8">
          {message && <div className="mb-4"><Alert tone="info">{message}</Alert></div>}
          {successMessage && <div className="mb-4"><Alert tone="success">{successMessage}</Alert></div>}
          {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

          <form onSubmit={submit} className="space-y-3" noValidate>
            {renderForm()}
          </form>
        </div>
      </div>
    </>
  )
}