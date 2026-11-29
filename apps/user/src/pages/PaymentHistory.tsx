import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi, type WalletTransaction } from '../services/wallet'
import { BackIcon, FormCreditCardIcon, RefreshIcon, LoadingIcon, FormShieldCheckIcon } from '../components/icons'
import { Card, Button } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { StatusBadge } from '../components/wallet/StatusBadge'

type TxStatus = 'all' | 'completed' | 'pending' | 'failed' | 'cancelled' | 'refunded'

const STATUS_LABELS: Record<TxStatus, string> = {
  all: 'All Statuses',
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

export default function PaymentHistory() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()

  const [statusFilter, setStatusFilter] = useState<TxStatus>('all')
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [moreLoading, setMoreLoading] = useState(false)
  const [refetchKey, setRefetchKey] = useState(0)

  const initialLoad = useRef(true)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      openAuthModal('login', { message: 'Please log in to view payment history.' }, '/wallet/payment-history')
    }
  }, [isAuthenticated, isLoading, openAuthModal])

  const load = useCallback(async (append = false) => {
    if (append) setMoreLoading(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await walletApi.getTransactions(nextCursor ?? undefined, 20, 'purchase')
      if (append) setTransactions((prev) => [...prev, ...data.items])
      else setTransactions(data.items)
      setHasMore(data.pagination.hasMore && !!data.pagination.nextCursor)
      setNextCursor(data.pagination.nextCursor ?? null)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setError(err?.message ?? 'Failed to load payment history')
    } finally {
      setLoading(false)
      setMoreLoading(false)
    }
  }, [nextCursor])

  const loadMore = useCallback(() => {
    if (hasMore && nextCursor && !moreLoading && !loading) load(true)
  }, [hasMore, nextCursor, moreLoading, loading, load])

  useEffect(() => {
    if (isAuthenticated) {
      setTransactions([])
      setNextCursor(null)
      setHasMore(false)
      setRefetchKey((k) => k + 1)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || initialLoad.current) {
      initialLoad.current = false
      return
    }
    load()
  }, [refetchKey, isAuthenticated, load])

  useEffect(() => {
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = document.documentElement
      if (scrollTop + clientHeight >= scrollHeight - 200) loadMore()
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [loadMore])

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return transactions
    return transactions.filter((t) => t.status.toLowerCase() === statusFilter)
  }, [transactions, statusFilter])

  const totalPaid = useMemo(() => transactions.reduce((a, t) => a + (t.grossNpr ?? 0), 0), [transactions])
  const totalCoins = useMemo(() => transactions.reduce((a, t) => a + t.coins, 0), [transactions])

  if (!isAuthenticated && !isLoading) return null
  if (loading && transactions.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--ds-bg)]">
        <div className="animate-spin text-[var(--ds-accent)]" style={{ width: 40, height: 40, border: '3px solid var(--ds-border)', borderTopColor: 'var(--ds-accent)', borderRadius: '50%' }} />
      </div>
    )
  }

  if (error && transactions.length === 0) {
    return (
      <div className="min-h-dvh bg-[var(--ds-bg)] p-4">
        <div className="max-w-md mx-auto">
          <Card className="p-3 md:p-4 lg:p-6 text-center space-y-3">
            <p className="tn-body text-[var(--ds-error)]">{error}</p>
            <Button variant="secondary" onClick={() => setRefetchKey((k) => k + 1)}>
              <RefreshIcon size={14} /> Retry
            </Button>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]">
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/wallet')} className="text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)]">
            <BackIcon size={13} /> Wallet
            <span className="text-[var(--ds-text-muted)]">/</span>
            <span className="text-[var(--ds-text-secondary)]">Payment History</span>
          </Button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Payment History"
          subtitle="Coin purchase payments verified and recorded in your TikNP wallet."
        />

        {error && (
          <div className="rounded-[var(--ds-radius-lg)] p-3 bg-[var(--ds-error)/10] border border-[var(--ds-error)/20] text-[var(--ds-error)] tn-body-sm" role="alert">
            {error}
          </div>
        )}

        <Card className="p-3 md:p-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
              <div className="flex items-center gap-2 tn-body-sm text-[var(--ds-text-muted)] mb-1">
                <FormShieldCheckIcon size={14} className="text-[var(--ds-success)]" /> Purchases loaded
              </div>
              <div className="text-lg md:text-xl lg:text-2xl font-semibold font-bold text-[var(--ds-text-primary)] tn-nums">{transactions.length}</div>
            </div>
            <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
              <div className="tn-body-sm text-[var(--ds-text-muted)] mb-1">Total paid (loaded)</div>
              <div className="text-lg md:text-xl lg:text-2xl font-semibold font-bold text-[var(--ds-accent)] tn-nums">NPR {totalPaid.toLocaleString()}</div>
            </div>
            <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)] md:col-span-1">
              <div className="tn-body-sm text-[var(--ds-text-muted)] mb-1">Coins received (loaded)</div>
              <div className="text-lg md:text-xl lg:text-2xl font-semibold font-bold text-[var(--ds-success)] tn-nums">+{totalCoins.toLocaleString()}</div>
            </div>
          </div>
          <p className="tn-body-sm text-[var(--ds-text-muted)] mt-3">Totals reflect purchase records currently loaded. Use status filters to inspect results.</p>
        </Card>

        <Card className="p-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {Object.entries(STATUS_LABELS).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setStatusFilter(key as TxStatus)}
                className={`whitespace-nowrap px-3 py-1.5 rounded-[var(--ds-radius-pill)] tn-body-sm font-medium transition ${
                  statusFilter === key
                    ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]'
                    : 'bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </Card>

        <section>
          {filtered.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="w-14 h-14 rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent)/10] border border-[var(--ds-accent)/20] flex items-center justify-center mx-auto mb-4 text-[var(--ds-accent)]">
                <FormCreditCardIcon size={22} />
              </div>
              <h3 className="text-lg md:text-xl lg:text-2xl font-semibold">No purchases found</h3>
              <p className="tn-body text-[var(--ds-text-muted)] mt-2 max-w-sm mx-auto">Your coin purchase payment records will appear here after a verified purchase.</p>
              <Button onClick={() => navigate('/wallet/recharge')} className="mt-6">Buy Coins</Button>
            </Card>
          ) : (
            <div className="space-y-2">
              {filtered.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => navigate(`/wallet/tx/${tx.id}`)}
                  className="w-full text-left flex items-center gap-3 p-3 sm:p-4 rounded-[var(--ds-radius-lg)] border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-elevated)]"
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 bg-[var(--ds-success)/10] text-[var(--ds-success)]">
                    <FormCreditCardIcon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="tn-body font-semibold text-[var(--ds-text-primary)] truncate">Coin purchase{tx.providerReference ? ` · ${tx.providerReference}` : ''}</h4>
                      <StatusBadge status={tx.status} className="flex-shrink-0" />
                    </div>
                    <p className="tn-body-sm text-[var(--ds-text-muted)] truncate">{tx.description}</p>
                    <p className="tn-body-sm text-[var(--ds-text-muted)] truncate">{new Date(tx.createdAt).toLocaleString()} · {tx.id}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="tn-body font-bold tn-nums text-[var(--ds-success)]">+{tx.coins.toLocaleString()} coins</p>
                    {tx.grossNpr != null && <p className="tn-body-sm text-[var(--ds-text-muted)]">NPR {Number(tx.grossNpr).toLocaleString()}</p>}
                  </div>
                </button>
              ))}
              {hasMore && moreLoading && <div className="flex items-center justify-center py-4"><LoadingIcon size={16} className="text-[var(--ds-accent)] animate-spin" /></div>}
            </div>
          )}
        </section>

        <p className="tn-body-sm text-[var(--ds-text-muted)]/80 leading-relaxed max-w-2xl mt-6">Payment history shows coin purchase records only. For gifts, earnings, refunds, and other wallet activity, see Transaction History. Credits depend on server-side payment verification.</p>
      </main>
    </div>
  )
}