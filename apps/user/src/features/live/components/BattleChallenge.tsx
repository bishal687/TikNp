import { useCallback, useEffect, useRef, useState } from 'react'
import { Swords, X, Check, Loader2 } from 'lucide-react'
import { liveApi } from '../api/liveApi'
import { useLiveSessions } from '../hooks/useLiveSessions'
import { useAuth } from '../../../contexts/AuthContext'

function creatorName(s: any) {
  return s?.creator?.displayName || s?.creator?.username || 'Creator'
}

/** Creator-facing PK challenge sheet: pick an eligible LIVE creator and send a battle invite. */
export function BattleChallengeSheet({
  mySessionId,
  open,
  onClose,
  onSent,
}: {
  mySessionId: string
  open: boolean
  onClose: () => void
  onSent?: () => void
}) {
  const { user } = useAuth()
  const live = useLiveSessions({ status: 'LIVE', limit: 30 })
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const sentRef = useRef(false)

  useEffect(() => {
    if (open) {
      setError(null); setSentTo(null); sentRef.current = false
      void live.refresh({ status: 'LIVE', limit: 30, offset: 0 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const candidates = live.sessions.filter((s: any) => {
    if (String(s.public_id || s.id) === String(mySessionId)) return false
    if (String(s.creator?.id || s.creator_id) === String(user?.id)) return false
    if ((s.status || '').toUpperCase() !== 'LIVE') return false
    return true
  })

  const challenge = useCallback(async (session: any) => {
    const sid = String(session.public_id || session.id)
    if (busy || sentRef.current) return
    sentRef.current = true
    setBusy(sid); setError(null)
    try {
      await liveApi.inviteBattle({ challengerSessionId: mySessionId, opponentSessionId: sid, durationSeconds: 300 })
      setSentTo(sid)
      onSent?.()
    } catch (e: any) {
      sentRef.current = false
      setError(e?.message || 'Could not send challenge')
    } finally {
      setBusy(null)
    }
  }, [busy, mySessionId, onSent])

  if (!open) return null
  return (
    <div className="live-v1 fixed inset-0 z-[90] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div className="lv-sheet !max-w-md !rounded-t-[1.75rem] !rounded-b-[1.75rem] sm:!rounded-3xl" onClick={e => e.stopPropagation()} role="dialog" aria-label="Challenge a LIVE creator">
        <div className="lv-sheet__grabber sm:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <h3 className="lv-sheet__title !normal-case !text-sm flex items-center gap-2"><Swords className="h-4 w-4" style={{color:'var(--lv-pink)'}} /> Challenge a creator</h3>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full transition active:scale-90" style={{background:'rgba(255,255,255,0.08)'}} aria-label="Close"><X className="h-4 w-4 text-white/70" /></button>
        </div>
        {error && <p className="mb-2 rounded-lg bg-[#F23868]/15 px-3 py-2 text-xs font-semibold text-[#FF6B91]">{error}</p>}
        {sentTo && <p className="mb-2 flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300"><Check className="h-3.5 w-3.5" /> Challenge sent — waiting for them to accept</p>}
        <div className="max-h-[55vh] space-y-2 overflow-y-auto">
          {live.loading && <div className="grid place-items-center py-8"><Loader2 className="h-6 w-6 animate-spin text-white/50" /></div>}
          {!live.loading && candidates.length === 0 && <p className="py-8 text-center text-xs text-white/50">No other creators are live right now.</p>}
          {candidates.map((s: any) => {
            const sid = String(s.public_id || s.id)
            const name = creatorName(s)
            return (
              <button key={sid} type="button" disabled={!!busy || !!sentTo} onClick={() => void challenge(s)}
                className="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-left transition active:scale-[0.98] disabled:opacity-50">
                <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white/10">
                  {s.creator?.avatarUrl ? <img src={s.creator.avatarUrl} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-sm font-bold">{name[0]?.toUpperCase()}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-white">{name}</span>
                  <span className="block text-[11px] text-white/50">@{s.creator?.username || 'creator'} · LIVE</span>
                </span>
                {busy === sid ? <Loader2 className="h-4 w-4 animate-spin text-white/60" /> : sentTo === sid ? <Check className="h-4 w-4 text-emerald-400" /> : <Swords className="h-4 w-4 text-[#F23868]" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/** Incoming cross-room battle invitation card — accept/decline via authorized endpoint. */
export function BattleInviteCard({ invite, onDone }: { invite: any; onDone?: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const respond = useCallback(async (accept: boolean) => {
    if (busy) return
    setBusy(true); setErr(null)
    try {
      await liveApi.respondBattle(invite.id, accept)
      onDone?.()
    } catch (e: any) {
      setErr(e?.message || 'Action failed')
      setBusy(false)
    }
  }, [busy, invite.id, onDone])

  const expires = invite.inviteExpiresAt ? new Date(invite.inviteExpiresAt).getTime() : null
  const expired = expires != null && expires <= Date.now()
  return (
    <div className="live-v1 rounded-2xl border p-4" style={{borderColor:'var(--lv-border-pink)', background:'linear-gradient(160deg, rgba(30,10,22,0.95), rgba(10,8,18,0.97))', boxShadow:'var(--lv-glow-pink)', animation:'lv-welcome-in 0.45s cubic-bezier(0.34,1.56,0.64,1)'}} role="alert">
      <p className="text-xs font-black tracking-[0.12em]" style={{color:'var(--lv-pink-soft)'}}>⚔️ BATTLE CHALLENGE</p>
      <p className="mt-1 text-sm text-white/80">You've been challenged to a LIVE battle{invite.durationSeconds ? ` (${Math.round(invite.durationSeconds / 60)} min)` : ''}.</p>
      {expires != null && !expired && <p className="mt-1 text-[11px] text-white/50">Expires {new Date(expires).toLocaleTimeString()}</p>}
      {expired && <p className="mt-1 text-[11px] font-bold text-[#FF6B91]">Invitation expired</p>}
      {err && <p className="mt-1 text-[11px] font-semibold text-[#FF6B91]">{err}</p>}
      {!expired && (
        <div className="mt-3 flex gap-2">
          <button type="button" disabled={busy} onClick={() => void respond(true)} className="flex-1 rounded-full py-2 text-xs font-black text-white transition active:scale-95 disabled:opacity-50" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>ACCEPT</button>
          <button type="button" disabled={busy} onClick={() => void respond(false)} className="flex-1 rounded-full bg-white/10 py-2 text-xs font-black text-white disabled:opacity-50">DECLINE</button>
        </div>
      )}
    </div>
  )
}
