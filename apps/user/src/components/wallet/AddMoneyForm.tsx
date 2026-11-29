import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CreditCard, AlertCircle, Info, ShieldCheck, ArrowRight, Wallet } from 'lucide-react'
import { PaymentMethodCard } from './PackageCard'
import { Button } from '../ui'

type AddMoneyProvider = 'khalti' | 'esewa'

const ADD_MONEY_PROVIDERS: { id: AddMoneyProvider; name: string }[] = [
  { id: 'khalti', name: 'Khalti' },
  { id: 'esewa', name: 'eSewa' },
]

const QUICK_AMOUNTS = [100, 500, 1000, 2000] as const

interface AddMoneyFormProps {
  onSubmit: (provider: AddMoneyProvider, amountNpr: number) => void
  loading?: boolean
  error?: string | null
  className?: string
}

export function AddMoneyForm({
  onSubmit,
  loading = false,
  error = null,
  className = '',
}: AddMoneyFormProps) {
  const navigate = useNavigate()
  const [provider, setProvider] = useState<AddMoneyProvider>('khalti')
  const [amount, setAmount] = useState('')
  const [selectedAmount, setSelectedAmount] = useState<number | null>(null)

  const handleSelectProvider = (p: AddMoneyProvider) => {
    setProvider(p)
  }

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value.replace(/[^0-9]/g, '')
    setAmount(v)
    setSelectedAmount(null)
  }

  const handleQuickAmount = (n: number) => {
    setAmount(String(n))
    setSelectedAmount(n)
  }

  const amountNpr = amount ? Number(amount) : 0
  const valid = amountNpr > 0

  const handleContinue = () => {
    if (!valid || loading) return
    onSubmit(provider, amountNpr)
    navigate('/wallet/recharge', {
      state: { provider },
    })
  }

  return (
    <section className={`wallet-add-money-section ${className}`}>
      <div className="wallet-add-money-card">
        <div className="relative z-10">
          <div className="wallet-add-money-header items-start">
            <div className="w-11 h-11 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)] shrink-0">
              <Wallet size={18} />
            </div>
            <div className="flex-1">
              <h3 className="wallet-add-money-title">Quick Add Money</h3>
              <p className="wallet-add-money-subtitle">
                Pick a provider and amount, then continue to the secure recharge flow.
              </p>
            </div>
          </div>

          <div className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ds-text-muted)] mb-2">Payment provider</p>
            <div className="wallet-provider-select">
              {ADD_MONEY_PROVIDERS.map((p) => (
                <PaymentMethodCard
                  key={p.id}
                  id={p.id}
                  name={p.name}
                  selected={provider === p.id}
                  onSelect={handleSelectProvider}
                />
              ))}
            </div>
          </div>

          <div className="mb-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ds-text-muted)]">Amount (NPR)</p>
              <span className="text-xs text-[var(--ds-text-muted)]">Choose or enter amount</span>
            </div>
            <div className="wallet-amount-inputs">
              <div className="wallet-amount-field">
                <span className="wallet-amount-prefix">NPR</span>
                <input
                  type="text"
                  value={amount}
                  onChange={handleAmountChange}
                  placeholder="0"
                  className="wallet-amount-input"
                  disabled={loading}
                  aria-label="Amount in NPR"
                  inputMode="numeric"
                />
              </div>
            </div>
          </div>

          <div className="wallet-quick-amounts">
            {QUICK_AMOUNTS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleQuickAmount(n)}
                className={`wallet-quick-amount-btn ${
                  selectedAmount === n ? 'wallet-quick-amount-btn--selected' : ''
                } ${loading ? 'opacity-60 cursor-not-allowed' : ''}`}
                disabled={loading}
              >
                NPR {n.toLocaleString()}
              </button>
            ))}
          </div>

          {error && (
            <div className="rounded-xl p-3 bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/20 text-[var(--ds-error)] text-sm flex items-start gap-2 mb-3">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="wallet-add-money-summary">
            <div className="wallet-summary-row">
              <span className="wallet-summary-label">Provider</span>
              <span className="wallet-summary-value capitalize">{provider}</span>
            </div>
            <div className="wallet-summary-row">
              <span className="wallet-summary-label">Amount to add</span>
              <span className="wallet-summary-value">
                {valid ? `NPR ${amountNpr.toLocaleString()}` : '—'}
              </span>
            </div>
            <div className="wallet-summary-row wallet-summary-row--total">
              <span className="wallet-summary-label">Total payable</span>
              <span className="wallet-summary-value">
                {valid ? `NPR ${amountNpr.toLocaleString()}` : '—'}
              </span>
            </div>
          </div>

          <div className="wallet-add-money-fee flex items-center justify-center gap-2 text-center">
            <Info size={14} className="shrink-0 text-[var(--ds-text-muted)]" />
            <span>Coins are credited only after server-side payment verification.</span>
            <ShieldCheck size={14} className="shrink-0 text-[var(--ds-success)]" />
          </div>

          <Button
            onClick={handleContinue}
            disabled={!valid || loading}
            loading={loading}
            className="wallet-add-money-btn wallet-btn-primary w-full py-3 text-base rounded-xl"
          >
            {loading ? 'Processing…' : 'Continue to Payment'}
            {!loading && <ArrowRight size={18} className="ml-2" />}
            {!loading && <CreditCard size={16} className="ml-1 opacity-80" />}
          </Button>
        </div>
      </div>
    </section>
  )
}
