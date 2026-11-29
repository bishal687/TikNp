import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { api } from '../services/api'
import { Button, EmptyState } from '../components/ui'
import { LoadingIcon, RefreshIcon, TrendingIcon, WalletIcon, FormClockIcon, FormBanknoteIcon, BarChartIcon, BackIcon, FormInfoIcon, FormGiftIcon } from '../components/icons'
import { WalletSubpageBanner } from '../components/wallet/dashboard'



export default function Earnings() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [summary, setSummary] = useState<any>(null)
  const [txs, setTxs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to view earnings.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [s, t] = await Promise.all([
        api.get<{ data: any }>('/creator/earnings/summary'),
        api.get<{ data: { items: any[] } }>('/creator/earnings/transactions'),
      ])
      setSummary(s.data)
      setTxs(t.data.items)
    } catch (err: any) {
      if (!(err?.statusCode === 401 || err?.status === 401)) {
        setError(err?.message ?? 'Failed to load earnings')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) load()
  }, [isAuthenticated, load])


  const statusColor = (s: string) => {
    if (s === 'available') return 'text-[var(--ds-success)] bg-[var(--ds-success)]/10'
    if (s === 'pending' || s === 'pending_policy') return 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'
    return 'text-[var(--ds-text-muted)] bg-[var(--ds-surface-elevated)]'
  }

  if (!isAuthenticated && !isLoading) return null

  if (loading) {
    return (
      <div className="wallet-page h-full flex min-h-screen">
        <div className="wallet-bg" />
        <div className="flex-1 flex items-center justify-center"><LoadingIcon size={28} className="text-[var(--ds-accent)] animate-spin" /></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="wallet-page h-full flex min-h-screen">
        <div className="wallet-bg" />
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="wallet-premium-card p-3 md:p-4 lg:p-6 text-center space-y-3 max-w-md w-full">
            <p className="text-sm text-[var(--ds-error)]">{error}</p>
            <Button variant="secondary" onClick={load}><RefreshIcon size={14} /> Retry</Button>
          </div>
        </div>
      </div>
    )
  }

  const totalGiftCoins = summary?.totalGiftCoinsReceived ?? 0
  const totalGifts = summary?.totalGiftsReceived ?? 0
  const allocatedCoins = summary?.allocatedEarningsCoins ?? 0

  return (
    <div className="wallet-page h-full flex min-h-screen">
      <div className="wallet-bg" />
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <div className="wallet-page-shell max-w-6xl">
          <button onClick={() => navigate('/wallet')} className="inline-flex items-center gap-2 text-sm text-[var(--ds-accent-2)] hover:text-[var(--ds-text-primary)] transition w-fit">
            <BackIcon size={16} /> Back to Wallet
          </button>
          <WalletSubpageBanner
            eyebrow="Creator Monetization"
            title="Creator Earnings"
            subtitle="Real gift and earnings records where available, with clear policy limitations."
            icon={<TrendingIcon size={18} />}
            compact
          />

          <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
            <div className="flex items-start gap-3 text-sm text-[var(--ds-text-muted)]">
              <FormInfoIcon size={16} className="text-[var(--ds-warning)] mt-0.5 flex-shrink-0" />
              <p>Earnings data below comes from creator earnings APIs when available. Creator gift commission, payable balance, and payout rules may be pending policy or implementation; trend chart values are illustrative demo data and not real earnings.</p>
            </div>
          </section>

          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="wallet-premium-card p-4 border border-[var(--ds-border)]"><div className="flex items-center gap-2 text-[var(--ds-text-muted)] text-sm mb-1"><FormGiftIcon size="md" color="warning" /> Gift coins</div><p className="text-2xl font-bold tabular-nums text-[var(--ds-text-primary)]">{Number(totalGiftCoins).toLocaleString()}</p><p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">received from gifts (API)</p></div>
            <div className="wallet-premium-card p-4 border border-[var(--ds-border)]"><div className="flex items-center gap-2 text-[var(--ds-text-muted)] text-sm mb-1"><TrendingIcon size={16} className="text-[var(--ds-success)]" /> Allocated</div><p className="text-2xl font-bold tabular-nums text-[var(--ds-success)]">{Number(allocatedCoins).toLocaleString()} coins</p><p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">subject to policy/availability</p></div>
            <div className="wallet-premium-card p-4 border border-[var(--ds-border)]"><div className="flex items-center gap-2 text-[var(--ds-text-muted)] text-sm mb-1"><FormClockIcon size={16} className="text-[var(--ds-warning)]" /> Pending records</div><p className="text-2xl font-bold tabular-nums text-[var(--ds-warning)]">{Number(summary?.pendingAllocationCount ?? 0).toLocaleString()}</p><p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">allocation records (API)</p></div>
            <div className="wallet-premium-card p-4 border border-[var(--ds-border)]"><div className="flex items-center gap-2 text-[var(--ds-text-muted)] text-sm mb-1"><FormBanknoteIcon size={16} className="text-[var(--ds-accent-2)]" /> Payable balance</div><p className="text-2xl font-bold tabular-nums text-[var(--ds-text-primary)]">Unavailable</p><p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">no verified withdrawable balance</p></div>
          </section>

          <div className="grid lg:grid-cols-2 gap-5">
            <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
              <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Earnings sources</h2>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--ds-surface-elevated)]/50 border border-[var(--ds-border)]/50">
                  <div className="flex items-center gap-2"><FormGiftIcon size="md" color="warning" /><span className="text-sm text-[var(--ds-text-primary)]">Gifts</span></div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-[var(--ds-text-primary)]">{Number(totalGiftCoins).toLocaleString()} gift coins</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{Number(totalGifts).toLocaleString()} gift records</p>
                  </div>
                </div>
                <p className="text-xs text-[var(--ds-text-muted)]">Gift activity and creator earnings are tracked separately. Commission, conversion, and payout formulas depend on finalized backend policy.</p>
              </div>
            </section>

            <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
              <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Withdrawal & payouts</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Available for withdrawal</span><span className="font-semibold tabular-nums text-[var(--ds-text-primary)]">Unavailable</span></div>
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Minimum threshold</span><span className="text-[var(--ds-text-muted)]">Pending configuration</span></div>
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Payout status</span><span className="text-[var(--ds-warning)]">Not fully available</span></div>
              </div>
              <div className="flex gap-2 mt-4 flex-wrap">
                <Button onClick={() => navigate('/earnings/withdraw')} className="flex-1 min-w-[140px]"><FormBanknoteIcon size={16} /> Withdrawal</Button>
                <Button variant="secondary" onClick={() => navigate('/wallet/transactions')} className="flex-1 min-w-[140px]">Transactions</Button>
              </div>
              <p className="text-xs text-[var(--ds-text-muted)] mt-3">Withdrawal flows may be demo or limited; no real payout is guaranteed from this screen.</p>
            </section>
          </div>

          <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
            <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Recent earnings activity</h2>
            {txs.length === 0 ? (
              <EmptyState title="No earnings activity yet" desc="Creator earnings records will appear here when available." />
            ) : (
              <div className="space-y-2">
                {txs.map((e: any) => (
                  <div key={e.id} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--ds-surface-elevated)]/50 border border-[var(--ds-border)]/50">
                    <div className="w-9 h-9 rounded-full bg-[var(--ds-warning)]/10 border border-[var(--ds-warning)]/20 flex items-center justify-center"><FormGiftIcon size="md" color="warning" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--ds-text-primary)]">Gift source</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{e.createdAt ? new Date(e.createdAt).toLocaleString() : '—'}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{Number(e.giftCoins ?? 0).toLocaleString()} gift coins (gross)</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-[var(--ds-text-primary)]">{Number(e.allocatedCoins ?? 0).toLocaleString()} allocated</p>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${statusColor(e.status)}`}>{String(e.status || 'unknown')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="wallet-premium-card p-3 md:p-4 border border-[var(--ds-border)]">
            <h2 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Creator actions</h2>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => navigate('/studio')} className="text-xs px-3 py-1.5"><BarChartIcon size={14} /> Creator Studio</Button>
              <Button variant="secondary" onClick={() => navigate('/wallet')} className="text-xs px-3 py-1.5"><WalletIcon size={14} /> Wallet</Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
