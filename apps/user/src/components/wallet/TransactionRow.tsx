import { ArrowDownLeft, ArrowUpRight, Gift, TrendingUp, ShoppingBag, Receipt } from 'lucide-react'
import { Link } from 'react-router-dom'
import { StatusBadge } from './StatusBadge'

type TxDirection = 'credit' | 'debit'

interface TransactionRowProps {
  tx: {
    id: string
    type: string
    direction: TxDirection
    coins: number
    grossNpr: number | null
    status: string
    providerReference: string | null
    createdAt: string
    description: string
  }
  onViewTransaction: (id: string) => void
}

const TYPE_ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  purchase: ShoppingBag,
  gift_sent: Gift,
  gift_received: Gift,
  earnings: TrendingUp,
  refund: ArrowUpRight,
}

const TYPE_LABELS: Record<string, string> = {
  purchase: 'Coin Purchase',
  gift_sent: 'Gift Sent',
  gift_received: 'Gift Received',
  earnings: 'Earnings',
  refund: 'Refund',
}

export function TransactionRow({ tx, onViewTransaction }: TransactionRowProps) {
  const Icon = TYPE_ICONS[tx.type] || Receipt
  const sign = tx.direction === 'credit' ? '+' : '-'
  const isIncoming = tx.direction === 'credit'
  const date = new Date(tx.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  const title = TYPE_LABELS[tx.type] || tx.type.replace(/_/g, ' ')

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault()
    onViewTransaction(tx.id)
  }

  return (
    <Link
      to={`/wallet/tx/${tx.id}`}
      onClick={handleClick}
      className="wallet-tx-row group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
    >
      <div className={`wallet-tx-icon ${isIncoming ? 'wallet-tx-icon--credit' : 'wallet-tx-icon--debit'}`}>
        <Icon size={16} />
      </div>
      <div className="wallet-tx-content flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-0.5">
          <h4 className="wallet-tx-title capitalize">{title}</h4>
          <StatusBadge status={tx.status} className="flex-shrink-0" />
        </div>
        <p className="wallet-tx-meta truncate">{tx.description || 'Wallet activity'}</p>
        <p className="wallet-tx-meta truncate opacity-80">{date}</p>
      </div>
      <div className="text-right flex-shrink-0 max-w-[45%] sm:max-w-none">
        <p className={`wallet-tx-amount ${isIncoming ? 'wallet-tx-amount--credit' : 'wallet-tx-amount--debit'}`}>
          {sign}{Math.abs(tx.coins).toLocaleString()} <span className="hidden xs:inline sm:inline">coins</span>
        </p>
        {tx.grossNpr !== null && tx.grossNpr !== undefined && (
          <p className="wallet-tx-money">NPR {tx.grossNpr.toLocaleString()}</p>
        )}
      </div>
      <ArrowDownLeft className="hidden md:block opacity-0 group-hover:opacity-100 transition text-[var(--ds-text-muted)] rotate-[-135deg]" size={14} aria-hidden="true" />
    </Link>
  )
}
