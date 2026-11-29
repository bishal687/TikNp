import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar, Button, EmptyState } from '../components/ui'
import { FormUsersIcon, FormSearchIcon, FormCloseIcon, MessageSquareIcon, FormStarIcon, TargetIcon, FormLayersIcon, FileTextIcon } from '../components/icons'

type Tab = 'Overview' | 'User Relationships' | 'Segmentation' | 'Lifecycle' | 'Journey' | 'Retention' | 'Support History' | 'Creator Relationships' | 'Reports'

const crmUsers = [
  { id: 'u1', name: 'Aarav Sharma', username: 'aarav', avatar: 'https://i.pravatar.cc/100?img=2', type: 'Creator', status: 'Active', verified: true, joined: '2026-01-12', lastActive: '2026-10-30', followers: 45000 },
  { id: 'u2', name: 'Sita Rai', username: 'sita', avatar: 'https://i.pravatar.cc/100?img=5', type: 'Creator', status: 'Active', verified: true, joined: '2026-01-20', lastActive: '2026-10-30', followers: 82000 },
  { id: 'u3', name: 'Bikash Thapa', username: 'bikash', avatar: 'https://i.pravatar.cc/100?img=8', type: 'User', status: 'Restricted', verified: false, joined: '2026-02-03', lastActive: '2026-10-25', followers: 15000 },
]

const segments = [
  { id: 'seg1', name: 'New users (7d)', criteria: 'Created within 7 days', size: 320, active: true },
  { id: 'seg2', name: 'Active creators', criteria: 'Creator + active 30d', size: 1240, active: true },
  { id: 'seg3', name: 'Inactive users (30d)', criteria: 'No activity 30d', size: 890, active: false },
  { id: 'seg4', name: 'Active participants', criteria: 'Active in 14d', size: 2100, active: true },
]

const lifecycleStages = [
  { stage: 'Registered', count: 12480, desc: 'Account created' },
  { stage: 'Onboarding', count: 3200, desc: 'Profile not complete' },
  { stage: 'Active', count: 4920, desc: 'Active in last 7 days' },
  { stage: 'Engaged', count: 2100, desc: 'Likes/comments/posts' },
  { stage: 'Creator', count: 890, desc: 'Published content' },
  { stage: 'Inactive', count: 1800, desc: 'No activity 30 days' },
]

const journeyFunnel = [
  { step: 'Registration', value: 100 },
  { step: 'Email verification', value: 82 },
  { step: 'Profile completion', value: 68 },
  { step: 'First follow', value: 54 },
  { step: 'First like', value: 49 },
  { step: 'First post', value: 21 },
]

const supportHistory = [
  { id: 'TK-1024', user: 'aarav', subject: 'Video not playing', status: 'In Progress', created: '2026-10-29' },
  { id: 'TK-1019', user: 'sita', subject: 'Coin purchase pending', status: 'Open', created: '2026-10-28' },
]

const creatorRels = [
  { id: 'c1', name: 'Aarav Sharma', username: 'aarav', followers: 45000, posts: 120, sessions: 8, eligible: true },
  { id: 'c2', name: 'Sita Rai', username: 'sita', followers: 82000, posts: 95, sessions: 12, eligible: true },
]

