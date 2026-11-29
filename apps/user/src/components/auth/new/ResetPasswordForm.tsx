import { useState } from 'react'
import { api } from '../../../services/api'
import { FormKeyIcon, FormLockIcon, BackIcon } from '../../icons'
import { Alert } from '../../ui'
import { AuthInput } from './AuthInput'
import { PasswordInput } from './PasswordInput'
import { AuthPrimaryButton } from './AuthPrimaryButton'
import { AuthFooter } from './AuthFooter'

interface FormProps {
  onModeChange: (mode: 'login' | 'signup' | 'forgot-password' | 'reset') => void
  initialToken?: string
}

type FieldErrors = { token?: string; password?: string; confirm?: string }

export function ResetPasswordForm({ onModeChange, initialToken = '' }: FormProps) {
  const [token, setToken] = useState(initialToken)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSuccessMessage('')
    setError('')
    const next: FieldErrors = {}
    if (!token.trim()) next.token = 'Reset token is required.'
    if (!password) next.password = 'New password is required.'
    else if (password.length < 6) next.password = 'Password must be at least 6 characters.'
    if (!confirm) next.confirm = 'Please confirm your new password.'
    else if (password !== confirm) next.confirm = 'Passwords do not match.'
    setFieldErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    try {
      await api.post('/auth/reset-password', {
        token: token.trim(),
        newPassword: password,
      })
      setSuccessMessage('Password updated successfully. You can sign in now.')
      setPassword('')
      setConfirm('')
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password. The token may be invalid or expired.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

      <AuthInput
        label="Reset token"
        icon={<FormKeyIcon size={18} />}
        type="text"
        value={token}
        onChange={(e) => { setToken(e.target.value); if (fieldErrors.token) setFieldErrors((p) => ({ ...p, token: undefined })) }}
        placeholder="Paste the token from your email"
        autoComplete="one-time-code"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        error={fieldErrors.token}
      />

      <PasswordInput
        label="New password"
        icon={<FormLockIcon size={18} />}
        value={password}
        onChange={(e) => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined })) }}
        placeholder="Create a strong password"
        autoComplete="new-password"
        showStrength
        error={fieldErrors.password}
      />

      <PasswordInput
        label="Confirm new password"
        icon={<FormLockIcon size={18} />}
        value={confirm}
        onChange={(e) => { setConfirm(e.target.value); if (fieldErrors.confirm) setFieldErrors((p) => ({ ...p, confirm: undefined })) }}
        placeholder="Re-enter your new password"
        autoComplete="new-password"
        error={fieldErrors.confirm}
      />

      <AuthPrimaryButton type="submit" loading={loading} disabled={loading}>
        {loading ? 'Updating password...' : 'Update password'}
      </AuthPrimaryButton>

      <AuthFooter
        text=""
        actionText={<><BackIcon size={15} aria-hidden="true" className="mr-1 inline" /> Back to sign in</>}
        onActionClick={() => onModeChange('login')}
      />
    </form>
  )
}
