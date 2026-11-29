import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi, generateIdempotencyKey, type WalletProvider } from '../services/wallet'
import { BackIcon, CoinsIcon, FormShieldCheckIcon, FormCreditCardIcon, LoadingIcon, FormSendIcon } from '../components/icons'
import { Card, Button, Divider } from '../components/ui'
import { PageHero } from '../components/PageArt'

type PayStep = 'ready' | 'creating' | 'redirecting' | 'error'

interface PaymentState {
  packageId: string
  coins: number
  priceNpr: number
  provider: WalletProvider
  orderId?: string
}

export default function PaymentReview() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [step, setStep] = useState<PayStep>('ready')
  const [error, setError] = useState<string | null>(null)

  const st = (location.state as PaymentState | null) ?? null
  // Keep one key for this checkout so retries cannot create another order.
  const idempotencyKey = useRef(st ? generateIdempotencyKey(st.packageId, st.provider) : '')

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to complete your purchase.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const providerLabel = st?.provider === 'khalti' ? 'Khalti' : 'eSewa'

  const pay = useCallback(async () => {
    if (!st) return
    setStep('creating')
    setError(null)
    try {
      let orderId = st.orderId
      if (!orderId) {
        const order = await walletApi.createPurchase(st.packageId, st.provider, idempotencyKey.current)
        orderId = order.data.orderId
      }
      setStep('redirecting')

      if (st.provider === 'khalti') {
        const init = await walletApi.initiateKhalti(orderId)
        window.location.href = init.data.paymentUrl
      } else {
        const init = await walletApi.initiateEsewa(orderId)
        const form = document.createElement('form')
        form.method = 'POST'
        form.action = init.data.formUrl
        Object.entries(init.data.fields).forEach(([k, v]) => {
          const input = document.createElement('input')
          input.type = 'hidden'
          input.name = k
          input.value = String(v ?? '')
          form.appendChild(input)
        })
        document.body.appendChild(form)
        form.submit()
      }
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setStep('error')
      setError(err?.message ?? 'Payment initiation failed')
    }
  }, [st])

  const retry = useCallback(() => {
    setStep('ready')
    setError(null)
  }, [])

  if (!st) {
    return (
      <div className="min-h-dvh bg-[var(--ds-bg)] p-4">
        <div className="max-w-md mx-auto">
          <Card className="p-3 md:p-4 lg:p-6 text-center space-y-4">
            <p className="tn-body text-[var(--ds-error)]">No package selected.</p>
            <Button variant="secondary" onClick={() => navigate('/wallet/recharge')}>
              <BackIcon size={14} /> Back to Recharge
            </Button>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]">
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/wallet/recharge')} className="text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)]">
            <BackIcon size={13} /> Recharge
            <span className="text-[var(--ds-text-muted)]">/</span>
            <span className="text-[var(--ds-text-secondary)]">Review Payment</span>
          </Button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Complete Your Purchase"
          subtitle="Review your order and continue with server-verified Khalti or eSewa payment."
        />

        <div className="grid lg:grid-cols-2 gap-2 md:gap-3 lg:gap-2 md:gap-3">
          <section>
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-4">
                <FormShieldCheckIcon size={18} className="text-[var(--ds-success)]" />
                <span className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-secondary)]">Order summary</span>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)] mb-4">
                <div className="w-10 h-10 rounded-full bg-[var(--ds-accent-muted)] flex items-center justify-center text-[var(--ds-accent)]">
                  <CoinsIcon size={20} />
                </div>
                <div className="flex-1">
                  <p className="tn-body-sm font-medium text-[var(--ds-text-primary)]">Coin package</p>
                  <p className="tn-body-sm text-[var(--ds-text-muted)]">{st.coins.toLocaleString()} coins</p>
                </div>
                <span className="tn-body font-bold text-[var(--ds-accent)] tn-nums">NPR {st.priceNpr.toLocaleString()}</span>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[var(--ds-text-secondary)]">Coins to receive</span>
                  <span className="font-semibold text-[var(--ds-text-primary)] tn-nums">{st.coins.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ds-text-secondary)]">Amount payable</span>
                  <span className="font-bold text-[var(--ds-accent)] tn-nums">NPR {st.priceNpr.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ds-text-secondary)]">Payment provider</span>
                  <span className="capitalize text-[var(--ds-text-primary)]">{providerLabel}</span>
                </div>
              </div>
              <Divider className="my-4" />
              <p className="tn-body-sm text-[var(--ds-text-muted)] leading-relaxed">
                Coins are virtual credits used on TikNP. They are not cash and cannot be withdrawn. Payment is verified server-side before crediting.
              </p>
            </Card>
          </section>

          <section>
            <Card className="p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-4">
                <FormCreditCardIcon size={18} className="text-[var(--ds-accent)]" />
                <span className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-secondary)]">Payment method</span>
              </div>
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-3 p-4 rounded-[var(--ds-radius-lg)] border border-[var(--ds-accent)] bg-[var(--ds-accent-muted)]">
                  <div className={`w-10 h-10 rounded-[var(--ds-radius-md)] flex items-center justify-center shrink-0 ${st.provider === 'khalti' ? 'bg-[rgba(108,92,231,0.12)] border border-[rgba(108,92,231,0.35)]' : 'bg-[rgba(26,188,156,0.12)] border border-[rgba(26,188,156,0.35)]'}`}>
                    {st.provider === 'khalti' ? (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 17l10 5 10-5" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                    ) : (
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <path d="M3 9a18 18 0 0 0 1.8 0.6M3 15a18 18 0 0 0 1.8 1.2M3 21a18 18 0 0 0 1.8 1.8" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="tn-body font-semibold text-[var(--ds-text-primary)]">{providerLabel}</div>
                    <div className="tn-body-sm text-[var(--ds-text-muted)]">{st.provider === 'khalti' ? 'Pay via Khalti wallet' : 'Pay via eSewa wallet'}</div>
                  </div>
                  <div className="w-5 h-5 rounded-full border-2 border-[var(--ds-accent)] flex items-center justify-center shrink-0">
                    <div className="w-2.5 h-2.5 rounded-full bg-[var(--ds-accent)]" />
                  </div>
                </div>
              </div>

              <div className="mt-auto pt-4 border-t border-[var(--ds-border)] space-y-3">
                {step === 'creating' && (
                  <div className="flex flex-col items-center gap-2 text-center py-2">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[var(--ds-accent)/10] text-[var(--ds-accent)]">
                      <LoadingIcon size={18} className="animate-spin" />
                    </div>
                    <p className="tn-body-sm text-[var(--ds-text-muted)]">Creating your order…</p>
                  </div>
                )}
                {step === 'redirecting' && (
                  <div className="flex flex-col items-center gap-2 text-center py-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-[var(--ds-accent)/10] text-[var(--ds-accent)]">
                      <FormSendIcon size={18} />
                    </div>
                    <p className="tn-body-sm text-[var(--ds-text-muted)]">Redirecting to {providerLabel}…</p>
                    <p className="tn-body-sm text-[var(--ds-text-muted)]/70">Please complete the payment on {providerLabel}.</p>
                  </div>
                )}
                {step === 'error' && (
                  <div className="rounded-[var(--ds-radius-lg)] p-3 bg-[var(--ds-error)/10] border border-[var(--ds-error)/20] text-[var(--ds-error)] tn-body-sm">{error}</div>
                )}
                {step === 'ready' && (
                  <Button onClick={pay} className="w-full py-3" disabled={step !== 'ready'}>
                    Pay now via {providerLabel}
                  </Button>
                )}
                {step === 'error' && (
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={retry} className="flex-1">Try again</Button>
                    <Button variant="secondary" onClick={() => navigate('/wallet/recharge')} className="flex-1">Back</Button>
                  </div>
                )}
              </div>
            </Card>
          </section>
        </div>
      </main>
    </div>
  )
}