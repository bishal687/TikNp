import { useCallback, useEffect, useRef, useState } from 'react'
import { Trophy, Crown, Medal, Coins, Loader2, RefreshCw } from 'lucide-react'
import { api } from '../../../services/api'

interface Row { rank: number; senderId?: string; supporterId?: string; username: string; avatarUrl?: string | null; giftCount: number; totalCoins: number; lastGiftAt?: string }
interface Summary { totalSends: number; totalCoins: number; uniqueGifters: number }


export function LiveLeaderboardPanel({ sessionId, refreshKey }: { sessionId: string; refreshKey?: number }) {
  const [rows, setRows] = useState<Row[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const reqRef = useRef(0)

  const load = useCallback(async () => {
    const req = ++reqRef.current
    setLoading(true); setError(null)
    try {
      const [lb, sum] = await Promise.all([
        api.get<{ data: { items: Row[] } }>(`/live/sessions/${sessionId}/leaderboard?limit=10`),
        api.get<{ data: Summary }>(`/live/sessions/${sessionId}/gift-summary`),
      ])
      if (req !== reqRef.current) return // stale response guard
      setRows(lb?.data?.items ?? [])
      setSummary(sum?.data ?? null)
    } catch (e: any) { if (req === reqRef.current) setError(e?.message ?? 'Failed to load') }
    finally { if (req === reqRef.current) setLoading(false) }
  }, [sessionId])

  useEffect(() => { void load() }, [load, refreshKey])

  return (
    <div className="live-v1 pointer-events-auto lv-mini-panel w-full max-w-xs !p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-bold text-white"><Trophy className="h-3.5 w-3.5 text-amber-400" /> Top gifters</p>
        <button onClick={() => void load()} aria-label="Refresh" className="rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white"><RefreshCw className="h-3 w-3" /></button>
      </div>
      {summary && (
        <div className="mb-2 grid grid-cols-3 gap-1 text-center">
          <div className="rounded-lg bg-white/5 py-1"><p className="text-[10px] text-white/50">Gifts</p><p className="text-xs font-bold text-white">{summary.totalSends.toLocaleString()}</p></div>
          <div className="rounded-lg bg-white/5 py-1"><p className="text-[10px] text-white/50">Coins</p><p className="text-xs font-bold text-amber-300">{summary.totalCoins.toLocaleString()}</p></div>
          <div className="rounded-lg bg-white/5 py-1"><p className="text-[10px] text-white/50">Gifters</p><p className="text-xs font-bold text-white">{summary.uniqueGifters}</p></div>
        </div>
      )}
      {loading ? (
        <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-[var(--ds-accent)]" /></div>
      ) : error ? (
        <p className="py-3 text-center text-xs text-red-400">{error}</p>
      ) : rows.length === 0 ? (
        <p className="py-3 text-center text-xs text-white/50">No gifts yet — be the first!</p>
      ) : (
        <div className="space-y-0.5">
          {rows.map(r => (
            <div key={r.senderId} className="lv-lb-row">
              <span className={`lv-lb-rank ${r.rank === 1 ? 'lv-lb-rank--1' : r.rank === 2 ? 'lv-lb-rank--2' : r.rank === 3 ? 'lv-lb-rank--3' : 'lv-lb-rank--n'}`}>
                {r.rank <= 3 ? (r.rank === 1 ? <Crown className="h-3 w-3" /> : <Medal className="h-3 w-3" />) : r.rank}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white">{r.username}</p>
                <p className="text-[10px] text-white/45">{r.giftCount} gifts</p>
              </div>
              <span className="flex items-center gap-0.5 text-xs font-extrabold" style={{color:'var(--lv-gold)'}}><Coins className="h-3 w-3" />{r.totalCoins.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
