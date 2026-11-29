import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi, type WalletProvider } from '../services/wallet'
import { BackIcon, FormSuccessIcon, XCircleIcon, FormBanIcon, FormClockIcon } from '../components/icons'
import { Card, Button, Badge } from '../components/ui'
import { PageHero } from '../components/PageArt'

type ResultStatus = 'verifying' | 'success' | 'failed' | 'cancelled' | 'pending'

interface OrderState {
  orderId: string
  status: string
  provider: WalletProvider
  amountNpr: number
  coinsToGrant: number
  createdAt: string
}

export default function PaymentResult() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [result, setResult] = useState<ResultStatus>('verifying')
  const [order, setOrder] = useState<OrderState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [verified, setVerified] = useState(false)

  const queryOrderId = searchParams.get('orderId')
  const queryProvider = (searchParams.get('provider') as WalletProvider) ?? 'khalti'
  const st = (location.state as { orderId?: string; provider?: string } | null) ?? null

  const orderId = queryOrderId ?? st?.orderId ?? null
  const provider = queryProvider ?? st?.provider ?? 'khalti'

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to view your payment result.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const fetchOrder = useCallback(async () => {
    if (!orderId) return
    try {
      const data = await walletApi.getOrder(orderId)
      setOrder({
        orderId: data.data.orderId,
        status: data.data.status,
        provider: data.data.provider as WalletProvider,
        amountNpr: data.data.amountNpr,
        coinsToGrant: data.data.coinsToGrant,
        createdAt: data.data.createdAt,
      })
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setError(err?.message ?? 'Failed to load order')
    }
  }, [orderId])

  const verify = useCallback(async () => {
    if (!orderId || verified) return
    setVerified(true)
    try {
      const data = await walletApi.verifyPayment(orderId, provider)
      if (data.data.status === 'SUCCESS') {
        setResult('success')
      } else {
        setResult('failed')
      }
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setResult('failed')
      setError(err?.message ?? 'Verification failed')
    } finally {
      setVerified(false)
    }
  }, [orderId, provider, verified])

  useEffect(() => {
    if (!orderId) {
      setResult('failed')
      setError('No order reference found')
      return
    }
    fetchOrder()
    verify()
  }, [orderId, fetchOrder, verify])

  const providerLabel = provider === 'khalti' ? 'Khalti' : 'eSewa'

  const statusLabel = (s: ResultStatus): string => {
    switch (s) {
      case 'success': return 'Payment Successful'
      case 'failed': return 'Payment Failed'
      case 'cancelled': return 'Payment Cancelled'
      case 'pending': return 'Payment Pending'
      default: return 'Verifying Payment'
    }
  }

  const statusDesc = (s: ResultStatus): string => {
    switch (s) {
      case 'success': return 'Your coins have been credited to your wallet after server-side verification.'
      case 'failed': return 'The payment could not be completed. No coins were credited.'
      case 'cancelled': return 'You cancelled the payment.'
      case 'pending': return 'Your payment is being processed. Please check back shortly.'
      default: return 'We are verifying your payment with the provider.'
    }
  }

  const IconMap: Record<ResultStatus, typeof FormClockIcon> = {
    verifying: FormClockIcon,
    success: FormSuccessIcon,
    failed: XCircleIcon,
    cancelled: FormBanIcon,
    pending: FormClockIcon,
  }
  const ResultIcon = IconMap[result]

  if (!isAuthenticated && !isLoading) {
    return null
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]">
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/wallet')} className="text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)]">
            <BackIcon size={13} /> Wallet
            <span className="text-[var(--ds-text-muted)]">/</span>
            <span className="text-[var(--ds-text-secondary)]">Payment Result</span>
          </Button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Payment Result"
          subtitle="Your payment is verified server-side before any coins are credited."
        />

        <Card className="p-3 md:p-4 lg:p-6 sm:p-8 text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg ${
            result === 'success'
              ? 'bg-[var(--ds-success)/10] text-[var(--ds-success)]'
              : result === 'failed' || result === 'cancelled'
                ? 'bg-[var(--ds-error)/10] text-[var(--ds-error)]'
                : 'bg-[var(--ds-accent)/10] text-[var(--ds-accent)]'
          }`}>
            <ResultIcon size={32} className={result === 'verifying' ? 'animate-spin' : ''} />
          </div>
          <h2 className="text-lg md:text-xl lg:text-2xl font-semibold">{statusLabel(result)}</h2>
          <p className="tn-body text-[var(--ds-text-secondary)] mt-2 max-w-md mx-auto">{statusDesc(result)}</p>
        </Card>

        {order && (
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)]">Order details</span>
              <Badge variant={order.status.toLowerCase() === 'success' ? 'success' : order.status.toLowerCase() === 'failed' ? 'error' : 'default'}>{order.status}</Badge>
            </div>
            <div className="space-y-2 tn-body-sm">
              <div className="flex justify-between py-1.5 border-b border-[var(--ds-border)]">
                <span className="text-[var(--ds-text-muted)]">Coins</span>
                <span className="font-semibold text-[var(--ds-text-primary)] tn-nums">{order.coinsToGrant.toLocaleString()} coins</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--ds-border)]">
                <span className="text-[var(--ds-text-muted)]">Amount paid</span>
                <span className="font-semibold text-[var(--ds-accent)] tn-nums">NPR {order.amountNpr.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--ds-border)]">
                <span className="text-[var(--ds-text-muted)]">Provider</span>
                <span className="capitalize text-[var(--ds-text-primary)]">{providerLabel}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--ds-border)]">
                <span className="text-[var(--ds-text-muted)]">Order reference</span>
                <span className="font-mono text-xs text-[var(--ds-text-muted)] truncate max-w-[220px]">{order.orderId}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[var(--ds-text-muted)]">Date</span>
                <span className="tn-body-sm text-[var(--ds-text-muted)]">{new Date(order.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </Card>
        )}

        {error && (
          <div className="rounded-[var(--ds-radius-lg)] p-3 bg-[var(--ds-error)/10] border border-[var(--ds-error)/20] text-[var(--ds-error)] tn-body-sm" role="alert">
            {error}
          </div>
        )}

        <div className="flex flex-wrap gap-2 justify-center mt-4">
          {result === 'success' && (
            <Button onClick={() => navigate('/wallet')} className="px-6">Return to Wallet</Button>
          )}
          {(result === 'failed' || result === 'cancelled') && (
            <div className="flex gap-2 flex-wrap justify-center">
              <Button onClick={() => navigate('/wallet/recharge')} className="px-6">Try Again</Button>
              <Button variant="secondary" onClick={() => navigate('/wallet')} className="px-6">Return to Wallet</Button>
            </div>
          )}
          {(result === 'verifying' || result === 'pending') && (
            <Button variant="secondary" onClick={() => navigate('/wallet')} className="px-6">Return to Wallet</Button>
          )}
        </div>
      </main>
    </div>
  )
}