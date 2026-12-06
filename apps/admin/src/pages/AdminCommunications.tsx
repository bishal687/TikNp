import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Dialog, Tabs } from '../components/ui'
import { MegaphoneIcon, FormSendIcon, FileTextIcon, FormPlusIcon, BackIcon } from '../components/icons'

type Section = 'Overview' | 'Announcements' | 'Campaigns' | 'Templates' | 'History'

const overviewMetrics = [
  { label: 'Notifications sent', value: '128.4K' },
  { label: 'Delivered', value: '121.9K' },
  { label: 'Failed', value: '1.2K' },
  { label: 'Pending', value: '3.1K' },
  { label: 'Active campaigns', value: '7' },
  { label: 'Scheduled', value: '4' },
]

const announcements = [
  { id: 'a1', title: 'Welcome to AVYRA', type: 'General', audience: 'All users', status: 'Published', date: '2026-10-28' },
  { id: 'a2', title: 'Scheduled maintenance', type: 'Maintenance', audience: 'All users', status: 'Scheduled', date: '2026-11-02' },
  { id: 'a3', title: 'New content features', type: 'Feature', audience: 'Creators', status: 'Draft', date: '2026-10-30' },
]

const campaigns = [
  { id: 'c1', name: 'Re-engagement push', channel: 'Push', audience: 'Inactive users', status: 'Sent', sent: '2026-10-29', delivered: 12400, failed: 120 },
  { id: 'c2', name: 'Creator tips', channel: 'In-app', audience: 'Creators', status: 'Scheduled', sent: '2026-11-01', delivered: 0, failed: 0 },
  { id: 'c3', name: 'Gift event', channel: 'Push', audience: 'All users', status: 'Draft', sent: 'â€”', delivered: 0, failed: 0 },
]

const templates = [
  { id: 't1', name: 'Welcome notification', category: 'Onboarding', vars: ['username', 'app_name'] },
  { id: 't2', name: 'Content update', category: 'Content', vars: ['creator', 'title'] },
  { id: 't3', name: 'Gift received', category: 'Gifts', vars: ['sender', 'gift_name'] },
  { id: 't4', name: 'Security alert', category: 'Account', vars: ['action', 'time'] },
]

const history = [
  { id: 'h1', name: 'Weekly digest', type: 'In-app', admin: 'admin', audience: 'All users', date: '2026-10-27', status: 'Delivered' },
  { id: 'h2', name: 'Maintenance notice', type: 'Announcement', admin: 'admin', audience: 'All users', date: '2026-10-25', status: 'Delivered' },
  { id: 'h3', name: 'Creator tips', type: 'Push', admin: 'moderator1', audience: 'Creators', date: '2026-10-24', status: 'Failed' },
]

