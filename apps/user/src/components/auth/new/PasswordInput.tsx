import { type ReactNode, type InputHTMLAttributes, forwardRef, useId, useState } from 'react'
import { FormEyeIcon, FormEyeOffIcon } from '../../icons'

interface PasswordInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  label: string
  icon?: ReactNode
  error?: string
  helperText?: string
  className?: string
  showStrength?: boolean
}

function getPasswordStrength(password: string): { score: number; label: string; color: string } {
  let score = 0
  if (password.length >= 8) score++
  if (/[A-Z]/.test(password)) score++
  if (/[a-z]/.test(password)) score++
  if (/[0-9]/.test(password)) score++
  if (/[^A-Za-z0-9]/.test(password)) score++

  const labels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  const colors = [
    'var(--ds-error)',
    'var(--ds-warning)',
    'var(--ds-warning)',
    'var(--ds-success)',
    'var(--ds-success)',
  ]

  return { score, label: labels[score] ?? 'Very weak', color: colors[score] ?? 'var(--ds-error)' }
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ label, icon, error, helperText, className = '', showStrength = false, id, value, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false)
    const generatedId = useId()
    const inputId = id || generatedId
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`
    const describedBy = error ? errorId : helperText ? helperId : undefined
    const passwordValue = typeof value === 'string' ? value : ''
    const strength = showStrength && passwordValue ? getPasswordStrength(passwordValue) : null

    return (
      <div className={`w-full ${className}`}>
        <label htmlFor={inputId} className="auth-label">
          {label}
        </label>
        <div className="auth-input-wrapper relative">
          {icon ? (
            <span className="auth-input-icon" aria-hidden="true">
              {icon}
            </span>
          ) : null}
          <input
            ref={ref}
            id={inputId}
            type={showPassword ? 'text' : 'password'}
            value={value}
            className={`auth-input ${icon ? '!pl-11' : '!pl-4'} !pr-12 ${error ? 'auth-input-error' : ''}`}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            {...props}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="auth-toggle-btn"
          >
            {showPassword ? <FormEyeOffIcon size={20} /> : <FormEyeIcon size={20} />}
          </button>
        </div>
        {error ? (
          <p id={errorId} className="auth-error-text" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="mt-1.5 tn-small text-[var(--ds-text-muted)]">
            {helperText}
          </p>
        ) : null}
        {strength ? (
          <div
            className="mt-2"
            role="status"
            aria-live="polite"
            aria-label={`Password strength: ${strength.label}`}
          >
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--ds-bg-tertiary)] shadow-[var(--ds-elevation-inset)]">
              <div
                className="h-full rounded-full transition-all duration-300 ease-out"
                style={{
                  width: `${Math.max(12, strength.score * 20)}%`,
                  backgroundColor: strength.color,
                }}
              />
            </div>
            <p className="mt-1 tn-small" style={{ color: strength.color }}>
              Password strength: {strength.label}
            </p>
          </div>
        ) : null}
      </div>
    )
  },
)

PasswordInput.displayName = 'PasswordInput'