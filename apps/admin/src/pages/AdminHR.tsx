import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon, FormUsersIcon, FormUserPlusIcon, BriefcaseIcon, FormCalendarIcon, FileTextIcon, BarChartIcon, FormClockIcon, AwardIcon, FormShieldIcon, FormBellIcon, FormSettingsIcon, FormWarningIcon } from '../components/icons'

type Section =
  | 'Overview'
  | 'Employee Directory'
  | 'Employee Lifecycle'
  | 'Recruitment'
  | 'Applicant Tracking'
  | 'Onboarding'
  | 'Attendance'
  | 'Leave & Holiday'
  | 'Payroll & Compensation'
  | 'Performance'
  | 'Training & Development'
  | 'Employee Documents'
  | 'Benefits'
  | 'Employee Assets'
  | 'HR Support'
  | 'Offboarding'
  | 'HR Reports'
  | 'HR Calendar'
  | 'HR Audit'
  | 'HR Notifications'
  | 'HR Settings'

const unavailableNote = 'No HR backend connected. This page shows structure only; no employee, attendance, leave, payroll, or recruitment data is fabricated.'

const metricCard = (label: string, value: string, sub?: string) => (
  <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
    <p className="text-xs text-[var(--ds-text-muted)]">{label}</p>
    <p className="text-xl font-bold tabular-nums mt-1">{value}</p>
    {sub && <p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">{sub}</p>}
  </div>
)

export default function AdminHR() {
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
                  <FormUsersIcon size="lg" color="accent" />
                </div>
                <div>
                  <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Human Resources, Workforce & Employee Management Center</h1>
                  <p className="text-sm text-[var(--ds-text-muted)]">Employee lifecycle, recruitment, HR operations (Phase 40).</p>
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
            tabs={['Overview','Employee Directory','Employee Lifecycle','Recruitment','Applicant Tracking','Onboarding','Attendance','Leave & Holiday','Payroll & Compensation','Performance','Training & Development','Employee Documents','Benefits','Employee Assets','HR Support','Offboarding','HR Reports','HR Calendar','HR Audit','HR Notifications','HR Settings']}
            active={tab}
            onChange={t => setTab(t as Section)}
          />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {metricCard('Total Employees','—')}
                {metricCard('Active Employees','—')}
                {metricCard('New Employees','—')}
                {metricCard('On Leave','—')}
                {metricCard('Open Positions','—')}
                {metricCard('Pending Leave','—')}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><BarChartIcon size="md" /> Workforce overview</h3>
                  <p className="text-xs text-[var(--ds-text-muted)]">No HR analytics data available.</p>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><FormUserPlusIcon size="md" /> Recruitment overview</h3>
                  <p className="text-xs text-[var(--ds-text-muted)]">No recruitment data available.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'Employee Directory' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormUsersIcon size="md" /> Employee directory</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires employee API with role-based access.</p></div>)}
          {tab === 'Employee Lifecycle' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><BriefcaseIcon size="md" /> Employee lifecycle</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires lifecycle tracking API.</p></div>)}
          {tab === 'Recruitment' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormUserPlusIcon size="md" /> Job openings</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires recruitment API.</p></div>)}
          {tab === 'Applicant Tracking' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Applicant pipeline</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires applicant tracking API; protect candidate data.</p></div>)}
          {tab === 'Onboarding' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Onboarding</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires onboarding API; no auto-provisioning.</p></div>)}
          {tab === 'Attendance' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormClockIcon size="md" /> Attendance</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires attendance API; location tracking only if explicitly supported.</p></div>)}
          {tab === 'Leave & Holiday' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2"><FormCalendarIcon size="md" /> Leave management</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires leave API with approval workflow.</p></div>)}
          {tab === 'Payroll & Compensation' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FileTextIcon size="md" /> Payroll</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires secure payroll API; restricted access; NPR formatting where relevant.</p></div>)}
          {tab === 'Performance' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><AwardIcon size="md" /> Performance management</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires performance API; confidential.</p></div>)}
          {tab === 'Training & Development' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Training & development</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires training API.</p></div>)}
          {tab === 'Employee Documents' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FileTextIcon size="md" /> Documents</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires secure document storage with access controls.</p></div>)}
          {tab === 'Benefits' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Benefits</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires benefits API; no fabricated entitlements.</p></div>)}
          {tab === 'Employee Assets' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Employee assets</h3><p className="text-xs text-[var(--ds-text-muted)]">Integrate with existing resource management if available.</p></div>)}
          {tab === 'HR Support' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">HR support & feedback</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires support/ticketing API; confidential.</p></div>)}
          {tab === 'Offboarding' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2">Offboarding</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires offboarding API; no auto-account deletion.</p></div>)}
          {tab === 'HR Reports' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><BarChartIcon size="md" /> HR reports & analytics</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires reporting API.</p></div>)}
          {tab === 'HR Calendar' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormCalendarIcon size="md" /> HR calendar</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires calendar API; Asia/Kathmandu timezone.</p></div>)}
          {tab === 'HR Audit' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormShieldIcon size="md" /> HR audit history</h3><p className="text-xs text-[var(--ds-text-muted)]">Backend-controlled, immutable.</p></div>)}
          {tab === 'HR Notifications' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormBellIcon size="md" /> HR notifications</h3><p className="text-xs text-[var(--ds-text-muted)]">Requires notification service.</p></div>)}
          {tab === 'HR Settings' && (<div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4"><h3 className="font-semibold mb-2 flex items-center gap-2"><FormSettingsIcon size="md" /> HR settings</h3><p className="text-xs text-[var(--ds-text-muted)]">Backend-controlled with auth + audit.</p></div>)}
        </div>
      </div>
    </div>
  )
}
