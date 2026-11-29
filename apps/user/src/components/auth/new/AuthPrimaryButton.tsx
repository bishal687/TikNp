import { type ButtonHTMLAttributes, type ReactNode, forwardRef } from 'react'
import { LoadingIcon } from '../../icons'

interface AuthPrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  loading?: boolean
  className?: string
}

export const AuthPrimaryButton = forwardRef<HTMLButtonElement, AuthPrimaryButtonProps>(
  ({ children, loading = false, disabled = false, className = '', type = 'button', ...props }, ref) => {
    const isDisabled = disabled || loading
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`auth-btn-primary inline-flex w-full items-center justify-center gap-2 ${className}`}
        {...props}
      >
        {loading ? <LoadingIcon size={20} className="animate-spin" aria-hidden="true" /> : null}
        <span>{children}</span>
      </button>
    )
  },
)

AuthPrimaryButton.displayName = 'AuthPrimaryButton'