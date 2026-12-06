import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@avyra/shared'
import { useAuth } from '../contexts/AuthContext'
import { SpatialExperience } from '../components/SpatialExperience'

export default function AdminLogin() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const { login } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await api.post<any>('/auth/login', { identifier, password })
      const data = res.data ?? res
      if (data.access_token) api.setToken(data.access_token)
      if (data.access_token && data.user) {
        login(data.access_token, data.user)
        navigate('/dashboard')
      } else {
        setError('Login failed')
      }
    } catch (err: any) {
      setError(err?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0B0C10] px-4 py-8 text-white sm:px-6 lg:flex lg:items-center lg:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#F23868]/15 blur-[110px]" />
        <div className="absolute -right-24 bottom-0 h-[32rem] w-[32rem] rounded-full bg-[#8B7CFF]/10 blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.035),transparent_42%)]" />
      </div>

      <main className="relative mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <section className="mx-auto w-full max-w-xl text-center lg:mx-0 lg:text-left">
          <div className="mb-6 flex items-center justify-center gap-3 lg:justify-start">
            <img
              src="/logo-192x192.png"
              alt="AVYRA"
              className="h-12 w-12 rounded-2xl object-cover ring-1 ring-white/15 shadow-[0_12px_34px_rgba(242,56,104,0.35)]"
            />
            <div className="text-left">
              <div className="text-xl font-black tracking-[0.18em] text-white">AVYRA</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.3em] text-white/50">Create • Connect • Inspire</div>
            </div>
          </div>
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#FF8CAB] backdrop-blur-xl">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F23868] shadow-[0_0_12px_#F23868]" />
            AVYRA operations
          </div>
          <h1 className="text-4xl font-black tracking-[-0.045em] text-white sm:text-5xl lg:text-6xl">
            Command the platform.<br />
            <span className="bg-gradient-to-r from-[#FF8CAB] via-[#F23868] to-[#B79CFF] bg-clip-text text-transparent">Shape the community.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-[#A7AAB5] sm:text-base lg:mx-0">
            A focused control surface for creators, commerce, safety, and the experiences that keep AVYRA moving.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2 lg:justify-start">
            {['Secure operations', 'Creator insights', 'Platform control'].map((item) => (
              <span key={item} className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-xs font-medium text-white/70 backdrop-blur-md">
                {item}
              </span>
            ))}
          </div>
          <SpatialExperience mode="hero" className="mx-auto max-w-xl lg:mx-0" />
        </section>

        <section className="relative mx-auto w-full max-w-md lg:mx-0 lg:ml-auto">
          <div className="absolute -inset-1 rounded-[2rem] bg-gradient-to-br from-[#F23868]/25 via-transparent to-[#8B7CFF]/20 blur-xl" />
          <form onSubmit={handleSubmit} className="relative space-y-5 rounded-[2rem] border border-white/10 bg-[#14161C]/85 p-6 shadow-[0_30px_80px_rgba(0,0,0,0.5)] backdrop-blur-2xl sm:p-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#FF8CAB]">Restricted access</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">Admin sign in</h2>
              <p className="mt-2 text-sm leading-6 text-[#A7AAB5]">Use your authorized staff account to continue.</p>
            </div>

            <div className="space-y-2">
              <label htmlFor="admin-identifier" className="text-sm font-medium text-white/80">Username or email</label>
              <input
                id="admin-identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin@AVYRA.com"
                aria-label="Username or email"
                autoComplete="username"
                required
                className="w-full rounded-xl border border-white/10 bg-[#0B0C10]/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#F23868]/60 focus:ring-4 focus:ring-[#F23868]/10"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="admin-password" className="text-sm font-medium text-white/80">Password</label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                aria-label="Password"
                autoComplete="current-password"
                required
                className="w-full rounded-xl border border-white/10 bg-[#0B0C10]/70 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-[#F23868]/60 focus:ring-4 focus:ring-[#F23868]/10"
              />
            </div>

            {error && <div className="rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-3 text-sm text-[#FF9CA1]" role="alert">{error}</div>}

            <button
              disabled={loading}
              className="group w-full rounded-xl bg-gradient-to-r from-[#DE2858] via-[#F23868] to-[#FF6B91] px-4 py-3 text-sm font-bold text-white shadow-[0_12px_30px_rgba(242,56,104,0.25)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_36px_rgba(242,56,104,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8CAB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#14161C] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {loading ? 'Signing in...' : 'Sign in to console'}
            </button>

            <p className="text-center text-xs leading-5 text-white/35">Access is monitored and limited to authorized team members.</p>
          </form>
        </section>
      </main>
    </div>
  )
}

