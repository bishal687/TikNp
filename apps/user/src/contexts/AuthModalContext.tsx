import { createContext, useContext, useState, useEffect, useCallback, useRef, type ReactNode } from 'react'

export type AuthMode = 'login' | 'signup' | 'forgot-password' | 'reset'

export interface AuthModalOptions {
  message?: string
  onSuccess?: () => void
}

export interface AuthModalContextType {
  isOpen: boolean
  mode: AuthMode
  options: AuthModalOptions | null
  from: string | null
  openAuthModal: (mode?: AuthMode, options?: AuthModalOptions, from?: string) => void
  closeAuthModal: () => void
  setMode: (mode: AuthMode) => void
}

const AuthModalContext = createContext<AuthModalContextType | undefined>(undefined)

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [mode, setMode] = useState<AuthMode>('login')
  const [options, setOptions] = useState<AuthModalOptions | null>(null)
  const [from, setFrom] = useState<string | null>(null)
  const isOpenRef = useRef(false)

  useEffect(() => {
    isOpenRef.current = isOpen
  }, [isOpen])

  // Listen for global 401 Unauthorized events
  useEffect(() => {
    const handleUnauthorized = () => {
      if (isOpenRef.current) return
      setMode('login')
      setOptions({ message: 'Your session has expired. Please log in again.' })
      setFrom(window.location.pathname + window.location.search + window.location.hash)
      setIsOpen(true)
    }
    window.addEventListener('tiknp:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('tiknp:unauthorized', handleUnauthorized)
  }, [])

  const openAuthModal = useCallback((m: AuthMode = 'login', opts?: AuthModalOptions, f?: string) => {
    setMode(m)
    setOptions(opts || null)
    setFrom(f || null)
    setIsOpen(true)
  }, [])

  const closeAuthModal = useCallback(() => {
    setIsOpen(false)
    setOptions(null)
    // Keep from until next open
  }, [])

  const setModeWrapper = useCallback((m: AuthMode) => {
    setMode(m)
  }, [])

  return (
    <AuthModalContext.Provider value={{ isOpen, mode, options, from, openAuthModal, closeAuthModal, setMode: setModeWrapper }}>
      {children}
    </AuthModalContext.Provider>
  )
}

export const useAuthModal = () => {
  const context = useContext(AuthModalContext)
  if (context === undefined) {
    throw new Error('useAuthModal must be used within an AuthModalProvider')
  }
  return context
}
