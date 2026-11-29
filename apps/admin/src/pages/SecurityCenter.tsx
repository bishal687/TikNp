import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, EmptyState } from '../components/ui'
import { FormShieldIcon, LoadingIcon } from '../components/icons'

type Tab = 'Overview' | 'Login Security' | 'Sessions' | 'Admin Access' | 'Suspicious Activity' | 'API & Integrations' | 'Audit Log' | 'Compliance' | 'Incidents'

const loginEvents = [
  { id: 'le1', user: 'admin', type: 'Failed login', time: '2026-10-30 14:12', status: 'Locked (1 min)', ip: '10.0.0.12' },
  { id: 'le2', user: 'aarav', type: 'Successful login', time: '2026-10-30 13:45', status: 'OK', ip: '10.0.0.45' },
  { id: 'le3', user: 'unknown', type: 'Failed login', time: '2026-10-30 13:40', status: 'Failed', ip: '203.0.113.9' },
]

const sessions = [
  { id: 's1', user: 'admin', device: 'Chrome on Windows', created: '2026-10-29 09:00', last: '2026-10-30 14:10', status: 'Active' },
  { id: 's2', user: 'moderator1', device: 'Safari on macOS', created: '2026-10-28 11:20', last: '2026-10-30 12:00', status: 'Active' },
  { id: 's3', user: 'admin', device: 'Mobile app (Android)', created: '2026-10-25 08:00', last: '2026-10-27 18:00', status: 'Expired' },
]

const admins = [
  { id: 'a1', name: 'Super Admin', username: 'admin', role: 'Super Admin', status: 'Active', last: '2026-10-30 14:10' },
  { id: 'a2', name: 'Moderator One', username: 'moderator1', role: 'Moderator', status: 'Active', last: '2026-10-30 12:00' },
  { id: 'a3', name: 'Finance Admin', username: 'financeadmin', role: 'Finance Admin', status: 'Active', last: '2026-10-29 10:00' },
]

const suspicious = [
  { id: 'sa1', event: 'Repeated failed logins', severity: 'High', user: 'unknown', time: '2026-10-30 13:40', status: 'Investigating' },
  { id: 'sa2', event: 'Unusual admin access', severity: 'Medium', user: 'moderator1', time: '2026-10-29 22:10', status: 'New' },
]

const integrations = [
  { name: 'Firebase', status: 'Configured', note: 'Authentication provider' },
  { name: 'Cloudinary', status: 'Configured', note: 'Media storage' },
  { name: 'MinIO', status: 'Configured', note: 'Object storage' },
  { name: 'Kafka', status: 'Configured', note: 'Event streaming' },
  { name: 'Khalti', status: 'Configured', note: 'Payment provider' },
  { name: 'eSewa', status: 'Configured', note: 'Payment provider' },
  { name: 'Email service', status: 'Configured', note: 'Notifications' },
]

const auditLog = [
  { id: 'au1', admin: 'admin', action: 'Role changed: moderator1 -> Moderator', time: '2026-10-30 10:00', severity: 'Medium' },
  { id: 'au2', admin: 'admin', action: 'Session revoked: s3', time: '2026-10-29 18:00', severity: 'Low' },
  { id: 'au3', admin: 'financeadmin', action: 'Permission review', time: '2026-10-29 09:30', severity: 'Low' },
]

const incidents = [
  { id: 'INC-1', title: 'Suspicious login spike', severity: 'High', status: 'Investigating', created: '2026-10-30', assignee: 'admin' },
]

