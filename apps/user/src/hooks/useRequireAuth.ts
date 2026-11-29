import { useCallback } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'

export interface RequireAuthOptions {
  action?: string
  returnTo?: string
  onSuccess?: () => void
}

export function useRequireAuth() {
  const { isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()

  const requireAuth = useCallback((options?: RequireAuthOptions) => {
    if (isAuthenticated) {
      return true
    }

    // Prevent the protected action and open login modal
    const message = options?.action
      ? `Please log in to ${options.action}.`
      : 'Please log in to continue.'

    openAuthModal('login', {
      message,
      onSuccess: options?.onSuccess,
    }, options?.returnTo)

    return false
  }, [isAuthenticated, openAuthModal])

  return { requireAuth, isAuthenticated }
}
