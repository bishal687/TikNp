import { useCallback, useEffect, useRef, useState } from 'react'
import { Gift, X, Loader2, Coins, Sparkles, RefreshCw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../../services/api'
import { liveApi } from '../api/liveApi'

interface GiftItem {
  id: string
  name: string
  description?: string | null
  coinPrice: number
  imageUrl?: string | null
  animationUrl?: string | null
  category?: string
  rarity?: string
  isLimited?: boolean
  availableUntil?: string | null
}

interface GiftCategory { id: string; name: string; slug: string }

const RARITY_STYLE: Record<string, string> = {
  common: 'text-[var(--ds-text-muted)] border-[var(--ds-border)]',
  rare: 'text-sky-400 border-sky-400/30',
  epic: 'text-violet-400 border-violet-400/30',
  legendary: 'text-amber-400 border-amber-400/30',
  exclusive: 'text-[var(--ds-accent)] border-[var(--ds-accent)]/40',
}

export function LiveGiftSheet({
  sessionId,
  open,
  onClose,
  onSent,
  battle,
}: {
  sessionId: string
  open: boolean
  onClose: () => void
  onSent?: (res: any, gift: GiftItem, coinAmount: number) => void
  battle?: { id: string; sideAUserId: string; sideBUserId: string; sideAScore: number; sideBScore: number; status: string } | null
}) {
  const navigate = useNavigate()
  const [gifts, setGifts] = useState<GiftItem[]>([])
  const [categories, setCategories] = useState<GiftCategory[]>([])
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [insufficient, setInsufficient] = useState(false)
  const [giftSide, setGiftSide] = useState<'a' | 'b'>('a')
  const [category, setCategory] = useState('All')
  const [rarity, setRarity] = useState('All')
  const [teamStats, setTeamStats] = useState<{ sideA: { score: number; giftCount: number; totalCoins: number }; sideB: { score: number; giftCount: number; totalCoins: number } } | null>(null)
  // Stable idempotency key per logical send (session+gift+side) — survives retries.
  const idemKeys = useRef<Map<string, string>>(new Map())
  const battleActive = battle?.status === 'active'

  const load = useCallback(async () => {
    setLoading(true); setError(null); setInsufficient(false)
    const params = new URLSearchParams()
    if (category !== 'All') params.set('category', category)
    if (rarity !== 'All') params.set('rarity', rarity)
    const qs = params.toString()
    const [g, c, b] = await Promise.all([
      api.get<{ data: { items: GiftItem[] } }>(`/gifts/catalog${qs ? `?${qs}` : '?limit=60'}`).then(r => r?.data?.items ?? []).catch(() => [] as GiftItem[]),
      api.get<{ data: GiftCategory[] }>('/gifts/categories').then(r => r?.data ?? []).catch(() => [] as GiftCategory[]),
      api.get<{ data: { balance?: number } }>('/wallet').then(r => Number(r?.data?.balance ?? 0)).catch(() => null),
    ])
    setGifts(Array.isArray(g) ? g : [])
    setCategories(Array.isArray(c) ? c : [])
    setBalance(b)
    setLoading(false)
  }, [category, rarity])

  useEffect(() => {
    if (!open) return
    idemKeys.current.clear()
    void load()
    if (battleActive && battle) {
      void api.get<{ data: any }>(`/live/battles/${battle.id}/team-stats`)
        .then(r => { const d = r?.data; if (d?.sideA && d?.sideB) setTeamStats(d) })
        .catch(() => {})
    }
  }, [open, load, battleActive, battle?.id])

  const refreshBalance = useCallback(async () => {
    try {
      const r = await api.get<{ data: { balance?: number } }>('/wallet')
      setBalance(Number(r?.data?.balance ?? balance ?? 0))
    } catch { /* keep stale balance; server remains authoritative */ }
  }, [balance])

  const send = useCallback(async (gift: GiftItem) => {
    if (!gift.id || sendingId) return
    setSendingId(gift.id); setError(null); setInsufficient(false)
    const logicalKey = `${sessionId}:${gift.id}:${battleActive ? giftSide : ''}`
    if (!idemKeys.current.has(logicalKey)) idemKeys.current.set(logicalKey, crypto.randomUUID())
    try {
      const res = await liveApi.sendGift(sessionId, {
        giftId: gift.id,
        idempotencyKey: idemKeys.current.get(logicalKey),
        ...(battleActive && battle ? { battleId: battle.id, battleSide: giftSide } : {}),
      })
      idemKeys.current.delete(logicalKey) // confirmed — next send is a new logical op
      void refreshBalance() // authoritative balance, never optimistic
      onSent?.(res, gift, Number(gift.coinPrice ?? 0))
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Failed to send gift'
      if (/insufficient/i.test(msg)) setInsufficient(true)
      setError(msg)
      // Uncertain result (timeout/network): keep the idempotency key so a retry
      // replays the same logical send instead of double-charging.
    } finally {
      setSendingId(null)
    }
  }, [sessionId, sendingId, balance, onSent, battleActive, battle, giftSide, refreshBalance])

  if (!open) return null
  return (
    <div className="live-v1 fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="lv-sheet !max-w-lg !rounded-t-[1.75rem] !rounded-b-[1.75rem] sm:!rounded-3xl max-h-[80dvh] flex flex-col" onClick={e => e.stopPropagation()} role="dialog" aria-label="Send a gift">
        <div className="lv-sheet__grabber sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="lv-sheet__title !normal-case !text-sm flex items-center gap-2"><Gift className="w-4 h-4" style={{color:'var(--lv-gold)'}} /> Send a gift</h3>
            {balance != null && (
              <p className="text-xs mt-0.5 flex items-center gap-1" style={{color:'var(--lv-gold)'}}><Coins className="w-3 h-3" /> {balance.toLocaleString()} coins</p>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => void load()} aria-label="Refresh gifts" className="grid h-8 w-8 place-items-center rounded-full transition active:scale-90" style={{background:'rgba(255,255,255,0.07)'}}><RefreshCw className="w-4 h-4 text-white/60" /></button>
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full transition active:scale-90" style={{background:'rgba(255,255,255,0.07)'}}><X className="w-5 h-5 text-white/70" /></button>
          </div>
        </div>
        {error && (
          <div className="mb-2 rounded-xl border border-[var(--ds-error)]/30 bg-[var(--ds-error)]/10 px-3 py-2 text-sm text-[var(--ds-error)] flex items-center justify-between gap-2">
            <span>{error}</span>
            {insufficient && (
              <button type="button" onClick={() => navigate('/wallet/recharge')} className="shrink-0 rounded-full bg-[var(--ds-accent)] px-3 py-1 text-xs font-semibold text-white">Recharge</button>
            )}
          </div>
        )}
        {battleActive && battle && (
          <div className="mb-3 grid grid-cols-2 gap-2">
            {(['a', 'b'] as const).map(side => (
              <button
                key={side}
                type="button"
                onClick={() => setGiftSide(side)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${giftSide === side ? 'border-[var(--ds-accent)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]' : 'border-[var(--ds-border)] text-[var(--ds-text-secondary)]'}`}
              >
                Team {side.toUpperCase()} · {side === 'a' ? (teamStats?.sideA.score ?? battle.sideAScore) : (teamStats?.sideB.score ?? battle.sideBScore)} pts
                {(() => { const ts = teamStats?.[side === 'a' ? 'sideA' : 'sideB']; return ts && ts.giftCount > 0 ? <span className="block text-[9px] font-normal opacity-70">{ts.giftCount} gifts · {ts.totalCoins} coins</span> : null })()}
              </button>
            ))}
          </div>
        )}
        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          <button type="button" onClick={() => setCategory('All')} className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${category === 'All' ? 'bg-[var(--ds-accent)] text-white' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)]'}`}>All</button>
          {categories.map(c => (
            <button key={c.id} type="button" onClick={() => setCategory(c.slug)} className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${category === c.slug ? 'bg-[var(--ds-accent)] text-white' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)]'}`}>{c.name}</button>
          ))}
        </div>
        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {['All', 'common', 'rare', 'epic', 'legendary', 'exclusive'].map(r => (
            <button key={r} type="button" onClick={() => setRarity(r)} className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide border transition ${rarity === r ? (RARITY_STYLE[r] ?? RARITY_STYLE.common) + ' bg-[var(--ds-surface-elevated)]' : 'border-[var(--ds-border)] text-[var(--ds-text-muted)] opacity-60 hover:opacity-100'}`}>{r === 'All' ? 'Any' : r}</button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="py-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-[var(--ds-accent)]" /></div>
          ) : gifts.length === 0 ? (
            <div className="py-10 flex flex-col items-center gap-2 text-center text-[var(--ds-text-muted)]">
              <Gift className="w-8 h-8 opacity-40" />
              <p className="text-sm">No gifts in this category</p>
              <button type="button" onClick={() => { setCategory('All'); setRarity('All') }} className="text-xs text-[var(--ds-accent)] font-semibold">Clear filters</button>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {gifts.map((gift) => {
                const price = Number(gift.coinPrice ?? 0)
                const affordable = balance == null || price <= balance
                const sending = sendingId === gift.id
                return (
                  <button
                    key={gift.id}
                    type="button"
                    disabled={sending || !affordable}
                    onClick={() => void send(gift)}
                    className="tt-gift-btn relative flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] p-3 hover:border-[var(--ds-accent)]/50 disabled:opacity-40 transition active:scale-90"
                  >
                    {gift.isLimited && <span className="absolute top-1.5 right-1.5 rounded bg-[var(--ds-accent)] px-1 py-0.5 text-[8px] font-bold uppercase text-white">Limited</span>}
                    {sending ? <Loader2 className="w-8 h-8 animate-spin text-[var(--ds-accent)]" /> : gift.imageUrl ? (
                      <img src={gift.imageUrl} alt="" className="w-10 h-10 object-contain" />
                    ) : (
                      <Gift className="w-8 h-8 text-[var(--ds-accent)]" />
                    )}
                    <span className="text-xs font-medium text-[var(--ds-text-primary)] truncate w-full text-center">{gift.name}</span>
                    <span className={`text-[9px] font-semibold uppercase tracking-wide border rounded-full px-1.5 ${RARITY_STYLE[(gift.rarity ?? 'common').toLowerCase()] ?? RARITY_STYLE.common}`}>{gift.rarity ?? 'common'}</span>
                    <span className="text-[11px] text-[var(--ds-text-muted)] flex items-center gap-0.5"><Coins className="w-3 h-3" />{price}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        {balance != null && gifts.some(g => Number(g.coinPrice) > balance) && (
          <p className="mt-2 flex items-center gap-1 text-[10px] text-[var(--ds-text-muted)]"><Sparkles className="w-3 h-3" /> Some gifts exceed your balance — recharge to unlock.</p>
        )}
      </div>
    </div>
  )
}
