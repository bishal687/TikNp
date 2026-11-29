import { useState, useMemo } from 'react'
import { Button, Dialog, EmptyState } from '../components/ui'
import { FormShieldIcon, FormSearchIcon, FormCloseIcon, FormWarningIcon, FormClockIcon, FormUserIcon, FormFlagIcon, FormSuccessIcon, XCircleIcon, FormEyeIcon, LoadingIcon, FormSendIcon } from '../components/icons'

type CaseStatus = 'New' | 'Assigned' | 'Investigating' | 'Escalated' | 'Resolved' | 'Dismissed'
type Priority = 'Low' | 'Medium' | 'High' | 'Critical'

type ModCase = {
  id: string
  contentType: 'Video' | 'Comment' | 'Profile'
  thumb: string
  reportedUser: string
  reportedUsername: string
  category: string
  description: string
  priority: Priority
  status: CaseStatus
  assigned: string
  created: string
  contentCaption: string
  metadata: { views?: number; likes?: number; published?: string }
}

const mockCases: ModCase[] = [
  { id: 'CASE-1042', contentType: 'Video', thumb: 'https://picsum.photos/seed/mc1/300/400', reportedUser: 'Spam Bot', reportedUsername: 'spambot', category: 'Spam', description: 'Repeated promotional links in captions.', priority: 'High', status: 'New', assigned: 'Unassigned', created: '2026-10-30', contentCaption: 'Buy followers now!', metadata: { views: 1200, likes: 3, published: '2026-10-30' } },
  { id: 'CASE-1041', contentType: 'Comment', thumb: 'https://picsum.photos/seed/mc2/300/400', reportedUser: 'Troll User', reportedUsername: 'troll99', category: 'Harassment', description: 'Abusive language in comments.', priority: 'Critical', status: 'Investigating', assigned: 'Mod A', created: '2026-10-29', contentCaption: 'Comment thread on video #v42', metadata: { published: '2026-10-29' } },
  { id: 'CASE-1040', contentType: 'Profile', thumb: 'https://picsum.photos/seed/mc3/300/400', reportedUser: 'Fake Celebrity', reportedUsername: 'fakestar', category: 'Impersonation', description: 'Impersonating a verified creator.', priority: 'Medium', status: 'Assigned', assigned: 'Mod B', created: '2026-10-29', contentCaption: 'Profile bio and avatar', metadata: {} },
  { id: 'CASE-1038', contentType: 'Video', thumb: 'https://picsum.photos/seed/mc5/300/400', reportedUser: 'Reposter', reportedUsername: 'reposter', category: 'Copyright', description: 'Reposted video without credit.', priority: 'Low', status: 'Resolved', assigned: 'Mod C', created: '2026-10-27', contentCaption: 'Dance cover', metadata: { views: 8900, likes: 420, published: '2026-10-27' } },
  { id: 'CASE-1037', contentType: 'Video', thumb: 'https://picsum.photos/seed/mc6/300/400', reportedUser: 'Spammer2', reportedUsername: 'spammer2', category: 'Spam', description: 'Misleading links.', priority: 'Medium', status: 'Dismissed', assigned: 'Mod B', created: '2026-10-26', contentCaption: 'Free coins link', metadata: { views: 300, likes: 1, published: '2026-10-26' } },
]

const statusColor: Record<CaseStatus, string> = {
  New: 'bg-[var(--ds-accent-2)]/15 text-[var(--ds-accent-2)]',
  Assigned: 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]',
  Investigating: 'bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]',
  Escalated: 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]',
  Resolved: 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]',
  Dismissed: 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]',
}

const priorityColor: Record<Priority, string> = {
  Low: 'text-[var(--ds-text-muted)]',
  Medium: 'text-[var(--ds-warning)]',
  High: 'text-[var(--ds-accent)]',
  Critical: 'text-[var(--ds-error)]',
}

