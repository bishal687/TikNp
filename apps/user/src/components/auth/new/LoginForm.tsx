import { useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { api } from '../../../services/api'
import { FormMailIcon, FormLockIcon } from '../../icons'
import { AuthInput } from './AuthInput'
import { PasswordInput } from './PasswordInput'
import { AuthPrimaryButton } from './AuthPrimaryButton'
import { SocialAuthButtons } from './SocialAuthButtons'
import { AuthFooter } from './AuthFooter'

interface FormProps {
  onModeChange: (mode: 'login' | 'signup' | 'forgot-password' | 'reset') => void
  onSuccess: () => void
  remember?: boolean
  onRememberChange?: (value: boolean) => void
}

export function LoginForm({ onModeChange, onSuccess, remember = false, onRememberChange }: FormProps) {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [rememberMe, setRememberMe] = useState(remember)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email && !password) {
      return
    }
    if (!password) {
      return
    }

    setLoading(true)
    try {
      const res = await api.post<{
        data: { user: any; access_token: string; refresh_token?: string }
      }>('/auth/login', {
        identifier: email,
        password,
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
        rememberMe
      )
      onSuccess()
    } catch (err: any) {
      // Error handling is done by the form components
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSocialLogin = (_provider: 'google' | 'facebook') => {
    // Error handling is done by the form components
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <AuthInput
        label="Email or username"
        icon={<FormMailIcon size={18} />}
        type="text"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        autoComplete="username"
        autoFocus
      />

      <PasswordInput
        label="Password"
        icon={<FormLockIcon size={18} />}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
        autoComplete="current-password"
      />

      <div className="flex items-center justify-between pt-0">
        <label className="flex cursor-pointer items-center gap-2 tn-body-sm text-[var(--ds-text-secondary)]">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => {
              setRememberMe(e.target.checked)
              onRememberChange?.(e.target.checked)
            }}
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

      <AuthPrimaryButton type="submit" loading={loading} className="mt-1">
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
    </form>
  )
}