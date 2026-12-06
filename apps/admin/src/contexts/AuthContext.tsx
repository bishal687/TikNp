import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '@avyra/shared'

interface User {
  id: string
  username: string
  fullName: string | null
  avatarUrl: string | null
  isVerified: boolean
  isPrivate: boolean
}

interface AuthContextType {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (token: string, user: User) => void
  logout: () => Promise<void>
  setAuth: (token: string | null, user: User | null) => void
  refreshSession: () => Promise<boolean>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const storedToken = localStorage.getItem('AVYRA_access_token')
    const storedUser = localStorage.getItem('AVYRA_user')
    if (storedToken && storedUser) {
      try {
        const payload = JSON.parse(atob(storedToken.split('.')[1] || ''))
        if (!payload.exp || payload.exp * 1000 < Date.now()) {
          localStorage.removeItem('AVYRA_access_token')
          localStorage.removeItem('AVYRA_user')
        } else {
          setToken(storedToken)
          setUser(JSON.parse(storedUser))
          api.setToken(storedToken)
        }
      } catch {
        localStorage.removeItem('AVYRA_access_token')
        localStorage.removeItem('AVYRA_user')
      }
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      api.setToken(null)
      localStorage.removeItem('AVYRA_access_token')
      localStorage.removeItem('AVYRA_user')
      setToken(null)
      setUser(null)
    }
    window.addEventListener('AVYRA:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('AVYRA:unauthorized', handleUnauthorized)
  }, [])

  const login = (tokenValue: string, userData: User) => {
    api.setToken(tokenValue)
    localStorage.setItem('AVYRA_access_token', tokenValue)
    localStorage.setItem('AVYRA_user', JSON.stringify(userData))
    setToken(tokenValue)
    setUser(userData)
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout', {})
    } catch {
      // ignore
    }
    api.setToken(null)
    localStorage.removeItem('AVYRA_access_token')
    localStorage.removeItem('AVYRA_user')
    setToken(null)
    setUser(null)
  }

  const setAuth = (tokenValue: string | null, userData: User | null) => {
    if (tokenValue && userData) {
      login(tokenValue, userData)
    } else {
      logout()
    }
  }

  const refreshSession = async (): Promise<boolean> => {
    try {
      const res = await api.post<{ data: { access_token: string; user?: User } }>('/auth/refresh', {})
      const newAccess = res.data.access_token
      const userData = res.data.user ?? user
      api.setToken(newAccess)
      localStorage.setItem('AVYRA_access_token', newAccess)
      setToken(newAccess)
      if (userData) {
        localStorage.setItem('AVYRA_user', JSON.stringify(userData))
        setUser(userData)
      }
      return true
    } catch {
      logout()
      return false
    }
  }

  const value: AuthContextType = {
    user,
    token,
    isAuthenticated: !!token,
    isLoading,
    login,
    logout,
    setAuth,
    refreshSession,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

