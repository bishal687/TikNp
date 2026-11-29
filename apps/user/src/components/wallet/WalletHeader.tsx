import { Wallet, History, CreditCard, HelpCircle } from 'lucide-react'
import { Button } from '../ui'

interface WalletHeaderProps {
  onRecharge: () => void
  onTransactions: () => void
  onSettings?: () => void
  className?: string
}

export function WalletHeader({ onRecharge, onTransactions, onSettings, className = '' }: WalletHeaderProps) {
  return (
    <div className={`rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg)] p-4 sm:p-5 md:p-6 mb-1 sm:mb-2 ${className}`}>
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 sm:gap-5">
        <div className="flex items-start gap-3 sm:gap-4 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] shrink-0">
            <Wallet size={22} />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-[28px] font-extrabold tracking-tight text-[var(--ds-text-primary)] leading-tight">My Wallet</h1>
            <p className="text-xs sm:text-sm md:text-[15px] text-[var(--ds-text-muted)] mt-1 max-w-2xl leading-relaxed">
              Recharge coins, track spending, and manage your TikNP wallet.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full lg:w-auto">
          <Button
            variant="outline"
            iconLeft={<History size={15} />}
            onClick={onTransactions}
            className="text-xs sm:text-sm px-3 sm:px-4 py-2.5 rounded-xl border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] hover:bg-[var(--ds-glass-strong)] text-[var(--ds-text-primary)] justify-center"
          >
            Transactions
          </Button>
          <Button
            iconLeft={<CreditCard size={15} />}
            onClick={onRecharge}
            className="text-xs sm:text-sm px-3 sm:px-4 py-2.5 rounded-xl bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] justify-center col-span-2 sm:col-span-1"
          >
            Recharge
          </Button>
          {onSettings && (
            <Button
              variant="ghost"
              iconLeft={<HelpCircle size={15} />}
              onClick={onSettings}
              className="text-xs sm:text-sm px-3 sm:px-4 py-2.5 rounded-xl border border-[var(--ds-border)] bg-transparent hover:bg-[var(--ds-glass-strong)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] justify-center col-span-2 sm:col-span-1"
            >
              Help
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

export function QuickAction({
  icon: Icon,
  label,
  desc,
  onClick,
  active = false,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  desc: string
  onClick: () => void
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`wallet-quick-action ${active ? 'active' : ''} flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 w-full`}
    >
      <div
        className={`wallet-quick-icon ${active ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)]'} w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-300`}
      >
        <Icon size={20} />
      </div>
      <span className="text-sm font-semibold text-[var(--ds-text-primary)]">{label}</span>
      <span className="text-[10px] text-[var(--ds-text-muted)] leading-none">{desc}</span>
    </button>
  )
}

export function ActivityStat({
  label,
  value,
  icon: Icon,
  color = 'text-[var(--ds-text-muted)]',
}: {
  label: string
  value: string | number
  icon: React.ComponentType<{ size?: number; className?: string }>
  color?: string
}) {
  return (
    <div className="wallet-stat-card group flex-1 min-w-0 p-3.5 sm:p-4 md:p-5 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-glass)] hover:bg-[var(--ds-glass)] transition-all duration-300">
      <div className="flex items-center gap-2.5 sm:gap-3 mb-2.5 sm:mb-3">
        <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[var(--ds-glass)] border border-[var(--ds-border)] flex items-center justify-center ${color} shrink-0`}>
          <Icon size={17} />
        </div>
        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--ds-text-muted)] leading-snug">{label}</span>
      </div>
      <div className="wallet-stat-value text-xl sm:text-2xl font-extrabold text-[var(--ds-text-primary)] wallet-tabular-nums break-all">{value.toLocaleString?.() ?? value}</div>
    </div>
  )
}
