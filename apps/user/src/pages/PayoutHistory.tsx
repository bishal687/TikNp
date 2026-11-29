import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Dialog, EmptyState } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { BackIcon, FormSearchIcon, FormSuccessIcon, FormClockIcon, XCircleIcon, FormBanIcon } from '../components/icons'

type PayoutStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'rejected'
type PayoutMethod = 'bank' | 'esewa' | 'khalti'

type Payout = {
  id: string
  ref: string
  date: string
  ts: number
  method: PayoutMethod
  amount: number
  status: PayoutStatus
  accountMasked: string
  reason?: string
  timeline: { label: string; done: boolean; time?: string }[]
}

const now = Date.now()
const mockPayouts: Payout[] = [
  {
    id: 'p1', ref: 'WD-DEMO-1001', date: '2026-10-30 14:10', ts: now - 1 * 3600000, method: 'bank', amount: 2500, status: 'pending',
    accountMasked: '****1234',
    timeline: [
      { label: 'Request submitted', done: true, time: '2026-10-30 14:10' },
      { label: 'Under review', done: false },
      { label: 'Processing', done: false },
      { label: 'Completed', done: false },
    ],
  },
  {
    id: 'p2', ref: 'WD-DEMO-1002', date: '2026-10-28 09:30', ts: now - 2 * 86400000, method: 'esewa', amount: 1200, status: 'completed',
    accountMasked: '984****12',
    timeline: [
      { label: 'Request submitted', done: true, time: '2026-10-28 09:30' },
      { label: 'Under review', done: true, time: '2026-10-28 10:00' },
      { label: 'Processing', done: true, time: '2026-10-28 11:00' },
      { label: 'Completed', done: true, time: '2026-10-28 12:00' },
    ],
  },
  {
    id: 'p3', ref: 'WD-DEMO-1003', date: '2026-10-25 16:00', ts: now - 5 * 86400000, method: 'khalti', amount: 800, status: 'failed',
    accountMasked: '986****45',
    reason: 'Demo payment provider rejected the request.',
    timeline: [
      { label: 'Request submitted', done: true, time: '2026-10-25 16:00' },
      { label: 'Under review', done: true, time: '2026-10-25 16:30' },
      { label: 'Processing', done: true, time: '2026-10-25 17:00' },
      { label: 'Failed', done: true, time: '2026-10-25 17:10' },
    ],
  },
  {
    id: 'p4', ref: 'WD-DEMO-1004', date: '2026-10-22 11:15', ts: now - 8 * 86400000, method: 'bank', amount: 3000, status: 'rejected',
    accountMasked: '****9876',
    reason: 'Demo: account details did not match records.',
    timeline: [
      { label: 'Request submitted', done: true, time: '2026-10-22 11:15' },
      { label: 'Under review', done: true, time: '2026-10-22 12:00' },
      { label: 'Rejected', done: true, time: '2026-10-22 12:30' },
    ],
  },
  {
    id: 'p5', ref: 'WD-DEMO-1005', date: '2026-10-20 09:00', ts: now - 10 * 86400000, method: 'esewa', amount: 1500, status: 'processing',
    accountMasked: '984****77',
    timeline: [
      { label: 'Request submitted', done: true, time: '2026-10-20 09:00' },
      { label: 'Under review', done: true, time: '2026-10-20 09:30' },
      { label: 'Processing', done: true, time: '2026-10-20 10:00' },
      { label: 'Completed', done: false },
    ],
  },
]

const statusOptions = ['All', 'Pending', 'Processing', 'Completed', 'Failed', 'Rejected']
const methodOptions = ['All', 'Bank Account', 'eSewa', 'Khalti']
const dateOptions = ['All Time', 'Today', 'Last 7 Days', 'Last 30 Days']

const methodLabel = (m: PayoutMethod) => (m === 'bank' ? 'Bank Account' : m === 'esewa' ? 'eSewa' : 'Khalti')

const statusColor = (s: PayoutStatus) => {
  switch (s) {
    case 'completed': return 'text-[var(--ds-success)] bg-[var(--ds-success)]/10'
    case 'pending': return 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'
    case 'processing': return 'text-[var(--ds-accent-2)] bg-[var(--ds-accent-2)]/10'
    case 'failed': return 'text-[var(--ds-error)] bg-[var(--ds-error)]/10'
    case 'rejected': return 'text-[var(--ds-error)] bg-[var(--ds-error)]/10'
  }
}

