import { useCallback, useEffect, useState } from 'react'
import { Crown, Medal, Coins, Users, Loader2 } from 'lucide-react'
import { api } from '../services/api'
import { Avatar } from './ui'

interface Supporter { rank: number; supporterId: string; username: string; avatarUrl?: string | null; giftCount: number; totalCoins: number; lastGiftAt?: string }


export function SupportersPanel({ creatorPublicId }: { creatorPublicId: string }) {
  const [rows, setRows] = useState<Supporter[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const res = await api.get<{ data: { items: Supporter[]; total: number } }>(`/creators/${creatorPublicId}/supporters?limit=10`)
      setRows(res?.data?.items ?? [])
      setTotal(res?.data?.total ?? 0)
    } catch (e: any) { setError(e?.message ?? 'Failed to load supporters'); setRows([]) }
    finally { setLoading(false) }
  }, [creatorPublicId])

  useEffect(() => { void load() }, [load])

  return (
    <div className="live-v1 rounded-2xl p-4 backdrop-blur-md" style={{border:'1px solid rgba(242,56,104,0.22)', background:'linear-gradient(160deg, rgba(21,24,36,0.85), rgba(14,16,25,0.9))', boxShadow:'0 8px 30px rgba(0,0,0,0.35), 0 0 40px rgba(242,56,104,0.06)'}}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-black text-white"><span className="grid h-7 w-7 place-items-center rounded-lg" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.25), rgba(179,136,255,0.2))'}}><Users className="h-4 w-4" style={{color:'#FF8FAB'}} /></span> Top supporters</h3>
        <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{background:'rgba(255,201,77,0.12)', color:'#FFD97A', border:'1px solid rgba(255,201,77,0.25)'}}>All-time</span>
      </div>
      {loading ? (
        <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-[var(--ds-accent)]" /></div>
      ) : error ? (
        <p className="py-4 text-center text-xs text-[var(--ds-error)]">{error}</p>
      ) : rows.length === 0 ? (
        <p className="py-4 text-center text-xs text-[var(--ds-text-muted)]">No supporters yet.</p>
      ) : (
        <div className="space-y-1">
          {rows.map(r => (
            <div key={r.supporterId} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-white/[0.05]">
              <span className={`lv-lb-rank ${r.rank === 1 ? 'lv-lb-rank--1' : r.rank === 2 ? 'lv-lb-rank--2' : r.rank === 3 ? 'lv-lb-rank--3' : 'lv-lb-rank--n'}`} style={{width:24,height:24,fontSize:10}}>
                {r.rank <= 3 ? (r.rank === 1 ? <Crown className="h-3 w-3" /> : <Medal className="h-3 w-3" />) : r.rank}
              </span>
              <Avatar src={r.avatarUrl ?? undefined} alt={r.username} size={28} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{r.username}</p>
                <p className="text-[10px] text-white/45">{r.giftCount} gifts{r.lastGiftAt ? ` · ${new Date(r.lastGiftAt).toLocaleDateString()}` : ''}</p>
              </div>
              <span className="flex items-center gap-0.5 text-xs font-extrabold" style={{color:'#FFD97A'}}><Coins className="h-3 w-3" />{r.totalCoins.toLocaleString()}</span>
            </div>
          ))}
          {total > rows.length && <p className="pt-1 text-center text-[10px] text-white/40">+{total - rows.length} more supporters</p>}
        </div>
      )}
    </div>
  )
}
