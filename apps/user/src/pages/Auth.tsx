import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Logo } from '../components/ui'
import { ThemeSelector } from '../components/ThemeSelector'
import {
  LoginForm,
  SignupForm,
  ForgotPasswordForm,
  ResetPasswordForm,
  AuthLayout,
} from '../components/auth/new'

type PanelMode = 'login' | 'signup' | 'forgot-password' | 'reset'

const MODE_TO_PARAM: Record<PanelMode, string | null> = {
  login: null,
  signup: 'signup',
  'forgot-password': 'forgot',
  reset: 'reset',
}

function modeFromParam(value: string | null): PanelMode {
  if (value === 'signup' || value === 'register') return 'signup'
  if (value === 'forgot') return 'forgot-password'
  if (value === 'reset') return 'reset'
  return 'login'
}

function isSafePath(path: string): boolean {
  return path.startsWith('/') && !path.startsWith('//')
}

function resolveRedirect(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from
  if (typeof from === 'string') return isSafePath(from) ? from : '/'
  if (from && typeof from === 'object' && 'pathname' in from) {
    const target = from as { pathname?: string; search?: string; hash?: string }
    if (target.pathname && isSafePath(target.pathname)) {
      return `${target.pathname}${target.search ?? ''}${target.hash ?? ''}`
    }
  }
  return '/'
}

const HEADER_COPY: Record<PanelMode, { title: string; subtitle: string }> = {
  login: { title: 'Welcome back', subtitle: 'Sign in to continue your creator journey on TikNP.' },
  signup: { title: 'Create your account', subtitle: 'Join the Nepal-first community for creators and fans.' },
  'forgot-password': { title: 'Reset your password', subtitle: 'Enter your email and we’ll help you get back in.' },
  reset: { title: 'Set a new password', subtitle: 'Choose a strong password to secure your account.' },
}

export default function Auth() {
  const nav = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()

  const mode = modeFromParam(params.get('mode'))
  const token = params.get('token') ?? ''

  const goTo = (next: PanelMode) => {
    const param = MODE_TO_PARAM[next]
    const search = new URLSearchParams(params)
    if (param) search.set('mode', param)
    else search.delete('mode')
    if (next !== 'reset') search.delete('token')
    setParams(search, { replace: true })
  }

  const handleSuccess = () => {
    nav(resolveRedirect(location.state), { replace: true })
  }

  const copy = HEADER_COPY[mode]

  return (
    <AuthLayout
      cardHeader={
        <div className="text-center">
          <div className="mb-5 flex justify-center lg:hidden">
            <div className="inline-flex items-center justify-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-glass)] p-3 shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)]">
              <Logo size={44} withLabel />
            </div>
          </div>
          <p className="tn-small mb-2 font-semibold uppercase tracking-[0.2em] text-[var(--ds-accent)]">TikNP</p>
          <h1 className="tn-h1 mb-2 font-bold tracking-tight text-[var(--ds-text-primary)]">{copy.title}</h1>
          <p className="tn-body text-[var(--ds-text-secondary)]">{copy.subtitle}</p>
        </div>
      }
    >
      {mode === 'signup' ? (
        <SignupForm onModeChange={goTo} onSuccess={handleSuccess} />
      ) : mode === 'forgot-password' ? (
        <ForgotPasswordForm onModeChange={goTo} resetToken={token} />
      ) : mode === 'reset' ? (
        <ResetPasswordForm onModeChange={goTo} initialToken={token} />
      ) : (
        <LoginForm onModeChange={goTo} onSuccess={handleSuccess} />
      )}

      <div className="mt-8 space-y-5 border-t border-[var(--ds-border)] pt-6">
        <div className="flex flex-col items-center gap-3">
          <span className="tn-small font-semibold uppercase tracking-[0.16em] text-[var(--ds-text-muted)]">Appearance</span>
          <ThemeSelector className="w-full max-w-[320px]" ariaLabel="Color theme" />
        </div>
        <p className="tn-small text-center text-[var(--ds-text-muted)]">
          By continuing, you agree to our{' '}
          <a href="/terms" className="auth-link font-semibold">Terms of Service</a>{' '}
          and{' '}
          <a href="/privacy" className="auth-link font-semibold">Privacy Policy</a>.
        </p>
      </div>
    </AuthLayout>
  )
}
