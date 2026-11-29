import { useEffect, useRef } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useLocation } from 'react-router-dom'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal, isOpen } = useAuthModal()
  const location = useLocation()
  const requestedRef = useRef(false)

  useEffect(() => {
    if (isAuthenticated) {
      requestedRef.current = false
      return
    }
    if (isLoading || isOpen || requestedRef.current) return
    requestedRef.current = true
    const from = location.pathname + location.search + location.hash
    openAuthModal('login', { message: 'Please log in to access this page.' }, from)
  }, [isLoading, isAuthenticated, isOpen, openAuthModal, location.pathname, location.search, location.hash])

  if (isLoading) {
    return <div className="h-full flex items-center justify-center"><div className="animate-spin w-8 h-8 border-2 border-[var(--ds-accent)] border-t-transparent rounded-full" /></div>
  }

  if (!isAuthenticated) {
    return null
  }

  return <>{children}</>
}
