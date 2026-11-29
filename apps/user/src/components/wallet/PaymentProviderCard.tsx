import { Wallet, RefreshCw, ArrowUpFromLine, History, ShieldCheck, Link2, ChevronRight } from 'lucide-react'

type WalletProviderId = 'esewa' | 'khalti'

const PROVIDER_CONFIG: Record<WalletProviderId, {
  name: string
  desc: string
  brand: 'esewa' | 'khalti'
  accent: string
  fallbackBg: string
  fallbackColor: string
  boxShadow: string
  btnBg: string
  dotBg: string
}> = {
  esewa: {
    name: 'eSewa',
    desc: 'Pay securely using your eSewa wallet.',
    brand: 'esewa',
    accent: 'var(--ds-success)',
    fallbackBg: 'var(--ds-success)',
    fallbackColor: 'var(--ds-text-primary)',
    boxShadow: '0 0 24px rgba(26, 188, 156, 0.45)',
    btnBg: 'var(--ds-success)',
    dotBg: 'var(--ds-success)',
  },
  khalti: {
    name: 'Khalti',
    desc: 'Fast and convenient payments with Khalti.',
    brand: 'khalti',
    accent: 'var(--ds-accent-2)',
    fallbackBg: 'var(--ds-accent-2)',
    fallbackColor: 'var(--ds-text-primary)',
    boxShadow: '0 0 24px rgba(108, 92, 231, 0.45)',
    btnBg: 'var(--ds-accent-2)',
    dotBg: 'var(--ds-accent-2)',
  },
}

interface PaymentProviderCardProps {
  id: WalletProviderId
  logoUrl?: string
  connected: boolean
  onContinue: () => void
  loading?: boolean
  className?: string
}

export function PaymentProviderCard({
  id,
  logoUrl,
  connected,
  onContinue,
  loading = false,
  className = '',
}: PaymentProviderCardProps) {
  const cfg = PROVIDER_CONFIG[id]
  const initial = id.charAt(0).toUpperCase()

  return (
    <div
      className={`wallet-provider-card wallet-provider-card--${cfg.brand} ${
        connected ? 'wallet-provider-card--connected' : ''
      } ${className}`}
    >
      <div className="wallet-provider-logo-slot">
        {logoUrl ? (
          <img src={logoUrl} alt={`${cfg.name} logo`} />
        ) : (
          <div
            className={`wallet-provider-logo-fallback wallet-provider-logo-fallback--${cfg.brand}`}
            style={{
              background: cfg.fallbackBg,
              color: cfg.fallbackColor,
              boxShadow: cfg.boxShadow,
            }}
            aria-label={`${cfg.name} logo`}
          >
            {initial}
          </div>
        )}
      </div>
      <div className="wallet-provider-body">
        <div className="flex flex-wrap items-center gap-2 mb-0.5">
          <p className="wallet-provider-name">{cfg.name}</p>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide border border-[var(--ds-border)] bg-[var(--ds-glass)] text-[var(--ds-text-secondary)]">
            <ShieldCheck size={11} style={{ color: cfg.accent }} /> Trusted
          </span>
        </div>
        <p className="wallet-provider-desc-text">{cfg.desc}</p>
        <div className="wallet-provider-status">
          <span
            className={`wallet-provider-status-dot ${
              connected
                ? 'wallet-provider-status-dot--connected'
                : 'wallet-provider-status-dot--disconnected'
            }`}
            aria-hidden="true"
          />
          <span className="inline-flex items-center gap-1.5">
            <Link2 size={12} className={connected ? 'text-[var(--ds-success)]' : 'text-[var(--ds-text-muted)]'} />
            {connected ? 'Connected & ready' : 'Not connected yet'}
          </span>
        </div>
      </div>
      <div className="wallet-provider-actions">
        <button
          type="button"
          onClick={onContinue}
          disabled={loading}
          className={`wallet-provider-btn wallet-provider-btn--${cfg.brand} ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
          aria-label={`${connected ? 'Add Money' : 'Connect'} via ${cfg.name}`}
        >
          {loading ? <RefreshCw size={14} className="animate-spin" /> : <Wallet size={14} />}
          {connected ? 'Add Money' : 'Continue'}
          {!loading && <ChevronRight size={14} className="opacity-80" />}
        </button>
      </div>
    </div>
  )
}

interface PaymentProviderRowProps {
  providers: {
    id: WalletProviderId
    logoUrl?: string
    connected: boolean
    onContinue: () => void
    loading?: boolean
  }[]
  className?: string
}

export function PaymentProviderRow({ providers, className = '' }: PaymentProviderRowProps) {
  return (
    <section className={`wallet-provider-section ${className}`}>
      <div className="wallet-provider-header">
        <div className="min-w-0">
          <span className="wallet-provider-title">Payment methods</span>
          <p className="wallet-provider-desc">Choose your preferred payment provider for quick, secure top-ups.</p>
        </div>
      </div>
      <div className="wallet-provider-grid">
        {providers.map((p) => (
          <PaymentProviderCard
            key={p.id}
            id={p.id}
            logoUrl={p.logoUrl}
            connected={p.connected}
            onContinue={p.onContinue}
            loading={p.loading}
          />
        ))}
      </div>
      <p className="wallet-provider-note">
        Payments are processed through your selected provider. Coins are credited only after successful server-side verification.
      </p>
    </section>
  )
}

export function WalletActionButtons({
  onAddMoney,
  onWithdraw,
  onTransactions,
  disabled = false,
}: {
  onAddMoney: () => void
  onWithdraw: () => void
  onTransactions: () => void
  disabled?: boolean
}) {
  return (
    <div className="wallet-balance-actions">
      <button
        type="button"
        onClick={onAddMoney}
        disabled={disabled}
        className="wallet-btn-sm wallet-btn-sm--primary"
        aria-label="Add money"
      >
        <Wallet size={14} className="shrink-0" /> Add Money
      </button>
      <button
        type="button"
        onClick={onWithdraw}
        disabled={disabled}
        className="wallet-btn-sm"
        aria-label="Withdraw"
      >
        <ArrowUpFromLine size={14} className="shrink-0" /> Withdraw
      </button>
      <button
        type="button"
        onClick={onTransactions}
        disabled={disabled}
        className="wallet-btn-sm"
        aria-label="Transaction history"
      >
        <History size={14} className="shrink-0" /> Transactions
      </button>
    </div>
  )
}
