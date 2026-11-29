import { useEffect, useRef, useState } from 'react'
import Hls from 'hls.js'
import { X, Volume2, VolumeX, Gift, Swords } from 'lucide-react'
import { liveApi } from '../api/liveApi'
import { LiveGiftSheet } from './LiveGiftSheet'
import { WebRtcPlayer } from '../webrtc/webrtc-player'
import { buildConfig } from '../webrtc/ice-configuration'

interface BattleState {
  id: string
  status?: string
  sideAScore?: number
  sideBScore?: number
  endsAt?: string | null
  winnerSide?: string | null
  version?: number
  sideAUserId?: string
  sideBUserId?: string
}

function DualStream({ sessionPublicId, label, accent }: { sessionPublicId: string; label: string; accent: 'a' | 'b' }) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playerRef = useRef<WebRtcPlayer | null>(null)
  const hlsRef = useRef<Hls | null>(null)
  const [state, setState] = useState<'connecting' | 'live' | 'error'>('connecting')
  const [muted, setMuted] = useState(true)

  useEffect(() => {
    let cancelled = false
    const v = videoRef.current
    const markLive = () => { if (!cancelled) setState('live') }
    const fail = () => { if (!cancelled) setState('error') }

    const start = async () => {
      try {
        const pb = await liveApi.playback(sessionPublicId)
        const opts = pb?.options || []
        if (cancelled || !v) return
        const webrtc = opts.find(o => (o.protocol === 'webrtc' || o.type === 'play_webrtc') && o.url)
        if (webrtc?.url) {
          const cfg = buildConfig({ whepUrl: webrtc.url, iceServers: webrtc.iceServers || pb?.iceServers || [] })
          const player = new WebRtcPlayer(cfg, {
            onTrack: (stream: MediaStream) => {
              if (cancelled || !videoRef.current) return
              videoRef.current.srcObject = stream
              videoRef.current.muted = true
              void videoRef.current.play().then(markLive).catch(() => { videoRef.current!.muted = true; void videoRef.current!.play().then(markLive).catch(fail) })
            },
            onError: fail,
          })
          playerRef.current = player
          void player.play(3)
          return
        }
        const hlsUrl = opts.find(o => (o.protocol === 'hls' || o.type === 'play_hls' || o.type === 'hls') && o.url)?.url
        if (!hlsUrl) { fail(); return }
        v.muted = true
        if (v.canPlayType('application/vnd.apple.mpegurl')) {
          v.src = hlsUrl
          v.addEventListener('playing', markLive, { once: true })
          void v.play().catch(fail)
        } else if (Hls.isSupported()) {
          const hls = new Hls({ enableWorker: true })
          hlsRef.current = hls
          hls.loadSource(hlsUrl)
          hls.attachMedia(v)
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (cancelled) return
            v.addEventListener('playing', markLive, { once: true })
            void v.play().catch(fail)
          })
          hls.on(Hls.Events.ERROR, (_e, data) => { if (data?.fatal) fail() })
        } else fail()
      } catch { fail() }
    }
    void start()

    return () => {
      cancelled = true
      const p = playerRef.current
      playerRef.current = null
      void p?.stop().catch(() => {})
      const h = hlsRef.current
      hlsRef.current = null
      h?.destroy()
      if (videoRef.current) { videoRef.current.srcObject = null; videoRef.current.removeAttribute('src'); videoRef.current.load() }
    }
  }, [sessionPublicId])

  const toggleMute = () => {
    const v = videoRef.current
    if (!v) return
    v.muted = !v.muted
    setMuted(v.muted)
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-3 pb-6 pt-2">
        <span className={`rounded-full px-2.5 py-1 text-[10px] font-black tracking-widest text-white ${accent === 'a' ? 'bg-[#F23868]' : 'bg-[#25F4EE] text-black'}`}>
          TEAM {accent.toUpperCase()}
        </span>
        {state === 'live' && (
          <button type="button" onClick={toggleMute} className="pointer-events-auto grid h-8 w-8 place-items-center rounded-full bg-black/50 text-white backdrop-blur-sm" aria-label={muted ? 'Unmute stream' : 'Mute stream'}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}
      </div>
      {state === 'connecting' && (
        <div className="absolute inset-0 grid place-items-center bg-black/60">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-white" aria-label={`Connecting to ${label}`} />
        </div>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 grid place-items-center bg-black/70 px-4 text-center">
          <p className="text-xs font-semibold text-white/80">{label} is unavailable right now</p>
        </div>
      )}
    </div>
  )
}

function fmtCountdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * Full PK battle experience: dual streams + authoritative score bar,
 * server-timestamp countdown, team selection, and gift sending routed
 * to the selected side's LIVE session.
 */
