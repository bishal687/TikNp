import { useState } from 'react'
import { BotIcon, ActivityIcon, FormWarningIcon, FormInfoIcon, FormChevronRightIcon, FormServerIcon } from '../components/icons'

const tabs = [
  'Overview', 'Model Management', 'Providers', 'Usage & Costs', 'Features',
  'Automation', 'Task Monitoring', 'Evaluation', 'Safety & Governance', 'Logs',
  'Configuration', 'Audit History',
]

const missing = [
  'AI provider and model registry APIs',
  'AI usage, token, and cost tracking',
  'AI feature and automation workflow endpoints',
  'AI task monitoring and execution history',
  'AI evaluation and quality metrics',
  'AI safety, governance, and audit logging',
]

export default function AiOpsCenter() {
  const [active, setActive] = useState('Overview')

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]">
          <BotIcon size={22} />
        </div>
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">AI Operations Center</h1>
          <p className="text-sm text-[var(--ds-text-muted)]">Model management, AI features, automation, and intelligent operations.</p>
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
          AVYRA currently runs as a frontend prototype without a connected AI operations backend.
          This page intentionally does not simulate models, providers, usage, costs, or workflow executions.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { icon: BotIcon, label: 'Model management', desc: 'Model inventory, status, assignments' },
            { icon: FormServerIcon, label: 'AI providers', desc: 'Provider connectivity and health' },
            { icon: ActivityIcon, label: 'Usage & costs', desc: 'Requests, tokens, estimated costs' },
            { icon: FormWarningIcon, label: 'Safety & governance', desc: 'Permissions, audit, incidents' },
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
          No AI provider credentials, model availability, or execution results are fabricated.
        </p>
      </div>
    </div>
  )
}
