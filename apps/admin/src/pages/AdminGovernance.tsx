import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon, ScaleIcon, FileTextIcon, CheckCircleIcon, FormWarningIcon, FormUsersIcon, FolderIcon, HistoryIcon, FormShieldIcon, FormBellIcon, FormSettingsIcon, BarChartIcon } from '../components/icons'

type Section =
  | 'Overview'
  | 'Policy Management'
  | 'Policy Review & Approvals'
  | 'Compliance Management'
  | 'Compliance Assessments'
  | 'Governance Tasks'
  | 'Evidence & Documents'
  | 'Policy Version History'
  | 'Privacy & User Rights'
  | 'Risk & Remediation'
  | 'Governance Reports'
  | 'Governance Audit Logs'
  | 'Governance Alerts'
  | 'Governance Settings'

const unavailableNote = 'No governance/compliance backend connected. This page shows structure only; no policies, assessments, approvals, evidence, or audit records are fabricated.'

const metricCard = (label: string, value: string, sub?: string) => (
  <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
    <p className="text-xs text-[var(--ds-text-muted)]">{label}</p>
    <p className="text-xl font-bold tabular-nums mt-1">{value}</p>
    {sub && <p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">{sub}</p>}
  </div>
)

export default function AdminGovernance() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/admin')} className="p-2 rounded-full hover:bg-[var(--ds-glass-strong)] transition" aria-label="Back">
                <BackIcon size="lg" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                  <ScaleIcon size="lg" color="accent" />
                </div>
                <div>
                  <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Platform Governance, Policy & Compliance Management Center</h1>
                  <p className="text-sm text-[var(--ds-text-muted)]">Policy management, compliance, approvals, evidence, and audit (Phase 37).</p>
                </div>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>

          <div className="p-3 rounded-xl bg-[var(--ds-warning)]/10 border border-[var(--ds-warning)]/30 text-xs text-[var(--ds-warning)] flex items-start gap-2">
            <FormWarningIcon size="sm" className="mt-0.5 shrink-0" />
            <p>{unavailableNote}</p>
          </div>

          <Tabs
            tabs={[
              'Overview',
              'Policy Management',
              'Policy Review & Approvals',
              'Compliance Management',
              'Compliance Assessments',
              'Governance Tasks',
              'Evidence & Documents',
              'Policy Version History',
              'Privacy & User Rights',
              'Risk & Remediation',
              'Governance Reports',
              'Governance Audit Logs',
              'Governance Alerts',
              'Governance Settings',
            ]}
            active={tab}
            onChange={t => setTab(t as Section)}
          />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {metricCard('Active Policies','—')}
                {metricCard('Policies Awaiting Approval','—')}
                {metricCard('Policy Review Deadlines','—')}
                {metricCard('Compliance Obligations','—')}
                {metricCard('Outstanding Tasks','—')}
                {metricCard('Governance Alerts','—')}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><FileTextIcon size="md" /> Recent policy changes</h3>
                  <p className="text-xs text-[var(--ds-text-muted)]">No policy history available.</p>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><HistoryIcon size="md" /> Recent compliance activities</h3>
                  <p className="text-xs text-[var(--ds-text-muted)]">No compliance activity available.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'Policy Management' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FileTextIcon size="md" /> Policy inventory</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires policy management API. Supported types: ToS, Privacy, Community Guidelines, Content Moderation, Creator Monetization, Coin/Payment, Advertising, Account, Data Retention, Security.</p>
              </div>
            </div>
          )}

          {tab === 'Policy Review & Approvals' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><CheckCircleIcon size="md" /> Approval workflow</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires approval workflow API with permissions and audit logging.</p>
              </div>
            </div>
          )}

          {tab === 'Compliance Management' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormShieldIcon size="md" /> Compliance obligations</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires compliance obligation service.</p>
              </div>
            </div>
          )}

          {tab === 'Compliance Assessments' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Assessments</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires assessment API; states: Not assessed/In progress/Needs attention/Completed/Not applicable.</p>
              </div>
            </div>
          )}

          {tab === 'Governance Tasks' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormUsersIcon size="md" /> Governance task management</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires task/workflow service.</p>
              </div>
            </div>
          )}

          {tab === 'Evidence & Documents' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FolderIcon size="md" /> Evidence & document management</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires file service with access controls; upload validation required.</p>
              </div>
            </div>
          )}

          {tab === 'Policy Version History' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><HistoryIcon size="md" /> Version control</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires versioning API with diff comparison.</p>
              </div>
            </div>
          )}

          {tab === 'Privacy & User Rights' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormShieldIcon size="md" /> Privacy & user rights</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Integrate with existing account/privacy/export/deletion services.</p>
              </div>
            </div>
          )}

          {tab === 'Risk & Remediation' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormWarningIcon size="md" /> Risk register & remediation</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires risk register service.</p>
              </div>
            </div>
          )}

          {tab === 'Governance Reports' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><BarChartIcon size="md" /> Reports</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires reporting API; exports only if supported.</p>
              </div>
            </div>
          )}

          {tab === 'Governance Audit Logs' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><HistoryIcon size="md" /> Audit history</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Must come from backend; read-only.</p>
              </div>
            </div>
          )}

          {tab === 'Governance Alerts' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormBellIcon size="md" /> Alerts & review reminders</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires notification service.</p>
              </div>
            </div>
          )}

          {tab === 'Governance Settings' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormSettingsIcon size="md" /> Governance settings</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Backend-controlled; requires auth + audit.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
