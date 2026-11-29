import { X, UserPlus, Play } from 'lucide-react'
import { useGuest } from '../contexts/GuestContext'
import { useAuthModal } from '../contexts/AuthModalContext'

export function GuestSignupInvitation() {
  const { shouldShowInvitation, isLargeInvitation, dismissInvitation } = useGuest()
  const { openAuthModal } = useAuthModal()

  if (!shouldShowInvitation) return null

  const handleCreateAccount = () => {
    dismissInvitation()
    openAuthModal('signup')
  }

  const handleLogin = () => {
    dismissInvitation()
    openAuthModal('login')
  }

  const handleContinue = () => {
    dismissInvitation()
  }

  const handleClose = () => {
    dismissInvitation()
  }

  if (isLargeInvitation) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center scrim-overlay p-4 animate-in fade-in duration-300">
        <div className="relative w-full max-w-md bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl shadow-[var(--ds-shadow-md)] overflow-hidden animate-in zoom-in-95 duration-300">
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] transition-colors z-10"
            aria-label="Close"
          >
            <X size={20} />
          </button>

          <div className="p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-full bg-[var(--ds-accent)] flex items-center justify-center mb-4">
              <UserPlus size={28} className="text-[var(--ds-text-inverse)]" />
            </div>
            <h2 className="text-2xl font-bold text-[var(--ds-text-primary)] mb-2">Join TikNP today</h2>
            <p className="text-[var(--ds-text-muted)] text-sm mb-6">
              Create an account to like, comment, follow creators, and save your favorite videos.
            </p>

            <div className="space-y-3">
              <button
                onClick={handleCreateAccount}
                className="w-full flex items-center justify-center gap-2 bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)]  text-[var(--ds-text-inverse)] text-sm font-semibold py-3 rounded-xl transition-colors"
              >
                <UserPlus size={18} /> Create Account
              </button>
              <button
                onClick={handleContinue}
                className="w-full flex items-center justify-center gap-2 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] text-sm font-semibold py-3 rounded-xl border border-[var(--ds-border)] hover:bg-[var(--ds-surface)] transition-colors"
              >
                <Play size={18} /> Continue Watching
              </button>
            </div>

            <p className="text-sm text-[var(--ds-text-muted)] mt-4">
              Already have an account?{' '}
              <button onClick={handleLogin} className="text-[var(--ds-accent)] hover:underline font-medium">
                Log in
              </button>
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Small invitation (toast-style)
  return (
    <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-40 w-full max-w-sm animate-in slide-in-from-bottom-4 fade-in duration-300">
      <div className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-2xl shadow-[var(--ds-shadow-md)] p-4 mx-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--ds-accent)] flex items-center justify-center flex-shrink-0">
            <UserPlus size={18} className="text-[var(--ds-text-inverse)]" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-[var(--ds-text-primary)] mb-1">Enjoying TikNP?</h3>
            <p className="text-xs text-[var(--ds-text-muted)] mb-3">
              Create an account to like, comment, and follow.
            </p>
            <div className="flex gap-2">
              <button
                onClick={handleCreateAccount}
                className="flex-1 bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)]  text-[var(--ds-text-inverse)] text-xs font-semibold py-2 rounded-lg transition-colors"
              >
                Sign Up
              </button>
              <button
                onClick={handleLogin}
                className="flex-1 bg-[var(--ds-surface)] border border-[var(--ds-border)] hover:bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] text-xs font-semibold py-2 rounded-lg transition-colors"
              >
                Log In
              </button>
              <button
                onClick={handleContinue}
                className="px-3 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] text-xs font-medium transition-colors"
              >
                Skip
              </button>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] transition-colors flex-shrink-0"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}
