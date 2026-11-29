import { useState } from 'react'
import { Avatar, Button, Dialog, EmptyState } from '../components/ui'
import { ScaleIcon, FormSearchIcon, FormCloseIcon, FormSuccessIcon, XCircleIcon, FileTextIcon, LoadingIcon, FormSendIcon } from '../components/icons'

type AppealStatus = 'Submitted' | 'Under Review' | 'Approved' | 'Rejected' | 'Closed'

type Appeal = {
  id: string
  user: string
  username: string
  avatar: string
  originalAction: string
  reason: string
  submitted: string
  status: AppealStatus
}

const mockAppeals: Appeal[] = [
  { id: 'AP-201', user: 'Creator One', username: 'creator1', avatar: 'https://i.pravatar.cc/100?img=12', originalAction: 'Content removed (spam)', reason: 'This was a genuine product review, not spam.', submitted: '2026-10-29', status: 'Under Review' },
  { id: 'AP-200', user: 'User Two', username: 'user2', avatar: 'https://i.pravatar.cc/100?img=15', originalAction: 'Account warning (harassment)', reason: 'I was responding to provocation.', submitted: '2026-10-28', status: 'Submitted' },
  { id: 'AP-199', user: 'User Three', username: 'user3', avatar: 'https://i.pravatar.cc/100?img=18', originalAction: 'Content removed (copyright)', reason: 'I have permission from the owner.', submitted: '2026-10-27', status: 'Approved' },
]

type Enforcement = { id: string; user: string; action: string; reason: string; moderator: string; date: string; status: 'Active' | 'Expired' }

const mockEnforcement: Enforcement[] = [
  { id: 'ENF-301', user: 'spammer2', action: 'Content removed', reason: 'Spam links', moderator: 'Mod B', date: '2026-10-26', status: 'Active' },
  { id: 'ENF-300', user: 'troll99', action: 'Account warning', reason: 'Harassment', moderator: 'Mod A', date: '2026-10-25', status: 'Expired' },
  { id: 'ENF-299', user: 'reposter', action: 'Content removed', reason: 'Copyright', moderator: 'Mod C', date: '2026-10-24', status: 'Active' },
]

const appealStatusColor: Record<AppealStatus, string> = {
  'Submitted': 'bg-[var(--ds-accent-2)]/15 text-[var(--ds-accent-2)]',
  'Under Review': 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]',
  'Approved': 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]',
  'Rejected': 'bg-[var(--ds-error)]/15 text-[var(--ds-error)]',
  'Closed': 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]',
}

