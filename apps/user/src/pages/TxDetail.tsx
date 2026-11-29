import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi } from '../services/wallet'
import { BackIcon, ArrowDownLeftIcon, ArrowUpRightIcon } from '../components/icons'
import { Card, Button, Divider } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { StatusBadge } from '../components/wallet/StatusBadge'

export default function TxDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [transaction, setTransaction] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      openAuthModal('login', { message: 'Please log in to view the transaction.' }, `/wallet/tx/${id ?? ''}`)
    }
  }, [isAuthenticated, isLoading, openAuthModal, id])

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const { data } = await walletApi.getReceipt(id)
      setTransaction(data)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setError(err?.message ?? 'Failed to load transaction')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (isAuthenticated) load()
  }, [isAuthenticated, load])

  if (!isAuthenticated && !isLoading) return null
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--ds-bg)]">
        <div className="animate-spin text-[var(--ds-accent)]" style={{ width: 40, height: 40, border: '3px solid var(--ds-border)', borderTopColor: 'var(--ds-accent)', borderRadius: '50%' }} />
      </div>
    )
  }

  if (error || !transaction) {
    return (
      <div className="min-h-dvh bg-[var(--ds-bg)] p-4">
        <div className="max-w-md mx-auto">
          <Card className="p-3 md:p-4 lg:p-6 text-center space-y-3">
            <p className="tn-body text-[var(--ds-error)]">{error || 'Transaction not found'}</p>
            <Button variant="secondary" onClick={() => navigate('/wallet/transactions')}>
              <BackIcon size={14} /> Back to transactions
            </Button>
          </Card>
        </div>
      </div>
    )
  }

  const directionIn = transaction.direction === 'credit'
  const sign = directionIn ? '+' : '-'

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]">
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/wallet/transactions')} className="text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)]">
            <BackIcon size={13} /> Transactions
            <span className="text-[var(--ds-text-muted)]">/</span>
            <span className="text-[var(--ds-text-secondary)]">Receipt</span>
          </Button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Transaction Details"
          subtitle="Verified wallet activity record from your TikNP ledger."
        />

        <Card className="p-5 sm:p-3 md:p-4 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 md:gap-3 mb-6">
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center shadow-md ${
                directionIn ? 'bg-[var(--ds-success)/10] text-[var(--ds-success)]' : 'bg-[var(--ds-error)/10] text-[var(--ds-error)]'
              }`}>
                {directionIn ? <ArrowDownLeftIcon size={24} /> : <ArrowUpRightIcon size={24} />}
              </div>
              <div>
                <h2 className="text-lg md:text-xl lg:text-2xl font-semibold capitalize">{String(transaction.type || '').replace(/_/g, ' ')}</h2>
                <p className="tn-body-sm text-[var(--ds-text-muted)]">{transaction.description || 'Wallet activity'}</p>
              </div>
            </div>
            <StatusBadge status={transaction.status} />
          </div>

          <div className="grid md:grid-cols-2 gap-4 sm:gap-2 md:gap-3 lg:gap-2 md:gap-3">
            <div className="space-y-3">
              <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Transaction ID</div>
                <div className="font-mono tn-body-sm text-[var(--ds-text-muted)] break-all">{transaction.transactionId}</div>
              </div>
              <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Provider reference</div>
                <div className="font-mono tn-body-sm text-[var(--ds-text-muted)] break-all">{transaction.providerReference ?? '—'}</div>
              </div>
              <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Direction</div>
                <div className={`tn-body font-semibold capitalize ${directionIn ? 'text-[var(--ds-success)]' : 'text-[var(--ds-error)]'}`}>{transaction.direction}</div>
              </div>
            </div>
            <div className="space-y-3">
              <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Coin amount</div>
                <div className={`tn-h3 font-bold tn-nums ${directionIn ? 'text-[var(--ds-success)]' : 'text-[var(--ds-error)]'}`}>
                  {sign}{Number(transaction.coins || 0).toLocaleString()} coins
                </div>
              </div>
              {transaction.grossNpr != null && (
                <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Amount (NPR)</div>
                  <div className="text-lg md:text-xl lg:text-2xl font-semibold font-bold tn-nums text-[var(--ds-accent)]">NPR {Number(transaction.grossNpr).toLocaleString()}</div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                {transaction.feeNpr != null && (
                  <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Fee</div>
                    <div className="tn-body font-semibold tn-nums text-[var(--ds-text-muted)]">NPR {Number(transaction.feeNpr).toLocaleString()}</div>
                  </div>
                )}
                {transaction.netNpr != null && (
                  <div className="p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                    <div className="tn-body-sm font-semibold uppercase tracking-wide text-[var(--ds-text-muted)] mb-1">Net</div>
                    <div className="tn-body font-semibold tn-nums text-[var(--ds-text-primary)]">NPR {Number(transaction.netNpr).toLocaleString()}</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-[var(--ds-border)] space-y-2 tn-body-sm">
            <div className="flex items-center justify-between">
              <span className="text-[var(--ds-text-muted)]">Status</span>
              <StatusBadge status={transaction.status} />
            </div>
            <Divider />
            <div className="flex items-center justify-between">
              <span className="text-[var(--ds-text-muted)]">Provider</span>
              <span className="capitalize text-[var(--ds-text-primary)]">{transaction.provider ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--ds-text-muted)]">Date & time</span>
              <span className="text-[var(--ds-text-primary)]">{new Date(transaction.createdAt).toLocaleString()}</span>
            </div>
          </div>
        </Card>

        <div className="flex justify-end mt-4">
          <Button variant="secondary" onClick={() => navigate('/wallet/transactions')}>
            <BackIcon size={14} /> Back to transactions
          </Button>
        </div>
      </main>
    </div>
  )
}