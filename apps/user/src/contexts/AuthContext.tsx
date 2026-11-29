import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '../services/api'
import {
  TOKEN_KEY,
  USER_KEY,
  clearAuthValues,
  readAuthValue,
  updateAuthValue,
  writeAuthValues,
} from '../lib/authStorage'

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
  /** `remember` selects localStorage (true) vs sessionStorage (false). */
  login: (token: string, user: User, remember?: boolean) => void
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
    let cancelled = false
    ;(async () => {
      const storedToken = readAuthValue(TOKEN_KEY)
      const storedUser = readAuthValue(USER_KEY)
      if (storedToken && storedUser) {
        try {
          const payload = JSON.parse(atob(storedToken.split('.')[1] || ''))
          const expired = !payload.exp || payload.exp * 1000 < Date.now()
          if (!expired) {
            api.setToken(storedToken)
            if (!cancelled) {
              setToken(storedToken)
              setUser(JSON.parse(storedUser))
            }
          } else {
            // try silent refresh using httpOnly refresh cookie
            try {
              const res = await api.post<{ data: { access_token: string; user?: User } }>('/auth/refresh', {})
              const newAccess = res?.data?.access_token
              if (newAccess && !cancelled) {
                api.setToken(newAccess)
                const userData = res.data.user ?? JSON.parse(storedUser)
                updateAuthValue(USER_KEY, JSON.stringify(userData))
                setToken(newAccess)
                setUser(userData)
              } else if (!cancelled) {
                api.setToken(null)
                clearAuthValues()
              }
            } catch {
              if (!cancelled) {
                api.setToken(null)
                clearAuthValues()
              }
            }
          }
        } catch {
          api.setToken(null)
          clearAuthValues()
        }
      }
      if (!cancelled) setIsLoading(false)
    })()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      api.setToken(null)
      clearAuthValues()
      setToken(null)
      setUser(null)
    }
    window.addEventListener('tiknp:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('tiknp:unauthorized', handleUnauthorized)
  }, [])

  const login = (tokenValue: string, userData: User, remember = true) => {
    writeAuthValues(
      { [TOKEN_KEY]: tokenValue, [USER_KEY]: JSON.stringify(userData) },
      remember,
    )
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
    clearAuthValues()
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
      setToken(newAccess)
      if (userData) {
        updateAuthValue(USER_KEY, JSON.stringify(userData))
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
