import { Eye, EyeOff, Coins, ArrowDownLeft, ArrowUpRight, TrendingUp } from 'lucide-react'
import { AnimatedCounter } from './AnimatedCounter'
import { ActivityStat } from './WalletHeader'
import { Button } from '../ui'

interface WalletBalanceCardProps {
  balance: number
  totalPurchased?: number
  totalSpent?: number
  onToggleVisibility: () => void
  onRecharge: () => void
  hidden: boolean
  nprEquivalent?: string | null
  className?: string
}

export function WalletBalanceCard({
  balance,
  totalPurchased,
  totalSpent,
  onToggleVisibility,
  onRecharge,
  hidden,
  nprEquivalent,
  className = '',
}: WalletBalanceCardProps) {
  return (
    <section className={`wallet-balance-card relative overflow-hidden ${className}`}>
      <div className="wallet-balance-glow" />
      <div className="wallet-balance-light-sweep" />
      <div className="wallet-balance-content p-4 sm:p-5 md:p-7 lg:p-8">
        <div className="relative z-10 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5 sm:gap-6">
          <div className="flex flex-row sm:flex-row items-start sm:items-center gap-3 sm:gap-4 md:gap-6 w-full min-w-0">
            <div className="relative shrink-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] flex items-center justify-center">
                <Coins size={24} className="sm:hidden text-[var(--ds-warning)]" />
                <Coins size={30} className="hidden sm:block text-[var(--ds-warning)]" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-success)]">
                <TrendingUp size={12} className="sm:hidden" />
                <TrendingUp size={14} className="hidden sm:block" />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center flex-wrap gap-2 text-[11px] sm:text-xs md:text-sm text-[var(--ds-text-secondary)] mb-1.5 sm:mb-2">
                <span className="tn-mono font-semibold uppercase tracking-[0.1em] sm:tracking-[0.12em]">Available balance</span>
                <button
                  onClick={onToggleVisibility}
                  className="p-1.5 rounded-lg bg-[var(--ds-glass)] border border-[var(--ds-border)] hover:bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] transition"
                  aria-label={hidden ? 'Show balance' : 'Hide balance'}
                >
                  {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <div className="flex flex-wrap items-end gap-x-2 sm:gap-x-3 gap-y-1">
                <span className="wallet-balance-number wallet-tabular-nums text-3xl sm:text-4xl md:text-5xl lg:text-6xl leading-none break-all">
                  {hidden ? '•••••' : <AnimatedCounter value={balance} />}
                </span>
                <span className="text-xs sm:text-sm md:text-base text-[var(--ds-text-muted)] font-medium mb-0.5 sm:mb-1">TikNP coins</span>
              </div>
              {nprEquivalent && (
                <p className="wallet-balance-npr mt-2 inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-[var(--ds-success)]/10 border border-[var(--ds-success)]/20 text-[var(--ds-success)] text-xs sm:text-sm font-semibold">
                  ≈ NPR {nprEquivalent}
                </p>
              )}
              <p className="text-[11px] sm:text-xs md:text-sm text-[var(--ds-text-muted)] mt-2 sm:mt-3 max-w-xl leading-relaxed">
                Virtual credits for gifts and in-app experiences. Coins are not withdrawable as cash.
              </p>
            </div>
          </div>

          <div className="flex w-full xl:w-auto xl:justify-end">
            <Button
              onClick={onRecharge}
              className="w-full sm:w-auto px-5 sm:px-6 py-3 text-sm md:text-base rounded-xl justify-center"
            >
              Recharge Balance
            </Button>
          </div>
        </div>

        {(totalPurchased !== undefined || totalSpent !== undefined) && (
          <div className="relative z-10 mt-5 sm:mt-6 md:mt-8 border-t border-[var(--ds-border)] pt-4 sm:pt-5 md:pt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4">
            {totalPurchased !== undefined && (
              <ActivityStat label="Coins purchased" value={totalPurchased} icon={ArrowDownLeft} color="text-[var(--ds-success)]" />
            )}
            {totalSpent !== undefined && (
              <ActivityStat label="Coins spent" value={totalSpent} icon={ArrowUpRight} color="text-[var(--ds-accent-2)]" />
            )}
          </div>
        )}
      </div>
    </section>
  )
}
