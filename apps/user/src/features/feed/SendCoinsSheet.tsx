import { useCallback, useEffect, useRef, useState } from 'react'
import { Coins, Gift, Loader2, Plus, RefreshCw, Sparkles, Wallet, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../services/api'
import { useAuth } from '../../contexts/AuthContext'

interface GiftItem {
  id?: string
  public_id?: string
  name: string
  description?: string | null
  coin_price?: number
  coinPrice?: number
  image_url?: string | null
  imageUrl?: string | null
  animation_url?: string | null
  category?: string
  rarity?: string
  isLimited?: boolean
}

function messageFrom(error: any, fallback: string) {
  const message = error?.response?.data?.message ?? error?.message
  return Array.isArray(message) ? message.join(' ') : message || fallback
}

function categoryLabel(value: string) {
  return value.replace(/[_-]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase())
}

export function SendCoinsSheet({
  postId,
  creatorName,
  open,
  onClose,
  onSent,
}: {
  postId: string | null
  creatorName?: string
  open: boolean
  onClose: () => void
  onSent?: (res: any, gift: GiftItem, coinAmount: number) => void
}) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const [gifts, setGifts] = useState<GiftItem[]>([])
  const [balance, setBalance] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [insufficient, setInsufficient] = useState(false)
  const [justSent, setJustSent] = useState<{ name: string; coins: number } | null>(null)
  const [category, setCategory] = useState('All')
  const idempotencyKeys = useRef(new Map<string, string>())

  const categories = Array.from(new Set(gifts.map(gift => gift.category).filter((value): value is string => !!value)))
  const visibleGifts = category === 'All' ? gifts : gifts.filter(gift => gift.category === category)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    setJustSent(null)
    const [giftResult, walletResult] = await Promise.allSettled([
      api.get<any>('/gifts'),
      api.get<{ data?: { balance?: number } }>('/wallet'),
    ])
    if (giftResult.status === 'fulfilled') {
      const payload = giftResult.value?.data
      const items = Array.isArray(payload) ? payload : payload?.items
      setGifts(Array.isArray(items) ? items : [])
    } else {
      setGifts([])
      setError(messageFrom(giftResult.reason, 'Could not load gifts. Please try again.'))
    }
    if (walletResult.status === 'fulfilled') {
      setBalance(Number(walletResult.value?.data?.balance ?? 0))
    } else {
      setBalance(null)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!open || !isAuthenticated) return
    void load()
  }, [open, isAuthenticated, load])

  const refreshBalance = useCallback(async () => {
    try {
      const response = await api.get<{ data?: { balance?: number } }>('/wallet')
      setBalance(Number(response?.data?.balance ?? 0))
    } catch {
      setBalance(null)
    }
  }, [])

  const send = useCallback(async (gift: GiftItem) => {
    if (!postId || sendingId) return
    const giftId = gift.public_id || gift.id
    if (!giftId) return
    const logicalKey = `${postId}:${giftId}`
    if (!idempotencyKeys.current.has(logicalKey)) {
      idempotencyKeys.current.set(logicalKey, crypto.randomUUID())
    }
    setSendingId(giftId)
    setError(null)
    setInsufficient(false)
    setJustSent(null)
    try {
      const response: any = await api.post(`/posts/${encodeURIComponent(postId)}/gifts`, {
        giftId,
        idempotencyKey: idempotencyKeys.current.get(logicalKey),
      })
      idempotencyKeys.current.delete(logicalKey)
      const price = Number(gift.coin_price ?? gift.coinPrice ?? 0)
      setJustSent({ name: gift.name, coins: price })
      onSent?.(response, gift, price)
      void refreshBalance()
    } catch (sendError: any) {
      const message = messageFrom(sendError, 'Failed to send gift. Tap the gift to retry safely.')
      setInsufficient(/insufficient/i.test(message))
      setError(message)
    } finally {
      setSendingId(null)
    }
  }, [postId, sendingId, onSent, refreshBalance])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="tt-sheet-up flex max-h-[84dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/10 bg-[#121216] pb-[calc(1rem+var(--ds-safe-bottom,0px))] text-white shadow-[0_-20px_70px_rgba(0,0,0,0.55)] sm:rounded-[28px] sm:pb-4"
        onClick={event => event.stopPropagation()}
        onKeyDown={event => { if (event.key === 'Escape') onClose() }}
        role="dialog"
        aria-modal="true"
        aria-label="Send a gift"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/20 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 text-[17px] font-bold">
              <Gift className="h-5 w-5 text-[#F23868]" /> Send a gift
            </h3>
            <p className="mt-0.5 truncate text-xs text-white/50">{creatorName ? `Support @${creatorName}` : 'Support this creator'}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" onClick={() => void load()} aria-label="Refresh gifts" className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-white/65 transition hover:bg-white/10 hover:text-white active:scale-90">
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-white/65 transition hover:bg-white/10 hover:text-white active:scale-90">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-300/15 bg-amber-300/[0.07] px-3 py-2.5">
          <div className="flex items-center gap-2 text-sm">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-amber-300/15"><Coins className="h-4 w-4 text-amber-300" /></span>
            <div>
              <div className="text-[10px] font-medium uppercase tracking-[0.12em] text-white/45">Your balance</div>
              <div className="font-bold tabular-nums text-amber-200">{balance == null ? '—' : balance.toLocaleString()} <span className="text-[11px] font-medium text-white/45">coins</span></div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { onClose(); navigate('/wallet/recharge') }}
            className="flex h-9 items-center gap-1 rounded-full bg-[#F23868] px-3 text-xs font-bold text-white transition hover:bg-[#ff456b] active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" /> Get coins
          </button>
        </div>

        {justSent && (
          <div className="mx-4 mb-3 flex items-center gap-2 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-2.5 text-sm text-emerald-200">
            <Sparkles className="h-4 w-4 shrink-0" /> Sent “{justSent.name}” · {justSent.coins} coins
          </div>
        )}
        {error && (
          <div className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-2xl border border-red-400/20 bg-red-400/10 px-3 py-2.5 text-xs text-red-200">
            <span>{error}</span>
            {insufficient && (
              <button type="button" onClick={() => { onClose(); navigate('/wallet/recharge') }} className="shrink-0 rounded-full bg-white px-3 py-1.5 font-bold text-black">Recharge</button>
            )}
          </div>
        )}

        {categories.length > 1 && (
          <div className="mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {['All', ...categories].map(value => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${category === value ? 'bg-white text-black' : 'border border-white/10 bg-white/[0.05] text-white/60 hover:text-white'}`}
              >
                {value === 'All' ? 'All' : categoryLabel(value)}
              </button>
            ))}
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {loading ? (
            <div className="flex h-48 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-[#F23868]" /></div>
          ) : visibleGifts.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-center">
              <Wallet className="h-9 w-9 text-white/25" />
              <p className="text-sm text-white/50">No gifts available right now</p>
              <button type="button" onClick={() => void load()} className="text-xs font-semibold text-[#F23868]">Try again</button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 pb-2 sm:grid-cols-4">
              {visibleGifts.map(gift => {
                const giftId = gift.public_id || gift.id || ''
                const price = Number(gift.coin_price ?? gift.coinPrice ?? 0)
                const affordable = balance == null || price <= balance
                const sending = sendingId === giftId
                const image = gift.image_url || gift.imageUrl
                return (
                  <button
                    key={giftId}
                    type="button"
                    disabled={!!sendingId || !affordable}
                    onClick={() => void send(gift)}
                    aria-label={`Send ${gift.name} for ${price} coins`}
                    className="group relative flex min-h-[126px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.045] p-3 transition duration-150 hover:border-[#F23868]/40 hover:bg-white/[0.08] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {gift.isLimited && <span className="absolute right-1.5 top-1.5 rounded bg-[#F23868] px-1.5 py-0.5 text-[8px] font-black uppercase text-white">Limited</span>}
                    <span className="grid h-12 w-12 place-items-center">
                      {sending ? <Loader2 className="h-8 w-8 animate-spin text-[#F23868]" /> : image ? (
                        <img src={image} alt="" className="h-12 w-12 object-contain transition-transform duration-200 group-hover:scale-110" />
                      ) : (
                        <Gift className="h-9 w-9 text-[#F23868]/80" />
                      )}
                    </span>
                    <span className="w-full truncate text-center text-xs font-semibold text-white/90">{gift.name}</span>
                    <span className="flex items-center gap-1 text-[11px] font-bold tabular-nums text-amber-300"><Coins className="h-3 w-3" />{price.toLocaleString()}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <p className="mt-2 flex items-center justify-center gap-1 px-4 text-center text-[10px] text-white/35"><Sparkles className="h-3 w-3" /> Gifts are charged securely from your wallet.</p>
      </div>
    </div>
  )
}
