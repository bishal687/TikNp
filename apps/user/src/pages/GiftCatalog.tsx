import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { api } from '../services/api'
import { Button, EmptyState, IconButton } from '../components/ui'
import { CoinsIcon, RefreshIcon, FormErrorIcon, LoadingIcon, BackIcon, HistoryIcon, FormGiftIcon } from '../components/icons'
import { PageHero } from '../components/PageArt'

type GiftItem = {
  id: string
  name: string
  description?: string | null
  coinPrice: number
  imageUrl?: string | null
  animationUrl?: string | null
  category?: string
  rarity?: 'common' | 'rare' | 'epic' | 'legendary' | 'exclusive' | string
  isLimited?: boolean
  collection?: string | null
  availableFrom?: string | null
  availableUntil?: string | null
  sortOrder?: number
}

type GiftCategory = { id: string; name: string; slug: string }

type GiftHistoryItem = {
  id: string
  giftName: string
  giftImageUrl?: string | null
  coinAmount: number
  direction: 'sent' | 'received'
  counterparty: { id: string | null; username: string | null }
  sessionRef?: string | null
  createdAt: string
}

type WalletData = {
  balance: number
  currency: string
  status: string
  walletId: string
}

export default function GiftCatalog() {
  const { isAuthenticated } = useRequireAuth()
  const navigate = useNavigate()

  const [gifts, setGifts] = useState<GiftItem[]>([])
  const [categories, setCategories] = useState<GiftCategory[]>([])
  const [history, setHistory] = useState<GiftHistoryItem[]>([])
  const [historyTab, setHistoryTab] = useState<'sent' | 'received'>('sent')
  const [selectedGiftId, setSelectedGiftId] = useState<string | null>(null)
  const [balance, setBalance] = useState<number | null>(null)
  const [balanceLoaded, setBalanceLoaded] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [rarityFilter, setRarityFilter] = useState('All')
  const [historyLoaded, setHistoryLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error] = useState<string | null>(null)

  const pillActive: React.CSSProperties = { background: 'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow: '0 0 16px rgba(242,56,104,0.45)' }
  const gift = gifts.find((g) => g.id === selectedGiftId)

  const fetchGifts = useCallback(async () => {
    try {
      const params = new URLSearchParams()
      if (categoryFilter !== 'All') params.set('category', categoryFilter)
      if (rarityFilter !== 'All') params.set('rarity', rarityFilter)
      const qs = params.toString()
      const res = await api.get<{ data: { items: GiftItem[] } }>(`/gifts/catalog${qs ? `?${qs}` : ''}`)
      setGifts(Array.isArray(res.data?.items) ? res.data.items : [])
    } catch {
      setGifts([])
    }
  }, [categoryFilter, rarityFilter])

  const fetchCategories = useCallback(async () => {
    try {
      const res = await api.get<{ data: GiftCategory[] }>('/gifts/categories')
      setCategories(Array.isArray(res.data) ? res.data : [])
    } catch { setCategories([]) }
  }, [])

  const fetchHistory = useCallback(async (dir: 'sent' | 'received') => {
    if (!isAuthenticated) { setHistoryLoaded(true); return }
    try {
      const res = await api.get<{ data: { items: GiftHistoryItem[] } }>(`/gifts/history/${dir}?limit=30`)
      setHistory(Array.isArray(res.data?.items) ? res.data.items : [])
      setHistoryLoaded(true)
    } catch { setHistory([]); setHistoryLoaded(true) }
  }, [isAuthenticated])

  const fetchWallet = useCallback(async () => {
    if (!isAuthenticated) {
      setBalanceLoaded(true)
      return
    }
    try {
      const res = await api.get<{ data: WalletData }>('/wallet')
      setBalance(typeof res.data?.balance === 'number' ? res.data.balance : null)
      setBalanceLoaded(true)
    } catch {
      setBalanceLoaded(true)
      setBalance(null)
    }
  }, [isAuthenticated])

  useEffect(() => {
    setLoading(true)
    Promise.all([fetchGifts(), fetchCategories(), fetchWallet(), fetchHistory(historyTab)])
      .finally(() => setLoading(false))
  }, [fetchGifts, fetchCategories, fetchWallet, fetchHistory, historyTab])

  useEffect(() => { void fetchGifts() }, [fetchGifts])

  const rarityBadge = (r?: string) => {
    const map: Record<string, string> = {
      common: 'text-[var(--ds-text-muted)] border-[var(--ds-border)]',
      rare: 'text-[#25F4EE] border-[rgba(37,244,238,0.4)]',
      epic: 'text-[#B388FF] border-[rgba(179,136,255,0.4)]',
      legendary: 'text-[#FFD97A] border-[rgba(255,217,122,0.45)]',
      exclusive: 'text-[#FF4FD8] border-[rgba(255,79,216,0.45)]',
    }
    const key = (r ?? 'common').toLowerCase()
    return map[key] ?? map.common
  }

  const handleRecharge = () => {
    navigate('/wallet/recharge')
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-[var(--ds-bg)] flex items-center justify-center">
        <LoadingIcon className="w-10 h-10 animate-spin text-[var(--ds-accent)]" />
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)]">
      <div className="sticky top-0 z-20 bg-[var(--ds-bg)]/80 border-b border-[var(--ds-border)] px-4 md:px-6 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button onClick={() => navigate('/explore')} className="p-2 rounded-full hover:bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] transition" aria-label="Back">
              <BackIcon size={18} />
            </button>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 pl-4 border-l border-[var(--ds-border)]">
              <CoinsIcon size={16} style={{color:'#FFD97A', filter:'drop-shadow(0 0 6px rgba(255,217,122,0.5))'}} />
              <span className="text-sm font-semibold tabular-nums" style={{color:'#FFD97A'}}>
                {balanceLoaded && balance !== null ? balance.toLocaleString() : '—'} coins
              </span>
            </div>
            <Button variant="secondary" onClick={handleRecharge} className="text-xs px-3 py-1.5">
              <CoinsIcon size={12} /> Recharge
            </Button>
            {isAuthenticated && (
              <IconButton label="Refresh" onClick={() => {
                void fetchGifts()
                void fetchWallet()
                void fetchHistory(historyTab)
              }}>
                <RefreshIcon size={18} />
              </IconButton>
            )}
          </div>
        </div>
      </div>

      <div className="px-4 md:px-6 py-6 max-w-7xl mx-auto">
        <PageHero
          variant="coin"
          compact
          eyebrow="TikNP Wallet"
          title="Gift Catalog"
          subtitle="Browse available gifts and your gift activity."
          className="mb-6"
        />
        {error && (
          <div className="rounded-xl bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/20 p-4 mb-6 flex items-center gap-3">
            <FormErrorIcon size={18} className="text-[var(--ds-error)]" />
            <span className="text-[var(--ds-error)] text-sm">{error}</span>
          </div>
        )}

        <div className="grid md:grid-cols-12 gap-2 md:gap-3 lg:gap-2 md:gap-3">
          <div className="md:col-span-7 space-y-6">
            <div className="glass-panel border border-[var(--ds-border)] p-5 rounded-lg md:rounded-2xl">
              <h2 className="font-semibold text-[var(--ds-text-primary)] mb-4 flex items-center gap-2">
                <FormGiftIcon size="md" color="accent" />
                Gift catalogue
              </h2>

              <div className="flex flex-wrap gap-2 mb-2">
                <button
                  onClick={() => setCategoryFilter('All')}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap ${
                    categoryFilter === 'All'
                      ? 'text-white'
                      : 'bg-[var(--ds-surface)]/50 border border-[var(--ds-border)] text-[var(--ds-text-muted)] hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]'
                  }`}
                  style={categoryFilter === 'All' ? pillActive : undefined}
                >All</button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setCategoryFilter(c.slug)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition whitespace-nowrap ${
                      categoryFilter === c.slug
                        ? 'text-white'
                        : 'bg-[var(--ds-surface)]/50 border border-[var(--ds-border)] text-[var(--ds-text-muted)] hover:bg-[var(--ds-surface)] hover:text-[var(--ds-text-primary)]'
                    }`}
                    style={categoryFilter === c.slug ? pillActive : undefined}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                {['All', 'common', 'rare', 'epic', 'legendary', 'exclusive'].map((r) => (
                  <button
                    key={r}
                    onClick={() => setRarityFilter(r)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide transition border ${rarityBadge(r === 'All' ? 'common' : r)} ${rarityFilter === r ? 'bg-[var(--ds-surface-elevated)]' : 'opacity-60 hover:opacity-100'}`}
                  >{r === 'All' ? 'Any rarity' : r}</button>
                ))}
              </div>

              {gifts.length === 0 ? (
                <EmptyState title="No gifts available" desc="Try another category or rarity." />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {gifts.map((g) => {
                    const active = selectedGiftId === g.id
                    return (
                      <button
                        key={g.id}
                        onClick={() => setSelectedGiftId(g.id)}
                        className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all hover:-translate-y-0.5 ${
                          active
                            ? 'text-white'
                            : 'border-[var(--ds-border)] hover:border-[rgba(242,56,104,0.45)] hover:bg-[var(--ds-surface)] hover:shadow-[0_6px_20px_rgba(242,56,104,0.15)]'
                        }`}
                        style={active ? { borderColor: 'rgba(242,56,104,0.7)', background: 'linear-gradient(160deg, rgba(242,56,104,0.18), rgba(179,136,255,0.1))', boxShadow: '0 0 22px rgba(242,56,104,0.35), inset 0 1px 0 rgba(255,255,255,0.08)' } : undefined}
                      >
                        <div className="w-14 h-14 rounded-xl bg-[#0e0a1a] flex items-center justify-center overflow-hidden mb-2 relative" style={{boxShadow:'0 0 0 1px rgba(255,255,255,0.06), 0 6px 18px rgba(0,0,0,0.4)'}}>
                          {g.imageUrl ? (
                            <img src={g.imageUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <FormGiftIcon size="2xl" />
                          )}
                          {g.isLimited && (
                            <span className="absolute top-1 right-1 text-[8px] font-bold uppercase bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] px-1 rounded">Limited</span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[var(--ds-text-primary)] truncate w-full text-center leading-tight">{g.name}</p>
                        <span className={`text-[9px] font-semibold uppercase tracking-wide border rounded-full px-1.5 ${rarityBadge(g.rarity)}`}>{g.rarity ?? 'common'}</span>
                        <span className="text-[10px] font-bold tabular-nums" style={{color:'#FFD97A', textShadow:'0 0 10px rgba(255,217,122,0.4)'}}>{g.coinPrice}</span>
                        <span className="text-[10px] text-[var(--ds-text-muted)]">coins</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col gap-2 md:gap-3 lg:gap-2 md:gap-3 min-h-[400px]">
            {selectedGiftId && gift && (
              <div className="glass-panel border p-5 rounded-lg md:rounded-2xl" style={{borderColor:'rgba(255,201,77,0.3)', boxShadow:'0 8px 30px rgba(255,201,77,0.08), inset 0 1px 0 rgba(255,255,255,0.06)'}}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-[var(--ds-text-primary)]">Gift details</h3>
                  <button
                    onClick={() => setSelectedGiftId(null)}
                    className="p-1.5 rounded hover:bg-[var(--ds-surface)] text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)] transition"
                    aria-label="Clear selection"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-16 h-16 rounded-xl bg-[#0e0a1a] flex items-center justify-center overflow-hidden" style={{boxShadow:'0 0 0 1px rgba(255,201,77,0.35), 0 8px 24px rgba(255,201,77,0.2)'}}>
                    {gift.imageUrl ? (
                      <img src={gift.imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <FormGiftIcon size="3xl" color="accent" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--ds-text-primary)] truncate">{gift.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{gift.description ?? 'No description'}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {gift.category && (
                        <span className="text-[10px] text-[var(--ds-accent)] font-medium">{gift.category}</span>
                      )}
                      <span className={`text-[9px] font-semibold uppercase tracking-wide border rounded-full px-1.5 ${rarityBadge(gift.rarity)}`}>{gift.rarity ?? 'common'}</span>
                      {gift.isLimited && <span className="text-[9px] font-bold uppercase text-[var(--ds-accent)]">Limited</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm bg-[var(--ds-surface)]/40 rounded-xl px-3 py-2 border border-[var(--ds-border)]">
                  <span className="text-[var(--ds-text-muted)]">Price</span>
                  <span className="text-[var(--ds-text-primary)] font-bold font-mono tabular-nums" style={{color:'#FFD97A'}}>{gift.coinPrice} coins</span>
                </div>
                {gift.availableUntil && new Date(gift.availableUntil).getTime() > Date.now() && (
                  <p className="text-[10px] text-[var(--ds-text-muted)] mt-2">Limited-time gift — ends {new Date(gift.availableUntil).toLocaleDateString()}</p>
                )}
                <p className="text-xs text-[var(--ds-text-muted)] mt-3">Gift sending from stream sessions is currently unavailable.</p>
              </div>
            )}

            <div className="glass-panel border border-[var(--ds-border)] p-5 rounded-lg md:rounded-2xl flex-1 min-h-0 flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-[var(--ds-text-primary)] flex items-center gap-2">
                  <HistoryIcon size={16} className="text-[var(--ds-accent)]" />
                  Gift activity
                </h2>
                <div className="flex rounded-full border border-[var(--ds-border)] overflow-hidden text-[10px] font-semibold">
                  {(['sent', 'received'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setHistoryTab(t)}
                      className={`px-3 py-1 capitalize transition ${historyTab === t ? 'text-white' : 'text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'}`}
                      style={historyTab === t ? pillActive : undefined}
                    >{t}</button>
                  ))}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2">
                {historyLoaded && history.length === 0 && (
                  <div className="flex h-40 flex-col items-center justify-center text-center text-[var(--ds-text-muted)] text-sm">
                    <FormGiftIcon size="xl" className="mb-2 opacity-50" />
                    <p>No gifts {historyTab} yet.</p>
                  </div>
                )}
                {!historyLoaded && (
                  <div className="flex h-40 items-center justify-center text-center text-[var(--ds-text-muted)] text-sm">
                    <LoadingIcon className="w-6 h-6 animate-spin" />
                  </div>
                )}
                {historyLoaded && history.length > 0 && (
                  <div className="space-y-2">
                    {history.map((h) => (
                      <div key={h.id} className="flex items-center gap-3 px-3 py-2 rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface)]/30 hover:border-[rgba(242,56,104,0.3)] transition-colors">
                        <div className="w-8 h-8 rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] overflow-hidden flex items-center justify-center">
                          {h.giftImageUrl ? <img src={h.giftImageUrl} alt="" className="w-full h-full object-cover" /> : <FormGiftIcon size="sm" color="accent" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--ds-text-primary)] truncate">
                            {h.giftName}
                            {h.counterparty.username && (
                              <span className="text-[var(--ds-text-muted)] font-normal"> · {historyTab === 'sent' ? 'to' : 'from'} @{h.counterparty.username}</span>
                            )}
                          </p>
                          <p className="text-xs text-[var(--ds-text-muted)]">{historyTab === 'sent' ? '−' : '+'}{h.coinAmount} coins</p>
                        </div>
                        <span className="text-[10px] text-[var(--ds-text-muted)]">{new Date(h.createdAt).toLocaleDateString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
