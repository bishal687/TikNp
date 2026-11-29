import { type ReactNode } from 'react'
import { Logo } from '../../ui'
import { AuthCard } from './AuthCard'
import { SpatialExperience } from '../../SpatialExperience'

interface AuthLayoutProps {
  children: ReactNode
  cardHeader?: ReactNode
  className?: string
}

const BRAND_POINTS = [
  'Nepal-first creator community',
  'Premium short video and live experiences',
  'Secure sign-in across devices',
]

export function AuthLayout({ children, cardHeader, className = '' }: AuthLayoutProps) {
  return (
    <div className={`relative min-h-[100dvh] overflow-x-hidden bg-[var(--ds-bg)] ${className}`}>
      <SpatialExperience />
      <div className="pointer-events-none absolute inset-0 bg-[var(--ds-ambient-1)]" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-[var(--ds-ambient-2)]" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-[var(--ds-ambient-3)]" aria-hidden="true" />
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-[var(--ds-accent)]/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-7xl items-center px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <div className="grid w-full items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-12 xl:gap-16">
          <div className="hidden lg:block">
            <div className="max-w-xl">
              <div className="mb-8 inline-flex items-center gap-3 rounded-[var(--ds-radius-pill)] border border-[var(--ds-border)] bg-[var(--ds-glass)] px-4 py-2 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] backdrop-blur-md">
                <Logo size={34} withLabel={true} />
              </div>
              <p className="tn-small mb-4 font-semibold uppercase tracking-[0.24em] text-[var(--ds-accent)]">
                Nepal-first social platform
              </p>
              <h2 className="tn-display mb-5 max-w-lg font-bold tracking-tight text-[var(--ds-text-primary)]">
                Create. Share. <span className="bg-[var(--ds-gradient-text-pink)] bg-clip-text text-transparent">Belong.</span>
              </h2>
              <p className="tn-h3 max-w-lg text-[var(--ds-text-secondary)]">
                A premium space for Nepali creators and communities to connect, go live, and grow.
              </p>
              <ul className="mt-10 space-y-4" aria-label="TikNP highlights">
                {BRAND_POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-3 tn-body text-[var(--ds-text-secondary)]">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--ds-border-accent)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)]"
                      aria-hidden="true"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <SpatialExperience mode="hero" />
            </div>
          </div>

          <div className="w-full">
            <AuthCard header={cardHeader}>{children}</AuthCard>
          </div>
        </div>
      </div>
    </div>
  )
}