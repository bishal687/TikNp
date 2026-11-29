import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { walletApi, type CoinPackage, generateIdempotencyKey } from '../services/wallet'
import { FormChevronRightIcon, CoinsIcon, FormCreditCardIcon, FormInfoIcon, RefreshIcon, FormShieldCheckIcon, SparklesIcon, WalletIcon } from '../components/icons'
import { Card, Button, SectionHeader, Badge, Divider } from '../components/ui'
import { PageHero } from '../components/PageArt'

type Provider = 'khalti' | 'esewa'

const PROVIDERS: { id: Provider; name: string }[] = [
  { id: 'khalti', name: 'Khalti' },
  { id: 'esewa', name: 'eSewa' },
]

function PackageCard({ pkg, selected, onSelect }: {
  pkg: CoinPackage
  selected: boolean
  onSelect: (id: string) => void
}) {
  const ratio = pkg.priceNpr > 0 ? pkg.totalCoins / pkg.priceNpr : 0
  return (
    <button
      onClick={() => onSelect(pkg.id)}
      className={`p-4 rounded-[var(--ds-radius-lg)] border transition-colors text-left ${
        selected
          ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)]'
          : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)]'
      }`}
    >
      <div className="w-10 h-10 rounded-[var(--ds-radius-md)] bg-[var(--ds-accent-muted)] flex items-center justify-center mb-3 text-[var(--ds-accent)] shrink-0">
        <CoinsIcon size={20} />
      </div>
      <div className="text-lg md:text-xl lg:text-2xl font-semibold font-bold text-[var(--ds-text-primary)] tn-nums">{pkg.totalCoins.toLocaleString()} coins</div>
      <div className="tn-body-sm text-[var(--ds-text-secondary)]">{pkg.name}</div>
      {pkg.bonusCoins > 0 && (
        <div className="tn-body-sm text-[var(--ds-success)] mt-1">+{pkg.bonusCoins.toLocaleString()} bonus</div>
      )}
      <div className="flex items-baseline gap-1 mt-2">
        <span className="text-xl font-bold text-[var(--ds-accent)] tn-nums">NPR</span>
        <span className="tn-body font-semibold">{pkg.priceNpr.toLocaleString()}</span>
      </div>
      {ratio > 0 && (
        <div className="tn-body-sm text-[var(--ds-text-muted)] mt-2">~{ratio.toFixed(1)} coins/NPR</div>
      )}
    </button>
  )
}

