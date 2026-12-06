import { useState } from 'react'
import { ShieldAlertIcon, ActivityIcon, FormWarningIcon, FormInfoIcon, FormChevronRightIcon, FormServerIcon } from '../components/icons'

const tabs = [
  'Overview', 'Service Health', 'Incidents', 'Timeline', 'SLO & SLA',
  'SLI Monitoring', 'Error Budgets', 'Uptime', 'Root Cause', 'Recovery',
  'Maintenance', 'Post-Incident Reports', 'Analytics', 'Settings',
]

const missing = [
  'Service health-check and availability monitoring APIs',
  'Incident management and timeline recording',
  'SLO/SLI definitions and compliance tracking',
  'Error budget calculation services',
  'Root cause analysis and recovery operation APIs',
  'Maintenance window scheduling',
  'Post-incident report management',
  'Reliability analytics and reporting',
]

export default function SreCenter() {
  const [active, setActive] = useState('Overview')

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]">
          <ShieldAlertIcon size={22} />
        </div>
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Platform Reliability & SRE Center</h1>
          <p className="text-sm text-[var(--ds-text-muted)]">Incident response, SLOs, uptime, and site reliability engineering.</p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-[var(--ds-border)]">
        {tabs.map(t => (
          <button
            key={t}
            onClick={() => setActive(t)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap rounded-t-lg transition ${
              active === t ? 'text-[var(--ds-accent)] border-b-2 border-[var(--ds-accent)]' : 'text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[var(--ds-warning)]">
          <FormWarningIcon size={18} />
          <h2 className="font-semibold">{active} â€” Backend capability required</h2>
        </div>
        <p className="text-sm text-[var(--ds-text-muted)]">
          AVYRA currently runs as a frontend prototype without a connected reliability or incident-response backend.
          This page intentionally does not simulate incidents, uptime, SLO compliance, or recovery results.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { icon: FormServerIcon, label: 'Service health', desc: 'Operational status and health checks' },
            { icon: ActivityIcon, label: 'Incident management', desc: 'Detection, assignment, resolution' },
            { icon: ShieldAlertIcon, label: 'SLO & error budgets', desc: 'Targets, compliance, burn rate' },
            { icon: FormWarningIcon, label: 'Root cause & recovery', desc: 'Investigation and recovery operations' },
          ].map(item => {
            const Icon = item.icon
            return (
              <div key={item.label} className="flex items-start gap-3 p-4 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
                <Icon size={18} className="text-[var(--ds-text-muted)] mt-0.5" />
                <div>
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="text-xs text-[var(--ds-text-muted)] mt-0.5">{item.desc}</p>
                  <p className="text-xs text-[var(--ds-error)] mt-1">Unavailable â€” requires backend API</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <FormInfoIcon size={18} className="text-[var(--ds-text-muted)]" />
          <h2 className="font-semibold">Missing backend requirements</h2>
        </div>
        <ul className="space-y-1.5">
          {missing.map(m => (
            <li key={m} className="text-sm text-[var(--ds-text-muted)] flex items-start gap-2">
              <FormChevronRightIcon size={14} className="mt-0.5 shrink-0 text-[var(--ds-accent)]" />
              {m}
            </li>
          ))}
        </ul>
        <p className="text-xs text-[var(--ds-text-muted)] pt-2">
          No incidents, uptime metrics, SLO compliance, or recovery results are fabricated.
        </p>
      </div>
    </div>
  )
}
