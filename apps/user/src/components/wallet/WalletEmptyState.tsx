import { RefreshCw, LayoutList } from 'lucide-react'
import { Button, EmptyState } from '../ui'

export function WalletEmptyState({ title, desc, action, icon }: { title: string; desc?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <EmptyState title={title} desc={desc} action={action} icon={icon} />
  )
}

export function WalletLoadingPage() {
  return (
    <div className="wallet-page h-full flex min-h-screen">
      <div className="wallet-bg" />
      <div className="flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-full bg-[var(--ds-accent)]/10 flex items-center justify-center text-[var(--ds-accent)] animate-spin">
          <RefreshCw size={20} />
        </div>
        <p className="text-sm text-[var(--ds-text-muted)] mt-3">Loading wallet…</p>
      </div>
    </div>
  )
}

export function TransactionEmptyState({ onViewAll }: { onViewAll?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="empty-state-illustration mb-6">
        <LayoutList size={48} className="text-[var(--ds-text-muted)]" />
      </div>
      <h3 className="text-xl font-semibold text-[var(--ds-text-primary)]">No transactions yet</h3>
      <p className="text-sm mt-2 max-w-sm text-[var(--ds-text-muted)]">Your wallet activity will appear here.</p>
      {onViewAll && (
        <Button variant="outline" onClick={onViewAll} className="mt-6">
          Browse coin packages
        </Button>
      )}
    </div>
  )
}

export function PaymentEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 px-6">
      <div className="empty-state-illustration mb-6">
        <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--ds-accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <line x1="8" y1="21" x2="16" y2="21"></line>
          <line x1="12" y1="17" x2="12" y2="21"></line>
        </svg>
      </div>
      <h3 className="text-xl font-semibold text-[var(--ds-text-primary)]">No purchases yet</h3>
      <p className="text-sm mt-2 max-w-sm text-[var(--ds-text-muted)]">Your coin purchase history will appear here.</p>
    </div>
  )
}
