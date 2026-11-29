import { ArrowRight, CreditCard, Gem, History, ReceiptText, Sparkles } from 'lucide-react'

interface WalletActionsPanelProps {
  onBuyCoins: () => void
  onRecharge: () => void
  onTransactions: () => void
  onPaymentHistory: () => void
}

export function WalletActionsPanel({ onBuyCoins, onRecharge, onTransactions, onPaymentHistory }: WalletActionsPanelProps) {
  const actions = [
    { key: 'buy', label: 'Buy Coins', desc: 'Choose a coin package and complete purchase', icon: Gem, onClick: onBuyCoins, primary: true },
    { key: 'recharge', label: 'Recharge Wallet', desc: 'Add money through supported providers', icon: CreditCard, onClick: onRecharge, primary: false },
    { key: 'tx', label: 'View Transactions', desc: 'Review full wallet activity and receipts', icon: History, onClick: onTransactions, primary: false },
    { key: 'pay', label: 'Payment History', desc: 'See coin purchase payment records', icon: ReceiptText, onClick: onPaymentHistory, primary: false },
  ]
  return (
    <section className="wallet-panel" aria-label="Wallet actions">
      <div className="wallet-panel-head">
        <div className="wallet-panel-title-wrap">
          <div className="wallet-panel-icon wallet-panel-icon--teal"><Sparkles size={18} /></div>
          <div>
            <p className="wallet-panel-kicker">Wallet Actions</p>
            <h2 className="wallet-panel-title">Quick access</h2>
          </div>
        </div>
      </div>
      <div className="wallet-actions-grid">
        {actions.map((a) => {
          const Icon = a.icon
          return (
            <button key={a.key} type="button" onClick={a.onClick} className={`wallet-action-card ${a.primary ? 'wallet-action-card--primary' : ''}`}>
              <div className="wallet-action-icon" aria-hidden="true"><Icon size={18} /></div>
              <div className="wallet-action-body">
                <span className="wallet-action-label">{a.label}</span>
                <span className="wallet-action-desc">{a.desc}</span>
              </div>
              <ArrowRight size={16} className="wallet-action-arrow" aria-hidden="true" />
            </button>
          )
        })}
      </div>
    </section>
  )
}
