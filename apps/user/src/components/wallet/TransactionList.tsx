import { TransactionRow } from './TransactionRow'
import { TransactionSkeleton } from './WalletSkeleton'
import { TransactionEmptyState } from './WalletEmptyState'

interface TransactionListProps {
  transactions: any[]
  loading: boolean
  empty: boolean
  onViewTransaction: (id: string) => void
  className?: string
}

export function TransactionList({
  transactions,
  loading,
  empty,
  onViewTransaction,
  className = '',
}: TransactionListProps) {
  if (loading) {
    return (
      <div className={`space-y-2 ${className}`}>
        {[1, 2, 3, 4].map((i) => (
          <TransactionSkeleton key={i} className="animate-pulse" />
        ))}
      </div>
    )
  }

  if (empty) {
    return <div className={className}><TransactionEmptyState /></div>
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {transactions.map((tx) => (
        <TransactionRow key={tx.id} tx={tx} onViewTransaction={onViewTransaction} />
      ))}
    </div>
  )
}
