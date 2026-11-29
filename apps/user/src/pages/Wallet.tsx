import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi, type CoinPackage, type WalletTransaction, type WalletBalance } from '../services/wallet'
import { api } from '../services/api'
import clsx from 'clsx'
import {
  WalletIcon, RefreshIcon, CoinsIcon, FormPlusIcon, HistoryIcon,
  TrendingIcon, LiveArrowRightIcon, FormShieldCheckIcon,
  FormEyeIcon, FormEyeOffIcon, GiftIcon, ReceiptIcon, SparklesIcon,
} from '../components/icons'
import { Button } from '../components/ui'

const balanceOrb = new URL('../assets/wallet/balance-orb.webp', import.meta.url).href
const coinSculpture = new URL('../assets/wallet/coin-sculpture.webp', import.meta.url).href
const iridescentCard = new URL('../assets/wallet/iridescent-card.webp', import.meta.url).href
const secureNetwork = new URL('../assets/wallet/secure-network.webp', import.meta.url).href

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]'

type TxSummary = { totalPurchased: number; totalSpent: number; earnings: number }
type ActivityFilter = 'all' | 'credit' | 'debit'

type PackageView = CoinPackage & {
  bonusPercent: number
  featured: boolean
}

const activityFilters: { id: ActivityFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'credit', label: 'Coins in' },
  { id: 'debit', label: 'Coins out' },
]

type CreatorEarningsSummary = {
  totalGiftCoinsReceived?: number
  allocatedEarningsCoins?: number
  availableForWithdrawalCoins?: number
  pendingAllocationCount?: number
  revenuePolicyStatus?: string
  note?: string
}

function summarizeTransactions(txs: WalletTransaction[] | undefined): TxSummary {
  const data = txs ?? []
  const totalPurchased = data.filter((t) => t.direction === 'credit' && t.type === 'purchase').reduce((a, t) => a + t.coins, 0)
  const totalSpent = data.filter((t) => t.direction === 'debit').reduce((a, t) => a + Math.abs(t.coins), 0)
  const earnings = data.filter((t) => t.direction === 'credit' && (t.type === 'earnings' || t.type === 'gift_received')).reduce((a, t) => a + t.coins, 0)
  return { totalPurchased, totalSpent, earnings }
}

function formatTxDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function statusTone(status: string | undefined): 'success' | 'warning' | 'error' | 'default' {
  const s = (status ?? '').toLowerCase()
  if (['completed', 'success', 'credited', 'active'].includes(s)) return 'success'
  if (['pending', 'processing', 'initiated', 'verifying'].includes(s)) return 'warning'
  if (['failed', 'cancelled', 'canceled', 'rejected', 'expired'].includes(s)) return 'error'
  return 'default'
}

function StatusChip({ label, tone }: { label: string; tone: 'success' | 'warning' | 'error' | 'default' }) {
  const styles = {
    success: 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_22%,transparent)]',
    warning: 'bg-[var(--ds-warning-muted)] text-[var(--ds-warning)] border-[color-mix(in_srgb,var(--ds-warning)_24%,transparent)]',
    error: 'bg-[var(--ds-error-muted)] text-[var(--ds-error)] border-[color-mix(in_srgb,var(--ds-error)_22%,transparent)]',
    default: 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]',
  }[tone]
  return <span className={clsx('inline-flex items-center rounded-full px-2.5 py-1 tn-caption font-semibold border shadow-[var(--ds-elevation-1)]', styles)}>{label}</span>
}

function WalletSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--ds-bg)] text-[var(--ds-text-primary)]" aria-busy="true">
      <span className="sr-only">Loading wallet</span>
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 md:pb-10 lg:px-8" aria-hidden="true">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-[var(--ds-radius-xl)] bg-[var(--ds-surface-elevated)] animate-pulse" />
            <div className="space-y-2">
              <div className="h-6 w-28 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse" />
              <div className="h-4 w-48 max-w-[55vw] rounded-full bg-[var(--ds-surface-elevated)] animate-pulse" />
            </div>
          </div>
          <div className="h-10 w-10 rounded-[var(--ds-radius-xl)] bg-[var(--ds-surface-elevated)] animate-pulse" />
        </div>
        <div className="mt-5 overflow-hidden rounded-[var(--ds-radius-2xl)] border border-white/10 bg-[#0e0a1a]">
          <div className="p-5 sm:p-7 lg:p-8">
            <div className="h-4 w-36 rounded-full bg-white/10 animate-pulse" />
            <div className="mt-4 h-14 w-56 max-w-[75vw] rounded-2xl bg-white/10 animate-pulse" />
            <div className="mt-7 flex gap-3">
              <div className="h-12 flex-1 rounded-[var(--ds-radius-xl)] bg-white/10 animate-pulse" />
              <div className="h-12 flex-1 rounded-[var(--ds-radius-xl)] bg-white/10 animate-pulse" />
            </div>
          </div>
          <div className="grid grid-cols-3 border-t border-white/10">
            {[0, 1, 2].map(i => <div key={i} className="h-20 border-r border-white/10 px-2 py-3 last:border-r-0 sm:p-4"><div className="h-3 w-12 rounded-full bg-white/10 animate-pulse sm:w-14" /><div className="mt-3 h-5 w-16 max-w-full rounded-full bg-white/10 animate-pulse sm:w-20" /></div>)}
          </div>
        </div>
        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-6">
            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-6', panel3d)}>
              <div className="h-5 w-32 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse mb-5" />
              <div className="mb-5 h-36 rounded-[var(--ds-radius-xl)] bg-[#0e0a1a] animate-pulse" />
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                {[0, 1, 2, 3].map(i => <div key={i} className="h-56 rounded-[var(--ds-radius-xl)] bg-[var(--ds-surface-elevated)] animate-pulse" />)}
              </div>
            </div>
            <div className={clsx('rounded-[var(--ds-radius-2xl)] h-72 p-5 sm:p-6', panel3d)}>
              <div className="h-5 w-36 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse mb-4" />
              <div className="flex gap-2">
                {[0, 1, 2].map(i => <div key={i} className="h-9 w-24 rounded-full bg-[var(--ds-surface-elevated)] animate-pulse" />)}
              </div>
              {[0, 1, 2].map(i => <div key={i} className="mt-3 h-16 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface-elevated)] animate-pulse" />)}
            </div>
          </div>
          <div className="space-y-6">
            {[0, 1].map(i => <div key={i} className={clsx('rounded-[var(--ds-radius-2xl)] h-64', panel3d)} />)}
          </div>
        </div>
      </div>
    </div>
  )
}