const statusIcon = (s: PayoutStatus) => {
  switch (s) {
    case 'completed': return <FormSuccessIcon size={12} />
    case 'pending': return <FormClockIcon size={12} />
    case 'processing': return <FormClockIcon size={12} />
    case 'failed': return <XCircleIcon size={12} />
    case 'rejected': return <FormBanIcon size={12} />
  }
}

export default function PayoutHistory() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [methodFilter, setMethodFilter] = useState('All')
  const [dateFilter, setDateFilter] = useState('All Time')
  const [detail, setDetail] = useState<Payout | null>(null)

  const filtered = mockPayouts.filter(p => {
    if (statusFilter !== 'All' && p.status !== statusFilter.toLowerCase()) return false
    if (methodFilter !== 'All' && methodLabel(p.method) !== methodFilter) return false
    if (dateFilter === 'Today' && now - p.ts > 86400000) return false
    if (dateFilter === 'Last 7 Days' && now - p.ts > 7 * 86400000) return false
    if (dateFilter === 'Last 30 Days' && now - p.ts > 30 * 86400000) return false
    const q = search.trim().toLowerCase()
    if (q) {
      return p.ref.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || methodLabel(p.method).toLowerCase().includes(q)
    }
    return true
  })

  const totalWithdrawn = mockPayouts.filter(p => p.status === 'completed').reduce((a, p) => a + p.amount, 0)
  const pendingAmount = mockPayouts.filter(p => p.status === 'pending' || p.status === 'processing').reduce((a, p) => a + p.amount, 0)
  const completedCount = mockPayouts.filter(p => p.status === 'completed').length
  const failedCount = mockPayouts.filter(p => p.status === 'failed' || p.status === 'rejected').length

  const clearFilters = () => { setSearch(''); setStatusFilter('All'); setMethodFilter('All'); setDateFilter('All Time') }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 md:p-3 md:p-4 lg:p-6 space-y-6">
          {/* Header */}
          <PageHero
            variant="coin"
            compact
            eyebrow="Creator Earnings"
            title="Payout History"
            subtitle="Track your creator withdrawal requests."
            actions={
              <>
                <button onClick={() => navigate('/earnings')} className="p-2 rounded-full border border-white/15 bg-white/5 text-white/80 hover:bg-white/10 transition" aria-label="Back to earnings">
                  <BackIcon size={18} />
                </button>
                <Button onClick={() => navigate('/earnings/withdraw')} className="text-xs px-3 py-1.5">
                  Withdraw Earnings
                </Button>
              </>
            }
          />

          <p className="text-xs text-[var(--ds-text-muted)]">All records are demonstration data. No real payouts were processed.</p>

          {/* Summary cards */}
          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)]">
              <p className="text-xs text-[var(--ds-text-muted)]">Total withdrawn</p>
              <p className="text-2xl font-bold tabular-nums text-[var(--ds-success)]">NPR {totalWithdrawn.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)]">
              <p className="text-xs text-[var(--ds-text-muted)]">Pending amount</p>
              <p className="text-2xl font-bold tabular-nums text-[var(--ds-warning)]">NPR {pendingAmount.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)]">
              <p className="text-xs text-[var(--ds-text-muted)]">Completed</p>
              <p className="text-2xl font-bold tabular-nums">{completedCount}</p>
            </div>
            <div className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)]">
              <p className="text-xs text-[var(--ds-text-muted)]">Failed / Rejected</p>
              <p className="text-2xl font-bold tabular-nums text-[var(--ds-error)]">{failedCount}</p>
            </div>
          </section>

          {/* Filters */}
          <section className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)] space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <FormSearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search by reference ID..."
                  className="w-full pl-9 pr-3 py-2 rounded-full bg-[var(--ds-surface)] border border-[var(--ds-border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                />
              </div>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-full px-3 py-2 text-xs">
                {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={methodFilter} onChange={e => setMethodFilter(e.target.value)} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-full px-3 py-2 text-xs">
                {methodOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={dateFilter} onChange={e => setDateFilter(e.target.value)} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-full px-3 py-2 text-xs">
                {dateOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <button onClick={clearFilters} className="text-xs text-[var(--ds-accent)] hover:underline whitespace-nowrap">Clear filters</button>
            </div>
          </section>

          {/* List */}
          {filtered.length === 0 ? (
            <EmptyState
              title={search || statusFilter !== 'All' || methodFilter !== 'All' ? 'No matching payouts' : 'No withdrawal history'}
              desc={search || statusFilter !== 'All' || methodFilter !== 'All' ? 'Try adjusting your filters.' : 'Your withdrawal requests will appear here.'}
              action={<Button onClick={() => navigate('/earnings/withdraw')}>Withdraw Earnings</Button>}
            />
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block bg-[var(--ds-surface)] rounded-lg md:rounded-2xl border border-[var(--ds-border)] overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ds-surface)] text-[var(--ds-text-muted)] text-xs">
                    <tr>
                      <th className="text-left px-4 py-3">Reference ID</th>
                      <th className="text-left px-4 py-3">Date</th>
                      <th className="text-left px-4 py-3">Method</th>
                      <th className="text-right px-4 py-3">Amount</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(p => (
                      <tr key={p.id} className="border-t border-[var(--ds-border)] hover:bg-[var(--ds-surface)] transition">
                        <td className="px-4 py-3 font-mono text-xs">{p.ref}</td>
                        <td className="px-4 py-3 text-xs text-[var(--ds-text-secondary)]">{p.date}</td>
                        <td className="px-4 py-3 text-xs">{methodLabel(p.method)}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">NPR {p.amount.toLocaleString()}</td>
                        <td className="px-4 py-3">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 w-fit ${statusColor(p.status)}`}>
                            {statusIcon(p.status)} {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => setDetail(p)} className="text-xs text-[var(--ds-accent)] hover:underline">View details</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="md:hidden space-y-2">
                {filtered.map(p => (
                  <div key={p.id} className="bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4 border border-[var(--ds-border)] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-[var(--ds-text-secondary)]">{p.ref}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full flex items-center gap-1 ${statusColor(p.status)}`}>
                        {statusIcon(p.status)} {p.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-[var(--ds-text-secondary)]">{methodLabel(p.method)}</span>
                      <span className="font-semibold tabular-nums">NPR {p.amount.toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-[var(--ds-text-muted)]">{p.date}</p>
                    <button onClick={() => setDetail(p)} className="text-xs text-[var(--ds-accent)] hover:underline">View details</button>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Detail dialog */}
      <Dialog open={!!detail} onClose={() => setDetail(null)} title="Withdrawal details">
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Reference ID</span><span className="font-mono text-xs">{detail.ref}</span></div>
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Request date</span><span>{detail.date}</span></div>
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Amount</span><span className="font-semibold tabular-nums">NPR {detail.amount.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Payout method</span><span>{methodLabel(detail.method)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Status</span><span className={`capitalize px-2 py-0.5 rounded-full text-xs ${statusColor(detail.status)}`}>{detail.status}</span></div>
              <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Destination</span><span className="font-mono text-xs">{detail.accountMasked}</span></div>
            </div>

            {detail.reason && (
              <div className="bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/30 rounded-xl p-3 text-xs text-[var(--ds-error)]">
                {detail.reason}
              </div>
            )}

            <div>
              <p className="text-xs text-[var(--ds-text-muted)] mb-2">Status timeline</p>
              <div className="space-y-2">
                {detail.timeline.map((t, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center ${t.done ? 'bg-[var(--ds-success)]/20 text-[var(--ds-success)]' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)]'}`}>
                      {t.done ? <FormSuccessIcon size={12} /> : <FormClockIcon size={12} />}
                    </div>
                    <div className="flex-1">
                      <p className={`text-sm ${t.done ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-muted)]'}`}>{t.label}</p>
                      {t.time && <p className="text-[10px] text-[var(--ds-text-muted)]">{t.time}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[10px] text-[var(--ds-text-muted)]">Demo record — no real payout was processed. Destination details are masked.</p>
            <div className="flex justify-end">
              <Button onClick={() => setDetail(null)}>Close</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  )
}
