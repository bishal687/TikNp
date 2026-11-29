import { ArrowDownLeft, ArrowUpRight, Coins, Gem, Wallet } from 'lucide-react'
import { AnimatedCounter } from '../AnimatedCounter'

type SparkPoint = { label: string; value: number }

interface WalletSummaryCardsProps {
  balance: number
  totalPurchased: number
  totalSpent: number
  hidden: boolean
  onToggleHidden: () => void
  sparkline: SparkPoint[]
  loading?: boolean
}

function MiniSparkline({ points }: { points: SparkPoint[] }) {
  if (!points.length) return null
  const max = Math.max(...points.map((p) => p.value), 1)
  const w = 120
  const h = 36
  const step = points.length > 1 ? w / (points.length - 1) : w
  const coords = points.map((p, i) => {
    const x = i * step
    const y = h - (p.value / max) * (h - 6) - 3
    return `${x},${y}`
  })
  const area = `0,${h} ${coords.join(' ')} ${w},${h}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="wallet-summary-spark" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <linearGradient id="walletSpark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(13, 148, 136,0.45)" />
          <stop offset="100%" stopColor="rgba(13, 148, 136,0)" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#walletSpark)" />
      <polyline points={coords.join(' ')} fill="none" stroke="var(--ds-accent-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SkeletonCard() {
  return <div className="wallet-summary-card wallet-summary-card--skeleton" aria-hidden="true" />
}

export function WalletSummaryCards({
  balance,
  totalPurchased,
  totalSpent,
  hidden,
  onToggleHidden,
  sparkline,
  loading = false,
}: WalletSummaryCardsProps) {
  if (loading) {
    return (
      <section className="wallet-summary-grid" aria-label="Wallet summary loading">
        {[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}
      </section>
    )
  }

  const netFlow = totalPurchased - totalSpent
  const cards = [
    { key: 'total', title: 'Total Wallet Balance', value: balance, suffix: 'coins', icon: Wallet, tone: 'teal' as const, note: 'Current coin balance', showSpark: sparkline.length > 1, toggle: true },
    { key: 'available', title: 'Available Balance', value: balance, suffix: 'coins', icon: Gem, tone: 'gold' as const, note: 'Ready for gifts and experiences', showSpark: false, toggle: false },
    { key: 'coins', title: 'TikNP Coins Balance', value: balance, suffix: 'coins', icon: Coins, tone: 'teal' as const, note: netFlow >= 0 ? `Net flow +${netFlow.toLocaleString()} coins` : `Net flow ${netFlow.toLocaleString()} coins`, showSpark: false, toggle: false },
    { key: 'activity', title: 'Coin Activity', value: totalPurchased, suffix: 'purchased', icon: ArrowDownLeft, tone: 'violet' as const, note: `${totalSpent.toLocaleString()} coins spent`, showSpark: false, toggle: false, extra: { out: totalSpent } },
  ]

  return (
    <section className="wallet-summary-grid" aria-label="Wallet summary">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <article key={card.key} className={`wallet-summary-card wallet-summary-card--${card.tone}`}>
            <div className="wallet-summary-card-head">
              <div className="wallet-summary-icon" aria-hidden="true"><Icon size={18} /></div>
              {card.toggle ? (
                <button type="button" className="wallet-summary-toggle" onClick={onToggleHidden} aria-label={hidden ? 'Show balance' : 'Hide balance'}>
                  {hidden ? 'Show' : 'Hide'}
                </button>
              ) : card.extra ? (
                <span className="wallet-summary-chip"><ArrowUpRight size={12} /> {card.extra.out.toLocaleString()} out</span>
              ) : null}
            </div>
            <p className="wallet-summary-title">{card.title}</p>
            <p className="wallet-summary-value-row">
              <span className="wallet-summary-value wallet-tabular-nums">
                {hidden && card.toggle ? '•••••' : <AnimatedCounter value={card.value} />}
              </span>
              <span className="wallet-summary-suffix">{card.suffix}</span>
            </p>
            <p className="wallet-summary-note">{card.note}</p>
            {card.showSpark && sparkline.length > 1 && !hidden ? (
              <div className="wallet-summary-spark-wrap"><MiniSparkline points={sparkline} /></div>
            ) : null}
          </article>
        )
      })}
    </section>
  )
}
