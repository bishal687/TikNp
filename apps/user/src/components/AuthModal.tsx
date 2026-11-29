import { useCallback, useEffect, useId, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useAuth } from '../contexts/AuthContext'
import { CloseIcon } from './icons'
import { Logo } from './ui'
import {
  LoginForm,
  SignupForm,
  ForgotPasswordForm,
  ResetPasswordForm,
} from './auth/new'

type PanelMode = 'login' | 'signup' | 'forgot-password' | 'reset'

const HEADER_COPY: Record<PanelMode, { title: string; subtitle: string }> = {
  login: { title: 'Welcome back', subtitle: 'Sign in to continue on TikNP.' },
  signup: { title: 'Create your account', subtitle: 'Join TikNP in a few quick steps.' },
  'forgot-password': { title: 'Reset your password', subtitle: 'We’ll help you recover access.' },
  reset: { title: 'Set a new password', subtitle: 'Secure your account with a new password.' },
}

export function AuthModal() {
  const { isOpen, mode, options, from, closeAuthModal, setMode } = useAuthModal()
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [internalMode, setInternalMode] = useState<PanelMode>(mode)
  const titleId = useId()

  useEffect(() => {
    setInternalMode(mode)
  }, [mode, isOpen])

  const handleClose = useCallback(() => {
    if (from && !isAuthenticated) navigate('/')
    closeAuthModal()
  }, [closeAuthModal, from, isAuthenticated, navigate])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [isOpen, handleClose])

  const goTo = (next: PanelMode) => {
    setInternalMode(next)
    setMode(next)
  }

  const handleSuccess = () => {
    options?.onSuccess?.()
    handleClose()
  }

  if (!isOpen) return null

  const copy = HEADER_COPY[internalMode]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6" onClick={handleClose}>
      <div className="absolute inset-0 scrim-overlay-strong backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="auth-card auth-card-entrance relative w-full max-w-[520px] max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] shadow-[var(--ds-elevation-1)] transition hover:bg-[var(--ds-surface-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
          aria-label="Close authentication dialog"
        >
          <CloseIcon size={18} />
        </button>

        <div className="mb-6 pr-10 text-center">
          <div className="mb-4 flex justify-center">
            <div className="inline-flex items-center justify-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-glass)] p-3 shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)]">
              <Logo size={40} withLabel />
            </div>
          </div>
          <p className="tn-small mb-2 font-semibold uppercase tracking-[0.2em] text-[var(--ds-accent)]">TikNP</p>
          <h2 id={titleId} className="tn-h2 mb-2 font-bold tracking-tight text-[var(--ds-text-primary)]">{copy.title}</h2>
          <p className="tn-body-sm text-[var(--ds-text-secondary)]">{options?.message || copy.subtitle}</p>
        </div>

        {internalMode === 'signup' ? (
          <SignupForm onModeChange={goTo} onSuccess={handleSuccess} />
        ) : internalMode === 'forgot-password' ? (
          <ForgotPasswordForm onModeChange={goTo} resetToken="" />
        ) : internalMode === 'reset' ? (
          <ResetPasswordForm onModeChange={goTo} initialToken="" />
        ) : (
          <LoginForm onModeChange={goTo} onSuccess={handleSuccess} />
        )}
      </div>
    </div>
  )
}
