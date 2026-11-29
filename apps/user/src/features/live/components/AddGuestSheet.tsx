import { useEffect, useMemo, useRef, useState } from 'react'
import { BadgeCheck, Check, Loader2, Search, UserPlus, X, Users } from 'lucide-react'
import { api } from '../../../services/api'
import { liveApi } from '../api/liveApi'
import type { LiveParticipant } from '../types/live.types'
import { normalizeDiscoveryCreator, type DiscoveryCreator } from '../../../components/discover/discovery-data'
import { participantPublicId } from '../utils/liveParticipantActions'

function unwrapUsers(res: any): DiscoveryCreator[] {
  const raw = res?.data?.users ?? res?.users ?? (Array.isArray(res) ? res : [])
  if (!Array.isArray(raw)) return []
  return raw.map(normalizeDiscoveryCreator).filter((u): u is DiscoveryCreator => u !== null)
}

/**
 * Search-driven picker for adding creators to a LIVE room.
 * Uses /search (type=users) and POST /live/sessions/:id/participants.
 */
export function GuestPicker({
  sessionId,
  participants,
  onInvited,
}: {
  sessionId: string
  participants: LiveParticipant[]
  onInvited?: (user: DiscoveryCreator) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<DiscoveryCreator[]>([])
  const [searching, setSearching] = useState(false)
  const [pending, setPending] = useState<Set<string>>(new Set())
  const [done, setDone] = useState<Set<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const [remote, setRemote] = useState<LiveParticipant[]>([])
  const [roomViewers, setRoomViewers] = useState<Array<{ userId: string | null; username: string | null; displayName: string | null; avatarUrl: string | null }>>([])
  const [reviewBusy, setReviewBusy] = useState<string | null>(null)
  const debounceRef = useRef<number | null>(null)

  const refreshRemote = () => {
    void liveApi.listParticipants(sessionId)
      .then(r => setRemote(r?.participants || []))
      .catch(() => {})
    void liveApi.listViewers(sessionId)
      .then(r => setRoomViewers((r?.viewers || []).filter(v => v.userId || v.username)))
      .catch(() => {})
  }
  useEffect(() => {
    refreshRemote()
    const t = window.setInterval(refreshRemote, 6000)
    return () => window.clearInterval(t)
  }, [sessionId])

  const pendingRows = useMemo(
    () => remote.filter(p => p.state === 'invited' || p.state === 'requested'),
    [remote],
  )
  const remoteIds = useMemo(
    () => new Map(remote.map(p => [participantPublicId(p), p.state])),
    [remote],
  )

  const review = async (p: LiveParticipant, approve: boolean) => {
    if (reviewBusy) return
    setReviewBusy(p.publicId)
    try {
      await liveApi.reviewParticipant(sessionId, p.publicId, approve)
      refreshRemote()
    } catch { /* keep row; host can retry */ } finally {
      setReviewBusy(null)
    }
  }

  const existingIds = useMemo(
    () => new Set(participants.map(p => participantPublicId(p)).filter(Boolean)),
    [participants],
  )

  useEffect(() => {
    const q = query.trim()
    if (!q) { setResults([]); setSearching(false); return }
    if (debounceRef.current) window.clearTimeout(debounceRef.current)
    setSearching(true)
    debounceRef.current = window.setTimeout(() => {
      void api.get<unknown>(`/search?q=${encodeURIComponent(q)}&type=users&limit=10`)
        .then(res => setResults(unwrapUsers(res)))
        .catch(() => setResults([]))
        .finally(() => setSearching(false))
    }, 300)
    return () => { if (debounceRef.current) window.clearTimeout(debounceRef.current) }
  }, [query])

  const viewerKey = (v: { userId: string | null; username: string | null }) => String(v.userId || v.username || '')

  const addViewer = async (v: { userId: string | null; username: string | null; displayName: string | null; avatarUrl: string | null }) => {
    const key = viewerKey(v)
    if (!key || pending.has(key) || done.has(key) || existingIds.has(key)) return
    setPending(prev => new Set(prev).add(key))
    setError(null)
    try {
      await liveApi.addParticipant(sessionId, { userId: key })
      setDone(prev => new Set(prev).add(key))
      refreshRemote()
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Could not add this viewer'
      setError(typeof msg === 'string' ? msg : 'Could not add this viewer')
    } finally {
      setPending(prev => { const n = new Set(prev); n.delete(key); return n })
    }
  }

  const addableViewers = roomViewers.filter(v => {
    const key = viewerKey(v)
    return key && !existingIds.has(key) && !done.has(key) && remoteIds.get(key) !== 'active' && remoteIds.get(key) !== 'invited' && remoteIds.get(key) !== 'requested'
  })

  const add = async (user: DiscoveryCreator) => {
    if (pending.has(user.id) || done.has(user.id) || existingIds.has(user.id)) return
    setPending(prev => new Set(prev).add(user.id))
    setError(null)
    try {
      await liveApi.addParticipant(sessionId, { userId: user.id })
      setDone(prev => new Set(prev).add(user.id))
      refreshRemote()
      onInvited?.(user)
    } catch (e: any) {
      const msg = e?.response?.data?.message || e?.message || 'Could not add this creator'
      setError(typeof msg === 'string' ? msg : 'Could not add this creator')
    } finally {
      setPending(prev => { const n = new Set(prev); n.delete(user.id); return n })
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={{color:'rgba(255,255,255,0.4)'}} />
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search creators to add…"
          autoFocus
          className="h-11 w-full rounded-full border pl-9 pr-9 text-sm text-white placeholder-white/40 outline-none backdrop-blur-sm transition focus:ring-2"
          style={{borderColor:'var(--lv-border)', background:'rgba(255,255,255,0.05)', ['--tw-ring-color' as any]:'rgba(242,56,104,0.3)'}}
        />
        {searching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-white/40" />}
        {query && !searching && (
          <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-white/40 hover:bg-white/10">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {error && <p className="rounded-xl bg-[#F23868]/15 px-3 py-2 text-xs font-semibold text-[#FF8FAB]">{error}</p>}

      {pendingRows.length > 0 && (
        <div className="space-y-1.5">
          <p className="px-1 text-[10px] font-black tracking-widest text-white/40">PENDING ON STAGE</p>
          {pendingRows.map(p => {
            const name = p.user?.displayName || p.user?.username || 'Guest'
            const invited = p.state === 'invited'
            return (
              <div key={p.publicId} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5">
                <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white/10">
                  {p.user?.avatarUrl
                    ? <img src={p.user.avatarUrl} alt="" className="h-full w-full object-cover" />
                    : <span className="grid h-full w-full place-items-center text-sm font-bold text-white/70">{name.charAt(0).toUpperCase()}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-white">{name}</span>
                  <span className="block text-[11px] text-white/50">{invited ? 'Invited — waiting to accept' : 'Requested to join'}</span>
                </span>
                <button
                  type="button"
                  disabled={reviewBusy === p.publicId}
                  onClick={() => void review(p, true)}
                  className="rounded-full bg-emerald-500/90 px-3 py-1.5 text-[11px] font-black text-white disabled:opacity-50"
                >{invited ? 'Approve' : 'Accept'}</button>
                <button
                  type="button"
                  disabled={reviewBusy === p.publicId}
                  onClick={() => void review(p, false)}
                  className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-black text-white/80 disabled:opacity-50"
                >Decline</button>
              </div>
            )
          })}
        </div>
      )}

      {addableViewers.length > 0 && (
        <div className="space-y-1.5">
          <p className="px-1 text-[10px] font-black tracking-widest text-white/40">WATCHING NOW</p>
          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {addableViewers.slice(0, 12).map(v => {
              const key = viewerKey(v)
              const name = v.displayName || v.username || 'Viewer'
              return (
                <button
                  key={key}
                  type="button"
                  disabled={pending.has(key)}
                  onClick={() => void addViewer(v)}
                  className="flex w-[72px] shrink-0 flex-col items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-2 transition hover:bg-white/10 disabled:opacity-50"
                >
                  <span className="relative h-11 w-11 overflow-hidden rounded-full bg-white/10">
                    {v.avatarUrl
                      ? <img src={v.avatarUrl} alt="" className="h-full w-full object-cover" />
                      : <span className="grid h-full w-full place-items-center text-sm font-bold text-white/70">{name.charAt(0).toUpperCase()}</span>}
                    <span className="absolute -bottom-0.5 -right-0.5 grid h-4.5 w-4.5 place-items-center rounded-full bg-[#F23868] text-white" style={{ height: 18, width: 18 }}>
                      {pending.has(key) ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <UserPlus className="h-2.5 w-2.5" />}
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-[10px] font-bold text-white/80">{name}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="max-h-[46vh] space-y-1.5 overflow-y-auto">
        {!query.trim() && (
          <p className="flex items-center gap-2 py-6 text-center text-xs text-white/40">
            <Users className="h-4 w-4" /> Search by name or @username to bring a creator on stage.
          </p>
        )}
        {query.trim() && !searching && results.length === 0 && (
          <p className="py-6 text-center text-xs text-white/40">No creators found for “{query.trim()}”.</p>
        )}
        {results.map(user => {
          const remoteState = remoteIds.get(user.id)
          const inRoom = existingIds.has(user.id) || remoteState === 'active' || remoteState === 'invited' || remoteState === 'requested'
          const isDone = done.has(user.id) || remoteState === 'invited'
          const isPending = pending.has(user.id)
          const statusLabel = remoteState === 'requested' ? 'Requested' : remoteState === 'invited' ? 'Invited' : null
          return (
            <div key={user.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5">
              <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white/10">
                {user.avatarUrl
                  ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                  : <span className="grid h-full w-full place-items-center text-sm font-bold text-white/70">{(user.name || user.username || '?').charAt(0).toUpperCase()}</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1">
                  <span className="truncate text-sm font-bold text-white">{user.name || user.username}</span>
                  {user.isVerified && <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                </span>
                <span className="block truncate text-[11px] text-white/50">@{user.username}</span>
              </span>
              {inRoom || isDone ? (
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
      {statusLabel === 'Requested' ? <Loader2 className="h-3 w-3 animate-spin" /> : statusLabel === 'Invited' ? <UserPlus className="h-3 w-3" /> : <Check className="h-3 w-3" />}
      {statusLabel || 'On stage'}
    </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void add(user)}
                  disabled={isPending}
                  className="flex items-center gap-1 rounded-full bg-[#F23868] px-3.5 py-1.5 text-[11px] font-black text-white transition active:scale-95 disabled:opacity-60"
                >
                  {isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserPlus className="h-3 w-3" />}
                  Add
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** TikTok-style bottom sheet wrapper for the guest picker. */
export function AddGuestSheet({
  open,
  onClose,
  sessionId,
  participants,
  capacity,
  onInvited,
}: {
  open: boolean
  onClose: () => void
  sessionId: string
  participants: LiveParticipant[]
  capacity?: number
  onInvited?: (user: DiscoveryCreator) => void
}) {
  if (!open) return null
  const guestCount = participants.filter(p => !p.isHost).length
  return (
    <div className="live-v1 fixed inset-0 z-[90] flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div
        className="lv-sheet !rounded-t-[1.75rem] !rounded-b-[1.75rem] sm:!rounded-3xl sm:!max-w-md"
        onClick={e => e.stopPropagation()}
        role="dialog"
        aria-label="Add creators to LIVE"
      >
        <div className="lv-sheet__grabber sm:hidden" />
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="lv-sheet__title !normal-case !text-sm">Add creators</h3>
            <p className="lv-sheet__sub">
              {guestCount}{capacity ? ` / ${capacity}` : ''} on stage{capacity ? ` · up to ${capacity} guests` : ''}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full transition active:scale-90" style={{background:'rgba(255,255,255,0.08)'}}>
            <X className="h-4 w-4 text-white/70" />
          </button>
        </div>
        <GuestPicker sessionId={sessionId} participants={participants} onInvited={onInvited} />
      </div>
    </div>
  )
}
