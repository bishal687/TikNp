import { useState } from 'react'
import { FormDatabaseIcon, ActivityIcon, FormHardDriveIcon, FormShieldIcon, FormWarningIcon, FormServerIcon, FormClockIcon, RefreshIcon, FormChevronRightIcon, FormInfoIcon } from '../components/icons'

const tabs = [
  'Overview', 'Performance', 'Backups', 'Scheduling', 'Verification',
  'Restore', 'Disaster Recovery', 'Storage', 'Retention', 'Migrations', 'Alerts',
]

const missing = [
  'Database engine and connection health endpoints',
  'Query performance and slow-query metrics',
  'Backup creation, listing, and status APIs',
  'Backup scheduling and retention configuration',
  'Backup verification and checksum validation',
  'Restore workflow with authorization and progress tracking',
  'Storage capacity and usage metrics for DB/object/media stores',
  'Data retention policy configuration',
  'Migration history and status endpoints',
  'Infrastructure alerting and audit logging',
]

export default function DatabaseCenter() {
  const [active, setActive] = useState('Overview')

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]">
          <FormDatabaseIcon size={22} />
        </div>
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Database & Backup Center</h1>
          <p className="text-sm text-[var(--ds-text-muted)]">Infrastructure monitoring, backup, and disaster recovery administration.</p>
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
          AVYRA currently runs as a frontend prototype without a connected database, backup, or recovery backend.
          This page intentionally does not simulate database metrics, backups, restores, or recovery success.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { icon: FormServerIcon, label: 'Database health', desc: 'Connection status, version, size, uptime' },
            { icon: ActivityIcon, label: 'Performance', desc: 'Query latency, slow queries, throughput' },
            { icon: FormHardDriveIcon, label: 'Backups', desc: 'History, status, verification, restore points' },
            { icon: FormShieldIcon, label: 'Disaster recovery', desc: 'RPO/RTO, replication, failover status' },
            { icon: FormClockIcon, label: 'Scheduling', desc: 'Automated backup schedules and retention' },
            { icon: RefreshIcon, label: 'Migrations', desc: 'Migration history and applied versions' },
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
          Until these APIs exist, no database metrics, backups, restores, or recovery operations are fabricated.
        </p>
      </div>
    </div>
  )
}
