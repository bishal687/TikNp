import { useState } from 'react'
import { HeadphonesIcon, FormWarningIcon, FormInfoIcon, FormChevronRightIcon, TicketIcon } from '../components/icons'

const tabs = [
  'Overview', 'Tickets', 'Conversations', 'Categories', 'Escalations',
  'Support Team', 'Assignment', 'SLA', 'Customer Profiles', 'Payment Support',
  'Creator Support', 'Moderation Support', 'Feedback', 'Knowledge Base',
  'Automation', 'Templates', 'Reports', 'Audit History', 'Alerts', 'Settings',
]

const missing = [
  'Support ticket and conversation management APIs',
  'Ticket assignment, escalation, and SLA services',
  'Customer support profile and history endpoints',
  'Payment and creator support integrations',
  'Knowledge base and response template services',
  'Support automation and reporting APIs',
  'Support audit logging',
]

export default function SupportCenter() {
  const [active, setActive] = useState('Overview')

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]">
          <HeadphonesIcon size={22} />
        </div>
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Customer Support Center</h1>
          <p className="text-sm text-[var(--ds-text-muted)]">Helpdesk, tickets, conversations, and service management.</p>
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
          AVYRA currently runs as a frontend prototype without a connected customer support backend.
          This page intentionally does not simulate tickets, conversations, or support metrics.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { icon: TicketIcon, label: 'Ticket management', desc: 'Tickets, assignment, escalations' },
            { icon: HeadphonesIcon, label: 'Support operations', desc: 'SLA, knowledge base, automation' },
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
          No customer tickets, conversations, or support metrics are fabricated.
        </p>
      </div>
    </div>
  )
}
