import { useState } from 'react'
import { Target, X, Loader2, Coins, Gift } from 'lucide-react'
import { api } from '../../../services/api'

export interface LiveGoal {
  goalId: string; goalType: 'coins' | 'count'; target: number; progress: number
  status: 'active' | 'completed' | 'cancelled' | 'expired'
  progressPercent: number; remaining: number; completedAt?: string | null
}

export function LiveGoalBar({ goal, isCreator, sessionId, onChanged }: {
  goal: LiveGoal | null; isCreator: boolean; sessionId: string; onChanged: () => void
}) {
  const [creating, setCreating] = useState(false)
  const [goalType, setGoalType] = useState<'coins' | 'count'>('coins')
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!goal && !isCreator) return null

  const pct = goal ? Math.min(100, Math.max(0, goal.progressPercent || 0)) : 0
  const fmt = (n: number) => n.toLocaleString()

  const create = async () => {
    const t = Math.floor(Number(target))
    if (!Number.isFinite(t) || t <= 0 || t > 10_000_000) { setErr('Enter a positive whole number up to 10,000,000'); return }
    setBusy(true); setErr(null)
    try { await api.post(`/live/sessions/${sessionId}/gift-goals`, { goalType, target: t }); setCreating(false); setTarget(''); onChanged() }
    catch (e: any) { setErr(e?.message ?? 'Failed to create goal') }
    finally { setBusy(false) }
  }
  const cancel = async () => {
    if (!goal || !window.confirm('Cancel this gift goal?')) return
    setBusy(true)
    try { await api.post(`/live/sessions/${sessionId}/gift-goals/${goal.goalId}/cancel`); onChanged() }
    catch (e: any) { setErr(e?.message ?? 'Failed to cancel') }
    finally { setBusy(false) }
  }

  return (
    <div className="live-v1 pointer-events-auto lv-mini-panel w-full max-w-[240px] sm:max-w-xs !p-3">
      {!goal ? (
        creating ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-white flex items-center gap-1"><Target className="w-3.5 h-3.5 text-[var(--ds-accent)]" /> New gift goal</p>
            <div className="flex gap-1">
              {(['coins', 'count'] as const).map(t => (
                <button key={t} onClick={() => setGoalType(t)} className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold capitalize transition ${goalType === t ? 'bg-[var(--ds-accent)] text-white' : 'bg-white/10 text-white/70'}`}>{t === 'coins' ? 'Coins' : 'Gifts'}</button>
              ))}
            </div>
            <input value={target} onChange={e => setTarget(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" placeholder={goalType === 'coins' ? 'e.g. 5000' : 'e.g. 100'} className="w-full rounded-lg bg-white/10 px-2.5 py-1.5 text-sm text-white placeholder-white/40 outline-none" />
            {err && <p className="text-[11px] text-red-400">{err}</p>}
            <div className="flex gap-2">
              <button onClick={create} disabled={busy} className="flex-1 rounded-lg py-1.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-50" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>{busy ? <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" /> : 'Create'}</button>
              <button onClick={() => setCreating(false)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white/70">Cancel</button>
            </div>
          </div>
        ) : (
          <button onClick={() => setCreating(true)} className="flex w-full items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs font-semibold text-white/80 hover:bg-white/15">
            <Target className="h-4 w-4 text-[var(--ds-accent)]" /> Set a gift goal
          </button>
        )
      ) : goal.status === 'active' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white flex items-center gap-1.5">
              {goal.goalType === 'coins' ? <Coins className="h-3.5 w-3.5 text-amber-400" /> : <Gift className="h-3.5 w-3.5 text-[var(--ds-accent)]" />}
              {goal.goalType === 'coins' ? 'Coin goal' : 'Gift goal'}
            </p>
            {isCreator && <button onClick={cancel} disabled={busy} aria-label="Cancel goal" className="rounded-full p-1 text-white/50 hover:bg-white/10 hover:text-white"><X className="h-3.5 w-3.5" /></button>}
          </div>
          <div className="lv-goal-track">
            <div className="lv-goal-fill" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-[11px] text-white/70">
            <span className="font-bold text-white">{fmt(goal.progress)}</span> / {fmt(goal.target)} {goal.goalType === 'coins' ? 'coins' : 'gifts'}
            <span className="ml-1 text-white/40">· {pct}%</span>
          </p>
        </div>
      ) : (
        <p className="text-xs font-semibold text-white/70 flex items-center gap-1.5">
          <Target className="h-3.5 w-3.5" /> Goal {goal.status}
        </p>
      )}
    </div>
  )
}
