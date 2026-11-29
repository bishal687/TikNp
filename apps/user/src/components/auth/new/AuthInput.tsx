import { type ReactNode, type InputHTMLAttributes, forwardRef, useId } from 'react'

interface AuthInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string
  icon?: ReactNode
  error?: string
  helperText?: string
  className?: string
}

export const AuthInput = forwardRef<HTMLInputElement, AuthInputProps>(
  ({ label, icon, error, helperText, className = '', id, ...props }, ref) => {
    const generatedId = useId()
    const inputId = id || generatedId
    const errorId = `${inputId}-error`
    const helperId = `${inputId}-helper`
    const describedBy = error ? errorId : helperText ? helperId : undefined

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
            className={`auth-input ${icon ? '!pl-11' : '!pl-4'} !pr-4 ${error ? 'auth-input-error' : ''}`}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={describedBy}
            {...props}
          />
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
      </div>
    )
  },
)

AuthInput.displayName = 'AuthInput'