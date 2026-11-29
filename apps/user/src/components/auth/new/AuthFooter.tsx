import { type ReactNode } from 'react'

interface AuthFooterProps {
  text: string
  actionText: ReactNode
  onActionClick: () => void
  className?: string
}

export function AuthFooter({ text, actionText, onActionClick, className = '' }: AuthFooterProps) {
  return (
    <p className={`text-center tn-body-sm text-[var(--ds-text-secondary)] ${className}`}>
      {text ? <span>{text} </span> : null}
      <button type="button" onClick={onActionClick} className="auth-link tn-body-sm font-semibold">
        {actionText}
      </button>
    </p>
  )
}