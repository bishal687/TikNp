import { useState } from 'react'
import { api } from '../../../services/api'
import { FormMailIcon, BackIcon } from '../../icons'
import { Alert } from '../../ui'
import { AuthInput } from './AuthInput'
import { AuthPrimaryButton } from './AuthPrimaryButton'
import { AuthFooter } from './AuthFooter'

interface FormProps {
  onModeChange: (mode: 'login' | 'signup' | 'forgot-password' | 'reset') => void
  resetToken?: string
}

export function ForgotPasswordForm({ onModeChange, resetToken }: FormProps) {
  const [email, setEmail] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [error, setError] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [loading, setLoading] = useState(false)
  const [receivedToken, setReceivedToken] = useState<string | null>(resetToken || null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSuccessMessage('')
    setError('')
    if (!email.trim()) {
      setFieldError('Email is required.')
      return
    }
    setFieldError('')

    setLoading(true)
    try {
      const res = await api.post<{ data: { resetToken?: string } }>('/auth/forgot-password', {
        email: email.trim(),
      })
      if (res.data?.resetToken) {
        setReceivedToken(res.data.resetToken)
      }
      setSuccessMessage('If an account exists for this email, a reset link has been sent.')
    } catch (err: any) {
      setError(err?.message || 'Unable to request a password reset. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

      <AuthInput
        label="Email"
        icon={<FormMailIcon size={18} />}
        type="email"
        value={email}
        onChange={(e) => {
          setEmail(e.target.value)
          if (fieldError) setFieldError('')
        }}
        placeholder="you@example.com"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        autoFocus
        error={fieldError}
        helperText={!fieldError ? 'We’ll send a reset link if the account exists.' : undefined}
      />

      <AuthPrimaryButton type="submit" loading={loading} disabled={loading}>
        {loading ? 'Sending reset link...' : 'Send reset link'}
      </AuthPrimaryButton>

      {receivedToken ? (
        <button
          type="button"
          onClick={() => onModeChange('reset')}
          className="auth-link w-full text-center tn-body-sm font-semibold py-2"
        >
          I have a reset token
        </button>
      ) : null}

      <AuthFooter
        text=""
        actionText={<><BackIcon size={15} aria-hidden="true" className="mr-1 inline" /> Back to sign in</>}
        onActionClick={() => onModeChange('login')}
      />
    </form>
  )
}