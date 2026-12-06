import { useEffect, useState } from 'react'
import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { api } from '@avyra/shared'
import {
  isAdminAuthorizationDenied,
  parseAdminAuthorization,
  type AdminAuthorizationResult,
} from '../services/adminAuthorization'

type VerificationState = {
  token: string | null
  status: 'loading' | 'authorized' | 'unauthorized' | 'error'
  message: string
}

function messageFor(result: AdminAuthorizationResult): string {
  if (result.status === 'authorized') return ''
  if (result.status === 'unauthorized') {
    return result.reason === 'inactive_account'
      ? 'This account is not active and cannot access the admin area.'
      : 'This account does not have staff permission.'
  }
  if (result.reason === 'missing_staff_permissions') {
    return 'Administrator authorization is unavailable because the server did not provide staff permissions.'
  }
  return 'Administrator authorization is unavailable because the server returned an invalid account response.'
}

export default function RequireAdmin() {
  const { token, isLoading, logout } = useAuth()
  const [attempt, setAttempt] = useState(0)
  const [verification, setVerification] = useState<VerificationState>({
    token: null,
    status: 'loading',
    message: '',
  })

  useEffect(() => {
    if (isLoading || !token) return

    const controller = new AbortController()
    let cancelled = false
    setVerification({ token, status: 'loading', message: '' })

    void api.get<unknown>('/auth/me', { signal: controller.signal })
      .then((response) => {
        if (cancelled) return
        const result = parseAdminAuthorization(response)
        setVerification({
          token,
          status: result.status,
          message: messageFor(result),
        })
      })
      .catch((error: unknown) => {
        if (cancelled) return
        if (isAdminAuthorizationDenied(error)) {
          setVerification({
            token,
            status: 'unauthorized',
            message: 'Your session is not authorized to access the admin area.',
          })
          return
        }
        setVerification({
          token,
          status: 'error',
          message: 'Unable to verify administrator access with the server. Check your connection and try again.',
        })
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [attempt, isLoading, token])

  if (isLoading || (token && verification.token !== token)) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-900 px-4 text-white">
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-blue-500" aria-hidden="true" />
          <p className="text-sm text-slate-300">Verifying administrator accessâ€¦</p>
        </div>
      </main>
    )
  }

  if (!token) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-900 px-4 text-white">
        <section className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-800 p-6 text-center" role="status">
          <h1 className="text-xl font-bold">Admin access required</h1>
          <p className="mt-2 text-sm text-slate-300">Sign in with an administrator account to continue.</p>
          <Link to="/login" className="mt-5 inline-block rounded bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500">
            Go to login
          </Link>
        </section>
      </main>
    )
  }

  if (verification.status === 'authorized') {
    return <Outlet />
  }

  if (verification.status === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-900 px-4 text-white">
        <div role="status" aria-live="polite" className="flex flex-col items-center gap-3">
          <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-600 border-t-blue-500" aria-hidden="true" />
          <p className="text-sm text-slate-300">Verifying administrator accessâ€¦</p>
        </div>
      </main>
    )
  }

  const isError = verification.status === 'error'
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-900 px-4 text-white">
      <section className="w-full max-w-md rounded-lg border border-slate-700 bg-slate-800 p-6" role={isError ? 'alert' : 'status'}>
        <h1 className="text-xl font-bold">{isError ? 'Admin access unavailable' : 'Admin access required'}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{verification.message}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {isError && (
            <button
              type="button"
              onClick={() => {
                setVerification({ token, status: 'loading', message: '' })
                setAttempt((value) => value + 1)
              }}
              className="rounded bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
            >
              Retry verification
            </button>
          )}
          <button
            type="button"
            onClick={() => void logout()}
            className="rounded border border-slate-600 px-4 py-2 font-semibold text-slate-200 hover:bg-slate-700"
          >
            Sign out
          </button>
          <Link to="/login" className="rounded px-4 py-2 font-semibold text-slate-200 hover:bg-slate-700">
            Login
          </Link>
        </div>
      </section>
    </main>
  )
}

