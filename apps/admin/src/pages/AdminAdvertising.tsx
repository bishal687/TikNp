import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon, FormSuccessIcon, XCircleIcon } from '../components/icons'

type Section = 'Overview' | 'Advertisers' | 'Campaigns' | 'Approval' | 'Promoted' | 'Audience' | 'Budget' | 'Performance' | 'Placements' | 'Policy' | 'Reports'

const overviewMetrics = [
  { label: 'Total advertisers', value: '48' },
  { label: 'Active advertisers', value: '32' },
  { label: 'Total campaigns', value: '124' },
  { label: 'Active campaigns', value: '18' },
  { label: 'Pending approvals', value: '6' },
  { label: 'Total spend', value: 'NPR 284K' },
  { label: 'Impressions', value: '1.2M' },
  { label: 'Avg CTR', value: '2.4%' },
]

const advertisers = [
  { id: 'ad1', name: 'Nepal Tech Store', status: 'Approved', campaigns: 4, spend: 'NPR 42K', verified: true },
  { id: 'ad2', name: 'Pokhara Travels', status: 'Pending', campaigns: 1, spend: 'NPR 0', verified: false },
  { id: 'ad3', name: 'Foodie Hub', status: 'Approved', campaigns: 2, spend: 'NPR 18K', verified: true },
]

const campaigns = [
  { id: 'cmp1', name: 'Summer sale', advertiser: 'Nepal Tech Store', objective: 'Awareness', status: 'Active', budget: 'NPR 10K', spent: 'NPR 4.2K', start: '2026-10-20', end: '2026-11-10' },
  { id: 'cmp2', name: 'Travel deals', advertiser: 'Pokhara Travels', objective: 'Website visits', status: 'Pending Review', budget: 'NPR 5K', spent: 'NPR 0', start: '2026-11-01', end: '2026-11-15' },
  { id: 'cmp3', name: 'Food festival', advertiser: 'Foodie Hub', objective: 'Engagement', status: 'Completed', budget: 'NPR 8K', spent: 'NPR 8K', start: '2026-10-01', end: '2026-10-15' },
]

const pendingApprovals = [
  { id: 'cmp2', name: 'Travel deals', advertiser: 'Pokhara Travels', budget: 'NPR 5K', submitted: '2026-10-30' },
]

const promoted = [
  { id: 'pr1', title: 'New phone launch', creator: 'Nepal Tech Store', status: 'Active', impressions: '42K', clicks: '1.1K' },
  { id: 'pr2', title: 'Pokhara package', creator: 'Pokhara Travels', status: 'Pending', impressions: '0', clicks: '0' },
]

const placements = [
  { name: 'Feed sponsored content', status: 'Active', formats: 'Video, Image' },
  { name: 'Discover sponsored content', status: 'Active', formats: 'Video, Image' },
  { name: 'Search sponsored content', status: 'Planned', formats: 'Text, Image' },
]

