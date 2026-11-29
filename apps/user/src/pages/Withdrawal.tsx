import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Dialog } from '../components/ui'
import { BackIcon, FormSuccessIcon, FormWarningIcon, BuildingIcon, PhoneIcon, FormBanknoteIcon, FormInfoIcon } from '../components/icons'
import { WalletSubpageBanner } from '../components/wallet/dashboard'

type Method = 'bank' | 'esewa' | 'khalti'
type BankDetails = { holder: string; bank: string; account: string; branch: string }
type EsewaDetails = { name: string; phone: string }
type KhaltiDetails = { name: string; phone: string }

const MIN_THRESHOLD = 2000 // proposed, pending confirmation (demo UI)

export default function Withdrawal() {
  const navigate = useNavigate()
  const [available, setAvailable] = useState(8500)
  const [pending, setPending] = useState(0)
  const [total] = useState(12500)
  const [withdrawn] = useState(4000)

  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<Method | null>(null)
  const [bank, setBank] = useState<BankDetails>({ holder: '', bank: '', account: '', branch: '' })
  const [esewa, setEsewa] = useState<EsewaDetails>({ name: '', phone: '' })
  const [khalti, setKhalti] = useState<KhaltiDetails>({ name: '', phone: '' })

  const [errors, setErrors] = useState<string[]>([])
  const [reviewOpen, setReviewOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [successOpen, setSuccessOpen] = useState(false)
  const [requestRef] = useState(`WD-DEMO-${Date.now().toString().slice(-8)}`)
  const [submittedAmount, setSubmittedAmount] = useState(0)
  const [submittedMethod, setSubmittedMethod] = useState<Method | null>(null)

  const amountNum = Number(amount)
  const validAmount = !isNaN(amountNum) && amountNum > 0

  const validate = (): string[] => {
    const errs: string[] = []
    if (!validAmount) errs.push('Enter a valid positive amount.')
    if (validAmount && amountNum > available) errs.push('Amount exceeds available demo balance.')
    if (validAmount && amountNum < MIN_THRESHOLD) errs.push(`Amount must be at least NPR ${MIN_THRESHOLD.toLocaleString()} (proposed threshold).`)
    if (!method) errs.push('Select a payout method.')
    if (method === 'bank') {
      if (!bank.holder.trim()) errs.push('Account holder name is required.')
      if (!bank.bank.trim()) errs.push('Bank name is required.')
      if (!bank.account.trim()) errs.push('Account number is required.')
    }
    if (method === 'esewa') {
      if (!esewa.name.trim()) errs.push('Registered account name is required.')
      if (!esewa.phone.trim()) errs.push('eSewa mobile number is required.')
    }
    if (method === 'khalti') {
      if (!khalti.name.trim()) errs.push('Registered account name is required.')
      if (!khalti.phone.trim()) errs.push('Khalti mobile number is required.')
    }
    return errs
  }

  const withdrawMax = () => setAmount(String(available))

  const openReview = () => {
    const errs = validate()
    setErrors(errs)
    if (errs.length) return
    setReviewOpen(true)
  }

  const submit = () => {
    if (submitting) return
    const errs = validate()
    if (errs.length) { setErrors(errs); setReviewOpen(false); return }
    setSubmitting(true)
    setTimeout(() => {
      setAvailable(a => a - amountNum)
      setPending(p => p + amountNum)
      setSubmittedAmount(amountNum)
      setSubmittedMethod(method)
      setSubmitting(false)
      setReviewOpen(false)
      setSuccessOpen(true)
      setAmount('')
    }, 1200)
  }

  const maskedAccount = () => {
    if (method === 'bank') return bank.account ? `****${bank.account.slice(-4)}` : '—'
    if (method === 'esewa') return esewa.phone ? esewa.phone.replace(/(\d{3})\d+(\d{2})/, '$1****$2') : '—'
    if (method === 'khalti') return khalti.phone ? khalti.phone.replace(/(\d{3})\d+(\d{2})/, '$1****$2') : '—'
    return '—'
  }

  const methodLabel = (m: Method | null) => {
    if (m === 'bank') return 'Bank Account'
    if (m === 'esewa') return 'eSewa'
    if (m === 'khalti') return 'Khalti'
    return ''
  }

  const remaining = available - (validAmount ? amountNum : 0)

  return (
    <div className="wallet-page h-full flex min-h-screen">
      <div className="wallet-bg" />
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="wallet-page-shell max-w-6xl">
          <button onClick={() => navigate('/earnings')} className="inline-flex items-center gap-2 text-sm text-[var(--ds-accent-2)] hover:text-[var(--ds-text-primary)] transition w-fit">
            <BackIcon size={16} /> Back to Earnings
          </button>
          <WalletSubpageBanner
            eyebrow="Payout Request"
            title="Withdraw Earnings"
            subtitle="Demo withdrawal experience — no real payout is processed."
            icon={<FormBanknoteIcon size={18} />}
            compact
          />

          <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
            <div className="flex items-start gap-3 text-sm text-[var(--ds-text-muted)]">
              <FormInfoIcon size={16} className="text-[var(--ds-warning)] mt-0.5 flex-shrink-0" />
              <p><strong className="text-[var(--ds-text-primary)]">Demo only:</strong> balances, thresholds, payout methods, and submissions shown here are illustrative unless backed by a withdrawal API. No real payout will be processed. Purchased coins are not withdrawable and creator earnings are separate from coin balance.</p>
            </div>
          </section>

          <div className="grid lg:grid-cols-2 gap-5 sm:gap-2 md:gap-3 lg:gap-2 md:gap-3">
            <div className="space-y-4">
              <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
                <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Available earnings (demo)</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[var(--ds-surface-elevated)]/50 rounded-xl p-3 border border-[var(--ds-border)]/50"><p className="text-xs text-[var(--ds-text-muted)]">Available to withdraw</p><p className="text-xl font-bold tabular-nums text-[var(--ds-success)]">NPR {available.toLocaleString()}</p></div>
                  <div className="bg-[var(--ds-surface-elevated)]/50 rounded-xl p-3 border border-[var(--ds-border)]/50"><p className="text-xs text-[var(--ds-text-muted)]">Pending withdrawals</p><p className="text-xl font-bold tabular-nums text-[var(--ds-warning)]">NPR {pending.toLocaleString()}</p></div>
                  <div className="bg-[var(--ds-surface-elevated)]/50 rounded-xl p-3 border border-[var(--ds-border)]/50"><p className="text-xs text-[var(--ds-text-muted)]">Total earnings</p><p className="text-xl font-bold tabular-nums text-[var(--ds-text-primary)]">NPR {total.toLocaleString()}</p></div>
                  <div className="bg-[var(--ds-surface-elevated)]/50 rounded-xl p-3 border border-[var(--ds-border)]/50"><p className="text-xs text-[var(--ds-text-muted)]">Previously withdrawn</p><p className="text-xl font-bold tabular-nums text-[var(--ds-text-muted)]">NPR {withdrawn.toLocaleString()}</p></div>
                </div>
              </div>

              <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
                <div className="flex items-center justify-between mb-2 gap-3">
                  <label className="text-sm font-medium text-[var(--ds-text-primary)]">Withdrawal amount (NPR)</label>
                  <button onClick={withdrawMax} className="text-xs text-[var(--ds-accent-2)] hover:text-[var(--ds-text-primary)] transition">Withdraw maximum</button>
                </div>
                <input type="number" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0" min={0} className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                <p className="text-xs text-[var(--ds-text-muted)] mt-2">Available: NPR {available.toLocaleString()} · Minimum (proposed): NPR {MIN_THRESHOLD.toLocaleString()}</p>
                <p className="text-[10px] text-[var(--ds-text-muted)] mt-1">Minimum threshold is proposed and not finalized.</p>
              </div>

              <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
                <label className="text-sm font-medium mb-2 block text-[var(--ds-text-primary)]">Payout method</label>
                <div className="grid gap-2">
                  {([
                    { id: 'bank', name: 'Bank Account', desc: 'Bank transfer (demo form)', icon: <BuildingIcon size={16} /> },
                    { id: 'esewa', name: 'eSewa', desc: 'eSewa payout (demo form)', icon: <PhoneIcon size={16} /> },
                    { id: 'khalti', name: 'Khalti', desc: 'Khalti payout (demo form)', icon: <PhoneIcon size={16} /> },
                  ] as const).map(m => (
                    <button key={m.id} onClick={() => setMethod(m.id)} className={`w-full flex items-center gap-3 p-3 rounded-xl border transition text-left ${method === m.id ? 'border-[var(--ds-accent)] bg-[rgba(var(--ds-accent-rgb),0.1)]' : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-border-hover)]'}`}>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${method === m.id ? 'border-[var(--ds-accent)]' : 'border-[var(--ds-border-hover)]'}`}>{method === m.id && <div className="w-2.5 h-2.5 rounded-full bg-[var(--ds-accent)]" />}</div>
                      <div className="flex-1"><div className="flex items-center gap-2"><span className="text-sm font-medium text-[var(--ds-text-primary)]">{m.name}</span><span className="text-[var(--ds-text-muted)]">{m.icon}</span></div><p className="text-xs text-[var(--ds-text-muted)]">{m.desc}</p></div>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[var(--ds-text-muted)] mt-2">No provider is connected or approved for production payouts.</p>
              </div>

              {method && (
                <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)] space-y-3">
                  <label className="text-sm font-medium block text-[var(--ds-text-primary)]">Payout account details (demo)</label>
                  {method === 'bank' && (<>
                    <input value={bank.holder} onChange={e => setBank({ ...bank, holder: e.target.value })} placeholder="Account holder name" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                    <input value={bank.bank} onChange={e => setBank({ ...bank, bank: e.target.value })} placeholder="Bank name" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                    <input value={bank.account} onChange={e => setBank({ ...bank, account: e.target.value })} placeholder="Account number" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                    <input value={bank.branch} onChange={e => setBank({ ...bank, branch: e.target.value })} placeholder="Branch (optional)" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                  </>)}
                  {method === 'esewa' && (<>
                    <input value={esewa.name} onChange={e => setEsewa({ ...esewa, name: e.target.value })} placeholder="Registered account name" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                    <input value={esewa.phone} onChange={e => setEsewa({ ...esewa, phone: e.target.value })} placeholder="eSewa mobile number" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                  </>)}
                  {method === 'khalti' && (<>
                    <input value={khalti.name} onChange={e => setKhalti({ ...khalti, name: e.target.value })} placeholder="Registered account name" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                    <input value={khalti.phone} onChange={e => setKhalti({ ...khalti, phone: e.target.value })} placeholder="Khalti mobile number" className="w-full bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-xl px-3 py-2.5 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                  </>)}
                  <p className="text-[10px] text-[var(--ds-text-muted)]">Do not enter real financial details in demo mode.</p>
                </div>
              )}

              {errors.length > 0 && (
                <div className="bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/30 rounded-lg md:rounded-2xl p-3 text-sm space-y-1">
                  {errors.map((er, i) => <p key={i} className="text-[var(--ds-error)] flex items-center gap-1"><FormWarningIcon size={12} /> {er}</p>)}
                </div>
              )}

              <Button onClick={openReview} disabled={submitting} className="w-full">{submitting ? 'Processing...' : 'Review Withdrawal (Demo)'}</Button>
            </div>

            <div className="space-y-4">
              <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
                <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Withdrawal review</h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Amount</span><span className="font-semibold tabular-nums text-[var(--ds-text-primary)]">NPR {validAmount ? amountNum.toLocaleString() : 0}</span></div>
                  <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Payout method</span><span className="text-[var(--ds-text-primary)]">{method ? methodLabel(method) : 'Not selected'}</span></div>
                  <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Account</span><span className="font-mono text-xs text-[var(--ds-text-muted)]">{maskedAccount()}</span></div>
                  <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Fee</span><span className="text-[var(--ds-text-muted)]">None configured (demo)</span></div>
                  <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Processing time</span><span className="text-[var(--ds-text-muted)]">Illustrative only</span></div>
                  <div className="border-t border-[var(--ds-border)]/60 pt-2 flex justify-between"><span className="text-[var(--ds-text-muted)]">Remaining after request</span><span className="font-semibold tabular-nums text-[var(--ds-text-primary)]">NPR {Math.max(0, remaining).toLocaleString()}</span></div>
                </div>
                <p className="text-xs text-[var(--ds-text-muted)] mt-3">No fees, exchange rates, or guaranteed processing times are applied. Creator payout rules are not finalized.</p>
              </div>

              <div className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
                <h3 className="text-sm font-medium mb-2 text-[var(--ds-text-primary)]">Important</h3>
                <ul className="text-xs text-[var(--ds-text-muted)] space-y-1 list-disc pl-4">
                  <li>Purchased coins are not withdrawable.</li>
                  <li>Creator earnings and coin balance are separate.</li>
                  <li>Withdrawal is simulated. No real payout will be processed.</li>
                  <li>Backend withdrawal integration/policy may be incomplete or unavailable.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={reviewOpen} onClose={() => setReviewOpen(false)} title="Confirm withdrawal (demo)">
        <div className="space-y-3">
          <div className="bg-[var(--ds-surface-elevated)]/50 rounded-xl p-3 space-y-2 text-sm border border-[var(--ds-border)]/50">
            <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Amount</span><span className="font-semibold text-[var(--ds-text-primary)]">NPR {amountNum.toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Method</span><span className="text-[var(--ds-text-primary)]">{methodLabel(method)}</span></div>
            <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Account</span><span className="font-mono text-xs text-[var(--ds-text-muted)]">{maskedAccount()}</span></div>
          </div>
          <p className="text-xs text-[var(--ds-text-muted)]">This is a simulated request. No real payout will be processed.</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReviewOpen(false)} disabled={submitting}>Edit</Button>
            <Button onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Confirm Withdrawal'}</Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={successOpen} onClose={() => setSuccessOpen(false)} title="Withdrawal request submitted (demo)">
        <div className="text-center py-4">
          <div className="w-14 h-14 rounded-full bg-[var(--ds-success)]/20 flex items-center justify-center mx-auto mb-3"><FormSuccessIcon size={28} className="text-[var(--ds-success)]" /></div>
          <p className="text-sm text-[var(--ds-text-muted)] mb-1">Reference: {requestRef}</p>
          <p className="text-sm text-[var(--ds-text-muted)]">Amount: NPR {submittedAmount.toLocaleString()} via {methodLabel(submittedMethod)}</p>
          <p className="text-xs text-[var(--ds-text-muted)] mt-2">Status: Pending (demo). No real payout was processed.</p>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => { setSuccessOpen(false); navigate('/earnings') }}>Back to Earnings</Button>
          <Button onClick={() => setSuccessOpen(false)}>Close</Button>
        </div>
      </Dialog>
    </div>
  )
}
