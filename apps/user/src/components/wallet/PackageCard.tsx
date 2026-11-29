import { Coins, Star, Check } from 'lucide-react'

interface PackageCardProps {
  pkg: {
    id: string
    name: string
    coins: number
    bonusCoins: number
    totalCoins: number
    priceNpr: number
    description: string | null
    featured?: boolean
  }
  selected: boolean
  featured?: boolean
  onSelect: (pkg: PackageCardProps['pkg']) => void
  className?: string
}

export function PackageCard({
  pkg,
  selected,
  featured = false,
  onSelect,
  className = '',
}: PackageCardProps) {
  const total = pkg.totalCoins

  return (
    <button
      onClick={() => onSelect(pkg)}
      className={`wallet-package-card relative group p-5 rounded-2xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 text-left ${selected ? 'wallet-package-card-selected' : ''} ${className}`}
    >
      {pkg.featured && (
        <span className="wallet-package-card-featured absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-[var(--ds-accent)] bg-[var(--ds-accent)]/15 border border-[var(--ds-accent)]/30">
          <Star size={10} className="fill-[var(--ds-accent)]" />
          Featured
        </span>
      )}
      <div className="flex items-center justify-between mb-3">
        <div className="wallet-package-coin wallet-icon-container">
          <Coins size={24} />
        </div>
        {featured && (
          <div className="wallet-package-selected-badge w-6 h-6 rounded-full bg-[var(--ds-accent)] flex items-center justify-center text-xs font-bold text-[var(--ds-text-inverse)]">
            <Check size={10} />
          </div>
        )}
      </div>
      <div className="wallet-package-amount font-bold tabular-nums text-[var(--ds-text-primary)] mb-0.5">{total.toLocaleString()}</div>
      <div className="text-sm text-[var(--ds-text-primary)]">{pkg.name}</div>
      {pkg.bonusCoins > 0 && (
        <div className="text-xs text-[var(--ds-success)] mt-0.5">
          +{pkg.bonusCoins.toLocaleString()} bonus coins
        </div>
      )}
      {pkg.description && (
        <p className="text-xs text-[var(--ds-text-muted)] mt-1 line-clamp-1">{pkg.description}</p>
      )}
      <div className="mt-4 flex items-baseline gap-1">
        <span className="text-2xl font-bold text-[var(--ds-warning)] tabular-nums">NPR</span>
        <span className="wallet-package-price font-semibold tabular-nums">{pkg.priceNpr.toLocaleString()}</span>
      </div>
      <div className="absolute inset-0 flex items-end justify-end p-4 pointer-events-none">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--ds-text-muted)] opacity-0 group-hover:opacity-100 transition-opacity">
          Select
        </span>
      </div>
    </button>
  )
}

interface PackageGridProps {
  packages: PackageCardProps['pkg'][]
  selectedId: string | null
  featuredIds: string[]
  onSelect: (pkg: PackageCardProps['pkg']) => void
  className?: string
}

export function PackageGrid({
  packages,
  selectedId,
  featuredIds,
  onSelect,
  className = '',
}: PackageGridProps) {
  if (packages.length === 0) {
    return (
      <div className={`flex flex-col items-center justify-center text-center py-16 px-6 ${className}`}>
        <div className="empty-state-illustration mb-6">
          <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--ds-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <path d="M8 12h8" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-[var(--ds-text-primary)]">No packages available</h3>
        <p className="text-sm mt-2 max-w-sm text-[var(--ds-text-muted)]">Coin packages could not be loaded at the moment.</p>
      </div>
    )
  }

  return (
    <div className={`wallet-grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 ${className}`}>
      {packages.map((pkg) => (
        <PackageCard
          key={pkg.id}
          pkg={pkg}
          selected={pkg.id === selectedId}
          featured={featuredIds.includes(pkg.id)}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

interface PaymentMethodCardProps {
  id: 'khalti' | 'esewa'
  name: string
  selected: boolean
  onSelect: (id: 'khalti' | 'esewa') => void
  className?: string
}

export function PaymentMethodCard({
  id,
  name,
  selected,
  onSelect,
  className = '',
}: PaymentMethodCardProps) {
  const isKhalti = id === 'khalti'
  return (
    <button
      onClick={() => onSelect(id)}
      className={`wallet-payment-card ${selected ? 'selected' : ''} flex items-center gap-3 p-3.5 rounded-xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 text-left ${className}`}
    >
      <div
        className={`wallet-payment-icon ${selected ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)]'} w-10 h-10 rounded-xl flex items-center justify-center shadow-sm transition-colors`}
      >
        {isKhalti ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <path d="M3 9a18 18 0 0 0 1.8 0.6M3 15a18 18 0 0 0 1.8 1.2M3 21a18 18 0 0 0 1.8 1.8" />
          </svg>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-[var(--ds-text-primary)]">{name}</div>
        <div className="text-xs text-[var(--ds-text-muted)]">
          {isKhalti ? 'Pay via Khalti wallet' : 'Pay via eSewa wallet'}
        </div>
      </div>
      <div className={`wallet-payment-radio ${selected ? 'border-[var(--ds-accent)]' : 'border-[var(--ds-border-strong)]'} w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0`}>
        {selected && <div className="w-2.5 h-2.5 rounded-full bg-[var(--ds-accent)]" />}
      </div>
    </button>
  )
}

interface OrderSummaryProps {
  coins: number
  priceNpr: number
  feeNpr?: number
  provider?: string
  className?: string
}

export function OrderSummary({
  coins,
  priceNpr,
  feeNpr,
  provider,
  className = '',
}: OrderSummaryProps) {
  return (
    <div className={`wallet-order-summary rounded-2xl p-5 border border-[var(--ds-border)] ${className}`}>
      <div className="space-y-3 text-sm">
        <div className="wallet-order-row flex items-center justify-between">
          <span className="text-[var(--ds-text-muted)]">Coins to receive</span>
          <span className="font-semibold tabular-nums text-[var(--ds-text-primary)]">{coins.toLocaleString()}</span>
        </div>
        <div className="wallet-order-row flex items-center justify-between text-xs text-[var(--ds-text-muted)]/80">
          <span>Includes bonus coins</span>
          <span>Yes</span>
        </div>
        <div className="wallet-order-row flex items-center justify-between">
          <span className="text-[var(--ds-text-muted)]">Amount payable</span>
          <span className="font-bold text-[var(--ds-warning)] tabular-nums">NPR {priceNpr.toLocaleString()}</span>
        </div>
        {feeNpr !== undefined && feeNpr !== null && (
          <div className="wallet-order-row flex items-center justify-between text-xs text-[var(--ds-text-muted)]/80">
            <span>Platform fee (included)</span>
            <span>NPR {feeNpr.toLocaleString()}</span>
          </div>
        )}
        {provider && (
          <div className="wallet-order-row flex items-center justify-between text-xs text-[var(--ds-text-muted)]/80">
            <span>Payment provider</span>
            <span className="capitalize">{provider}</span>
          </div>
        )}
      </div>
      <div className="wallet-order-total">
        <p className="mt-4 text-xs text-[var(--ds-text-muted)] leading-relaxed">
          Coins are virtual credits used to send gifts on TikNP. They are not cash and cannot be withdrawn.
        </p>
      </div>
    </div>
  )
}
