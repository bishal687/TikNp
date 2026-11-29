import { useEffect, useRef, useState } from 'react'
import { Crown, MicOff, Loader2 } from 'lucide-react'
import type { LiveParticipant } from '../types/live.types'
import { WebRtcPlayer } from '../webrtc/webrtc-player'
import { buildConfig } from '../webrtc/ice-configuration'

function roleBadge(participant: LiveParticipant): string | null {
  if (participant.isHost || participant.role === 'host') return 'HOST'
  if (participant.role === 'co-host') return 'CO-HOST'
  if (participant.role === 'moderator') return 'MOD'
  return null
}

export function ParticipantStreamTile({
  participant,
  whepUrl,
  iceServers,
  className = '',
  fill = false,
  onClick,
}: {
  participant: LiveParticipant
  whepUrl?: string | null
  iceServers?: any[]
  className?: string
  fill?: boolean
  onClick?: () => void
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playerRef = useRef<WebRtcPlayer | null>(null)
  const [streaming, setStreaming] = useState(false)
  const videoEnabled = participant.mediaState?.video !== false
  const micOff = participant.mediaState?.audio === false

  useEffect(() => {
    setStreaming(false)
    const v = videoRef.current
    if (!whepUrl || !videoEnabled || !v) return
    let cancelled = false
    const cfg = buildConfig({ whepUrl, iceServers: iceServers || [] })
    const player = new WebRtcPlayer(cfg, {
      onTrack: (stream: MediaStream) => {
        if (cancelled || !videoRef.current) return
        videoRef.current.srcObject = stream
        setStreaming(true)
        void videoRef.current.play().catch(() => { videoRef.current!.muted = true; void videoRef.current!.play().catch(() => {}) })
      },
      onError: () => {},
    })
    playerRef.current = player
    void player.play(3)
    return () => {
      cancelled = true
      playerRef.current = null
      void player.stop().catch(() => {})
      if (videoRef.current) videoRef.current.srcObject = null
    }
  }, [whepUrl, videoEnabled, iceServers])

  const name = participant.user?.displayName || participant.user?.username || 'Guest'
  const avatarUrl = participant.user?.avatarUrl || null
  const badge = roleBadge(participant)
  const showAvatar = !videoEnabled || !streaming

  return (
    <div
      className={`lv-tile-in relative overflow-hidden bg-black ${fill ? 'h-full w-full' : 'rounded-xl border border-white/15 shadow-lg'} ${onClick ? 'cursor-pointer' : ''} ${className}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      aria-label={onClick ? `Focus ${name}` : undefined}
    >
      {videoEnabled && (
        <video ref={videoRef} autoPlay playsInline muted className={fill ? 'h-full w-full object-cover' : 'aspect-video w-full object-cover'} />
      )}
      {showAvatar && (
        <div className={`absolute inset-0 flex flex-col items-center justify-center gap-2 ${fill ? 'h-full' : 'aspect-video'}`} style={{background:'linear-gradient(180deg, #1b1d2e 0%, #0a0714 100%)'}}>
          {avatarUrl ? (
            <img src={avatarUrl} alt={name} className="h-14 w-14 rounded-full object-cover ring-2 ring-white/25" />
          ) : (
            <div className="grid h-14 w-14 place-items-center rounded-full bg-white/10 text-lg font-extrabold text-white/80 ring-2 ring-white/15">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <p className="max-w-[80%] truncate text-xs font-bold text-white/90">{name}</p>
          {!videoEnabled ? (
            <span className="lv-stage-toast !text-[10px]">Camera off</span>
          ) : !streaming ? (
            <span className="lv-stage-toast !text-[10px]"><Loader2 className="h-3 w-3 animate-spin" /> Connecting…</span>
          ) : null}
        </div>
      )}
      {badge && (
        <div className={`lv-role-badge lv-role-badge--${badge === 'HOST' ? 'host' : badge === 'CO-HOST' ? 'cohost' : badge === 'MOD' ? 'mod' : 'guest'} absolute left-1.5 top-1.5`}>
          {badge === 'HOST' && <Crown className="h-2.5 w-2.5" />}
          {badge}
        </div>
      )}
      {micOff && (
        <div className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full backdrop-blur-md" style={{background:'rgba(5,7,13,0.7)', border:'1px solid rgba(255,255,255,0.15)'}}>
          <MicOff className="h-3 w-3 text-white/85" />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2 pb-1 pt-4">
        <p className="truncate text-[10px] font-bold text-white" style={{textShadow:'0 1px 4px rgba(0,0,0,0.8)'}}>{name}</p>
      </div>
    </div>
  )
}
