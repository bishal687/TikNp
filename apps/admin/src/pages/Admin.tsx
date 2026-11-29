import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar, Button, Tabs } from '../components/ui'
import { FormShieldIcon, FormUsersIcon, FormFlagIcon, WalletIcon, FormSearchIcon, FormLockIcon, FormEyeIcon } from '../components/icons'

type Section = 'Overview' | 'Users' | 'Moderation' | 'Reports' | 'Creators' | 'Finance' | 'Analytics' | 'Roles' | 'Audit' | 'Settings'

const overviewMetrics = [
  { label: 'Total users', value: '12,480', change: '+3.2%', icon: <FormUsersIcon size={16} /> },
  { label: 'Active users', value: '4,920', change: '+1.8%', icon: <FormUsersIcon size={16} /> },
  { label: 'Total videos', value: '89,240', change: '+5.4%', icon: <FormEyeIcon size={16} /> },
  { label: 'Pending reports', value: '34', change: '-2', icon: <FormFlagIcon size={16} /> },
  { label: 'Pending moderation', value: '18', change: '+4', icon: <FormShieldIcon size={16} /> },
]

const mockUsers = [
  { id: 'u1', name: 'Aarav Sharma', username: 'aarav', avatar: 'https://i.pravatar.cc/100?img=2', status: 'Active', role: 'Creator', verified: true, joined: '2026-01-12' },
  { id: 'u2', name: 'Sita Rai', username: 'sita', avatar: 'https://i.pravatar.cc/100?img=5', status: 'Active', role: 'Creator', verified: true, joined: '2026-01-20' },
  { id: 'u3', name: 'Bikash Thapa', username: 'bikash', avatar: 'https://i.pravatar.cc/100?img=8', status: 'Restricted', role: 'User', verified: false, joined: '2026-02-03' },
  { id: 'u4', name: 'Comedy Junction', username: 'comedyjn', avatar: 'https://i.pravatar.cc/100?img=14', status: 'Active', role: 'Creator', verified: true, joined: '2026-02-10' },
]

const mockModeration = [
  { id: 'm1', type: 'Video', title: 'Flagged video #1', creator: 'aarav', reason: 'Spam', status: 'Pending', date: '2026-10-30' },
  { id: 'm2', type: 'Comment', title: 'Offensive comment', creator: 'bikash', reason: 'Harassment', status: 'Pending', date: '2026-10-29' },
  { id: 'm3', type: 'Video', title: 'Copyright concern', creator: 'comedyjn', reason: 'Copyright', status: 'Reviewed', date: '2026-10-28' },
]

const mockReports = [
  { id: 'r1', reporter: 'sita', target: '@bikash', category: 'Harassment', date: '2026-10-30', status: 'Open', priority: 'High' },
  { id: 'r2', reporter: 'aarav', target: 'Post #42', category: 'Spam', date: '2026-10-29', status: 'In review', priority: 'Medium' },
  { id: 'r3', reporter: 'comedyjn', target: '@foodie', category: 'Impersonation', date: '2026-10-28', status: 'Resolved', priority: 'Low' },
]


const mockAudit = [
  { id: 'a1', admin: 'admin', action: 'Removed post #2', target: 'post:2', date: '2026-10-29 10:00', result: 'Success' },
  { id: 'a2', admin: 'admin', action: 'Approved payout', target: 'payout:WD-1002', date: '2026-10-29 09:30', result: 'Success' },
  { id: 'a3', admin: 'moderator1', action: 'Suspended user', target: 'user:u3', date: '2026-10-28 16:00', result: 'Success' },
]