export default function CRMCenter() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('Overview')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [segmentName, setSegmentName] = useState('')
  const [segmentCriteria, setSegmentCriteria] = useState('')

  const tabs: Tab[] = ['Overview', 'User Relationships', 'Segmentation', 'Lifecycle', 'Journey', 'Retention', 'Support History', 'Creator Relationships', 'Reports']

  const filteredUsers = crmUsers.filter(u => {
    if (statusFilter !== 'All' && u.status !== statusFilter) return false
    const q = query.trim().toLowerCase()
    if (q) return u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)
    return true
  })

  const createSegment = () => {
    if (!segmentName.trim()) return
    setSegmentName('')
    setSegmentCriteria('')
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                <FormUsersIcon size={20} className="text-[var(--ds-accent)]" />
              </div>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">CRM & User Lifecycle Center</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Manage user relationships, segments, and lifecycle (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]/80">All data is demonstration. Backend authorization is authoritative. Do not expose private data.</p>

          <div className="overflow-x-auto">
            <div className="flex gap-1 border-b border-[var(--ds-border)] min-w-max">
              {tabs.map(t => (
                <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition whitespace-nowrap ${tab === t ? 'border-[var(--ds-accent)] text-[var(--ds-text-primary)]' : 'border-transparent text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {tab === 'Overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Total users', value: '12,480' },
                  { label: 'Active (7d)', value: '4,920' },
                  { label: 'New (7d)', value: '320' },
                  { label: 'Inactive (30d)', value: '1,800' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-2xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-3">Recent CRM activity</h3>
                <div className="space-y-2 text-sm text-[var(--ds-text-muted)]">
                  <div className="p-2 rounded-lg bg-[var(--ds-surface-elevated)]">New segment created: Active creators</div>
                  <div className="p-2 rounded-lg bg-[var(--ds-surface-elevated)]">User lifecycle updated: 12 reactivated</div>
                  <div className="p-2 rounded-lg bg-[var(--ds-surface-elevated)]">Support ticket resolved: TK-1024</div>
                </div>
              </div>
            </div>
          )}

          {tab === 'User Relationships' && (
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <FormSearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                  <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search users..." className="w-full pl-9 pr-9 py-2 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                  {query && <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]"><FormCloseIcon size={14} /></button>}
                </div>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)]">
                  <option value="All">All statuses</option>
                  <option value="Active">Active</option>
                  <option value="Restricted">Restricted</option>
                </select>
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)] text-xs">
                    <tr>
                      <th className="text-left px-4 py-3">User</th>
                      <th className="text-left px-4 py-3">Type</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-left px-4 py-3">Followers</th>
                      <th className="text-left px-4 py-3">Last active</th>
                      <th className="text-right px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(u => (
                      <tr key={u.id} className="border-t border-[var(--ds-border)] hover:bg-[var(--ds-surface-elevated)]/60">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Avatar src={u.avatar} size={28} alt={u.name} />
                            <div>
                              <p className="text-sm font-medium text-[var(--ds-text-primary)]">{u.name}</p>
                              <p className="text-xs text-[var(--ds-text-muted)]">@{u.username}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--ds-text-muted)]">{u.type}</td>
                        <td className="px-4 py-3"><span className={`text-[10px] px-2 py-0.5 rounded-full ${u.status === 'Active' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]'}`}>{u.status}</span></td>
                        <td className="px-4 py-3 text-xs text-[var(--ds-text-muted)]">{u.followers.toLocaleString()}</td>
                        <td className="px-4 py-3 text-xs text-[var(--ds-text-muted)]">{u.lastActive}</td>
                        <td className="px-4 py-3 text-right"><button className="text-xs text-[var(--ds-accent)] hover:underline">View</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'Segmentation' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
                <h3 className="font-semibold text-[var(--ds-text-primary)]">Create segment (demo)</h3>
                <div className="grid md:grid-cols-2 gap-3">
                  <input value={segmentName} onChange={e => setSegmentName(e.target.value)} placeholder="Segment name" className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                  <input value={segmentCriteria} onChange={e => setSegmentCriteria(e.target.value)} placeholder="Criteria (e.g. active 7d)" className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                </div>
                <div className="flex justify-end">
                  <Button onClick={createSegment} disabled={!segmentName.trim()} className="text-xs px-4 py-1.5"><TargetIcon size={12} /> Create segment</Button>
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                {segments.map(s => (
                  <div key={s.id} className="p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)] space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-sm text-[var(--ds-text-primary)]">{s.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${s.active ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]'}`}>{s.active ? 'Active' : 'Inactive'}</span>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]">{s.criteria}</p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[var(--ds-text-muted)]">Estimated size: {s.size.toLocaleString()}</span>
                      <button className="text-[var(--ds-error)] hover:underline">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Lifecycle' && (
            <div className="space-y-3">
              {lifecycleStages.map(s => (
                <div key={s.stage} className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/10 flex items-center justify-center text-[var(--ds-accent)]">
                    <FormLayersIcon size={18} />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm text-[var(--ds-text-primary)]">{s.stage}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{s.desc}</p>
                  </div>
                  <span className="text-lg font-bold tabular-nums text-[var(--ds-text-primary)]">{s.count.toLocaleString()}</span>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]/80">Lifecycle stages are proposed categories mapped to available events; not all may be backend-confirmed.</p>
            </div>
          )}

          {tab === 'Journey' && (
            <div className="space-y-3">
              {journeyFunnel.map((s, _i) => (
                <div key={s.step} className="flex items-center gap-3">
                  <div className="w-40 text-sm text-[var(--ds-text-primary)]">{s.step}</div>
                  <div className="flex-1 h-6 bg-[var(--ds-surface-elevated)] rounded-full overflow-hidden">
                    <div className="h-full bg-[var(--ds-accent)] rounded-full" style={{ width: `${s.value}%` }} />
                  </div>
                  <span className="text-sm font-semibold tabular-nums text-[var(--ds-text-primary)] w-12 text-right">{s.value}%</span>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]/80">Journey metrics are demo values. Missing tracking events should be instrumented in backend.</p>
            </div>
          )}

          {tab === 'Retention' && (
            <div className="grid md:grid-cols-3 gap-3">
              {[
                { label: 'Daily retention', value: '62%' },
                { label: 'Weekly retention', value: '48%' },
                { label: 'Monthly retention', value: '35%' },
                { label: 'Returning users', value: '3,100' },
                { label: 'Reactivated', value: '120' },
                { label: 'Churn (30d)', value: '4.2%' },
              ].map(m => (
                <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                  <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--ds-text-primary)]">{m.value}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'Support History' && (
            <div className="space-y-3">
              {supportHistory.length === 0 ? (
                <EmptyState title="No support history" desc="Support tickets will appear here." />
              ) : (
                supportHistory.map(t => (
                  <div key={t.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <MessageSquareIcon size={16} className="text-[var(--ds-accent-2)]" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-[var(--ds-text-primary)]">{t.subject}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{t.id} · @{t.user} · {t.created}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${t.status === 'Open' ? 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]' : 'bg-[var(--ds-accent-2)]/15 text-[var(--ds-accent-2)]'}`}>{t.status}</span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'Creator Relationships' && (
            <div className="space-y-3">
              {creatorRels.map(c => (
                <div key={c.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-[var(--ds-text-primary)] flex items-center gap-1.5">
                      {c.name} {c.eligible && <FormStarIcon size={12} className="text-[var(--ds-warning)]" />}
                    </p>
                    <p className="text-xs text-[var(--ds-text-muted)]">@{c.username} · {c.followers.toLocaleString()} followers · {c.posts} posts</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${c.eligible ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]'}`}>
                    {c.eligible ? 'Eligible' : 'Not eligible'}
                  </span>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Review</Button>
                </div>
              ))}
            </div>
          )}

          {tab === 'Reports' && (
            <div className="space-y-3">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
                <h3 className="font-semibold text-[var(--ds-text-primary)] flex items-center gap-2"><FileTextIcon size={16} className="text-[var(--ds-accent-2)]" /> CRM reports (demo)</h3>
                <p className="text-sm text-[var(--ds-text-muted)]">Generate reports for user lifecycle, segments, retention, and creator relationships. Backend report generation required for large datasets.</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="text-xs px-3 py-1.5">User lifecycle report</Button>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Segment report</Button>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Retention report</Button>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Creator report</Button>
                </div>
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]/80">Sensitive exports must be restricted and audited. No real exports generated.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
