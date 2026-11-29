import { CalendarDays, History, RefreshCw, ShieldCheck } from 'lucide-react'

type Props = {
  status: string
  onRefresh: () => void
  refreshing: boolean
  onTransactions: () => void
}

function formatDate(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

export function WalletDashboardHeader({ status, onRefresh, refreshing, onTransactions }: Props) {
  const today = formatDate(new Date())
  const statusLabel = (status || 'active').replace(/_/g, ' ')
  const isActive = (status || 'active').toLowerCase() === 'active'

  return (
    <header className="wallet-dash-header wallet-animate-fade-in" aria-label="Financial dashboard header">
      <div className="wallet-dash-header-top">
        <div className="wallet-dash-title-wrap">
          <div className="wallet-dash-title-icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </div>
          <div>
            <p className="wallet-dash-eyebrow">TikNP Wallet</p>
            <h1 className="wallet-dash-title">Financial Dashboard</h1>
            <p className="wallet-dash-subtitle">Track your coin balance, wallet activity, and purchases in one premium view.</p>
          </div>
        </div>

        <div className="wallet-dash-actions">
          <button type="button" onClick={onTransactions} className="wallet-dash-btn wallet-dash-btn--ghost">
            <History size={15} aria-hidden="true" /> Transactions
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            className="wallet-dash-btn wallet-dash-btn--primary"
            aria-label="Refresh wallet data"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
            {refreshing ? 'Refreshing' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="wallet-dash-meta">
        <span className="wallet-dash-pill wallet-dash-pill--status">
          <span className="wallet-dash-status-dot" data-active={isActive ? 'true' : 'false'} aria-hidden="true" />
          <span className="capitalize">{statusLabel} wallet</span>
        </span>
        <span className="wallet-dash-pill">
          <CalendarDays size={13} aria-hidden="true" />
          <span>{today}</span>
        </span>
      </div>
    </header>
  )
}
