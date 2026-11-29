import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useToast } from '../components/wallet/ToastProvider'
import { walletApi, type WalletTransaction } from '../services/wallet'
import {
  BackIcon, ArrowDownLeftIcon, ArrowUpRightIcon, FormSearchIcon, RefreshIcon,
  LoadingIcon, HistoryIcon, FormCreditCardIcon, GiftIcon, TrendingIcon, RotateCcwIcon,
  FormCloseIcon, FormFilterIcon,
} from '../components/icons'
import { Button } from '../components/ui'
import { PageHero } from '../components/PageArt'

type TxType = 'all' | 'purchase' | 'gift_sent' | 'gift_received' | 'earnings' | 'refund'
type TxStatus = 'all' | 'completed' | 'pending' | 'failed' | 'cancelled' | 'refunded'
type DateRange = 'all' | 'today' | '7d' | '30d'

const TYPE_LABELS: Record<TxType, string> = {
  all: 'All Transactions',
  purchase: 'Coin Purchases',
  gift_sent: 'Gifts Sent',
  gift_received: 'Gifts Received',
  earnings: 'Creator Earnings',
  refund: 'Refunds',
}

const STATUS_LABELS: Record<TxStatus, string> = {
  all: 'All Statuses',
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

const DATE_LABELS: Record<DateRange, string> = {
  all: 'All Time',
  today: 'Today',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
}

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]'

function statusTone(status: string): 'success' | 'warning' | 'error' | 'default' {
  const s = status.toLowerCase()
  if (['completed', 'success', 'credited', 'refunded'].includes(s)) return 'success'
  if (['pending', 'processing', 'initiated', 'verifying'].includes(s)) return 'warning'
  if (['failed', 'cancelled', 'canceled', 'rejected', 'expired'].includes(s)) return 'error'
  return 'default'
}

function StatusChip({ status }: { status: string }) {
  const tone = statusTone(status)
  const styles = {
    success: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_22%,transparent)]',
    warning: 'bg-[var(--ds-warning-muted)] text-[var(--ds-warning)] border-[color-mix(in_srgb,var(--ds-warning)_24%,transparent)]',
    error: 'bg-[var(--ds-error-muted)] text-[var(--ds-error)] border-[color-mix(in_srgb,var(--ds-error)_22%,transparent)]',
    default: 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]',
  }[tone]
  const label = status.charAt(0).toUpperCase() + status.slice(1)
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 tn-caption font-semibold border shadow-[var(--ds-elevation-1)]', styles)}>
      <span className={clsx('h-1.5 w-1.5 rounded-full', tone === 'success' ? 'bg-[var(--ds-success)]' : tone === 'warning' ? 'bg-[var(--ds-warning)]' : tone === 'error' ? 'bg-[var(--ds-error)]' : 'bg-[var(--ds-text-muted)]')} aria-hidden="true" />
      {label}
    </span>
  )
}

function typeMeta(type: string, direction: 'credit' | 'debit') {
  switch (type) {
    case 'purchase':
      return { icon: <FormCreditCardIcon size={17} aria-hidden="true" />, label: 'Coin purchase', shell: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)]' }
    case 'gift_sent':
      return { icon: <GiftIcon size={17} aria-hidden="true" />, label: 'Gift sent', shell: 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_20%,transparent)]' }
    case 'gift_received':
      return { icon: <GiftIcon size={17} aria-hidden="true" />, label: 'Gift received', shell: 'bg-[var(--ds-warning-muted)] text-[var(--ds-warning)] border-[color-mix(in_srgb,var(--ds-warning)_20%,transparent)]' }
    case 'earnings':
      return { icon: <TrendingIcon size={17} aria-hidden="true" />, label: 'Earnings', shell: 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_20%,transparent)]' }
    case 'refund':
      return { icon: <RotateCcwIcon size={17} aria-hidden="true" />, label: 'Refund', shell: 'bg-[var(--ds-info-muted)] text-[var(--ds-info)] border-[color-mix(in_srgb,var(--ds-info)_20%,transparent)]' }
    default:
      return direction === 'credit'
        ? { icon: <ArrowDownLeftIcon size={17} aria-hidden="true" />, label: type.replace(/_/g, ' '), shell: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)]' }
        : { icon: <ArrowUpRightIcon size={17} aria-hidden="true" />, label: type.replace(/_/g, ' '), shell: 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]' }
  }
}

