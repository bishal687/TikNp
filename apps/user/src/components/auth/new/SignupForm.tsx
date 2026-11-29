import { useState } from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { api } from '../../../services/api'
import { FormUserIcon, FormAtSignIcon, FormMailIcon, FormLockIcon, FormCalendarIcon } from '../../icons'
import { AuthInput } from './AuthInput'
import { PasswordInput } from './PasswordInput'
import { AuthPrimaryButton } from './AuthPrimaryButton'
import { SocialAuthButtons } from './SocialAuthButtons'
import { AuthFooter } from './AuthFooter'

interface FormProps {
  onModeChange: (mode: 'login' | 'signup' | 'forgot-password' | 'reset') => void
  onSuccess: () => void
}

export function SignupForm({ onModeChange, onSuccess }: FormProps) {
  const { login } = useAuth()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [dob, setDob] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!name || !username || !email || !password) {
      return
    }
    if (password !== confirm) {
      return
    }
    if (password.length < 6) {
      return
    }
    if (!/^[a-z0-9_]{3,30}$/.test(username.trim().toLowerCase())) {
      return
    }

    setLoading(true)
    try {
      const res = await api.post<{
        data: { user: any; access_token: string; refresh_token?: string }
      }>('/auth/register', {
        fullName: name,
        username: username.trim().toLowerCase(),
        email,
        password,
        dateOfBirth: dob || undefined,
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
      onSuccess()
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSocialLogin = (_provider: 'google' | 'facebook') => {
    // Error handling is done by the form components
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-3">
        <AuthInput
          label="Full name"
          icon={<FormUserIcon size={18} />}
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          autoComplete="name"
          autoFocus
        />

        <AuthInput
          label="Username"
          icon={<FormAtSignIcon size={18} />}
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="username"
          autoComplete="username"
        />

        <AuthInput
          label="Email"
          icon={<FormMailIcon size={18} />}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          autoComplete="email"
        />

        <AuthInput
          label="Date of birth"
          icon={<FormCalendarIcon size={18} />}
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          autoComplete="bday"
        />
      </div>

      <div className="space-y-3 pt-1">
        <PasswordInput
          label="Password"
          icon={<FormLockIcon size={18} />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 6 characters"
          autoComplete="new-password"
          showStrength
        />

        <PasswordInput
          label="Confirm password"
          icon={<FormLockIcon size={18} />}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
        />
      </div>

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
    </form>
  )
}