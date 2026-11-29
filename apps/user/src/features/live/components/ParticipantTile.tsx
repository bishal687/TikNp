import { useCallback, useEffect, useRef } from 'react'
import { MicOff, VideoOff, ShieldAlert, Loader2 } from 'lucide-react'
import type { LiveParticipant, LiveParticipantRole } from '../types/live.types'
import { Avatar, IconButton } from '../../../components/ui'
import { LiveSocialActions } from './LiveSocialActions'
import { participantPublicId } from '../utils/liveParticipantActions'
import { WebRtcPlayer } from '../webrtc/webrtc-player'
import { buildConfig } from '../webrtc/ice-configuration'

const ROLE_OPTIONS: { value: LiveParticipantRole; label: string }[] = [
  { value: 'guest', label: 'Guest' },
  { value: 'co-host', label: 'Co-host' },
  { value: 'moderator', label: 'Moderator' },
]

export function ParticipantTile({
  participant,
  sessionId,
  currentUserId,
  isHostViewer: _isHostViewer,
  canManage,
  onToggleMedia,
  onRemove,
  onChangeRole,
  loading,
  whepUrl,
  iceServers,
}: {
  participant: LiveParticipant
  sessionId: string
  currentUserId: string
  isHostViewer: boolean
  canManage: boolean
  onToggleMedia?: (participantId: string, mediaState: { video?: boolean; audio?: boolean }) => void
  onRemove?: (participantId: string) => void
  onChangeRole?: (participantId: string, role: LiveParticipantRole) => void
  loading?: boolean
  whepUrl?: string | null
  iceServers?: any[]
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const playerRef = useRef<WebRtcPlayer | null>(null)
  const videoEnabled = participant.mediaState?.video !== false
  const showStream = !!whepUrl && videoEnabled && !participant.isHost

  useEffect(() => {
    const v = videoRef.current
    if (!showStream || !whepUrl || !v) return
    let cancelled = false
    const cfg = buildConfig({ whepUrl, iceServers: iceServers || [] })
    const player = new WebRtcPlayer(cfg, {
      onTrack: (stream: MediaStream) => {
        if (cancelled || !videoRef.current) return
        videoRef.current.srcObject = stream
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
      if (videoRef.current) { videoRef.current.srcObject = null }
    }
  }, [showStream, whepUrl, iceServers])
  const isSelf = participantPublicId(participant) === currentUserId
  const displayName = participant.user?.displayName || participant.user?.username || participant.userId.slice(-6)

  const handleToggleVideo = useCallback(async () => {
    if (!onToggleMedia) return
    const next = !(participant.mediaState?.video ?? true)
    await onToggleMedia(participant.publicId, { video: next })
  }, [participant.publicId, participant.mediaState?.video, onToggleMedia])

  const handleToggleAudio = useCallback(async () => {
    if (!onToggleMedia) return
    const next = !(participant.mediaState?.audio ?? true)
    await onToggleMedia(participant.publicId, { audio: next })
  }, [participant.publicId, participant.mediaState?.audio, onToggleMedia])

  const handleRemove = useCallback(async () => {
    if (!onRemove) return
    await onRemove(participant.publicId)
  }, [participant.publicId, onRemove])

  const handleRoleChange = useCallback(
    (role: LiveParticipantRole) => {
      if (!onChangeRole) return
      void onChangeRole(participant.publicId, role)
    },
    [participant.publicId, onChangeRole],
  )

  const roleBadge = (role: string) => {
    switch (role) {
      case 'host': return <span className="lv-role-badge lv-role-badge--host">HOST</span>
      case 'co-host': return <span className="lv-role-badge lv-role-badge--cohost">CO-HOST</span>
      case 'moderator': return <span className="lv-role-badge lv-role-badge--mod">MOD</span>
      default: return <span className="lv-role-badge lv-role-badge--guest">GUEST</span>
    }
  }

  const canToggle = isSelf || canManage

  return (
    <div className="live-v1 flex flex-col items-center gap-2 p-3 rounded-2xl border border-white/10" style={{background:'linear-gradient(180deg, rgba(18,21,31,0.9), rgba(11,14,23,0.95))', boxShadow:'0 8px 24px rgba(0,0,0,0.4)'}}>
      {showStream && (
        <div className="relative w-full overflow-hidden rounded-[var(--ds-radius-lg)] bg-black">
          <video ref={videoRef} autoPlay playsInline className="aspect-video w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-4">
            <span className="truncate text-[11px] font-semibold text-white">{displayName}</span>
            {roleBadge(participant.role)}
          </div>
          {participant.mediaState?.audio === false && (
            <div className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1"><MicOff className="h-3 w-3 text-white" /></div>
          )}
        </div>
      )}
      <div className="relative group w-20 h-20 rounded-full bg-[var(--ds-bg-muted)] overflow-hidden flex items-center justify-center">
        <Avatar src={participant.user?.avatarUrl ?? null} size={32} alt={displayName} />
        {participant.isHost && (
          <div className="absolute bottom-0 right-0 bg-[var(--ds-accent)] text-white text-[10px] px-1 py-0.5 rounded-tl-[var(--ds-radius-xs)] font-bold">HOST</div>
        )}
        {!loading && participant.mediaState?.video === false && (
          <VideoOff className="absolute inset-0 flex items-center justify-center text-[var(--ds-text-muted)]/60 w-full h-full bg-black/30" />
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-4 h-4 animate-spin" /></div>
        )}
      </div>
      <div className="flex items-center gap-1 w-full">
        <span className="tn-body-sm truncate font-medium text-[var(--ds-text-primary)]">{displayName}</span>
        {roleBadge(participant.role)}
      </div>
      <div className="flex items-center gap-1 w-full">
        {canToggle && (
          <IconButton
            label={participant.mediaState?.video === false ? 'Enable video' : 'Disable video'}
            onClick={handleToggleVideo}
            disabled={loading}
            className="p-1.5"
          >
            {participant.mediaState?.video === false ? <VideoOff className="w-3 h-3" /> : <VideoOff className="w-3 h-3 text-[var(--ds-text-muted)]" />}
          </IconButton>
        )}
        {canToggle && (
          <IconButton
            label={participant.mediaState?.audio === false ? 'Enable audio' : 'Disable audio'}
            onClick={handleToggleAudio}
            disabled={loading}
            className="p-1.5"
          >
            <MicOff className="w-3 h-3 text-[var(--ds-text-muted)]" />
          </IconButton>
        )}
        {canManage && participant.role !== 'host' && onRemove && (
          <IconButton label="Remove" onClick={handleRemove} disabled={loading} className="p-1.5 text-[var(--ds-error)]">
            <ShieldAlert className="w-3 h-3" />
          </IconButton>
        )}
      </div>
      {canManage && participant.role !== 'host' && onChangeRole && (
        <div className="flex w-full flex-wrap items-center justify-center gap-1">
          {ROLE_OPTIONS.map(opt => {
            const active = participant.role === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleRoleChange(opt.value)}
                disabled={loading}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition active:scale-95 disabled:opacity-50 ${
                  active
                    ? opt.value === 'co-host' ? 'bg-[var(--ds-accent)] text-white' : opt.value === 'moderator' ? 'bg-[var(--ds-warning)]/80 text-black' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] ring-1 ring-[var(--ds-border)]'
                    : 'bg-[var(--ds-surface-elevated)]/60 text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      )}
      {!isSelf && participant.userPublicId && (
        <LiveSocialActions session={{ id: sessionId, title: 'Live session', status: 'LIVE' }} targetUserId={participant.userPublicId} safetyOnly />
      )}
      <div className="tn-body-xs text-[var(--ds-text-muted)]">{participant.state}</div>
    </div>
  )
}