export default function Admin() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')

  const statusColor = (s: string) => {
    if (s === 'Active' || s === 'Completed' || s === 'Resolved' || s === 'Success') return 'text-[var(--ds-success)] bg-[var(--ds-success)]/10'
    if (s === 'Pending' || s === 'In review' || s === 'Processing') return 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'
    if (s === 'Restricted' || s === 'Failed' || s === 'Rejected') return 'text-[var(--ds-error)] bg-[var(--ds-error)]/10'
    return 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                <FormShieldIcon size={20} className="text-[var(--ds-accent)]" />
              </div>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Admin Dashboard</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Platform management and oversight (demo).</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-[var(--ds-warning)]/20 text-[var(--ds-warning)] px-2 py-1 rounded-full">Demo · restricted</span>
              <Button variant="secondary" onClick={() => navigate('/admin/communications')} className="text-xs px-3 py-1.5">Communications</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/analytics')} className="text-xs px-3 py-1.5">Analytics</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/advertising')} className="text-xs px-3 py-1.5">Advertising</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/partnerships')} className="text-xs px-3 py-1.5">Partnerships</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/search-intelligence')} className="text-xs px-3 py-1.5">Search Intelligence</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/performance')} className="text-xs px-3 py-1.5">Platform Performance</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/governance')} className="text-xs px-3 py-1.5">Governance</Button>
              <Button variant="secondary" onClick={() => navigate('/admin/hr')} className="text-xs px-3 py-1.5">HR & Workforce</Button>
              <Button variant="secondary" onClick={() => navigate('/')} className="text-xs px-3 py-1.5">Exit admin</Button>
            </div>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]">All data is demonstration. No real admin actions are performed.</p>

          {/* Tabs */}
          <Tabs tabs={['Overview', 'Users', 'Moderation', 'Reports', 'Creators', 'Finance', 'Analytics', 'Roles', 'Audit', 'Settings']} active={tab} onChange={t => setTab(t as Section)} />

          {/* Overview */}
          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {overviewMetrics.map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <div className="flex items-center gap-2 text-[var(--ds-text-muted)] text-xs mb-1">{m.icon} {m.label}</div>
                    <p className="text-xl font-bold tabular-nums">{m.value}</p>
                    <p className="text-[10px] text-[var(--ds-success)] mt-0.5">{m.change}</p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">User registration trend (demo)</h3>
                  <div className="flex items-end gap-1 h-28">
                    {[30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95].map((v, i) => (
                      <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Recent activity</h3>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--ds-glass)]"><FormUsersIcon size={14} className="text-[var(--ds-accent-2)]" /> New user registered: @aarav</div>
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--ds-glass)]"><FormFlagIcon size={14} className="text-[var(--ds-warning)]" /> New report submitted</div>
                                <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--ds-glass)]"><WalletIcon size={14} className="text-[var(--ds-success)]" /> Coin purchase completed</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Users */}
          {tab === 'Users' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <FormSearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                  <input placeholder="Search users..." className="w-full pl-9 pr-3 py-2 rounded-full bg-[var(--ds-glass)] border border-[var(--ds-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                </div>
                <select className="bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-full px-3 py-2 text-xs">
                  <option>All statuses</option><option>Active</option><option>Restricted</option><option>Suspended</option>
                </select>
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ds-glass)] text-[var(--ds-text-muted)] text-xs">
                    <tr>
                      <th className="text-left px-4 py-3">User</th>
                      <th className="text-left px-4 py-3">Role</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-left px-4 py-3">Verified</th>
                      <th className="text-left px-4 py-3">Joined</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mockUsers.map(u => (
                      <tr key={u.id} className="border-t border-[var(--ds-border)] hover:bg-[var(--ds-glass)]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar src={u.avatar} size={28} alt={u.name} />
                            <div>
                              <p className="text-sm font-medium">{u.name}</p>
                              <p className="text-xs text-[var(--ds-text-muted)]">@{u.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">{u.role}</td>
                        <td className="px-4 py-3"><span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColor(u.status)}`}>{u.status}</span></td>
                        <td className="px-4 py-3 text-xs">{u.verified ? 'Yes' : 'No'}</td>
                        <td className="px-4 py-3 text-xs text-[var(--ds-text-muted)]">{u.joined}</td>
                        <td className="px-4 py-3 text-right">
                          <button className="text-xs text-[var(--ds-accent)] hover:underline">View</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Moderation */}
          {tab === 'Moderation' && (
            <div className="space-y-3">
              {mockModeration.map(m => (
                <div key={m.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{m.title}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.type} · @{m.creator} · {m.reason} · {m.date}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full w-fit ${statusColor(m.status)}`}>{m.status}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Approve</Button>
                    <Button variant="danger" className="text-xs px-3 py-1.5">Remove</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Reports */}
          {tab === 'Reports' && (
            <div className="space-y-3">
              {mockReports.map(r => (
                <div key={r.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{r.category} report</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">Reporter: @{r.reporter} · Target: {r.target} · {r.date}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full w-fit ${r.priority === 'High' ? 'text-[var(--ds-error)] bg-[var(--ds-error)]/10' : r.priority === 'Medium' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10' : 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'}`}>{r.priority}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full w-fit ${statusColor(r.status)}`}>{r.status}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Review</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Resolve</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Creators */}
          {tab === 'Creators' && (
            <div className="space-y-3">
              {mockUsers.filter(u => u.role === 'Creator').map(c => (
                <div key={c.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <Avatar src={c.avatar} size={40} alt={c.name} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">@{c.username} · {c.verified ? 'Verified' : 'Unverified'} · {c.status}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Review</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Eligibility</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Finance */}
          {tab === 'Finance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Coin purchases', value: 'NPR 450K' },
                  { label: 'Platform fee (10%)', value: 'NPR 45K' },
                  { label: 'Pending payouts', value: '3' },
                  { label: 'Failed payments', value: '12' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <p className="text-sm text-[var(--ds-text-muted)]">Financial records are demonstration data. No real transactions are processed.</p>
              </div>
            </div>
          )}

          {/* Analytics */}
          {tab === 'Analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Daily active users', value: '4,920' },
                  { label: 'New registrations', value: '128' },
                  { label: 'Video uploads', value: '342' },
                  { label: 'Total views', value: '1.2M' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-3">Platform engagement trend (demo)</h3>
                <div className="flex items-end gap-1 h-28">
                  {[30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95].map((v, i) => (
                    <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Roles */}
          {tab === 'Roles' && (
            <div className="space-y-3">
              {['Super Admin', 'Admin', 'Moderator', 'Finance Admin', 'Support Admin'].map(r => (
                <div key={r} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex items-center gap-3">
                    <FormLockIcon size={16} className="text-[var(--ds-text-muted)]" />
                    <span className="text-sm font-medium">{r}</span>
                  </div>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Manage</Button>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Role-based access control is enforced by the backend. Frontend only reflects permissions.</p>
            </div>
          )}

          {/* Audit */}
          {tab === 'Audit' && (
            <div className="space-y-2">
              {mockAudit.map(a => (
                <div key={a.id} className="p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)] text-sm">
                  <p className="font-medium">{a.action}</p>
                  <p className="text-xs text-[var(--ds-text-muted)]">{a.date} · admin: {a.admin} · target: {a.target} · {a.result}</p>
                </div>
              ))}
            </div>
          )}

          {/* Settings */}
          {tab === 'Settings' && (
            <div className="space-y-3">
              {['Platform configuration', 'Moderation settings', 'Notification settings', 'Payment configuration status', 'Maintenance status'].map(s => (
                <div key={s} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">{s}</span>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">View</Button>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Settings are read-only in this prototype. No production configuration is changed.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
