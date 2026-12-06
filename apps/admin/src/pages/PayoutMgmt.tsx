import { useCallback, useEffect, useState } from 'react'
import { api } from '@avyra/shared'

interface Withdrawal {
  id: string
  amountMinor: number
  currency: string
  method: string
  status: string
  reviewReason: string | null
  createdAt: string
  reviewedAt: string | null
}

const STATUS_FILTERS = ['REQUESTED', 'APPROVED', 'REJECTED', 'ALL'] as const
type StatusFilter = (typeof STATUS_FILTERS)[number]

const statusStyles: Record<string, string> = {
  REQUESTED: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  APPROVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  REJECTED: 'bg-red-500/15 text-red-300 border-red-500/40',
}

function formatNpr(minor: number) {
  return `NPR ${(minor / 100).toLocaleString('en-NP', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

export default function PayoutMgmt() {
  const [filter, setFilter] = useState<StatusFilter>('REQUESTED')
  const [items, setItems] = useState<Withdrawal[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const query = filter === 'ALL' ? '' : `?status=${filter}`
      const res = await api.get<{ data?: { items?: Withdrawal[] } }>(`/admin/withdrawals${query}`)
      const raw = (res as any)?.data ?? res
      setItems(Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : [])
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load withdrawals')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    void load()
  }, [load])

  const approve = async (item: Withdrawal) => {
    setBusyId(item.id)
    setError(null)
    try {
      await api.post(`/admin/withdrawals/${item.id}/approve`, {})
      await load()
    } catch (err: any) {
      setError(err?.message ?? 'Approve failed')
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (item: Withdrawal) => {
    if (!rejectReason.trim()) {
      setError('A rejection reason is required.')
      return
    }
    setBusyId(item.id)
    setError(null)
    try {
      await api.post(`/admin/withdrawals/${item.id}/reject`, { reason: rejectReason.trim() })
      setRejectingId(null)
      setRejectReason('')
      await load()
    } catch (err: any) {
      setError(err?.message ?? 'Reject failed')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">
            Payout review
          </h1>
          <p className="mt-1 text-xs text-[var(--ds-text-muted)]">
            Approve or reject creator withdrawal requests from the finance queue.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="text-xs px-3 py-1.5 rounded-full border border-[var(--ds-border)] text-[var(--ds-text-muted)] hover:text-white"
        >
          Refresh
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilter(status)}
            className={
              filter === status
                ? 'text-xs px-3 py-1.5 rounded-full bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] font-semibold'
                : 'text-xs px-3 py-1.5 rounded-full border border-[var(--ds-border)] text-[var(--ds-text-muted)] hover:text-white'
            }
          >
            {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[var(--ds-text-muted)]">Loading withdrawals…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-[var(--ds-text-muted)]">No withdrawals in this queue.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl bg-[var(--ds-glass)] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{formatNpr(item.amountMinor)}</p>
                  <p className="text-xs text-[var(--ds-text-muted)]">
                    {item.method} · requested {formatDate(item.createdAt)}
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] text-[var(--ds-text-muted)]">{item.id}</p>
                </div>
                <span className={`text-xs border px-2 py-0.5 rounded-full ${statusStyles[item.status] ?? 'border-[var(--ds-border)] text-[var(--ds-text-muted)]'}`}>
                  {item.status}
                </span>
                {item.status === 'REQUESTED' && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void approve(item)}
                      className="text-xs px-3 py-1 rounded-full bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => {
                        setRejectingId(rejectingId === item.id ? null : item.id)
                        setRejectReason('')
                        setError(null)
                      }}
                      className="text-xs px-3 py-1 rounded-full bg-[var(--ds-error)] text-[var(--ds-text-inverse)] disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
                {item.status === 'REJECTED' && item.reviewReason && (
                  <p className="w-full text-xs text-[var(--ds-text-muted)]">Reason: {item.reviewReason}</p>
                )}
              </div>

              {rejectingId === item.id && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--ds-border)] pt-3">
                  <input
                    autoFocus
                    value={rejectReason}
                    onChange={(event) => setRejectReason(event.target.value)}
                    placeholder="Rejection reason (required)"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--ds-border)] bg-black/30 px-3 py-1.5 text-xs text-white focus:border-[var(--ds-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void reject(item)}
                    className="text-xs px-3 py-1.5 rounded-full bg-[var(--ds-error)] text-[var(--ds-text-inverse)] disabled:opacity-50"
                  >
                    Confirm reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectingId(null)
                      setRejectReason('')
                    }}
                    className="text-xs px-3 py-1.5 rounded-full border border-[var(--ds-border)] text-[var(--ds-text-muted)]"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