export default function ContentModeration() {
  const [cases, setCases] = useState<ModCase[]>(mockCases)
  const [selected, setSelected] = useState<ModCase | null>(mockCases[0])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<CaseStatus | 'All'>('All')
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'All'>('All')
  const [categoryFilter, setCategoryFilter] = useState<string>('All')
  const [decisionOpen, setDecisionOpen] = useState(false)
  const [decisionAction, setDecisionAction] = useState<string | null>(null)
  const [decisionReason, setDecisionReason] = useState('')
  const [processing, setProcessing] = useState(false)

  const categories = ['All', ...Array.from(new Set(cases.map(c => c.category)))]

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return cases.filter(c => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false
      if (priorityFilter !== 'All' && c.priority !== priorityFilter) return false
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false
      if (q) {
        return c.id.toLowerCase().includes(q) || c.reportedUser.toLowerCase().includes(q) || c.reportedUsername.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
      }
      return true
    })
  }, [cases, query, statusFilter, priorityFilter, categoryFilter])

  const metrics = {
    pending: cases.filter(c => c.status === 'New' || c.status === 'Assigned').length,
    unassigned: cases.filter(c => c.assigned === 'Unassigned').length,
    investigating: cases.filter(c => c.status === 'Investigating').length,
    high: cases.filter(c => c.priority === 'High' || c.priority === 'Critical').length,
    escalated: cases.filter(c => c.status === 'Escalated').length,
    resolved: cases.filter(c => c.status === 'Resolved').length,
  }

  const openDecision = (action: string) => {
    setDecisionAction(action)
    setDecisionReason('')
    setDecisionOpen(true)
  }

  const applyDecision = () => {
    if (!selected || !decisionAction) return
    setProcessing(true)
    setTimeout(() => {
      setCases(prev => prev.map(c => {
        if (c.id !== selected.id) return c
        let next: CaseStatus = c.status
        if (decisionAction === 'Resolve') next = 'Resolved'
        if (decisionAction === 'Dismiss') next = 'Dismissed'
        if (decisionAction === 'Escalate') next = 'Escalated'
        return { ...c, status: next }
      }))
      setSelected(prev => prev ? { ...prev, status: decisionAction === 'Resolve' ? 'Resolved' : decisionAction === 'Dismiss' ? 'Dismissed' : decisionAction === 'Escalate' ? 'Escalated' : prev.status } : prev)
      setProcessing(false)
      setDecisionOpen(false)
    }, 500)
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="tn-display font-bold tracking-tight flex items-center gap-2 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">
                <FormShieldIcon size={22} className="text-[var(--ds-accent)]" /> Content Moderation
              </h1>
              <p className="text-sm text-[var(--ds-text-muted)]">Review reports, investigate cases, and record moderation decisions (demo).</p>
            </div>
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Pending', value: metrics.pending, color: 'text-[var(--ds-accent-2)]' },
              { label: 'Unassigned', value: metrics.unassigned, color: 'text-[var(--ds-warning)]' },
              { label: 'Investigating', value: metrics.investigating, color: 'text-[var(--ds-accent)]' },
              { label: 'High Priority', value: metrics.high, color: 'text-[var(--ds-error)]' },
              { label: 'Escalated', value: metrics.escalated, color: 'text-[var(--ds-error)]' },
              { label: 'Resolved', value: metrics.resolved, color: 'text-[var(--ds-success)]' },
            ].map(m => (
              <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-3">
                <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                <p className={`text-2xl font-bold tabular-nums ${m.color}`}>{m.value}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <FormSearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search cases, users, categories..."
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
              />
              {query && <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]"><FormCloseIcon size={14} /></button>}
            </div>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)]">
              <option value="All">All statuses</option>
              {(['New','Assigned','Investigating','Escalated','Resolved','Dismissed'] as CaseStatus[]).map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value as any)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)]">
              <option value="All">All priorities</option>
              {(['Low','Medium','High','Critical'] as Priority[]).map(p => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)]">
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Queue + Investigation */}
          <div className="grid lg:grid-cols-5 gap-4">
            {/* Queue */}
            <div className="lg:col-span-2 bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <div className="p-3 border-b border-[var(--ds-border)] flex items-center justify-between">
                <h2 className="font-semibold text-sm">Moderation queue</h2>
                <span className="text-xs text-[var(--ds-text-muted)]">{filtered.length} cases</span>
              </div>
              <div className="max-h-[520px] overflow-y-auto divide-y divide-[var(--ds-border)]/60">
                {filtered.length === 0 ? (
                  <div className="p-6"><EmptyState title="No cases" desc="No cases match the current filters." /></div>
                ) : (
                  filtered.map(c => (
                    <button
                      key={c.id}
                      onClick={() => setSelected(c)}
                      className={`w-full text-left p-3 hover:bg-[var(--ds-surface-elevated)] transition ${selected?.id === c.id ? 'bg-[var(--ds-surface-elevated)]' : ''}`}
                    >
                      <div className="flex items-center gap-3">
                        <img src={c.thumb} alt="" className="w-10 h-12 rounded-lg object-cover shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-[var(--ds-text-muted)]">{c.id}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${statusColor[c.status]}`}>{c.status}</span>
                          </div>
                          <p className="text-sm font-medium text-[var(--ds-text-primary)] truncate">{c.reportedUser}</p>
                          <p className="text-xs text-[var(--ds-text-muted)] truncate">{c.category} · {c.contentType}</p>
                        </div>
                        <span className={`text-xs font-semibold ${priorityColor[c.priority]}`}>{c.priority}</span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>

            {/* Investigation panel */}
            <div className="lg:col-span-3 bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-4">
              {selected ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs text-[var(--ds-text-muted)] font-mono">{selected.id}</p>
                      <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">{selected.reportedUser}</h2>
                      <p className="text-xs text-[var(--ds-text-muted)]">@{selected.reportedUsername} · {selected.contentType}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColor[selected.status]}`}>{selected.status}</span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div className="rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] p-3">
                        <p className="text-xs text-[var(--ds-text-muted)] mb-1">Report details</p>
                        <p className="text-sm text-[var(--ds-text-primary)]">{selected.description}</p>
                        <div className="flex flex-wrap gap-3 mt-2 text-xs text-[var(--ds-text-muted)]">
                          <span>Category: {selected.category}</span>
                          <span>Priority: <span className={priorityColor[selected.priority]}>{selected.priority}</span></span>
                          <span>Created: {selected.created}</span>
                          <span>Assigned: {selected.assigned}</span>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] p-3">
                        <p className="text-xs text-[var(--ds-text-muted)] mb-1">Content preview</p>
                        <div className="flex items-center gap-3">
                          <img src={selected.thumb} alt="" className="w-16 h-20 rounded-lg object-cover" />
                          <div className="min-w-0">
                            <p className="text-sm text-[var(--ds-text-primary)] truncate">{selected.contentCaption}</p>
                            {selected.metadata.views !== undefined && <p className="text-xs text-[var(--ds-text-muted)]">{selected.metadata.views} views · {selected.metadata.likes} likes</p>}
                            {selected.metadata.published && <p className="text-xs text-[var(--ds-text-muted)]">Published {selected.metadata.published}</p>}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div className="rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] p-3">
                        <p className="text-xs text-[var(--ds-text-muted)] mb-2">Investigation actions</p>
                        <div className="grid grid-cols-2 gap-2">
                          <Button variant="secondary" className="text-xs px-2 py-1.5" onClick={() => openDecision('Assign')}>
                            <FormUserIcon size={12} /> Assign
                          </Button>
                          <Button variant="secondary" className="text-xs px-2 py-1.5" onClick={() => openDecision('Investigate')}>
                            <FormEyeIcon size={12} /> Investigate
                          </Button>
                          <Button variant="secondary" className="text-xs px-2 py-1.5" onClick={() => openDecision('Escalate')}>
                            <FormWarningIcon size={12} /> Escalate
                          </Button>
                          <Button variant="secondary" className="text-xs px-2 py-1.5" onClick={() => openDecision('Resolve')}>
                            <FormSuccessIcon size={12} /> Resolve
                          </Button>
                          <Button variant="danger" className="text-xs px-2 py-1.5 col-span-2" onClick={() => openDecision('Dismiss')}>
                            <XCircleIcon size={12} /> Dismiss (no violation)
                          </Button>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] p-3">
                        <p className="text-xs text-[var(--ds-text-muted)] mb-2">Case timeline</p>
                        <div className="space-y-2 text-xs text-[var(--ds-text-muted)]">
                          <div className="flex items-center gap-2"><FormClockIcon size={12} /> {selected.created} ? Report submitted</div>
                          <div className="flex items-center gap-2"><FormUserIcon size={12} /> {selected.assigned} ? Assigned</div>
                          <div className="flex items-center gap-2"><FormFlagIcon size={12} /> {selected.category} ? Category flagged</div>
                        </div>
                      </div>
                      <div className="rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] p-3">
                        <p className="text-xs text-[var(--ds-text-muted)] mb-2">Internal notes (demo)</p>
                        <textarea
                          rows={3}
                          placeholder="Add an internal note..."
                          className="w-full bg-[var(--ds-bg)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                        />
                        <div className="flex justify-end mt-2">
                          <Button variant="secondary" className="text-xs px-3 py-1.5"><FormSendIcon size={12} /> Add note</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-[var(--ds-text-muted)]">
                  <div className="text-center">
                    <FormShieldIcon size={32} className="mx-auto mb-2 opacity-40" />
                    <p>Select a case to investigate</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Activity */}
          <section className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
            <h2 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <FormClockIcon size={14} className="text-[var(--ds-text-muted)]" /> Recent moderation activity
            </h2>
            <div className="space-y-2 text-sm text-[var(--ds-text-muted)]">
              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--ds-surface-elevated)]">
                <span>CASE-1038 resolved ? copyright content removed</span>
                <span className="text-xs">2h ago</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--ds-surface-elevated)]">
                <span>CASE-1041 escalated ? harassment review</span>
                <span className="text-xs">4h ago</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[var(--ds-surface-elevated)]">
                <span>New report received ? spam</span>
                <span className="text-xs">6h ago</span>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Decision dialog */}
      <Dialog open={decisionOpen} onClose={() => setDecisionOpen(false)} title={`${decisionAction} case?`}>
        <p className="text-sm text-[var(--ds-text-muted)] mb-3">
          Apply {decisionAction?.toLowerCase()} to {selected?.id}. This action is recorded in the moderation history (demo).
        </p>
        <div className="mb-4">
          <label className="text-xs text-[var(--ds-text-muted)] mb-1 block">Reason</label>
          <textarea
            value={decisionReason}
            onChange={e => setDecisionReason(e.target.value)}
            rows={3}
            placeholder="Enter a reason for this decision..."
            className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDecisionOpen(false)}>Cancel</Button>
          <Button
            variant={decisionAction === 'Dismiss' || decisionAction === 'Resolve' ? 'secondary' : 'danger'}
            onClick={applyDecision}
            disabled={processing || !decisionReason.trim()}
          >
            {processing ? <LoadingIcon size={14} className="animate-spin" /> : <FormSuccessIcon size={14} />} Confirm
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
