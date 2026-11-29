import { ArrowRight, LayoutList, RefreshCw } from 'lucide-react'
import type { WalletTransaction } from '../../../services/wallet'
import { TransactionList } from '../TransactionList'

interface RecentTransactionsPanelProps {
  transactions: WalletTransaction[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onViewAll: () => void
  onViewTransaction: (id: string) => void
}

export function RecentTransactionsPanel({ transactions, loading, error, onRetry, onViewAll, onViewTransaction }: RecentTransactionsPanelProps) {
  return (
    <section className="wallet-panel" aria-label="Recent transactions">
      <div className="wallet-panel-head">
        <div className="wallet-panel-title-wrap">
          <div className="wallet-panel-icon"><LayoutList size={18} /></div>
          <div>
            <p className="wallet-panel-kicker">Recent Transactions</p>
            <h2 className="wallet-panel-title">Latest activity</h2>
          </div>
        </div>
        <button type="button" onClick={onViewAll} className="wallet-link-btn">
          View all <ArrowRight size={14} />
        </button>
      </div>
      {error && !loading ? (
        <div className="wallet-inline-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={onRetry} className="wallet-dash-btn wallet-dash-btn--ghost">
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      ) : (
        <TransactionList
          transactions={transactions}
          loading={loading}
          empty={!loading && transactions.length === 0}
          onViewTransaction={onViewTransaction}
        />
      )}
    </section>
  )
}