export default function AdminCommunications() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')
  const [announcementOpen, setAnnouncementOpen] = useState(false)
  const [campaignOpen, setCampaignOpen] = useState(false)

  // announcement form
  const [annTitle, setAnnTitle] = useState('')
  const [annDesc, setAnnDesc] = useState('')
  const [annType, setAnnType] = useState('General')
  const [annAudience, setAnnAudience] = useState('All users')

  // campaign form
  const [campName, setCampName] = useState('')
  const [campTitle, setCampTitle] = useState('')
  const [campMessage, setCampMessage] = useState('')
  const [campChannel, setCampChannel] = useState('Push')
  const [campAudience, setCampAudience] = useState('All users')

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
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Communication Management</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Manage announcements, campaigns and notifications.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setAnnouncementOpen(true)} className="text-xs px-3 py-1.5">
                <MegaphoneIcon size={14} /> New announcement
              </Button>
              <Button onClick={() => setCampaignOpen(true)} className="text-xs px-3 py-1.5">
                <FormSendIcon size={14} /> New campaign
              </Button>
            </div>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]">Demo only â€” no real notifications are sent. Backend delivery infrastructure is not connected.</p>

          {/* Tabs */}
          <Tabs tabs={['Overview', 'Announcements', 'Campaigns', 'Templates', 'History']} active={tab} onChange={t => setTab(t as Section)} />

          {/* Overview */}
          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {overviewMetrics.map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Delivery trend (demo)</h3>
                  <div className="flex items-end gap-1 h-28">
                    {[40, 55, 48, 70, 62, 80, 75, 90, 85, 95, 88, 100].map((v, i) => (
                      <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Recent activity</h3>
                  <div className="space-y-2 text-sm">
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Campaign "Re-engagement push" sent</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Announcement "Welcome to AVYRA" published</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Template "Content update" updated</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Scheduled campaign queued</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Announcements */}
          {tab === 'Announcements' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Platform announcements</h2>
                <Button onClick={() => setAnnouncementOpen(true)} className="text-xs px-3 py-1.5"><FormPlusIcon size={14} /> New</Button>
              </div>
              <div className="space-y-2">
                {announcements.map(a => (
                  <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{a.title}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{a.type} Â· {a.audience} Â· {a.date}</p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${a.status === 'Published' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : a.status === 'Scheduled' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10' : 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'}`}>{a.status}</span>
                    <div className="flex gap-2">
                      <Button variant="secondary" className="text-xs px-3 py-1.5">Edit</Button>
                      <Button variant="ghost" className="text-xs px-3 py-1.5">Preview</Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Campaigns */}
          {tab === 'Campaigns' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Notification campaigns</h2>
                <Button onClick={() => setCampaignOpen(true)} className="text-xs px-3 py-1.5"><FormPlusIcon size={14} /> New campaign</Button>
              </div>
              <div className="space-y-2">
                {campaigns.map(c => (
                  <div key={c.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="flex-1">
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{c.channel} Â· {c.audience} Â· {c.sent}</p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${c.status === 'Sent' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : c.status === 'Scheduled' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10' : 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'}`}>{c.status}</span>
                    {c.status === 'Sent' && <span className="text-xs text-[var(--ds-text-muted)]">{c.delivered.toLocaleString()} delivered Â· {c.failed} failed</span>}
                    <div className="flex gap-2">
                      <Button variant="secondary" className="text-xs px-3 py-1.5">View</Button>
                      {c.status === 'Scheduled' && <Button variant="ghost" className="text-xs px-3 py-1.5">Cancel</Button>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Templates */}
          {tab === 'Templates' && (
            <div className="space-y-3">
              {templates.map(t => (
                <div key={t.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <FileTextIcon size={18} className="text-[var(--ds-accent-2)]" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{t.category} Â· vars: {t.vars.join(', ')}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Edit</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Preview</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* History */}
          {tab === 'History' && (
            <div className="space-y-3">
              {history.map(h => (
                <div key={h.id} className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{h.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{h.type} Â· {h.audience} Â· {h.date} Â· by {h.admin}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${h.status === 'Delivered' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-error)] bg-[var(--ds-error)]/10'}`}>{h.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Announcement dialog */}
      <Dialog open={announcementOpen} onClose={() => setAnnouncementOpen(false)} title="New announcement">
        <div className="space-y-3">
          <input value={annTitle} onChange={e => setAnnTitle(e.target.value)} placeholder="Title" className="w-full bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
          <textarea value={annDesc} onChange={e => setAnnDesc(e.target.value)} placeholder="Description" rows={3} className="w-full bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
          <div className="flex gap-2">
            <select value={annType} onChange={e => setAnnType(e.target.value)} className="flex-1 bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm">
              <option>General</option><option>Maintenance</option><option>Feature</option><option>Security</option>
            </select>
            <select value={annAudience} onChange={e => setAnnAudience(e.target.value)} className="flex-1 bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm">
              <option>All users</option><option>Creators</option><option>Active users</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAnnouncementOpen(false)}>Cancel</Button>
            <Button onClick={() => setAnnouncementOpen(false)}>Save draft</Button>
          </div>
          <p className="text-[10px] text-[var(--ds-text-muted)] text-center">Demo only â€” no real announcement is published.</p>
        </div>
      </Dialog>

      {/* Campaign dialog */}
      <Dialog open={campaignOpen} onClose={() => setCampaignOpen(false)} title="New campaign">
        <div className="space-y-3">
          <input value={campName} onChange={e => setCampName(e.target.value)} placeholder="Campaign name" className="w-full bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
          <input value={campTitle} onChange={e => setCampTitle(e.target.value)} placeholder="Notification title" className="w-full bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
          <textarea value={campMessage} onChange={e => setCampMessage(e.target.value)} placeholder="Message" rows={3} className="w-full bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
          <div className="flex gap-2">
            <select value={campChannel} onChange={e => setCampChannel(e.target.value)} className="flex-1 bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm">
              <option>Push</option><option>In-app</option><option>Email</option>
            </select>
            <select value={campAudience} onChange={e => setCampAudience(e.target.value)} className="flex-1 bg-[var(--ds-glass)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm">
              <option>All users</option><option>Creators</option><option>Active users</option>
            </select>
          </div>
          {/* Preview */}
          <div className="bg-[var(--ds-bg)] border border-[var(--ds-border)] rounded-xl p-3">
            <p className="text-[10px] text-[var(--ds-text-muted)] mb-1">Push preview (demo)</p>
            <div className="flex items-start gap-2">
              <div className="w-8 h-8 rounded-lg bg-[var(--ds-accent)] flex items-center justify-center text-[var(--ds-text-inverse)] text-xs font-bold">T</div>
              <div>
                <p className="text-xs font-semibold">{campTitle || 'Notification title'}</p>
                <p className="text-xs text-[var(--ds-text-muted)]">{campMessage || 'Message preview...'}</p>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCampaignOpen(false)}>Cancel</Button>
            <Button onClick={() => setCampaignOpen(false)}>Save draft</Button>
          </div>
          <p className="text-[10px] text-[var(--ds-text-muted)] text-center">Demo only â€” no real notification is sent.</p>
        </div>
      </Dialog>
    </div>
  )
}

