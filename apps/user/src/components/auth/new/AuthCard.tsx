import { type ReactNode } from 'react'

interface AuthCardProps {
  children: ReactNode
  header?: ReactNode
  className?: string
}

export function AuthCard({ children, header, className = '' }: AuthCardProps) {
  return (
    <section
      className={`auth-card auth-card-entrance relative w-full max-w-[520px] mx-auto overflow-hidden ${className}`}
      aria-label="Authentication"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--ds-accent-border),transparent)]"
        aria-hidden="true"
      />
      <div className="p-5 sm:p-7 md:p-8">
        {header ? <div className="mb-6">{header}</div> : null}
        <div className="space-y-4">{children}</div>
      </div>
    </section>
  )
}