function formatDate(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function TxSkeleton() {
  return (
    <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 md:p-4', panel3d)} aria-hidden="true">
      <div className="flex items-center gap-3 sm:gap-2 md:gap-3">
        <div className="h-11 w-11 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface-elevated)] animate-pulse" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-4 w-40 max-w-full rounded-full bg-[var(--ds-surface-elevated)] animate-pulse" />
          <div className="h-3 w-56 max-w-full rounded-full bg-[var(--ds-surface-elevated)] animate-pulse" />
        </div>
        <div className="space-y-2 text-right">
          <div className="h-4 w-20 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse ml-auto" />
          <div className="h-3 w-16 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse ml-auto" />
        </div>
      </div>
    </div>
  )
}

export default function TransactionHistory() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { toast } = useToast()

  const [typeFilter, setTypeFilter] = useState<TxType>('all')
  const [statusFilter, setStatusFilter] = useState<TxStatus>('all')
  const [dateFilter, setDateFilter] = useState<DateRange>('all')
  const [search, setSearch] = useState('')
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [moreLoading, setMoreLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [refetchKey, setRefetchKey] = useState(0)

  const initialLoad = useRef(true)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      openAuthModal('login', { message: 'Please log in to view transactions.' }, '/wallet/transactions')
    }
  }, [isAuthenticated, isLoading, openAuthModal])

  const load = useCallback(async (append = false) => {
    if (append) setMoreLoading(true)
    else setLoading(true)
    setError(null)
    try {
      const data = await walletApi.getTransactions(nextCursor ?? undefined, 20, typeFilter === 'all' ? undefined : typeFilter)
      if (append) setTransactions((prev) => [...prev, ...data.items])
      else setTransactions(data.items)
      setHasMore(data.pagination.hasMore && !!data.pagination.nextCursor)
      setNextCursor(data.pagination.nextCursor ?? null)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setError(err?.message ?? 'Failed to load transactions')
      toast('Failed to load transactions', { variant: 'error' })
    } finally {
      setLoading(false)
      setMoreLoading(false)
    }
  }, [nextCursor, typeFilter, toast])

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
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refetchKey, isAuthenticated])

  const inRange = (date: string, range: DateRange) => {
    if (range === 'all') return true
    const d = new Date(date).getTime()
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000
    if (range === 'today') return now - d < day
    if (range === '7d') return now - d < 7 * day
    if (range === '30d') return now - d < 30 * day
    return true
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false
      if (statusFilter !== 'all' && t.status.toLowerCase() !== statusFilter) return false
      if (!inRange(t.createdAt, dateFilter)) return false
      if (q) {
        return (
          t.id.toLowerCase().includes(q) ||
          t.type.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.providerReference ?? '').toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [transactions, typeFilter, statusFilter, dateFilter, search])

  const summary = useMemo(() => {
    const credits = transactions.filter((t) => t.direction === 'credit').reduce((a, t) => a + Math.abs(t.coins), 0)
    const debits = transactions.filter((t) => t.direction === 'debit').reduce((a, t) => a + Math.abs(t.coins), 0)
    const pending = transactions.filter((t) => ['pending', 'processing', 'initiated', 'verifying'].includes(t.status.toLowerCase())).length
    return { credits, debits, pending, count: transactions.length }
  }, [transactions])

  const handleScroll = useCallback(() => {
    const { scrollTop, scrollHeight, clientHeight } = document.documentElement
    if (scrollTop + clientHeight >= scrollHeight - 200) loadMore()
  }, [loadMore])

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  const hasActiveFilters = typeFilter !== 'all' || statusFilter !== 'all' || dateFilter !== 'all' || search.trim().length > 0
  const clearFilters = () => { setTypeFilter('all'); setStatusFilter('all'); setDateFilter('all'); setSearch('') }

  if (!isAuthenticated && !isLoading) return null

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[min(72rem,120vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_12%,transparent),transparent_68%)] blur-2xl" />
      </div>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-5">
          <button onClick={() => navigate('/wallet')} className="inline-flex items-center gap-2 tn-body-sm text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] rounded-[var(--ds-radius-md)] px-1 -ml-1">
            <BackIcon size={15} aria-hidden="true" /> Back to Wallet
          </button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Transaction History"
          subtitle="Review your real TikNP wallet activity, coin movements, and purchase records."
          actions={
            <Button variant="secondary" onClick={() => { setTransactions([]); setNextCursor(null); setHasMore(false); setRefetchKey(k => k + 1) }} disabled={loading || moreLoading}>
              <RefreshIcon size={14} className={(loading || moreLoading) ? 'animate-spin' : ''} aria-hidden="true" /> Refresh
            </Button>
          }
        />

        {error && (
          <div className={clsx('mt-5 flex items-center justify-between gap-3 rounded-[var(--ds-radius-xl)] p-4 tn-body-sm', panel3d, 'border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))]')} role="alert">
            <p className="text-[var(--ds-text-secondary)]"><span className="font-medium text-[var(--ds-error)]">Could not load transactions.</span> {error}</p>
            <Button variant="secondary" onClick={() => setRefetchKey(k => k + 1)} className="shrink-0">Retry</Button>
          </div>
        )}

        <section className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Transaction summary">
          {[
            { label: 'Loaded records', value: summary.count.toLocaleString(), icon: <HistoryIcon size={16} aria-hidden="true" />, tone: 'text-[var(--ds-text-primary)]', iconTone: 'text-[var(--ds-accent)] bg-[var(--ds-accent-muted)] border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)]' },
            { label: 'Credits (loaded)', value: `+${summary.credits.toLocaleString()}`, icon: <ArrowDownLeftIcon size={16} aria-hidden="true" />, tone: 'text-[var(--ds-success)]', iconTone: 'text-[var(--ds-success)] bg-[var(--ds-success-muted)] border-[color-mix(in_srgb,var(--ds-success)_16%,transparent)]' },
            { label: 'Debits (loaded)', value: `-${summary.debits.toLocaleString()}`, icon: <ArrowUpRightIcon size={16} aria-hidden="true" />, tone: 'text-[var(--ds-text-primary)]', iconTone: 'text-[var(--ds-text-secondary)] bg-[var(--ds-surface-elevated)] border-[var(--ds-border)]' },
            { label: 'Pending (loaded)', value: summary.pending.toLocaleString(), icon: <LoadingIcon size={16} aria-hidden="true" />, tone: 'text-[var(--ds-warning)]', iconTone: 'text-[var(--ds-warning)] bg-[var(--ds-warning-muted)] border-[color-mix(in_srgb,var(--ds-warning)_16%,transparent)]' },
          ].map(card => (
            <div key={card.label} className={clsx('rounded-[var(--ds-radius-xl)] p-4', panel3d)}>
              <div className="flex items-center gap-2 mb-2">
                <span className={clsx('flex h-8 w-8 items-center justify-center rounded-[var(--ds-radius-md)] border shadow-[var(--ds-elevation-1)]', card.iconTone)}>{card.icon}</span>
                <span className="tn-caption text-[var(--ds-text-muted)]">{card.label}</span>
              </div>
              <div className={clsx('tn-h3 font-bold tn-nums', card.tone)}>{card.value}</div>
            </div>
          ))}
        </section>
        <p className="mt-2 tn-caption text-[var(--ds-text-muted)]">Summary reflects transactions currently loaded from the wallet ledger.</p>

        <section className={clsx('mt-5 rounded-[var(--ds-radius-2xl)] p-3 md:p-4 space-y-4', panel3d)} aria-label="Filters">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1 min-w-0">
              <FormSearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by ID, reference, type, or description..."
                aria-label="Search transactions"
                className="w-full rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-input)] pl-10 pr-10 py-3 tn-body-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] shadow-[inset_0_1px_0_var(--ds-highlight-subtle)] transition-all duration-[var(--ds-motion-base)] focus:outline-none focus:border-[var(--ds-border-accent)] focus:ring-2 focus:ring-[var(--ds-ring)]"
              />
              {search && (
                <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-[var(--ds-radius-sm)] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface-elevated)]">
                  <FormCloseIcon size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <div className="flex gap-2 flex-wrap">
              <label className="sr-only" htmlFor="tx-date-filter">Date range</label>
              <select id="tx-date-filter" value={dateFilter} onChange={(e) => setDateFilter(e.target.value as DateRange)} className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] px-3 py-2.5 tn-body-sm text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-ring)]">
                {Object.entries(DATE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              <label className="sr-only" htmlFor="tx-status-filter">Status</label>
              <select id="tx-status-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as TxStatus)} className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] px-3 py-2.5 tn-body-sm text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-1)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-ring)]">
                {Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
              {hasActiveFilters && (
                <Button variant="ghost" onClick={clearFilters} className="tn-body-sm">
                  <FormCloseIcon size={14} aria-hidden="true" /> Clear
                </Button>
              )}
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Transaction type filters">
            {Object.entries(TYPE_LABELS).map(([key, label]) => {
              const active = typeFilter === key
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTypeFilter(key as TxType)}
                  className={clsx(
                    'whitespace-nowrap rounded-full px-4 py-2 tn-body-sm font-semibold transition-all duration-[var(--ds-motion-base)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                    active
                      ? 'bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)] shadow-[var(--ds-btn-depth-rest),var(--ds-highlight-medium)] -translate-y-[1px]'
                      : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-hover)]',
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </section>

        <section className="mt-5" aria-label="Transaction list">
          {loading && transactions.length === 0 ? (
            <div className="space-y-3" role="status" aria-live="polite" aria-label="Loading transactions">
              <TxSkeleton /><TxSkeleton /><TxSkeleton /><TxSkeleton />
            </div>
          ) : filtered.length === 0 ? (
            <div className={clsx('rounded-[var(--ds-radius-2xl)] px-6 py-12 sm:py-14 text-center', panel3d)}>
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]">
                {hasActiveFilters ? <FormFilterIcon size={28} aria-hidden="true" /> : <HistoryIcon size={28} aria-hidden="true" />}
              </div>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold">{hasActiveFilters ? 'No matching transactions' : 'No transactions yet'}</h2>
              <p className="tn-body text-[var(--ds-text-muted)] mt-2 max-w-md mx-auto">
                {hasActiveFilters ? 'No transactions match your current search or filters.' : 'Your wallet activity will appear here once you make purchases, send gifts, or receive earnings.'}
              </p>
              {hasActiveFilters ? (
                <Button variant="secondary" onClick={clearFilters} className="mt-5">Clear filters</Button>
              ) : (
                <Button variant="primary" onClick={() => navigate('/wallet/recharge')} className="mt-5">Buy coins</Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((tx) => {
                const meta = typeMeta(tx.type, tx.direction)
                const isCredit = tx.direction === 'credit'
                const status = tx.status.toLowerCase()
                const isPending = ['pending', 'processing', 'initiated', 'verifying'].includes(status)
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => navigate(`/wallet/tx/${tx.id}`)}
                    className={clsx(
                      'w-full text-left rounded-[var(--ds-radius-2xl)] p-3 md:p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                      panel3d, panelHover,
                      isPending && 'border-[color-mix(in_srgb,var(--ds-warning)_24%,var(--ds-border))]',
                    )}
                    aria-label={`${meta.label}, ${isCredit ? 'credit' : 'debit'} ${Math.abs(tx.coins).toLocaleString()} coins, ${tx.status}, ${formatDate(tx.createdAt)}`}
                  >
                    <div className="flex items-start gap-3 sm:gap-2 md:gap-3">
                      <div className={clsx('flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]', meta.shell)}>
                        {meta.icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="tn-body font-semibold text-[var(--ds-text-primary)] capitalize truncate">{meta.label}</h3>
                          <StatusChip status={tx.status} />
                        </div>
                        <p className="tn-body-sm text-[var(--ds-text-muted)] mt-1 truncate">{tx.description || tx.type.replace(/_/g, ' ')}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 tn-caption text-[var(--ds-text-muted)]">
                          <span>{formatDate(tx.createdAt)}</span>
                          <span className="font-mono truncate max-w-[180px] sm:max-w-[260px]" title={tx.id}>ID: {tx.id}</span>
                          {tx.providerReference && <span className="font-mono truncate max-w-[160px]" title={tx.providerReference}>Ref: {tx.providerReference}</span>}
                        </div>
                      </div>
                      <div className="shrink-0 text-right pl-2">
                        <p className={clsx('tn-body font-bold tn-nums', isCredit ? 'text-[var(--ds-success)]' : 'text-[var(--ds-text-primary)]')}>
                          <span aria-hidden="true">{isCredit ? '+' : '-'}</span>{Math.abs(tx.coins).toLocaleString()} <span className="tn-caption font-medium text-[var(--ds-text-muted)]">coins</span>
                        </p>
                        <p className="tn-caption text-[var(--ds-text-muted)] mt-1 capitalize">{isCredit ? 'Credit' : 'Debit'}</p>
                        {tx.grossNpr != null && <p className="tn-caption text-[var(--ds-text-muted)] mt-0.5">NPR {Number(tx.grossNpr).toLocaleString()}</p>}
                      </div>
                    </div>
                  </button>
                )
              })}
              {hasMore && moreLoading && (
                <div className="flex items-center justify-center py-5 gap-2 text-[var(--ds-text-muted)] tn-body-sm" role="status" aria-live="polite">
                  <LoadingIcon size={16} className="animate-spin text-[var(--ds-accent)]" aria-hidden="true" /> Loading more transactions...
                </div>
              )}
            </div>
          )}
        </section>

        <p className="tn-caption text-[var(--ds-text-muted)] leading-relaxed max-w-3xl mt-6">
          Transactions are immutable ledger records. Amounts, statuses, and references are shown as returned by the wallet API. Coin purchases may include platform fees as recorded by the backend; creator gift revenue sharing is separate.
        </p>
      </main>
    </div>
  )
}