function TransactionRow({ tx }: { tx: WalletTransaction }) {
  const isCredit = tx.direction === 'credit'
  const typeLabel = tx.type.replace(/_/g, ' ')
  const Icon = tx.type.includes('gift')
    ? GiftIcon
    : tx.type === 'purchase'
      ? CoinsIcon
      : tx.type === 'earnings'
        ? TrendingIcon
        : ReceiptIcon
  const tone = statusTone(tx.status)
  const statusStyles = tone === 'success'
    ? 'bg-[var(--ds-success-muted)] text-[var(--ds-success)]'
    : tone === 'warning'
      ? 'bg-[var(--ds-warning-muted)] text-[var(--ds-warning)]'
      : tone === 'error'
        ? 'bg-[var(--ds-error-muted)] text-[var(--ds-error)]'
        : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)]'

  return (
    <li className="group rounded-[var(--ds-radius-xl)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/55 p-3 transition-colors hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-elevated)]/85 sm:p-3.5">
      <div className="flex items-center gap-3">
        <div className={clsx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] sm:h-11 sm:w-11',
          isCredit
            ? 'bg-[var(--ds-success-muted)] text-[var(--ds-success)] border-[color-mix(in_srgb,var(--ds-success)_18%,transparent)]'
            : 'bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]',
        )}>
          <Icon size={17} color="inherit" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2.5">
            <p className="min-w-0 flex-1 truncate tn-body font-semibold text-[var(--ds-text-primary)]">{tx.description || typeLabel}</p>
            <p className={clsx(
              'inline-flex shrink-0 items-baseline rounded-full px-2.5 py-1 tn-body font-bold tn-nums',
              isCredit ? 'bg-[var(--ds-success-muted)] text-[var(--ds-success)]' : 'bg-[var(--ds-surface)] text-[var(--ds-text-primary)]',
            )}>
              {isCredit ? '+' : '-'}{Math.abs(tx.coins).toLocaleString()}<span className="ml-1 hidden tn-caption font-medium opacity-70 min-[380px]:inline">coins</span>
            </p>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <p className="min-w-0 truncate tn-caption capitalize text-[var(--ds-text-muted)]">{typeLabel} · {formatTxDate(tx.createdAt)}</p>
            {tx.status && (
              <p className={clsx('inline-flex shrink-0 items-center gap-1.5 tn-caption font-medium capitalize', statusStyles, 'rounded-full px-2 py-0.5')}>
                <span className={clsx('h-1.5 w-1.5 rounded-full', tone === 'success' ? 'bg-[var(--ds-success)]' : tone === 'warning' ? 'bg-[var(--ds-warning)]' : tone === 'error' ? 'bg-[var(--ds-error)]' : 'bg-[var(--ds-text-muted)]')} aria-hidden="true" />
                {tx.status}
              </p>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

function PackageCard({ pkg, onSelect }: { pkg: PackageView; onSelect: () => void }) {
  const featured = pkg.featured
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Buy ${pkg.totalCoins.toLocaleString()} coins for NPR ${pkg.priceNpr.toLocaleString()}`}
      className={clsx(
        'group relative isolate flex min-h-[214px] min-w-0 flex-col overflow-hidden rounded-[var(--ds-radius-xl)] border p-4 text-left',
        panelHover,
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
        featured
          ? 'border-[rgba(242,56,104,0.5)] bg-[#0d0a16] text-white shadow-[0_18px_42px_-20px_rgba(242,56,104,0.5),0_0_40px_rgba(242,56,104,0.12)]'
          : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/65 text-[var(--ds-text-primary)] hover:border-[rgba(242,56,104,0.3)]',
      )}
    >
      {featured && (
        <>
          <img src={coinSculpture} alt="" width={720} height={720} loading="lazy" className="pointer-events-none absolute -right-16 -top-12 h-52 w-52 object-cover opacity-30 mix-blend-screen" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(145deg,rgba(7,17,31,0.2),rgba(7,17,31,0.92)_78%)]" />
        </>
      )}
      <div className="relative flex w-full flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className={clsx(
            'flex h-10 w-10 items-center justify-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1)]',
            featured ? 'border-white/15 bg-white/10 text-[#FF8FAB]' : 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_14%,transparent)]',
          )}>
            <CoinsIcon size={19} color="inherit" aria-hidden="true" />
          </div>
          {featured ? (
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-1 tn-caption font-bold text-white backdrop-blur-md" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 14px rgba(242,56,104,0.5)'}}>
              <SparklesIcon size={10} color="inherit" aria-hidden="true" /> Best value
            </span>
          ) : pkg.bonusCoins > 0 ? (
            <span className="rounded-full bg-[var(--ds-success-muted)] text-[var(--ds-success)] border border-[color-mix(in_srgb,var(--ds-success)_20%,transparent)] px-2 py-1 tn-caption font-semibold">+{pkg.bonusPercent}% bonus</span>
          ) : null}
        </div>
        <div className="mt-5 min-w-0">
          <p className={clsx('whitespace-normal break-words text-[clamp(1.25rem,4vw,2rem)] font-bold leading-none tracking-tight tn-nums min-[380px]:whitespace-nowrap', featured ? 'text-white' : 'text-[var(--ds-text-primary)]')}>
            {pkg.totalCoins.toLocaleString()}<span className={clsx('ml-1.5 text-[0.65rem] font-medium tracking-normal min-[380px]:text-[0.75rem]', featured ? 'text-white/50' : 'text-[var(--ds-text-muted)]')}>coins</span>
          </p>
          <p className={clsx('mt-2 truncate tn-body-sm font-medium', featured ? 'text-white/70' : 'text-[var(--ds-text-secondary)]')}>{pkg.name}</p>
          {pkg.bonusCoins > 0 && (
            <p className={clsx('mt-1 tn-caption font-medium', featured ? 'text-emerald-300' : 'text-[var(--ds-success)]')}>Includes +{pkg.bonusCoins.toLocaleString()} bonus coins</p>
          )}
        </div>
        <div className={clsx('mt-auto flex flex-wrap items-end justify-between gap-2 border-t pt-3', featured ? 'border-white/10' : 'border-[var(--ds-border-subtle)]')}>
          <div className="min-w-0 whitespace-nowrap">
            <span className={clsx('block text-[0.625rem] uppercase tracking-wide min-[380px]:inline', featured ? 'text-white/40' : 'text-[var(--ds-text-muted)]')}>NPR</span>
            <span className={clsx('ml-0 text-[0.8125rem] font-bold tn-nums min-[380px]:ml-1 min-[380px]:text-[0.875rem]', featured ? 'text-white' : 'text-[var(--ds-text-primary)]')}>{pkg.priceNpr.toLocaleString()}</span>
          </div>
          <span className={clsx('flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-[var(--ds-motion-fast)] group-hover:translate-x-0.5', featured ? 'border-[rgba(242,56,104,0.5)] text-white' : 'border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-muted)] group-hover:text-[#FF8FAB]')} style={featured ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 14px rgba(242,56,104,0.5)'} : undefined}>
            <LiveArrowRightIcon size={14} color="inherit" aria-hidden="true" />
          </span>
        </div>
      </div>
    </button>
  )
}

function PaymentProviders({ onAddMoney }: { onAddMoney: () => void }) {
  return (
    <section className={clsx('overflow-hidden rounded-[var(--ds-radius-2xl)] p-4 sm:p-5', panel3d)} aria-labelledby="add-money-heading">
      <div className="relative mb-5 h-36 overflow-hidden rounded-[var(--ds-radius-xl)]" style={{border:'1px solid rgba(242,56,104,0.3)', background:'linear-gradient(120deg, rgba(242,56,104,0.2), rgba(179,136,255,0.12) 60%, rgba(12,14,22,0.95))', boxShadow:'0 8px 28px rgba(242,56,104,0.14)'}}>
        <img src={iridescentCard} alt="" width={720} height={720} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-60 mix-blend-screen" />
        <div aria-hidden="true" className="absolute inset-0" style={{background:'linear-gradient(0deg,rgba(7,9,16,0.85),rgba(7,9,16,0.1)_70%)'}} />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0e0a1a]/70 px-2.5 py-1 tn-caption font-medium text-white/85 backdrop-blur-md">
          <FormShieldCheckIcon size={12} className="text-emerald-300" aria-hidden="true" /> Secure checkout
        </span>
        <p className="absolute bottom-3 left-3 right-3 text-sm font-semibold text-white">Simple payments. Instant confidence.</p>
      </div>
      <div className="mb-4">
        <h2 id="add-money-heading" className="tn-h4 text-[var(--ds-text-primary)]">Add money</h2>
        <p className="tn-body-sm text-[var(--ds-text-muted)]">Top up your coins with NPR</p>
      </div>
      <div className="grid gap-3">
        {(['khalti', 'esewa'] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={onAddMoney}
            className={clsx('group flex min-h-[72px] items-center gap-3 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/70 p-3 text-left sm:p-4', panelHover, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]')}
          >
            <div className={clsx(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] border shadow-[var(--ds-elevation-1)]',
              id === 'khalti'
                ? 'bg-[color-mix(in_srgb,#5C2D91_14%,var(--ds-surface-elevated))] border-[color-mix(in_srgb,#5C2D91_28%,var(--ds-border))] text-[#7B4BC4]'
                : 'bg-[color-mix(in_srgb,#60BB46_14%,var(--ds-surface-elevated))] border-[color-mix(in_srgb,#60BB46_28%,var(--ds-border))] text-[#4FA83A]',
            )}>
              {id === 'khalti' ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M7 8h10M7 12h7M7 16h5" /></svg>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="tn-body font-semibold text-[var(--ds-text-primary)]">{id === 'khalti' ? 'Khalti' : 'eSewa'}</div>
              <div className="tn-body-sm text-[var(--ds-text-muted)]">{id === 'khalti' ? 'Pay with your Khalti wallet' : 'Pay with your eSewa wallet'}</div>
            </div>
            <LiveArrowRightIcon size={16} className="shrink-0 text-[var(--ds-text-muted)] transition-transform duration-[var(--ds-motion-fast)] group-hover:translate-x-0.5 group-hover:text-[var(--ds-accent)]" aria-hidden="true" />
          </button>
        ))}
      </div>
      <p className="mt-4 flex items-start gap-1.5 tn-caption text-[var(--ds-text-muted)]">
        <FormShieldCheckIcon size={13} className="mt-0.5 shrink-0 text-[var(--ds-success)]" aria-hidden="true" />
        Payments are verified server-side before coins are credited.
      </p>
    </section>
  )
}

function CreatorEarningsCard({ summary, fallbackEarnings, onView }: {
  summary: CreatorEarningsSummary | null
  fallbackEarnings: number
  onView: () => void
}) {
  const rows: { label: string; value: number }[] = []
  if (summary?.availableForWithdrawalCoins != null) rows.push({ label: 'Available to withdraw', value: summary.availableForWithdrawalCoins })
  if (summary?.totalGiftCoinsReceived != null) rows.push({ label: 'Total gifts received', value: summary.totalGiftCoinsReceived })
  if (summary?.allocatedEarningsCoins != null) rows.push({ label: 'Allocated earnings', value: summary.allocatedEarningsCoins })
  if (!summary && fallbackEarnings > 0) rows.push({ label: 'Earned from gifts', value: fallbackEarnings })

  return (
    <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5', panel3d)} aria-labelledby="creator-earnings-heading">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)]">
          <TrendingIcon size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id="creator-earnings-heading" className="tn-h4 text-[var(--ds-text-primary)]">Creator earnings</h2>
          <p className="tn-body-sm text-[var(--ds-text-muted)]">Your gift and creator activity</p>
        </div>
      </div>
      <div className="space-y-2.5">
        {rows.map((row, index) => (
          <div key={row.label} className={clsx(
            'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-[var(--ds-radius-lg)] border px-3 py-3',
            index === 0
              ? 'border-[color-mix(in_srgb,var(--ds-accent)_20%,var(--ds-border))] bg-[var(--ds-accent-subtle)]'
              : 'border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/55',
          )}>
            <span className="tn-body-sm text-[var(--ds-text-muted)]">{row.label}</span>
            <span className={clsx('font-semibold tn-nums text-[var(--ds-text-primary)]', index === 0 ? 'tn-h3' : 'tn-body')}>
              {row.value.toLocaleString()} <span className="tn-caption font-medium text-[var(--ds-text-muted)]">coins</span>
            </span>
          </div>
        ))}
        {rows.length === 0 && <p className="tn-body-sm text-[var(--ds-text-muted)]">Earnings details will appear here when available.</p>}
      </div>
      <Button variant="secondary" className="mt-4 w-full" onClick={onView}>
        View earnings <LiveArrowRightIcon size={14} aria-hidden="true" />
      </Button>
    </section>
  )
}

export default function Wallet() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [wallet, setWallet] = useState<WalletBalance | null>(null)
  const [packages, setPackages] = useState<CoinPackage[]>([])
  const [transactions, setTransactions] = useState<WalletTransaction[]>([])
  const [recentTransactions, setRecentTransactions] = useState<WalletTransaction[]>([])
  const [creatorSummary, setCreatorSummary] = useState<CreatorEarningsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [balanceVisible, setBalanceVisible] = useState(true)
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all')
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)

  const balance = wallet?.balance ?? 0

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const { totalPurchased, totalSpent, earnings } = useMemo(() => summarizeTransactions(transactions), [transactions])
  const packageViews = useMemo(() => {
    const views = packages.map(pkg => ({
      ...pkg,
      bonusPercent: pkg.coins > 0 ? Math.round((pkg.bonusCoins / pkg.coins) * 100) : 0,
      featured: false,
    }))
    const featured = views.reduce<PackageView | null>((best, pkg) => {
      if (pkg.bonusPercent === 0) return best
      if (!best || pkg.bonusPercent > best.bonusPercent || (pkg.bonusPercent === best.bonusPercent && pkg.totalCoins > best.totalCoins)) return pkg
      return best
    }, null)
    return views.map(pkg => ({ ...pkg, featured: pkg.id === featured?.id }))
  }, [packages])
  const activityCounts = useMemo(() => ({
    all: recentTransactions.length,
    credit: recentTransactions.filter(tx => tx.direction === 'credit').length,
    debit: recentTransactions.filter(tx => tx.direction === 'debit').length,
  }), [recentTransactions])
  const filteredRecentTransactions = useMemo(
    () => activityFilter === 'all' ? recentTransactions : recentTransactions.filter(tx => tx.direction === activityFilter),
    [activityFilter, recentTransactions],
  )

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to view your wallet.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true)
    else setLoading(true)
    setError(null)
    try {
      const [w, p, recent, history, earningsRes] = await Promise.all([
        walletApi.getWallet(),
        walletApi.getPackages(),
        walletApi.getTransactions(undefined, 10),
        walletApi.getTransactions(undefined, 50),
        api.get<any>('/creator/earnings/summary').catch(() => null),
      ])
      if (!mounted.current) return
      setWallet(w.data)
      setPackages(p.data ?? [])
      setRecentTransactions(recent.items ?? [])
      setTransactions(history.items ?? [])
      const es = earningsRes?.data ?? earningsRes ?? null
      setCreatorSummary(es && typeof es === 'object' ? es : null)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) {
        setLoading(false)
        setRefreshing(false)
        return
      }
      if (!mounted.current) return
      const msg = err?.message ?? 'Failed to load wallet'
      setError(msg)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      void load(false)
      return
    }
    if (!isLoading) {
      setLoading(false)
      setRefreshing(false)
    }
  }, [isAuthenticated, isLoading, load])

  const goRecharge = () => navigate('/wallet/recharge')

  if (loading) return <WalletSkeleton />
  if (!isAuthenticated && !isLoading) return null

  if (error && packages.length === 0 && transactions.length === 0 && recentTransactions.length === 0 && balance === 0) {
    return (
      <div className="min-h-screen bg-[var(--ds-bg)] text-[var(--ds-text-primary)]">
        <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
          <div className={clsx('relative overflow-hidden rounded-[var(--ds-radius-2xl)] p-6 text-center sm:p-9', panel3d)}>
            <img src={balanceOrb} alt="" width={900} height={900} className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 object-cover opacity-20 mix-blend-screen" />
            <div className="relative">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[var(--ds-radius-xl)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]">
                <WalletIcon size={28} aria-hidden="true" />
              </div>
              <h1 className="tn-h3 text-[var(--ds-text-primary)]">Could not load wallet</h1>
              <p className="tn-body mx-auto mb-5 mt-2 max-w-md text-[var(--ds-text-muted)]">{error}</p>
              <Button variant="primary" onClick={() => void load(true)} disabled={refreshing}>
                <RefreshIcon size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" /> Retry
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const hasCreatorEarnings = !!creatorSummary || earnings > 0 || transactions.some((t) => t.type === 'earnings' || t.type === 'gift_received')
  const statusLabel = wallet?.status ? wallet.status.charAt(0).toUpperCase() + wallet.status.slice(1) : 'Active'
  const statusToneValue = statusTone(wallet?.status ?? 'active')
  const walletStats = [
    { label: 'Purchased', value: totalPurchased, prefix: '+', note: 'From coin purchases', tone: 'text-emerald-300' },
    { label: 'Spent', value: totalSpent, prefix: '', note: 'Used on TikNP', tone: 'text-white' },
    { label: 'Earnings', value: earnings, prefix: '+', note: 'From gifts and creators', tone: 'text-[#FF8FAB]' },
  ]

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--ds-bg)] text-[var(--ds-text-primary)]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[620px]" style={{background:'radial-gradient(ellipse at top, rgba(242,56,104,0.14), transparent 68%), radial-gradient(ellipse at top right, rgba(179,136,255,0.09), transparent 45%)'}} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-[0.3]" style={{backgroundImage:'linear-gradient(rgba(242,56,104,0.07) 1px,transparent 1px),linear-gradient(90deg,rgba(242,56,104,0.07) 1px,transparent 1px)', backgroundSize:'56px 56px', maskImage:'linear-gradient(to bottom,black,transparent 78%)', WebkitMaskImage:'linear-gradient(to bottom,black,transparent 78%)'}} />

      <div className="relative mx-auto max-w-7xl px-3 md:px-6 py-4 md:py-7 lg:px-8">
        <header className="flex items-center justify-between gap-2 md:gap-3">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <div className="flex h-10 md:h-11 w-10 md:w-11 shrink-0 items-center justify-center rounded-lg md:rounded-xl text-white" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 20px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.25)'}}>
              <WalletIcon size="lg" color="inherit" duotone={false} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl md:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--ds-text-primary)]">Wallet</h1>
                <StatusChip label={statusLabel} tone={statusToneValue} />
              </div>
              <p className="mt-0.5 hidden truncate tn-body-sm text-[var(--ds-text-muted)] min-[380px]:block">Coins, payments and earnings</p>
            </div>
          </div>
          <Button variant="secondary" onClick={() => void load(true)} disabled={refreshing} aria-label="Refresh wallet" className="shrink-0">
            <RefreshIcon size={14} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </header>

        {error && (
          <div className="mt-5 flex flex-col items-start gap-3 rounded-[var(--ds-radius-xl)] border border-[color-mix(in_srgb,var(--ds-warning)_28%,var(--ds-border))] bg-[var(--ds-gradient-card)] p-4 tn-body-sm shadow-[var(--ds-elevation-1)] sm:flex-row sm:items-center sm:justify-between" role="status" aria-live="polite">
            <p className="text-[var(--ds-text-secondary)]"><span className="font-medium text-[var(--ds-warning)]">Some wallet data may be outdated.</span> {error}</p>
            <Button variant="secondary" onClick={() => void load(true)} disabled={refreshing} className="shrink-0">Retry</Button>
          </div>
        )}

        <section className="relative mt-5 overflow-hidden rounded-[var(--ds-radius-2xl)] border border-white/10 bg-[#0e0a1a] text-white shadow-[0_24px_70px_-32px_rgba(7,17,31,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]" aria-labelledby="wallet-balance-heading">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{background:'radial-gradient(ellipse at top right, rgba(242,56,104,0.28), transparent 60%), radial-gradient(ellipse at bottom left, rgba(179,136,255,0.14), transparent 55%)'}} />
          <img
            src={balanceOrb}
            alt=""
            width={900}
            height={900}
            fetchPriority="high"
            decoding="async"
            className="pointer-events-none absolute -right-[38%] top-1/2 h-[115%] w-auto max-w-none -translate-y-1/2 object-cover opacity-65 mix-blend-screen sm:-right-[20%] sm:h-[125%] sm:opacity-80 lg:right-[-2%] lg:h-[150%] lg:opacity-90"
          />
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#0e0a1a_0%,rgba(7,17,31,0.96)_42%,rgba(7,17,31,0.12)_100%)]" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[linear-gradient(0deg,rgba(7,17,31,0.8),transparent)]" />

          <div className="relative p-5 sm:p-7 lg:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2 id="wallet-balance-heading" className="flex items-center gap-2 tn-small uppercase tracking-[0.16em] text-white/55">
                  <span className="h-2 w-2 rounded-full" style={{background:'#34D399', boxShadow:'0 0 12px rgba(52,211,153,0.8)'}} aria-hidden="true" />
                  Available balance
                </h2>
                <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span
                    className="max-w-full break-all text-[clamp(2.5rem,11vw,4.75rem)] font-bold leading-none tracking-[-0.045em] tn-nums"
                    aria-live="polite"
                    aria-label={balanceVisible ? `${balance.toLocaleString()} coins` : 'Balance hidden'}
                  >
                    {balanceVisible ? balance.toLocaleString() : '••••••'}
                  </span>
                  <span className="tn-body font-medium text-white/55">coins</span>
                </div>
                <p className="mt-3 max-w-md tn-body-sm leading-relaxed text-white/55">Virtual credits for gifts and experiences on TikNP.</p>
              </div>
              <button
                type="button"
                onClick={() => setBalanceVisible(visible => !visible)}
                aria-label={balanceVisible ? 'Hide balance' : 'Show balance'}
                aria-pressed={!balanceVisible}
                title={balanceVisible ? 'Hide balance' : 'Show balance'}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 backdrop-blur-md transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {balanceVisible ? <FormEyeOffIcon size={18} color="inherit" aria-hidden="true" /> : <FormEyeIcon size={18} color="inherit" aria-hidden="true" />}
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:flex">
              <Button variant="primary" onClick={goRecharge} className="w-full gap-2 whitespace-nowrap px-3 sm:w-auto sm:px-5" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.5), inset 0 1px 0 rgba(255,255,255,0.22)', border:'none'}}>
                <FormPlusIcon size={16} color="inherit" aria-hidden="true" /> Add money
              </Button>
              <button
                type="button"
                onClick={() => navigate('/wallet/transactions')}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-[var(--ds-radius-xl)] border border-white/15 bg-white/10 px-3 py-3 tn-small font-semibold text-white backdrop-blur-md transition-all hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 sm:w-auto sm:px-5 sm:tn-body-sm"
              >
                <HistoryIcon size={16} color="inherit" aria-hidden="true" /> Transactions
              </button>
            </div>
          </div>

          <div className="relative grid grid-cols-3 border-t border-white/10 bg-black/20 backdrop-blur-md">
            {walletStats.map(stat => (
              <div key={stat.label} className="min-w-0 border-r border-white/10 px-2 py-3 last:border-r-0 sm:p-5">
                <p className="truncate text-[0.6rem] font-semibold uppercase tracking-[0.04em] text-white/45 sm:text-[0.6875rem] sm:tracking-[0.12em]">{stat.label}</p>
                <p className={clsx('mt-2 break-all text-[clamp(1.05rem,4vw,1.5rem)] font-semibold leading-tight tn-nums sm:text-2xl', stat.tone)}>{stat.prefix}{stat.value.toLocaleString()}</p>
                <p className="mt-1 hidden tn-caption text-white/40 sm:block">{stat.note}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6">
          <div className="min-w-0 space-y-5 xl:space-y-6">
            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-6', panel3d)} aria-labelledby="buy-coins-heading">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 18px rgba(242,56,104,0.15)'}}>
                    <CoinsIcon size={18} color="inherit" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="buy-coins-heading" className="tn-h4 text-[var(--ds-text-primary)]">Buy coins</h2>
                    <p className="hidden truncate tn-body-sm text-[var(--ds-text-muted)] min-[380px]:block">Gifts, coins and LIVE</p>
                  </div>
                </div>
                <Button variant="ghost" onClick={goRecharge} className="shrink-0 px-2 py-2 tn-body-sm">
                  <span className="sm:hidden">All</span><span className="hidden sm:inline">All packages</span><LiveArrowRightIcon size={14} aria-hidden="true" />
                </Button>
              </div>

              <div className="relative mb-5 min-h-36 overflow-hidden rounded-[var(--ds-radius-xl)] border px-5 py-5 text-white sm:min-h-40 sm:px-6 sm:py-6" style={{borderColor:'rgba(242,56,104,0.35)', background:'linear-gradient(120deg, rgba(242,56,104,0.18), rgba(179,136,255,0.12) 55%, rgba(12,14,22,0.9))', boxShadow:'0 8px 32px rgba(242,56,104,0.15), inset 0 1px 0 rgba(255,255,255,0.1)'}}>
                <img src={coinSculpture} alt="" width={720} height={720} loading="lazy" className="pointer-events-none absolute -right-10 -top-16 h-64 w-64 object-cover opacity-70 mix-blend-screen sm:right-0 sm:top-1/2 sm:h-80 sm:w-80 sm:-translate-y-1/2" />
                <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,#0e0a1a_0%,rgba(7,17,31,0.96)_48%,rgba(7,17,31,0.08)_100%)]" />
                <div className="relative max-w-[72%] sm:max-w-[68%]">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 tn-caption font-semibold text-white/70 backdrop-blur-md">
                    <SparklesIcon size={11} color="inherit" aria-hidden="true" /> Secure coin top-up
                  </span>
                  <p className="mt-3 text-lg font-bold leading-tight tracking-tight sm:text-xl">Top up. Give gifts. Join LIVE.</p>
                  <p className="mt-1.5 tn-body-sm text-white/55">Pick a package and check out with Khalti or eSewa.</p>
                </div>
              </div>

              {packageViews.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  {packageViews.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} onSelect={goRecharge} />)}
                </div>
              ) : (
                <div className="rounded-[var(--ds-radius-xl)] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/40 px-6 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><CoinsIcon size={22} color="inherit" aria-hidden="true" /></div>
                  <p className="tn-body font-medium text-[var(--ds-text-primary)]">No coin packages available</p>
                  <p className="tn-body-sm mt-1 text-[var(--ds-text-muted)]">Packages will appear here when they are available.</p>
                </div>
              )}
            </section>

            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-4 sm:p-6', panel3d)} aria-labelledby="recent-activity-heading">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] text-[#FF8FAB]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.2), rgba(179,136,255,0.14))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 18px rgba(242,56,104,0.15)'}}>
                    <HistoryIcon size={18} color="inherit" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="recent-activity-heading" className="tn-h4 text-[var(--ds-text-primary)]">Recent activity</h2>
                    <p className="hidden truncate tn-body-sm text-[var(--ds-text-muted)] min-[380px]:block">Latest coin movement</p>
                  </div>
                </div>
                <Button variant="ghost" onClick={() => navigate('/wallet/transactions')} className="shrink-0 px-2 py-2 tn-body-sm">
                  <span className="sm:hidden">All</span><span className="hidden sm:inline">View all</span><LiveArrowRightIcon size={14} aria-hidden="true" />
                </Button>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-1.5 min-[380px]:flex min-[380px]:gap-2" role="group" aria-label="Filter recent activity">
                {activityFilters.map(filter => {
                  const active = activityFilter === filter.id
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setActivityFilter(filter.id)}
                      aria-pressed={active}
                      className={clsx(
                        'inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-1.5 text-[0.65rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] min-[380px]:shrink-0 min-[380px]:justify-start min-[380px]:gap-1.5 min-[380px]:px-2.5 min-[380px]:text-[0.75rem]',
                        active
                          ? 'border-transparent font-black text-white'
                          : 'border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]',
                      )}
                      style={active ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 14px rgba(242,56,104,0.4)'} : undefined}
                    >
                      {filter.label}
                      <span className={clsx('hidden rounded-full px-1.5 py-0.5 tn-caption tn-nums min-[380px]:inline-flex', active ? 'bg-[var(--ds-surface)]/70' : 'bg-[var(--ds-surface)]')}>{activityCounts[filter.id]}</span>
                    </button>
                  )
                })}
              </div>

              {filteredRecentTransactions.length > 0 ? (
                <>
                  <ul className="mt-3 space-y-2.5">
                    {filteredRecentTransactions.slice(0, 5).map((tx) => <TransactionRow key={tx.id} tx={tx} />)}
                  </ul>
                  {filteredRecentTransactions.length > 5 && (
                    <button type="button" onClick={() => navigate('/wallet/transactions')} className="mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-[var(--ds-radius-lg)] tn-body-sm font-semibold text-[var(--ds-accent)] transition-colors hover:bg-[var(--ds-accent-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
                      Show {filteredRecentTransactions.length - 5} more <LiveArrowRightIcon size={14} aria-hidden="true" />
                    </button>
                  )}
                </>
              ) : (
                <div className="mt-4 rounded-[var(--ds-radius-xl)] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/40 px-6 py-10 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><HistoryIcon size={22} color="inherit" aria-hidden="true" /></div>
                  <p className="tn-body font-medium text-[var(--ds-text-primary)]">{recentTransactions.length === 0 ? 'No transactions yet' : 'No matching activity'}</p>
                  <p className="tn-body-sm mt-1 text-[var(--ds-text-muted)]">{recentTransactions.length === 0 ? 'Your coin purchases, gifts and earnings will appear here.' : 'Try another filter to see more of your wallet activity.'}</p>
                  {recentTransactions.length > 0 && (
                    <button type="button" aria-label="Show all activity" onClick={() => setActivityFilter('all')} className="mt-4 min-h-9 rounded-full border border-[var(--ds-border)] px-4 tn-caption font-semibold text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)]">Show all activity</button>
                  )}
                </div>
              )}
            </section>
          </div>

          <aside className="min-w-0 space-y-5 xl:space-y-6" aria-label="Wallet tools">
            <PaymentProviders onAddMoney={goRecharge} />
            {hasCreatorEarnings && (
              <CreatorEarningsCard
                summary={creatorSummary}
                fallbackEarnings={earnings}
                onView={() => navigate('/earnings')}
              />
            )}
            <section className={clsx('relative overflow-hidden rounded-[var(--ds-radius-2xl)]', panel3d)} aria-labelledby="wallet-safety-heading">
              <div className="relative h-32 overflow-hidden" style={{background:'linear-gradient(120deg, rgba(242,56,104,0.25), rgba(179,136,255,0.15) 60%, rgba(12,14,22,0.9))'}}>
                <img src={secureNetwork} alt="" width={640} height={640} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-40 mix-blend-screen" />
                <div aria-hidden="true" className="absolute inset-0" style={{background:'linear-gradient(0deg,rgba(7,9,16,0.85),rgba(7,9,16,0.1)_75%)'}} />
                <div className="absolute bottom-4 left-5 right-5">
                  <h2 id="wallet-safety-heading" className="tn-h4 text-white">Wallet safety</h2>
                  <p className="mt-0.5 tn-body-sm text-white/60">Protected by design</p>
                </div>
              </div>
              <ul className="space-y-3 p-5 tn-body-sm text-[var(--ds-text-muted)]">
                <li className="flex gap-2"><FormShieldCheckIcon size={15} className="mt-0.5 shrink-0 text-[var(--ds-success)]" aria-hidden="true" /><span>Balances and transactions come from live wallet APIs.</span></li>
                <li className="flex gap-2"><FormShieldCheckIcon size={15} className="mt-0.5 shrink-0 text-[var(--ds-success)]" aria-hidden="true" /><span>Payments are confirmed server-side before crediting coins.</span></li>
                <li className="flex gap-2"><FormShieldCheckIcon size={15} className="mt-0.5 shrink-0 text-[var(--ds-success)]" aria-hidden="true" /><span>Coins are virtual credits; withdrawals depend on creator earnings rules.</span></li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </div>
  )
}