export default function ReportsAppeals() {
  const [appeals, setAppeals] = useState<Appeal[]>(mockAppeals)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<AppealStatus | 'All'>('All')
  const [selected, setSelected] = useState<Appeal | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewAction, setReviewAction] = useState<'Approve' | 'Reject' | 'Request info' | null>(null)
  const [reviewReason, setReviewReason] = useState('')
  const [processing, setProcessing] = useState(false)

  const filtered = appeals.filter(a => {
    if (statusFilter !== 'All' && a.status !== statusFilter) return false
    const q = query.trim().toLowerCase()
    if (q) return a.id.toLowerCase().includes(q) || a.user.toLowerCase().includes(q) || a.username.toLowerCase().includes(q)
    return true
  })

  const openReview = (action: 'Approve' | 'Reject' | 'Request info') => {
    setReviewAction(action)
    setReviewReason('')
    setReviewOpen(true)
  }

  const applyReview = () => {
    if (!selected || !reviewAction) return
    setProcessing(true)
    setTimeout(() => {
      setAppeals(prev => prev.map(a => {
        if (a.id !== selected.id) return a
        let next: AppealStatus = a.status
        if (reviewAction === 'Approve') next = 'Approved'
        if (reviewAction === 'Reject') next = 'Rejected'
        return { ...a, status: next }
      }))
      setSelected(prev => prev ? { ...prev, status: reviewAction === 'Approve' ? 'Approved' : reviewAction === 'Reject' ? 'Rejected' : prev.status } : prev)
      setProcessing(false)
      setReviewOpen(false)
    }, 500)
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div>
            <h1 className="tn-display font-bold tracking-tight flex items-center gap-2 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">
              <ScaleIcon size={22} className="text-[var(--ds-accent)]" /> Appeals & Enforcement
            </h1>
            <p className="text-sm text-[var(--ds-text-muted)]">Review appeals and inspect enforcement history (demo).</p>
          </div>

          {/* Appeals section */}
          <section className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
              <h2 className="font-semibold text-[var(--ds-text-primary)]">Appeals center</h2>
              <div className="flex gap-2 flex-1 md:max-w-md">
                <div className="relative flex-1">
                  <FormSearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                  <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search appeals..."
                    className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                  />
                  {query && <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]"><FormCloseIcon size={12} /></button>}
                </div>
                <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-2 py-1.5 text-sm text-[var(--ds-text-primary)]">
                  <option value="All">All</option>
                  {(['Submitted','Under Review','Approved','Rejected','Closed'] as AppealStatus[]).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="grid lg:grid-cols-5 gap-4">
              <div className="lg:col-span-2 max-h-[420px] overflow-y-auto space-y-2">
                {filtered.length === 0 ? (
                  <EmptyState title="No appeals" desc="No appeals match the current filters." />
                ) : (
                  filtered.map(a => (
                    <button
                      key={a.id}
                      onClick={() => setSelected(a)}
                      className={`w-full text-left p-3 rounded-xl border transition ${
                        selected?.id === a.id ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)]/10' : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-accent)]/40'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar src={a.avatar} size={36} alt={a.user} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-[var(--ds-text-muted)]">{a.id}</span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${appealStatusColor[a.status]}`}>{a.status}</span>
                          </div>
                          <p className="text-sm font-medium text-[var(--ds-text-primary)] truncate">{a.user}</p>
                          <p className="text-xs text-[var(--ds-text-muted)] truncate">{a.originalAction}</p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="lg:col-span-3 bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
                {selected ? (
                  <>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-[var(--ds-text-muted)] font-mono">{selected.id}</p>
                        <h3 className="text-lg font-semibold text-[var(--ds-text-primary)]">{selected.user}</h3>
                        <p className="text-xs text-[var(--ds-text-muted)]">@{selected.username}</p>
                      </div>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${appealStatusColor[selected.status]}`}>{selected.status}</span>
                    </div>
                    <div className="rounded-xl bg-[var(--ds-bg)] border border-[var(--ds-border)] p-3 space-y-2 text-sm">
                      <div><span className="text-[var(--ds-text-muted)]">Original action:</span> <span className="text-[var(--ds-text-primary)]">{selected.originalAction}</span></div>
                      <div><span className="text-[var(--ds-text-muted)]">Submitted:</span> <span className="text-[var(--ds-text-primary)]">{selected.submitted}</span></div>
                      <div><span className="text-[var(--ds-text-muted)]">Appeal reason:</span> <span className="text-[var(--ds-text-primary)]">{selected.reason}</span></div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" className="text-xs px-3 py-1.5" onClick={() => openReview('Approve')}>
                        <FormSuccessIcon size={12} /> Approve
                      </Button>
                      <Button variant="danger" className="text-xs px-3 py-1.5" onClick={() => openReview('Reject')}>
                        <XCircleIcon size={12} /> Reject
                      </Button>
                      <Button variant="secondary" className="text-xs px-3 py-1.5" onClick={() => openReview('Request info')}>
                        <FormSendIcon size={12} /> Request info
                      </Button>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]/80">Decisions are recorded through the moderation system (demo). Original enforcement history is preserved.</p>
                  </>
                ) : (
                  <div className="flex items-center justify-center text-[var(--ds-text-muted)] py-10">
                    <div className="text-center">
                      <ScaleIcon size={32} className="mx-auto mb-2 opacity-40" />
                      <p>Select an appeal to review</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Enforcement history */}
          <section className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
            <h2 className="font-semibold text-[var(--ds-text-primary)] flex items-center gap-2">
              <FileTextIcon size={16} className="text-[var(--ds-accent-2)]" /> Enforcement history
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-[var(--ds-text-muted)] border-b border-[var(--ds-border)]">
                    <th className="py-2 pr-3">ID</th>
                    <th className="py-2 pr-3">User</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Reason</th>
                    <th className="py-2 pr-3">Moderator</th>
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {mockEnforcement.map(e => (
                    <tr key={e.id} className="border-b border-[var(--ds-border)]/60">
                      <td className="py-2 pr-3 font-mono text-xs text-[var(--ds-text-muted)]">{e.id}</td>
                      <td className="py-2 pr-3 text-[var(--ds-text-primary)]">{e.user}</td>
                      <td className="py-2 pr-3 text-[var(--ds-text-primary)]">{e.action}</td>
                      <td className="py-2 pr-3 text-[var(--ds-text-muted)]">{e.reason}</td>
                      <td className="py-2 pr-3 text-[var(--ds-text-muted)]">{e.moderator}</td>
                      <td className="py-2 pr-3 text-[var(--ds-text-muted)]">{e.date}</td>
                      <td className="py-2 pr-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${e.status === 'Active' ? 'bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]' : 'bg-[var(--ds-text-muted)]/15 text-[var(--ds-text-muted)]'}`}>
                          {e.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>

      <Dialog open={reviewOpen} onClose={() => setReviewOpen(false)} title={`${reviewAction} appeal?`}>
        <p className="text-sm text-[var(--ds-text-muted)] mb-3">
          Apply {reviewAction?.toLowerCase()} to {selected?.id}. The original moderation decision remains in history.
        </p>
        <div className="mb-4">
          <label className="text-xs text-[var(--ds-text-muted)] mb-1 block">Decision reason</label>
          <textarea
            value={reviewReason}
            onChange={e => setReviewReason(e.target.value)}
            rows={3}
            placeholder="Enter a reason..."
            className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setReviewOpen(false)}>Cancel</Button>
          <Button onClick={applyReview} disabled={processing || !reviewReason.trim()}>
            {processing ? <LoadingIcon size={14} className="animate-spin" /> : <FormSuccessIcon size={14} />} Confirm
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
