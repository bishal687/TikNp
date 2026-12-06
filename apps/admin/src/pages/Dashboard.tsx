import { useCallback, useEffect, useState } from 'react'
import { api } from '@avyra/shared'

interface Overview {
  users: { total: number; active: number }
  posts: { total: number; published: number }
  live: { total: number; active: number }
  withdrawals: { pending: number; approved: number }
  generatedAt: string
}

const cards: { key: keyof Omit<Overview, 'generatedAt'>; label: string; primary: string; secondary: string }[] = [
  { key: 'users', label: 'Users', primary: 'total', secondary: 'active' },
  { key: 'posts', label: 'Posts', primary: 'total', secondary: 'published' },
  { key: 'live', label: 'LIVE sessions', primary: 'total', secondary: 'active' },
  { key: 'withdrawals', label: 'Withdrawals', primary: 'pending', secondary: 'approved' },
]

export default function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<{ data?: Overview }>('/admin/overview')
      const data = (res as any)?.data ?? res
      setOverview(data ?? null)
    } catch (err: any) {
      setError(err?.message ?? 'Failed to load overview')
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="p-4 md:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-[var(--ds-text-muted)]">
            Live platform counts served by the backend.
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

      {error && (
        <div className="mb-3 rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[var(--ds-text-muted)]">Loading overview…</p>
      ) : !overview ? (
        <p className="text-sm text-[var(--ds-text-muted)]">No overview data available.</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
              const bucket = overview[card.key] as unknown as Record<string, number>
              return (
                <div key={card.key} className="rounded-2xl bg-[var(--ds-glass)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ds-text-muted)]">
                    {card.label}
                  </p>
                  <p className="mt-2 font-mono text-3xl font-bold text-white">
                    {bucket[card.primary]?.toLocaleString() ?? '—'}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ds-text-muted)]">
                    {bucket[card.secondary]?.toLocaleString() ?? '—'} {card.secondary}
                  </p>
                </div>
              )
            })}
          </div>
          <p className="mt-4 text-[11px] text-[var(--ds-text-muted)]">
            Updated {new Date(overview.generatedAt).toLocaleString()}
          </p>
        </>
      )}
    </div>
  )
}