export default function SecurityCenter() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('Overview')
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)

  const tabs: Tab[] = ['Overview', 'Login Security', 'Sessions', 'Admin Access', 'Suspicious Activity', 'API & Integrations', 'Audit Log', 'Compliance', 'Incidents']

  const revokeSession = () => {
    setProcessing(true)
    setTimeout(() => {
      setProcessing(false)
      setRevokeTarget(null)
    }, 500)
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                <FormShieldIcon size={20} className="text-[var(--ds-accent)]" />
              </div>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Security & Compliance Center</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Platform security overview and audit (demo). Backend authorization is authoritative.</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]/80">All data is demonstration. No real security actions are performed. Do not expose secrets.</p>

          <div className="overflow-x-auto">
            <div className="flex gap-1 border-b border-[var(--ds-border)] min-w-max">
              {tabs.map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition whitespace-nowrap ${
                    tab === t ? 'border-[var(--ds-accent)] text-[var(--ds-text-primary)]' : 'border-transparent text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {tab === 'Overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Active sessions', value: sessions.filter(s => s.status === 'Active').length },
                  { label: 'Failed logins (24h)', value: loginEvents.filter(e => e.type === 'Failed login').length },
                  { label: 'Suspicious events', value: suspicious.length },
                  { label: 'Open incidents', value: incidents.filter(i => i.status !== 'Resolved' && i.status !== 'Closed').length },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-2xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-3">Recent security events</h3>
                <div className="space-y-2 text-sm">
                  {loginEvents.map(e => (
                    <div key={e.id} className="flex items-center justify-between p-2 rounded-xl bg-[var(--ds-surface-elevated)]">
                      <span className="text-[var(--ds-text-primary)]">{e.user} — {e.type}</span>
                      <span className="text-xs text-[var(--ds-text-muted)]">{e.time}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'Login Security' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Login protection rules</h3>
                <p className="text-sm text-[var(--ds-text-muted)]">Maximum 5 failed attempts within 1 minute. Automatic unlock after 1 minute. Forgot Password uses the existing email reset workflow.</p>
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
                <div className="p-3 border-b border-[var(--ds-border)] font-semibold text-sm">Login events</div>
                <div className="divide-y divide-[var(--ds-border)]/60">
                  {loginEvents.map(e => (
                    <div key={e.id} className="flex flex-col md:flex-row md:items-center gap-2 p-3">
                      <div className="flex-1">
                        <p className="text-sm text-[var(--ds-text-primary)]">{e.user} · {e.type}</p>
                        <p className="text-xs text-[var(--ds-text-muted)]">{e.time} · IP {e.ip}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${e.status === 'OK' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]'}`}>{e.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'Sessions' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
                <div className="p-3 border-b border-[var(--ds-border)] font-semibold text-sm">Active sessions</div>
                <div className="divide-y divide-[var(--ds-border)]/60">
                  {sessions.map(s => (
                    <div key={s.id} className="flex flex-col md:flex-row md:items-center gap-2 p-3">
                      <div className="flex-1">
                        <p className="text-sm text-[var(--ds-text-primary)]">{s.user} · {s.device}</p>
                        <p className="text-xs text-[var(--ds-text-muted)]">Created {s.created} · Last active {s.last}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${s.status === 'Active' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]'}`}>{s.status}</span>
                      {s.status === 'Active' && (
                        <Button variant="danger" className="text-xs px-3 py-1.5" onClick={() => setRevokeTarget(s.id)}>Revoke</Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'Admin Access' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <div className="p-3 border-b border-[var(--ds-border)] font-semibold text-sm">Administrator accounts</div>
              <div className="divide-y divide-[var(--ds-border)]/60">
                {admins.map(a => (
                  <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-2 p-3">
                    <div className="flex-1">
                      <p className="text-sm text-[var(--ds-text-primary)]">{a.name} · @{a.username}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{a.role} · Last active {a.last}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${a.status === 'Active' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]'}`}>{a.status}</span>
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Review</Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Suspicious Activity' && (
            <div className="space-y-3">
              {suspicious.length === 0 ? (
                <EmptyState title="No suspicious activity" desc="No suspicious events detected." />
              ) : (
                suspicious.map(s => (
                  <div key={s.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-[var(--ds-text-primary)]">{s.event}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{s.user} · {s.time} · Severity: {s.severity}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${s.severity === 'High' ? 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]' : 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]'}`}>{s.status}</span>
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Investigate</Button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'API & Integrations' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <div className="p-3 border-b border-[var(--ds-border)] font-semibold text-sm">Integration status (safe info only)</div>
              <div className="divide-y divide-[var(--ds-border)]/60">
                {integrations.map(i => (
                  <div key={i.name} className="flex items-center justify-between p-3">
                    <div>
                      <p className="text-sm text-[var(--ds-text-primary)]">{i.name}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{i.note}</p>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ds-success)]/15 text-[var(--ds-success)]">{i.status}</span>
                  </div>
                ))}
              </div>
              <p className="p-3 text-xs text-[var(--ds-text-muted)]/80">Secrets and credentials are never displayed.</p>
            </div>
          )}

          {tab === 'Audit Log' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <div className="p-3 border-b border-[var(--ds-border)] font-semibold text-sm">Security audit events</div>
              <div className="divide-y divide-[var(--ds-border)]/60">
                {auditLog.map(a => (
                  <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-2 p-3">
                    <div className="flex-1">
                      <p className="text-sm text-[var(--ds-text-primary)]">{a.action}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{a.admin} · {a.time}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${a.severity === 'High' ? 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]' : a.severity === 'Medium' ? 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]' : 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]'}`}>{a.severity}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Compliance' && (
            <div className="space-y-3">
              {[
                { title: 'Privacy policy', desc: 'Existing privacy policy documentation.', link: '/settings/privacy' },
                { title: 'Community guidelines', desc: 'Existing community guidelines.', link: '/settings/guidelines' },
                { title: 'Terms of service', desc: 'Link to existing terms if available.', link: null },
              ].map(c => (
                <div key={c.title} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div>
                    <p className="text-sm font-medium text-[var(--ds-text-primary)]">{c.title}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{c.desc}</p>
                  </div>
                  {c.link ? (
                    <Button variant="secondary" className="text-xs px-3 py-1.5" onClick={() => navigate(c.link!)}>View</Button>
                  ) : (
                    <span className="text-xs text-[var(--ds-text-muted)]/60">Unavailable</span>
                  )}
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]/80">Compliance certifications are not claimed. Missing documentation is identified, not fabricated.</p>
            </div>
          )}

          {tab === 'Incidents' && (
            <div className="space-y-3">
              {incidents.length === 0 ? (
                <EmptyState title="No incidents" desc="No security incidents recorded." />
              ) : (
                incidents.map(i => (
                  <div key={i.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-[var(--ds-text-primary)]">{i.title}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{i.id} · {i.created} · Assignee: {i.assignee}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${i.severity === 'High' ? 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]' : 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]'}`}>{i.severity}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ds-accent-2)]/15 text-[var(--ds-accent-2)]">{i.status}</span>
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Update status</Button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="fixed inset-0 z-50 flex items-center justify-center scrim-overlay" style={{ display: revokeTarget ? 'flex' : 'none' }}>
        <div className="bg-[var(--ds-surface)] rounded-2xl p-6 w-[90%] max-w-md text-[var(--ds-text-primary)]" onClick={e => e.stopPropagation()}>
          <h2 className="text-lg font-semibold mb-4">Revoke session?</h2>
          <p className="text-sm text-[var(--ds-text-muted)] mb-4">This will terminate the selected session (demo). Backend authorization is required.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRevokeTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={revokeSession} disabled={processing}>
              {processing ? <LoadingIcon size={14} className="animate-spin" /> : null} Revoke
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