function PaymentMethodCard({ id, name, selected, onSelect }: {
  id: Provider
  name: string
  selected: boolean
  onSelect: (id: Provider) => void
}) {
  return (
    <button
      onClick={() => onSelect(id)}
      className={`flex items-center gap-3 p-4 rounded-[var(--ds-radius-lg)] border transition-colors text-left ${
        selected
          ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)]'
          : 'border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)]'
      }`}
    >
      <div className={`w-12 h-12 rounded-[var(--ds-radius-md)] flex items-center justify-center shrink-0 ${id === 'khalti' ? 'bg-[rgba(108,92,231,0.12)] border border-[rgba(108,92,231,0.35)]' : 'bg-[rgba(26,188,156,0.12)] border border-[rgba(26,188,156,0.35)]'}`}>
        {id === 'khalti' ? (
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
        <div className="tn-body font-semibold text-[var(--ds-text-primary)]">{name}</div>
        <div className="tn-body-sm text-[var(--ds-text-muted)]">{id === 'khalti' ? 'Pay via Khalti wallet' : 'Pay via eSewa wallet'}</div>
      </div>
      {selected && (
        <div className="w-5 h-5 rounded-full border-2 border-[var(--ds-accent)] flex items-center justify-center shrink-0">
          <div className="w-2.5 h-2.5 rounded-full bg-[var(--ds-accent)]" />
        </div>
      )}
    </button>
  )
}

function TrustBadge({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3 p-4 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
      <div className="w-10 h-10 rounded-[var(--ds-radius-md)] bg-[var(--ds-success)/10] flex items-center justify-center shrink-0 text-[var(--ds-success)]">
        {icon}
      </div>
      <div>
        <div className="tn-body font-semibold">{title}</div>
        <div className="tn-body-sm text-[var(--ds-text-muted)]">{desc}</div>
      </div>
    </div>
  )
}

export default function CoinRecharge() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const [packages, setPackages] = useState<CoinPackage[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [provider, setProvider] = useState<Provider>('khalti')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [initiating, setInitiating] = useState(false)

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to recharge coins.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [, p] = await Promise.all([walletApi.getWallet(), walletApi.getPackages()])
      setPackages(p.data)
      if (p.data.length && !selectedId) setSelectedId(p.data[0].id)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) {
        setLoading(false)
        return
      }
      setError(err?.message ?? 'Failed to load packages')
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  const pkg = packages.find((p) => p.id === selectedId) ?? packages[0]

  const bestValuePkg = useMemo(() => {
    if (packages.length === 0) return null
    return packages.reduce((best, cur) => {
      const bestRatio = best.priceNpr > 0 ? best.totalCoins / best.priceNpr : 0
      const curRatio = cur.priceNpr > 0 ? cur.totalCoins / cur.priceNpr : 0
      return curRatio > bestRatio ? cur : best
    }, packages[0])
  }, [packages])

  const continueToPayment = async () => {
    if (!pkg || initiating) return
    setInitiating(true)
    try {
      const idempotencyKey = generateIdempotencyKey(pkg.id, provider)
      const order = await walletApi.createPurchase(pkg.id, provider, idempotencyKey)
      navigate('/wallet/payment', {
        state: {
          packageId: pkg.id,
          coins: pkg.totalCoins,
          priceNpr: pkg.priceNpr,
          provider,
          orderId: order.data.orderId,
        },
      })
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) return
      setError(err?.message ?? 'Failed to start purchase')
    } finally {
      setInitiating(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--ds-bg)]">
        <div className="animate-spin text-[var(--ds-accent)]" style={{ width: 40, height: 40, border: '3px solid var(--ds-border)', borderTopColor: 'var(--ds-accent)', borderRadius: '50%' }} />
      </div>
    )
  }
  if (!isAuthenticated && !isLoading) return null

  if (error && packages.length === 0) {
    return (
      <div className="min-h-dvh bg-[var(--ds-bg)] p-4">
        <div className="max-w-2xl mx-auto">
          <Card className="p-3 md:p-4 lg:p-6">
            <div className="text-center">
              <div className="w-14 h-14 rounded-[var(--ds-radius-lg)] bg-[var(--ds-error)/10] border border-[var(--ds-error)/20] flex items-center justify-center mx-auto mb-4 text-[var(--ds-error)]">
                <CoinsIcon size={24} />
              </div>
              <p className="tn-body text-[var(--ds-error)] mb-4">{error}</p>
              <Button variant="primary" onClick={load}>
                <RefreshIcon size={14} className={initiating ? 'animate-spin' : ''} /> Retry
              </Button>
            </div>
          </Card>
        </div>
      </div>
    )
  }

  const selectedProviderName = provider === 'khalti' ? 'Khalti' : 'eSewa'

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="mb-6">
          <Button variant="ghost" onClick={() => navigate('/wallet')} className="text-[var(--ds-accent)] hover:text-[var(--ds-accent-hover)]">
            <WalletIcon size={13} /> Wallet
            <FormChevronRightIcon size={14} className="text-[var(--ds-text-muted)]" />
            <span className="text-[var(--ds-text-secondary)]">Get TikNP Coins</span>
          </Button>
        </div>

        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Get TikNP Coins"
          subtitle="Choose a package and pay securely with Khalti or eSewa — coins are credited after server-side verification."
        />

        <div className="grid gap-2 md:gap-3 lg:gap-2 md:gap-3 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <Card className="p-5">
              <SectionHeader
                title="Step 1"
                icon={<CoinsIcon size={18} />}
              />
              <div className="grid gap-2 md:gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {packages.map((p) => (
                  <PackageCard
                    key={p.id}
                    pkg={p}
                    selected={p.id === selectedId}
                    onSelect={setSelectedId}
                  />
                ))}
              </div>
              {bestValuePkg && (
                <Badge variant="accent" className="mt-4 inline-flex items-center gap-1">
                  <SparklesIcon size={12} />
                  Best value: {bestValuePkg.name} ({bestValuePkg.totalCoins.toLocaleString()} coins for NPR {bestValuePkg.priceNpr.toLocaleString()})
                </Badge>
              )}
            </Card>

            <Card className="p-5">
              <SectionHeader
                title="Step 2"
                icon={<FormCreditCardIcon size={18} />}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                {PROVIDERS.map((p) => (
                  <PaymentMethodCard
                    key={p.id}
                    id={p.id}
                    name={p.name}
                    selected={provider === p.id}
                    onSelect={setProvider}
                  />
                ))}
              </div>
              <p className="tn-body-sm text-[var(--ds-text-muted)] mt-3">Coins are credited after server-side verification via your selected provider.</p>
            </Card>

            <Card className="p-5">
              <SectionHeader
                title="Secure & transparent"
                icon={<FormShieldCheckIcon size={18} />}
              />
              <div className="grid gap-2 md:gap-3 sm:grid-cols-3">
                <TrustBadge
                  icon={<FormShieldCheckIcon size={15} />}
                  title="Server-side verification"
                  desc="Every purchase is verified on our servers before coins are credited to your wallet."
                />
                <TrustBadge
                  icon={<FormInfoIcon size={15} />}
                  title="Track pending purchases"
                  desc="Check the status of any purchase in your transaction history."
                />
                <TrustBadge
                  icon={<FormInfoIcon size={15} />}
                  title="No duplicate charges"
                  desc="Purchase requests are idempotent — repeated submissions are safely ignored."
                />
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card className="p-5 sticky top-24">
              <SectionHeader
                title="Order Summary"
                icon={<FormCreditCardIcon size={18} />}
              />
              {pkg ? (
                <>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="tn-body text-[var(--ds-text-secondary)]">Coins to receive</span>
                      <span className="tn-body font-semibold text-[var(--ds-text-primary)] tn-nums">{pkg.totalCoins.toLocaleString()}</span>
                    </div>
                    {pkg.bonusCoins > 0 && (
                      <div className="flex justify-between">
                        <span className="tn-body text-[var(--ds-text-secondary)]">Bonus coins</span>
                        <span className="tn-body font-semibold text-[var(--ds-success)]">+{pkg.bonusCoins.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="tn-body text-[var(--ds-text-secondary)]">Payment provider</span>
                      <span className="tn-body font-semibold text-[var(--ds-text-primary)]">{selectedProviderName}</span>
                    </div>
                    <Divider />
                    <div className="flex justify-between">
                      <span className="tn-body font-semibold">Amount payable</span>
                      <span className="text-lg md:text-xl lg:text-2xl font-semibold font-bold text-[var(--ds-accent)] tn-nums">NPR {pkg.priceNpr.toLocaleString()}</span>
                    </div>
                  </div>
                  <p className="tn-body-sm text-[var(--ds-text-muted)] mt-4">Coins are virtual credits for gifts. They are not cash and cannot be withdrawn.</p>
                  <p className="tn-body-sm text-[var(--ds-text-muted)]">Platform fee (10%) is included in the amount shown. This is separate from creator gift revenue sharing.</p>
                  <Button variant="primary" className="w-full mt-4" onClick={continueToPayment} disabled={initiating} loading={initiating}>
                    {initiating ? 'Starting purchase…' : 'Continue to payment'} <FormCreditCardIcon size={16} />
                  </Button>
                </>
              ) : (
                <p className="tn-body text-[var(--ds-text-muted)] text-center py-8">Select a package to see order details.</p>
              )}
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-3 border-t border-[var(--ds-border)] pt-4">
                <div className="min-w-0">
                  <div className="tn-body-sm text-[var(--ds-text-muted)]">Total payable</div>
                  <div className="text-2xl font-extrabold text-[var(--ds-accent)] tn-nums leading-tight">NPR {pkg?.priceNpr.toLocaleString() ?? 0}</div>
                  <div className="tn-body-sm text-[var(--ds-text-muted)]">{pkg?.totalCoins.toLocaleString() ?? 0} coins · {selectedProviderName}</div>
                </div>
                <Button variant="primary" onClick={continueToPayment} disabled={!pkg || initiating} loading={initiating} className="whitespace-nowrap shrink-0">
                  {initiating ? 'Starting…' : 'Buy Coins'}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  )
}