export function BattleDualPlayer({
  sessionAId,
  sessionBId,
  nameA,
  nameB,
  battle,
  onClose,
}: {
  sessionAId: string
  sessionBId: string
  nameA?: string
  nameB?: string
  battle?: BattleState | null
  onClose: () => void
}) {
  // Version-guarded battle state — ignore out-of-order/duplicate events.
  const [view, setView] = useState<BattleState | null>(battle ?? null)
  const lastVersionRef = useRef<number>(battle?.version ?? 0)
  useEffect(() => {
    if (!battle) return
    const v = Number(battle.version ?? 0)
    if (v >= lastVersionRef.current) {
      lastVersionRef.current = v
      setView(battle)
    }
  }, [battle])

  const [team, setTeam] = useState<'a' | 'b'>('a')
  const [giftOpen, setGiftOpen] = useState(false)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const active = view?.status === 'active'
  const ended = view?.status === 'ended' || view?.status === 'cancelled'
  const scoreA = Number(view?.sideAScore ?? 0)
  const scoreB = Number(view?.sideBScore ?? 0)
  const total = scoreA + scoreB
  const shareA = total > 0 ? (scoreA / total) * 100 : 50
  const endsAtMs = view?.endsAt ? new Date(view.endsAt).getTime() : null
  const timeLeft = active && endsAtMs ? endsAtMs - now : null

  const giftSessionId = team === 'a' ? sessionAId : sessionBId

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-black">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="flex items-center gap-2">
          <Swords className="h-4 w-4 text-[#F23868]" />
          <span className="text-sm font-black tracking-widest text-white">{ended ? 'BATTLE OVER' : 'LIVE BATTLE'}</span>
          {timeLeft != null && (
            <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-white" aria-label="Battle time remaining">
              {fmtCountdown(timeLeft)}
            </span>
          )}
        </div>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white" aria-label="Close battle view">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Score bar — TikTok VS treatment */}
      {view && (
        <div className={`relative mx-4 mb-2 overflow-hidden rounded-2xl border px-4 py-3 backdrop-blur-sm ${active ? 'border-[#F23868]/40 bg-gradient-to-b from-[#2a1220]/90 to-black/80' : 'border-white/10 bg-white/5'}`} role="status" aria-label={`Battle score ${scoreA} to ${scoreB}`}>
          <div className="flex items-center justify-between text-sm font-black">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-[#FF8FAB]">{nameA || 'Team A'}</p>
              <p className="text-2xl font-black tabular-nums leading-tight text-[#FF8FAB]">{scoreA.toLocaleString()}</p>
            </div>
            <div className="flex shrink-0 flex-col items-center px-3">
              <span className={`grid h-8 w-8 place-items-center rounded-full text-[10px] font-black tracking-tight text-white shadow-lg ${active ? 'bg-gradient-to-br from-[#F23868] to-fuchsia-600' : 'bg-white/15'}`}>VS</span>
              <span className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-white/50">{view.status ?? 'battle'}</span>
            </div>
            <div className="min-w-0 flex-1 text-right">
              <p className="truncate text-[11px] font-bold text-[#67E8F9]">{nameB || 'Team B'}</p>
              <p className="text-2xl font-black tabular-nums leading-tight text-[#67E8F9]">{scoreB.toLocaleString()}</p>
            </div>
          </div>
          {active && <div className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-gradient-to-r from-[#F23868] via-fuchsia-500 to-[#25F4EE]" />}
          <div className="relative mt-2 flex h-2.5 overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div className="bg-gradient-to-r from-[#F23868] to-[#FF8FAB] transition-all duration-700 motion-reduce:transition-none" style={{ width: `${shareA}%` }} />
            <div className="bg-gradient-to-r from-fuchsia-500 to-[#25F4EE] transition-all duration-700 motion-reduce:transition-none" style={{ width: `${100 - shareA}%` }} />
            <div className="absolute inset-y-0 left-1/2 w-px bg-white/50" />
          </div>
          {ended && view.winnerSide && (
            <p className="mt-1.5 text-center text-xs font-black text-amber-300">
              👑 {(view.winnerSide === 'a' ? nameA : nameB) || 'Winner'} wins!
            </p>
          )}
        </div>
      )}

      {/* Dual streams */}
      <div className="relative grid min-h-0 flex-1 grid-cols-1 gap-px bg-white/10 sm:grid-cols-2">
        <div className="relative min-h-0">
          <DualStream sessionPublicId={sessionAId} label={nameA || 'Creator A'} accent="a" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8">
            <p className="truncate text-sm font-bold text-white">{nameA || 'Creator A'}</p>
          </div>
        </div>
        <div className="relative min-h-0">
          <DualStream sessionPublicId={sessionBId} label={nameB || 'Creator B'} accent="b" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8">
            <p className="truncate text-sm font-bold text-white">{nameB || 'Creator B'}</p>
          </div>
        </div>
        {active && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden -translate-x-1/2 -translate-y-1/2 sm:block">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-[#F23868] to-fuchsia-600 text-xs font-black tracking-tight text-white shadow-[0_0_24px_rgba(242,56,104,0.6)] ring-2 ring-white/30">VS</span>
          </div>
        )}
      </div>

      {/* Team select + gift */}
      {active && (
        <div className="flex items-center gap-3 border-t border-white/10 bg-[#14161C] px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <div className="flex flex-1 gap-2" role="group" aria-label="Choose team to support">
            <button
              type="button"
              onClick={() => setTeam('a')}
              aria-pressed={team === 'a'}
              className={`flex-1 rounded-full py-2.5 text-xs font-black tracking-wide transition active:scale-95 ${team === 'a' ? 'bg-[#F23868] text-white' : 'bg-white/10 text-white/70'}`}
            >
              TEAM A
            </button>
            <button
              type="button"
              onClick={() => setTeam('b')}
              aria-pressed={team === 'b'}
              className={`flex-1 rounded-full py-2.5 text-xs font-black tracking-wide transition active:scale-95 ${team === 'b' ? 'bg-[#25F4EE] text-black' : 'bg-white/10 text-white/70'}`}
            >
              TEAM B
            </button>
          </div>
          <button
            type="button"
            onClick={() => setGiftOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-fuchsia-500 px-5 py-2.5 text-xs font-black text-white shadow-lg transition active:scale-95"
            aria-label={`Send gift to ${team === 'a' ? nameA || 'Team A' : nameB || 'Team B'}`}
          >
            <Gift className="h-4 w-4" /> GIFT
          </button>
        </div>
      )}

      {giftOpen && view?.id && (
        <LiveGiftSheet
          sessionId={giftSessionId}
          battle={view as any}
          open={giftOpen}
          onClose={() => setGiftOpen(false)}
          onSent={() => {}}
        />
      )}
    </div>
  )
}