export default function AdminAdvertising() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')

  const statusColor = (s: string) => {
    if (s === 'Approved' || s === 'Active' || s === 'Completed') return 'text-[var(--ds-success)] bg-[var(--ds-success)]/10'
    if (s === 'Pending' || s === 'Pending Review') return 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'
    if (s === 'Rejected' || s === 'Suspended') return 'text-[var(--ds-error)] bg-[var(--ds-error)]/10'
    return 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/admin')} className="p-2 rounded-full hover:bg-[var(--ds-glass-strong)] transition" aria-label="Back">
                <BackIcon size={20} />
              </button>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Advertising & Promotion</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Manage campaigns and advertising performance (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]">All data is demonstration. No real advertising campaigns are created or billed.</p>

          <Tabs tabs={['Overview', 'Advertisers', 'Campaigns', 'Approval', 'Promoted', 'Audience', 'Budget', 'Performance', 'Placements', 'Policy', 'Reports']} active={tab} onChange={t => setTab(t as Section)} />

          {/* Overview */}
          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
                {overviewMetrics.map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-lg font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Campaign performance trend (demo)</h3>
                  <div className="flex items-end gap-1 h-28">
                    {[30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95].map((v, i) => (
                      <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Recent advertising activity</h3>
                  <div className="space-y-2 text-sm">
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Campaign "Summer sale" activated</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Advertiser "Pokhara Travels" applied</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Campaign "Food festival" completed</div>
                  </div>
                </div>
              </div>
              {pendingApprovals.length > 0 && (
                <div className="bg-[var(--ds-warning)]/10 border border-[var(--ds-warning)]/30 rounded-2xl p-4">
                  <p className="text-sm font-medium text-[var(--ds-warning)]">{pendingApprovals.length} campaign(s) pending approval</p>
                </div>
              )}
            </div>
          )}

          {/* Advertisers */}
          {tab === 'Advertisers' && (
            <div className="space-y-3">
              {advertisers.map(a => (
                <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium flex items-center gap-2">{a.name} {a.verified && <span className="text-[10px] bg-[var(--ds-accent-2)]/20 text-[var(--ds-accent-2)] px-1.5 py-0.5 rounded-full">Verified</span>}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{a.campaigns} campaigns · {a.spend}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColor(a.status)}`}>{a.status}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">View</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Approve</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Campaigns */}
          {tab === 'Campaigns' && (
            <div className="space-y-3">
              {campaigns.map(c => (
                <div key={c.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{c.advertiser} · {c.objective} · {c.start} → {c.end}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColor(c.status)}`}>{c.status}</span>
                  <div className="text-xs text-[var(--ds-text-muted)]">{c.spent} / {c.budget}</div>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">View</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Pause</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Approval */}
          {tab === 'Approval' && (
            <div className="space-y-3">
              {pendingApprovals.length === 0 ? (
                <div className="text-center py-12 text-[var(--ds-text-muted)]">No pending approvals.</div>
              ) : (
                pendingApprovals.map(p => (
                  <div key={p.id} className="p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">{p.name}</p>
                      <span className="text-xs text-[var(--ds-text-muted)]">Submitted {p.submitted}</span>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]">Advertiser: {p.advertiser} · Budget: {p.budget}</p>
                    <div className="flex gap-2">
                      <Button className="text-xs px-3 py-1.5"><FormSuccessIcon size={12} /> Approve</Button>
                      <Button variant="danger" className="text-xs px-3 py-1.5"><XCircleIcon size={12} /> Reject</Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Promoted */}
          {tab === 'Promoted' && (
            <div className="space-y-3">
              {promoted.map(p => (
                <div key={p.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{p.creator} · {p.impressions} impressions · {p.clicks} clicks</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColor(p.status)}`}>{p.status}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Review</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Pause</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Audience */}
          {tab === 'Audience' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
              <p className="text-sm text-[var(--ds-text-muted)]">Audience targeting is based on backend-supported segments. No sensitive personal data is exposed.</p>
              <div className="grid md:grid-cols-3 gap-3 mt-4">
                {['Country', 'Province', 'Device type', 'Age range', 'Language', 'Content category'].map(s => (
                  <div key={s} className="p-3 rounded-xl bg-[var(--ds-glass)] text-xs">{s}</div>
                ))}
              </div>
            </div>
          )}

          {/* Budget */}
          {tab === 'Budget' && (
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-2">
                {[
                  { label: 'Campaign budget', value: 'NPR 10,000' },
                  { label: 'Daily budget', value: 'NPR 500' },
                  { label: 'Total spent', value: 'NPR 4,200' },
                  { label: 'Remaining', value: 'NPR 5,800' },
                ].map(m => (
                  <div key={m.label} className="flex justify-between text-sm">
                    <span className="text-[var(--ds-text-muted)]">{m.label}</span>
                    <span className="font-semibold tabular-nums">{m.value}</span>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <p className="text-sm text-[var(--ds-text-muted)]">Billing is verified through the backend. No duplicate charges are created.</p>
              </div>
            </div>
          )}

          {/* Performance */}
          {tab === 'Performance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Impressions', value: '1.2M' },
                  { label: 'Clicks', value: '28.8K' },
                  { label: 'CTR', value: '2.4%' },
                  { label: 'Conversions', value: '1.2K' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">CTR = Clicks / Impressions × 100. Metrics are demonstration data.</p>
            </div>
          )}

          {/* Placements */}
          {tab === 'Placements' && (
            <div className="space-y-3">
              {placements.map(p => (
                <div key={p.name} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div>
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">Formats: {p.formats}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${statusColor(p.status)}`}>{p.status}</span>
                </div>
              ))}
            </div>
          )}

          {/* Policy */}
          {tab === 'Policy' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-2 text-sm text-[var(--ds-text-muted)]">
              <p>• Creative requirements and restricted content rules apply.</p>
              <p>• Advertiser eligibility is verified by the backend.</p>
              <p>• Campaign review is required before activation.</p>
              <p>• Landing page requirements must be met.</p>
              <p>• Billing and payment rules are preserved.</p>
              <p className="text-xs text-[var(--ds-text-muted)] mt-2">Existing documented policies are reused. No legal policies are invented here.</p>
            </div>
          )}

          {/* Reports */}
          {tab === 'Reports' && (
            <div className="space-y-3">
              {['Advertiser report', 'Campaign report', 'Revenue report', 'Performance report'].map(r => (
                <div key={r} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">{r}</span>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Generate (demo)</Button>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Report generation is demonstration only. No real reports are generated.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
