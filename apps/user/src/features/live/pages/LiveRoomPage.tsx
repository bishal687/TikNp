import { useEffect, useMemo, useRef, useState, useCallback, type MouseEvent as ReactMouseEvent } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Send, Users, AlertTriangle, Volume2, VolumeX, Maximize, RefreshCw, Radio, MessageCircle, Wifi, WifiOff, Sparkles, Loader2, Heart, Pin, EyeOff, Share2, Gift, UserPlus, Swords, MoreHorizontal, X, Play, Mic, MicOff, Settings, BarChart3, LayoutGrid, Video, VideoOff, SwitchCamera } from 'lucide-react'
import Hls from 'hls.js'
import { liveApi } from '../api/liveApi'
import { api } from '../../../services/api'
import { broadcastManager } from '../webrtc/broadcastManager'
import { useLiveSession } from '../hooks/useLiveSession'
import { useLiveSocket, type LiveParticipantSnapshotPayload, type LiveParticipantJoinedPayload, type LiveParticipantLeftPayload, type LiveParticipantMediaStatePayload, type LiveParticipantRoleChangedPayload, type LiveParticipantUpdatedPayload } from '../hooks/useLiveSocket'
import { formatViewerCount, liveStatusLabel, isLiveStatus } from '../utils/liveFormatting'
import type { LiveChatMessage, LiveChatSettings, LivePlaybackResponse, LiveLayout, LiveParticipant } from '../types/live.types'
import { WebRtcPlayer } from '../webrtc/webrtc-player'
import { WebRtcPublisher } from '../webrtc/webrtc-publisher'
import { buildConfig } from '../webrtc/ice-configuration'
import { getUserMediaSafe } from '../webrtc/media-device-manager'
import { participantPublicId } from '../utils/liveParticipantActions'
import { tierForRarity, tierStyle, playGiftSound, loadGiftPrefs, saveGiftPrefs, prefersReducedMotion } from '../giftEffects'
import type { WebRtcPhase, MediaHealthMetrics } from '../webrtc/webrtc-types'
import { Avatar, Badge, Button, Card, IconButton } from '../../../components/ui'
import { ParticipantList } from '../components/ParticipantList'
import { LiveGoalBar, type LiveGoal } from '../components/LiveGoalBar'
import { LiveLeaderboardPanel } from '../components/LiveLeaderboardPanel'
import { LiveGiftSheet } from '../components/LiveGiftSheet'
import { BattleDualPlayer } from '../components/BattleDualPlayer'
import { BattleChallengeSheet, BattleInviteCard } from '../components/BattleChallenge'
import { useLiveParticipant } from '../contexts/LiveParticipantContext'
import { applySnapshot, mapSnapshotEntry } from '../utils/mapParticipantSnapshot'
import { applyMediaStatePatch, applyRolePatch } from '../utils/liveParticipantActions'
import { getSavedLayout, saveLayout } from '../utils/liveLayoutPreference'
import { useAuth } from '../../../contexts/AuthContext'
import { useRequireAuth } from '../../../hooks/useRequireAuth'
import { LiveSocialActions } from '../components/LiveSocialActions'
import { LiveVideoStage, autoLiveLayout, fitLiveLayout, LIVE_LAYOUT_ORDER, LIVE_LAYOUT_DIMS } from '../components/LiveVideoStage'
import { AddGuestSheet } from '../components/AddGuestSheet'
import { hasSavedLayout } from '../utils/liveLayoutPreference'

function timeAgo(iso?: string) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  return `${Math.floor(h / 24)}d`
}

function isTerminalLiveStatus(status?: string | null): boolean {
  return ['ENDED', 'FAILED', 'CANCELLED'].includes((status || '').toUpperCase())
}

function LiveBadge({ status }: { status?: string | null }) {
  if (isLiveStatus(status)) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--ds-radius-md)] text-xs font-bold tracking-wide text-white bg-[var(--ds-accent)]">
        <span className="relative flex h-1.5 w-1.5">
          <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-70" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-white" />
        </span>
        LIVE
      </span>
    )
  }
  const s = (status || '').toUpperCase()
  if (s === 'PUBLISHING' || s === 'PREPARING') {
    return <Badge variant="warning">{liveStatusLabel(status)}</Badge>
  }
  return <Badge variant="default">{liveStatusLabel(status)}</Badge>
}

export function LiveRoomPage() {
  const { id } = useParams<{ id: string }>()
  const { session, loading, error, refresh, setSession } = useLiveSession(id)
  const { token, user, isLoading: authLoading } = useAuth()
  const { requireAuth } = useRequireAuth()
  const currentUserId = user?.id || ''
  const [layout, setLayout] = useState<LiveLayout>('16')
  const [layoutAuto, setLayoutAuto] = useState(true)
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false)
  const [addGuestOpen, setAddGuestOpen] = useState(false)
  const [hostStream, setHostStream] = useState<MediaStream | null>(null)
  const [hostHlsUrl, setHostHlsUrl] = useState<string | null>(null)

  useEffect(() => {
    if (id && currentUserId) {
      setLayout(getSavedLayout(currentUserId, id))
      setLayoutAuto(!hasSavedLayout(currentUserId, id))
    }
  }, [id, currentUserId])

  const handleLayoutChange = useCallback((next: LiveLayout) => {
    if (!id || !currentUserId) return
    saveLayout(currentUserId, id, next)
    setLayout(next)
    setLayoutAuto(false)
  }, [id, currentUserId])
  const [playback, setPlayback] = useState<LivePlaybackResponse | null>(null)
  const [viewerCount, setViewerCount] = useState<number>(0)
  const [messages, setMessages] = useState<LiveChatMessage[]>([])
  const [chatText, setChatText] = useState('')
  const [chatSettings, setChatSettings] = useState<LiveChatSettings>({ slowModeSeconds: 0, keywordFilters: [], pinnedMessage: null })
  const [settingsDraft, setSettingsDraft] = useState({ slowModeSeconds: 0, keywordFilters: '' })
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const [retryAfterSeconds, setRetryAfterSeconds] = useState(0)
  const [heartState, setHeartState] = useState({ reacted: false, totalHearts: 0 })
  const [heartLoading, setHeartLoading] = useState(false)
  const [activeTransport, setActiveTransport] = useState<'webrtc' | 'hls' | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)
  const [playPhase, setPlayPhase] = useState<WebRtcPhase>('idle')
  const [playDetail, setPlayDetail] = useState<string>('')
  const [muted, setMuted] = useState(true)
  const [hostMicMuted, setHostMicMuted] = useState(false)
  const [endLiveConfirmOpen, setEndLiveConfirmOpen] = useState(false)
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)
  const [playerError, setPlayerError] = useState<string | null>(null)
  const [healthMetrics, setHealthMetrics] = useState<MediaHealthMetrics | null>(null)
  const [recoveryState, setRecoveryState] = useState<'idle' | 'grace_period' | 'reconnecting' | 'recovered' | 'failed'>('idle')
  const [recoveryAttempts, setRecoveryAttempts] = useState(0)
  const joinedRef = useRef(false)
  const joiningRef = useRef(false)
  const joinAttemptRef = useRef(0)
  const viewerSessionIdRef = useRef<string | undefined>(undefined)
  const playerRef = useRef<WebRtcPlayer | null>(null)
  const hlsRef = useRef<Hls | null>(null)
  const fallbackUsedRef = useRef(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [broadcast, setBroadcast] = useState<ReturnType<typeof broadcastManager.get>>(() => broadcastManager.get())
  useEffect(() => broadcastManager.subscribe(() => setBroadcast(broadcastManager.get())), [])
  const [mobileChatOpen] = useState(false)
  const [mobileParticipantsOpen, setMobileParticipantsOpen] = useState(false)
  const [battle, setBattle] = useState<any>(null)
  const [, setBattleTick] = useState(0)
  const [battleCreateOpen, setBattleCreateOpen] = useState(false)
  const [battleOpponentId, setBattleOpponentId] = useState('')
  const [battleDuration, setBattleDuration] = useState(300)
  const [battleBusy, setBattleBusy] = useState(false)
  const [dualViewOpen, setDualViewOpen] = useState(false)
  const [challengeOpen, setChallengeOpen] = useState(false)
  const [invites, setInvites] = useState<any[]>([])
  const [viewersOpen, setViewersOpen] = useState(false)
  const [viewers, setViewers] = useState<Array<{ userId: string | null; username: string | null; displayName: string | null; avatarUrl: string | null; joinedAt: string | null }>>([])
  const [heartBursts, setHeartBursts] = useState<Array<{ key: number; x: number; y: number }>>([])
  const [ambientHearts, setAmbientHearts] = useState<Array<{ key: number; x: number; size: number }>>([])
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [quickMenu, setQuickMenu] = useState<{ x: number; y: number } | null>(null)
  const lastTapRef = useRef(0)
  const pauseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null)
  const [giftOpen, setGiftOpen] = useState(false)
  const [isFollowingCreator, setIsFollowingCreator] = useState(false)
  const [followLoading, setFollowLoading] = useState(false)
  const [giftFeed, setGiftFeed] = useState<Array<{ key: string; sender: string; giftName: string; imageUrl?: string | null; animationUrl?: string | null; coinAmount: number; count?: number; rarity?: string; comboId?: string; comboCount?: number }>>([])
  const lastGiftComboRef = useRef<{ sender: string; giftName: string; key: string; at: number } | null>(null)
  const [spotlightGift, setSpotlightGift] = useState<{ key: string; sender: string; giftName: string; animationUrl?: string | null; imageUrl?: string | null; coinAmount: number; rarity?: string; comboCount?: number } | null>(null)
  const [giftPrefs, setGiftPrefs] = useState(() => loadGiftPrefs())
  const [liveGoal, setLiveGoal] = useState<LiveGoal | null>(null)
  const [leaderboardKey, setLeaderboardKey] = useState(0)
  const lbTimerRef = useRef<number | null>(null)
  const [goalCompleted, setGoalCompleted] = useState(false)
  const giftPrefsRef = useRef(giftPrefs)
  giftPrefsRef.current = giftPrefs
  const updateGiftPrefs = useCallback((patch: Partial<typeof giftPrefs>) => {
    setGiftPrefs(prev => { const next = { ...prev, ...patch }; saveGiftPrefs(next); return next })
  }, [])
  const refreshGoal = useCallback(async () => {
    try {
      const r = await api.get<{ data?: { goal?: LiveGoal | null } }>(`/live/sessions/${id}/gift-goals/current`)
      const g = r?.data?.goal ?? (r as any)?.goal ?? null
      setLiveGoal(g ?? null)
    } catch { setLiveGoal(null) }
  }, [id])
  useEffect(() => { void refreshGoal() }, [refreshGoal])
  const [spotlightPid] = useState<string | null>(null)
  const [myParticipation, setMyParticipation] = useState<LiveParticipant | null>(null)
  const [participationBusy, setParticipationBusy] = useState(false)
  const [pendingJoinCount, setPendingJoinCount] = useState(0)
  const [stageWelcome, setStageWelcome] = useState(false)
  const prevParticipationRef = useRef<string | null>(null)
  const seenGiftIdsRef = useRef<Set<string>>(new Set())
  const pushGiftFeed = useCallback((entry: { key: string; sender: string; giftName: string; imageUrl?: string | null; animationUrl?: string | null; coinAmount: number; rarity?: string; comboId?: string; comboCount?: number }) => {
    const now = Date.now()
    // Server-authoritative combo grouping: same comboId updates the existing feed entry.
    if (entry.comboId) {
      setGiftFeed(prev => {
        const idx = prev.findIndex(g => g.comboId === entry.comboId)
        if (idx >= 0) {
          const next = [...prev]
          next[idx] = { ...next[idx], count: (next[idx].count || 1) + 1, coinAmount: next[idx].coinAmount + entry.coinAmount, comboCount: entry.comboCount }
          return next
        }
        return [...prev.slice(-4), { ...entry, count: 1 }]
      })
      window.setTimeout(() => setGiftFeed(prev => prev.filter(g => g.comboId !== entry.comboId && g.key !== entry.key)), 6000)
    } else {
      const combo = lastGiftComboRef.current
      if (combo && combo.sender === entry.sender && combo.giftName === entry.giftName && now - combo.at < 5000) {
        setGiftFeed(prev => prev.map(g => g.key === combo.key ? { ...g, count: (g.count || 1) + 1, coinAmount: g.coinAmount + entry.coinAmount } : g))
        lastGiftComboRef.current = { ...combo, at: now }
        return
      }
      lastGiftComboRef.current = { sender: entry.sender, giftName: entry.giftName, key: entry.key, at: now }
      setGiftFeed(prev => [...prev.slice(-4), { ...entry, count: 1 }])
      window.setTimeout(() => setGiftFeed(prev => prev.filter(g => g.key !== entry.key)), 5000)
    }
    const anim = entry.animationUrl || entry.imageUrl
    const effectsOn = giftPrefsRef.current.animations && !prefersReducedMotion()
    if (anim && effectsOn) {
      setSpotlightGift(entry)
      window.setTimeout(() => setSpotlightGift(prev => (prev?.key === entry.key ? null : prev)), 3500)
    }
  }, [])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const chatEndRef = useRef<HTMLDivElement | null>(null)
  const statsTimerRef = useRef<number | null>(null)
  const sessionEndedRef = useRef(false)
  const sessionStatusRef = useRef(session?.status || '')
  const previousSessionStatusRef = useRef('')
  const liveTransitionPendingRef = useRef(false)
  const initializedRoomIdRef = useRef<string | undefined>(undefined)
  const mountedRef = useRef(true)
  const roomIdRef = useRef(id)
  const tokenRef = useRef(token)
  const currentUserIdRef = useRef(currentUserId)
  roomIdRef.current = id
  tokenRef.current = token
  currentUserIdRef.current = currentUserId

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const { participants, setParticipants, setCapacity, removeParticipant, upsertParticipant, capacity } = useLiveParticipant()
  const canManageChat = !!currentUserId && (
    session?.creator?.id === currentUserId
    || participants.some(p => (p.userPublicId || p.user?.id) === currentUserId && ['host', 'co-host', 'moderator'].includes(p.role))
  )
  const navigate = useNavigate()
  const isRoomHost = !!currentUserId && session?.creator?.id === currentUserId
  const hostBroadcast = isRoomHost && broadcast && String(broadcast.sessionId) === String(id) ? broadcast : null

  // Poll pending cross-room battle invitations for this creator (15s).
  useEffect(() => {
    if (!currentUserId) { setInvites([]); return }
    let stop = false
    const poll = async () => {
      try {
        const list = await liveApi.listBattleInvites()
        if (!stop) setInvites(Array.isArray(list) ? list.filter((i: any) => i?.status === 'pending') : [])
      } catch { /* ignore */ }
    }
    void poll()
    const t = window.setInterval(() => void poll(), 15000)
    return () => { stop = true; window.clearInterval(t) }
  }, [currentUserId])
  const handleEndLive = useCallback(async () => {
    await broadcastManager.stop().catch(() => {})
    if (id) { try { await liveApi.endSession(id, { reason: 'creator_end_live' }) } catch {} }
    navigate('/live')
  }, [id, navigate])
  const toggleHostMic = useCallback(() => {
    const tracks = hostBroadcast?.stream?.getAudioTracks() ?? []
    if (tracks.length === 0) {
      setChatError('The broadcast microphone is not available in this session.')
      return
    }
    const nextMuted = !hostMicMuted
    tracks.forEach(track => { track.enabled = !nextMuted })
    setHostMicMuted(nextMuted)
  }, [hostBroadcast, hostMicMuted])
  const shareLive = useCallback(() => {
    const url = window.location.href
    if (navigator.share) { void navigator.share({ url }).catch(() => {}) }
    else { void navigator.clipboard?.writeText(url).catch(() => {}) }
  }, [])

  // ---- Co-host / guest publishing ----
  const guestPublisherRef = useRef<WebRtcPublisher | null>(null)
  const guestStreamRef = useRef<MediaStream | null>(null)
  const guestFacingRef = useRef<'user' | 'environment'>('user')
  const [guestPublishing, setGuestPublishing] = useState(false)
  const [guestMicMuted, setGuestMicMuted] = useState(false)
  const [guestCamMuted, setGuestCamMuted] = useState(false)
  const webrtcPlayUrl = useMemo(() => {
    const opts = playback?.options || []
    const webrtc = opts.find(o => o.url && (o.protocol === 'webrtc' || o.type === 'play_webrtc'))
    return webrtc?.url || null
  }, [playback])
  const participantIceServers = useMemo(() => {
    const opts = playback?.options || []
    const webrtc = opts.find(o => o.url && (o.protocol === 'webrtc' || o.type === 'play_webrtc'))
    return (webrtc?.iceServers || playback?.iceServers || []) as any[]
  }, [playback])
  const getParticipantWhepUrl = useCallback((pid: string) => {
    if (!webrtcPlayUrl || !pid) return null
    try {
      const url = new URL(webrtcPlayUrl)
      if (!url.pathname.endsWith('/whep')) return null
      url.pathname = url.pathname.replace(/\/whep$/, `/p/${pid}/whep`)
      return url.toString()
    } catch { return null }
  }, [webrtcPlayUrl])
  const selfParticipant = useMemo(() => {
    if (!currentUserId) return null
    return participants.find(p => participantPublicId(p) === currentUserId || String(p.user?.id || '') === currentUserId) || null
  }, [participants, currentUserId])
  const canPublishAsGuest = !!selfParticipant && !selfParticipant.isHost && selfParticipant.mediaState?.video !== true
  const stageGuests = useMemo(() =>
    participants.filter(p => !p.isHost && p.mediaState?.video !== false && !!getParticipantWhepUrl(p.publicId)),
    [participants, getParticipantWhepUrl],
  )
  // All non-host participants become stage tiles (video-on guests stream, video-off show avatar).
  const gridGuests = useMemo(() => participants.filter(p => !p.isHost), [participants])
  const tileCount = 1 + gridGuests.length
  const displayLayout = layoutAuto ? autoLiveLayout(tileCount) : fitLiveLayout(layout, tileCount)
  const roomFull = gridGuests.length >= capacity
  const enableGuestCamera = useCallback(async () => {
    if (!id || !selfParticipant || guestPublishing) return
    setGuestPublishing(true)
    setChatError(null)
    try {
      const media = await getUserMediaSafe({ video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: guestFacingRef.current }, audio: true })
      if (!media.stream) throw new Error(media.error || 'Camera/microphone unavailable')
      const tok = await liveApi.issueMediaToken(id, selfParticipant.publicId)
      if (!tok.whipUrl || !tok.token) throw new Error('Participant publish URL unavailable')
      const cfg = buildConfig({ whipUrl: tok.whipUrl, token: tok.token, iceServers: participantIceServers })
      const pub = new WebRtcPublisher(cfg, {
        onError: (m: string) => setChatError(m),
      })
      guestPublisherRef.current = pub
      guestStreamRef.current = media.stream
      pub.attachStream(media.stream)
      const ok = await pub.start(5)
      if (!ok) throw new Error('Could not establish guest publish connection')
      await liveApi.updateParticipant(id, selfParticipant.publicId, { mediaState: { video: true, audio: true } }).catch(() => {})
    } catch (e: any) {
      setChatError(e?.message || 'Failed to enable camera')
      try { await guestPublisherRef.current?.stop() } catch {}
      guestPublisherRef.current = null
    } finally {
      setGuestPublishing(false)
    }
  }, [id, selfParticipant, guestPublishing, participantIceServers])

  const toggleGuestMedia = useCallback(async (kind: 'audio' | 'video') => {
    const stream = guestStreamRef.current
    if (!stream || !selfParticipant || !id) return
    if (kind === 'audio') {
      const next = !guestMicMuted
      stream.getAudioTracks().forEach(t => { t.enabled = !next })
      setGuestMicMuted(next)
      await liveApi.updateParticipant(id, selfParticipant.publicId, { mediaState: { audio: !next } }).catch(() => {})
    } else {
      const next = !guestCamMuted
      stream.getVideoTracks().forEach(t => { t.enabled = !next })
      setGuestCamMuted(next)
      await liveApi.updateParticipant(id, selfParticipant.publicId, { mediaState: { video: !next } }).catch(() => {})
    }
  }, [id, selfParticipant, guestMicMuted, guestCamMuted])

  const flipGuestCamera = useCallback(async () => {
    const pub = guestPublisherRef.current
    if (!pub || !guestStreamRef.current) return
    const next = guestFacingRef.current === 'user' ? 'environment' : 'user'
    const media = await getUserMediaSafe({ video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: next }, audio: false })
    const newTrack = media.stream?.getVideoTracks()[0]
    if (!newTrack) { setChatError('Could not switch camera'); return }
    try {
      const res: any = await pub.replaceTrack(newTrack, 'video')
      if (res && res.ok === false) throw new Error(res.error || 'replace failed')
      guestStreamRef.current.getVideoTracks().forEach(t => t.stop())
      guestStreamRef.current.addTrack(newTrack)
      guestFacingRef.current = next
      setChatError(null)
    } catch (e: any) {
      newTrack.stop()
      setChatError(e?.message || 'Could not flip camera')
    }
  }, [])

  const leaveStage = useCallback(async () => {
    if (!id || !selfParticipant) return
    try { await guestPublisherRef.current?.stop() } catch {}
    guestPublisherRef.current = null
    guestStreamRef.current = null
    guestFacingRef.current = 'user'
    try {
      await liveApi.removeParticipant(id, selfParticipant.publicId)
      setMyParticipation(null)
    } catch (e: any) {
      setChatError(e?.message || 'Could not leave the stage')
    }
  }, [id, selfParticipant])

  // ---- Battle ----
  useEffect(() => {
    if (!id) return
    void liveApi.getBattle(id).then(b => { if (b) setBattle(b) }).catch(() => {})
  }, [id])

  useEffect(() => {
    if (battle?.status !== 'active' || !battle?.endsAt) return
    const t = window.setInterval(() => setBattleTick(n => n + 1), 1000)
    return () => clearInterval(t)
  }, [battle?.status, battle?.endsAt])

  const battleTimeLeft = battle?.status === 'active' && battle?.endsAt
    ? Math.max(0, Math.floor((new Date(battle.endsAt).getTime() - Date.now()) / 1000))
    : null
  const battleTotal = battle?.sideAScore + battle?.sideBScore || 0
  const sideAShare = battleTotal > 0 ? (battle.sideAScore / battleTotal) * 100 : 50

  const myBattleUserId = String((participants.find(p => participantPublicId(p) === currentUserId)?.user?.id) || currentUserId || '')
  const battleNameFor = useCallback((userId?: string) => {
    const uid = String(userId || '')
    const p = participants.find(x => String(x.user?.id || '') === uid || String(x.userPublicId || '') === uid)
    return p?.user?.displayName || p?.user?.username || `Player ${uid.slice(-4)}`
  }, [participants])
  const battleInvolvesMe = !!battle && !!myBattleUserId && (String(battle.sideAUserId) === myBattleUserId || String(battle.sideBUserId) === myBattleUserId)
  const battlePendingForMe = battle?.status === 'pending' && battleInvolvesMe
  const battleVisible = !!battle && ['pending', 'active', 'ended'].includes(battle.status)

  const submitBattle = useCallback(async (accept: boolean) => {
    if (!battle?.id || battleBusy) return
    setBattleBusy(true)
    try { const b = await liveApi.respondBattle(battle.id, accept); if (b) setBattle(b) } catch (e: any) { setChatError(e?.message || 'Battle action failed') } finally { setBattleBusy(false) }
  }, [battle, battleBusy])

  const startBattle = useCallback(async () => {
    if (!id || !battleOpponentId || battleBusy) return
    setBattleBusy(true); setChatError(null)
    try {
      const b = await liveApi.createBattle(id, { opponentUserId: battleOpponentId, durationSeconds: battleDuration })
      if (b) setBattle(b)
      setBattleCreateOpen(false)
    } catch (e: any) { setChatError(e?.message || 'Failed to start battle') } finally { setBattleBusy(false) }
  }, [id, battleOpponentId, battleDuration, battleBusy])

  const endBattleNow = useCallback(async () => {
    if (!battle?.id || battleBusy) return
    setBattleBusy(true)
    try { const b = await liveApi.endBattle(battle.id); if (b) setBattle(b) } catch {} finally { setBattleBusy(false) }
  }, [battle, battleBusy])

  // Poll own participation state (invited / requested / active) for non-host viewers.
  useEffect(() => {
    if (!id || isRoomHost) { setMyParticipation(null); return }
    let cancelled = false
    const load = () => {
      void liveApi.myParticipation(id).then(p => {
        if (cancelled) return
        const next = p ?? null
        const prev = prevParticipationRef.current
        if ((prev === 'invited' || prev === 'requested') && next?.state === 'active') setStageWelcome(true)
        prevParticipationRef.current = next?.state ?? null
        setMyParticipation(next)
      }).catch(() => {})
    }
    load()
    const t = window.setInterval(load, 8000)
    return () => { cancelled = true; window.clearInterval(t) }
  }, [id, isRoomHost])

  // Host: poll pending join requests so the Guests button can show a badge.
  useEffect(() => {
    if (!id || !canManageChat) { setPendingJoinCount(0); return }
    let cancelled = false
    const load = () => {
      void liveApi.listParticipants(id)
        .then(r => { if (!cancelled) setPendingJoinCount((r?.participants || []).filter(p => p.state === 'requested').length) })
        .catch(() => {})
    }
    load()
    const t = window.setInterval(load, 10000)
    return () => { cancelled = true; window.clearInterval(t) }
  }, [id, canManageChat])

  const respondToInvite = useCallback(async (accept: boolean) => {
    if (!id || participationBusy) return
    setParticipationBusy(true)
    try {
      const p = await liveApi.respondParticipation(id, accept)
      setMyParticipation(p ?? null)
      if (accept) { setStageWelcome(true); setChatError(null) }
    } catch (e: any) {
      setChatError(e?.message || 'Could not respond to the invite')
    } finally {
      setParticipationBusy(false)
    }
  }, [id, participationBusy])

  const requestStageJoin = useCallback(async () => {
    if (!id || participationBusy) return
    setParticipationBusy(true)
    try {
      const p = await liveApi.requestJoin(id)
      setMyParticipation(p ?? null)
    } catch (e: any) {
      setChatError(e?.message || 'Could not send join request')
    } finally {
      setParticipationBusy(false)
    }
  }, [id, participationBusy])

  const creatorId = session?.creator?.id
  useEffect(() => {
    if (!creatorId || creatorId === currentUserId) { setIsFollowingCreator(false); return }
    let cancelled = false
    api.get<any>(`/users/${creatorId}/follow-status`)
      .then(r => { if (!cancelled) setIsFollowingCreator(!!(r?.data?.isFollowing ?? r?.isFollowing)) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [creatorId, currentUserId])

  const toggleFollowCreator = async () => {
    if (!creatorId || creatorId === currentUserId || followLoading) return
    setFollowLoading(true)
    try {
      if (isFollowingCreator) await api.delete(`/users/${creatorId}/follow`)
      else await api.post(`/users/${creatorId}/follow`, { userId: creatorId })
      setIsFollowingCreator(f => !f)
    } catch { /* keep state on failure */ } finally { setFollowLoading(false) }
  }

  const toggleGuestAudio = useCallback(async (p: LiveParticipant) => {
    if (!id) return
    const next = p.mediaState?.audio === false
    try {
      await liveApi.updateParticipant(id, p.publicId, { mediaState: { audio: next } })
    } catch { /* ignore */ }
  }, [id])

  const removeGuestFromStage = useCallback(async (p: LiveParticipant) => {
    if (!id) return
    try {
      await liveApi.removeParticipant(id, p.publicId)
      removeParticipant(p.publicId)
    } catch { /* ignore */ }
  }, [id, removeParticipant])

  const toggleViewers = useCallback(() => {
    setViewersOpen(v => {
      const next = !v
      if (next && id) {
        void liveApi.listViewers(id).then(r => setViewers(r?.viewers || [])).catch(() => setViewers([]))
      }
      return next
    })
  }, [id])

  // (handleStageTap defined below, after toggleHeart)
  const handleLeaveRoom = useCallback(() => {
    const st = String((session as any)?.status || '').toUpperCase()
    if (isRoomHost && ['LIVE', 'PUBLISHING', 'PREPARING', 'INTERRUPTED'].includes(st) && id) {
      void liveApi.endSession(id, { reason: 'creator_left_room' }).catch(() => {})
    }
    navigate('/live')
  }, [isRoomHost, session, id, navigate])

  const upsertMessage = useCallback((message: LiveChatMessage) => {
    if (!message?.id) return
    setMessages(prev => prev.some(item => item.id === message.id) ? prev : [...prev.slice(-99), message])
  }, [])

  const snapshotAppliedRef = useRef(false)
  const everConnectedRef = useRef(false)

  const onParticipantSnapshot = useCallback((payload: LiveParticipantSnapshotPayload) => {
    const result = applySnapshot(payload, snapshotAppliedRef.current, setParticipants, setCapacity)
    if (result.applied) {
      snapshotAppliedRef.current = true
    }
  }, [setParticipants, setCapacity])

  const onError = useCallback((p: { message?: string; code?: string; retryAfterSeconds?: number }) => {
    if (p?.message === 'participant_join_failed') return
    if (p?.code === 'slow_mode') {
      setRetryAfterSeconds(p.retryAfterSeconds || 1)
      setChatError(p.message || 'Slow mode is active')
      return
    }
    if (p?.message) setChatError(p.message)
  }, [])

  const onParticipantJoined = useCallback((payload: LiveParticipantJoinedPayload) => {
    const participant = mapSnapshotEntry(payload)
    if (!participant) return
    upsertParticipant({
      ...participant,
      leftAt: payload.leftAt,
      newlyCreated: payload.newlyCreated,
      previousMediaState: payload.previousMediaState,
      previousRole: payload.previousRole,
    })
  }, [upsertParticipant])

  const onParticipantLeft = useCallback((payload: LiveParticipantLeftPayload) => {
    removeParticipant(payload.participantId)
  }, [removeParticipant])

  const onParticipantMediaState = useCallback((payload: LiveParticipantMediaStatePayload) => {
    const patched = applyMediaStatePatch(participants, payload.participantId, payload.mediaState)
    if (patched) {
      upsertParticipant(patched)
    }
  }, [participants, upsertParticipant])

  const onParticipantRoleChanged = useCallback((payload: LiveParticipantRoleChangedPayload) => {
    const patched = applyRolePatch(participants, payload.participantId, payload.newRole)
    if (patched) {
      upsertParticipant(patched)
    }
  }, [participants, upsertParticipant])

  const onParticipantUpdated = useCallback((payload: LiveParticipantUpdatedPayload) => {
    const existing = participants.find((p) => p.publicId === payload.participantId)
    if (!existing) return
    const next: LiveParticipant = { ...existing }
    if (payload.patch?.role !== undefined) next.role = payload.patch.role
    if (payload.patch?.mediaState !== undefined) {
      const current = existing.mediaState ?? { video: true, audio: true }
      next.mediaState = { ...current, ...payload.patch.mediaState }
    }
    upsertParticipant(next)
  }, [participants, upsertParticipant])

  const { connected } = useLiveSocket(id, {
    onViewerCount: (p) => { if (p?.count != null) setViewerCount(p.count) },
    onChatMessage: (m) => upsertMessage(m),
    onChatSettings: (p) => {
      setChatSettings(prev => ({ ...prev, slowModeSeconds: p.slowModeSeconds, keywordFilters: p.keywordFilters }))
      setSettingsDraft({ slowModeSeconds: p.slowModeSeconds, keywordFilters: p.keywordFilters.join(', ') })
    },
    onChatPinned: (p) => setChatSettings(prev => ({ ...prev, pinnedMessage: p.message?.pinned === false ? null : p.message })),
    onChatHidden: (p) => {
      setMessages(prev => prev.filter(message => message.id !== p.messageId))
      setChatSettings(prev => prev.pinnedMessage?.id === p.messageId ? { ...prev, pinnedMessage: null } : prev)
    },
    onReaction: (p) => {
      setHeartState(prev => ({ ...prev, totalHearts: p.totalHearts }))
      if (p?.reaction && p?.active !== false) {
        const key = Date.now() + Math.random()
        setAmbientHearts(prev => [...prev.slice(-24), { key, x: 78 + Math.random() * 18, size: 18 + Math.random() * 14 }])
        window.setTimeout(() => setAmbientHearts(prev => prev.filter(h => h.key !== key)), 3400)
      }
    },
    onGiftGoal: (event, p) => {
      if (!p || p.sessionId !== id) return
      if (event === 'live.gift_goal.created' || event === 'live.gift_goal.progress' || event === 'live.gift_goal.completed') {
        setLiveGoal(prev => prev?.goalId === p.goalId ? { ...prev, ...p } : (p.status === 'active' || p.status === 'completed' ? { ...p, progressPercent: p.progressPercent ?? 0, remaining: p.remaining ?? 0 } as LiveGoal : prev))
        if (event === 'live.gift_goal.completed') setGoalCompleted(true)
      } else if (event === 'live.gift_goal.cancelled' || event === 'live.gift_goal.expired') {
        setLiveGoal(prev => prev && prev.goalId === p.goalId ? { ...prev, status: (p.status ?? event.split('.').pop()) as LiveGoal['status'] } : prev)
      }
    },
    onLeaderboard: (p) => {
      if (!p || p.sessionId !== id) return
      if (lbTimerRef.current) window.clearTimeout(lbTimerRef.current)
      lbTimerRef.current = window.setTimeout(() => setLeaderboardKey(k => k + 1), 1500) // debounce bursts
    },
    onGift: (p) => {
      const gid = String(p?.giftSendId || '')
      if (gid && seenGiftIdsRef.current.has(gid)) return
      if (gid) seenGiftIdsRef.current.add(gid)
      pushGiftFeed({
        key: gid || `gift-${Date.now()}`,
        sender: p?.sender?.displayName || p?.sender?.username || 'Someone',
        giftName: p?.gift?.name || 'Gift',
        imageUrl: p?.gift?.imageUrl || p?.gift?.image_url || null,
        animationUrl: p?.gift?.animationUrl || p?.gift?.animation_url || null,
        coinAmount: Number(p?.coinAmount ?? p?.gift?.coinPrice ?? 0),
        rarity: p?.gift?.rarity ?? p?.rarity ?? undefined,
        comboId: p?.comboId ?? undefined,
        comboCount: Number(p?.comboCount ?? 0) || undefined,
      })
      playGiftSound(tierForRarity(p?.gift?.rarity ?? p?.rarity), giftPrefsRef.current.sound)
    },
    onBattle: (p) => { if (p?.battle) setBattle(p.battle) },
    onViewerRestricted: (p) => {
      if (p.userId === currentUserId) {
        setChatError(p.type === 'banned' ? 'You have been removed from this LIVE.' : 'You have been muted by a moderator.')
        if (p.type === 'banned') {
          void leaveViewer(true)
          stopPlayback()
        }
      }
    },
    onSessionState: (p) => { if (p?.session) setSession(p.session); else if (p?.status) setSession((s) => s ? { ...s, status: p.status } : s) },
    onParticipantSnapshot,
    onParticipantJoined,
    onParticipantLeft,
    onParticipantMediaState,
    onParticipantRoleChanged,
    onParticipantUpdated,
    onError,
  })

  useEffect(() => {
    if (connected && !everConnectedRef.current) {
      everConnectedRef.current = true
    }
    if (!connected && everConnectedRef.current) {
      snapshotAppliedRef.current = false
      everConnectedRef.current = false
    }
  }, [connected])

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length])

  useEffect(() => {
    if (retryAfterSeconds <= 0) return
    const timer = window.setInterval(() => setRetryAfterSeconds(value => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(timer)
  }, [retryAfterSeconds > 0])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    void liveApi.getChatSettings(id).then(settings => {
      if (cancelled) return
      setChatSettings(settings)
      setSettingsDraft({ slowModeSeconds: settings.slowModeSeconds, keywordFilters: settings.keywordFilters.join(', ') })
    }).catch(() => {})
    void liveApi.getHeartState(id).then(state => {
      if (!cancelled) setHeartState({ reacted: state.reacted, totalHearts: state.totalHearts })
    }).catch(() => {})
    return () => { cancelled = true }
  }, [id, token])

  const tryPlay = async () => {
    const v = videoRef.current
    if (!v) return
    try { await v.play(); setAutoplayBlocked(false) } catch {
      try { v.muted = true; setMuted(true); await v.play(); setAutoplayBlocked(true) } catch { setAutoplayBlocked(true) }
    }
  }

  const stopPlayback = useCallback(() => {
    if (statsTimerRef.current) {
      clearInterval(statsTimerRef.current)
      statsTimerRef.current = null
    }
    hlsRef.current?.destroy()
    hlsRef.current = null
    const player = playerRef.current
    playerRef.current = null
    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
      videoRef.current.removeAttribute('src')
      videoRef.current.load()
    }
    void player?.markSessionEnded?.()
    void player?.stop()
    setHostStream(null)
    setHostHlsUrl(null)
  }, [])

  const startHlsPlayback = useCallback(async (pb: LivePlaybackResponse) => {
    const option = (pb.options || []).find(o => (o.protocol === 'hls' || o.type === 'play_hls') && o.url)
    const video = videoRef.current
    if (!option?.url || !video) {
      setPlayPhase('failed')
      setPlayDetail('No playable HLS URL returned by backend.')
      return
    }
    stopPlayback()
    setActiveTransport('hls')
    setPlayerError(null)
    setPlayPhase('signaling')
    setPlayDetail('Starting HLS playback…')
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = option.url
      setHostHlsUrl(option.url)
      video.onplaying = () => { setPlayPhase('media_flowing'); setPlayDetail('HLS') }
      video.onerror = () => setPlayerError('HLS playback failed. Use retry to request a fresh stream URL.')
      await tryPlay()
      return
    }
    if (!Hls.isSupported()) {
      setPlayPhase('failed')
      setPlayerError('This browser does not support HLS playback and no WebRTC stream is available.')
      return
    }
    const hls = new Hls({ liveSyncDurationCount: 3, maxBufferLength: 20 })
    hlsRef.current = hls
    hls.attachMedia(video)
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      setPlayPhase('connected')
      setPlayDetail('HLS')
      void tryPlay()
    })
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (data.fatal) setPlayerError('HLS playback failed. Use retry to request a fresh stream URL.')
    })
    hls.loadSource(option.url)
  }, [stopPlayback])

  const fallbackToHls = useCallback(async () => {
    if (!id || fallbackUsedRef.current) return
    fallbackUsedRef.current = true
    try {
      const fresh = await liveApi.playback(id, 'hls')
      setPlayback(fresh)
      await startHlsPlayback(fresh)
    } catch (err: any) {
      setPlayerError(err?.message || 'HLS fallback is unavailable')
      setPlayPhase('failed')
    }
  }, [id, startHlsPlayback])

  const startPlayback = useCallback(async (pb: LivePlaybackResponse | null, allowFallback = true) => {
    if (!pb) return
    const options = pb.options || []
    const recommended = pb.recommended === 'hls' ? 'hls' : 'webrtc'
    const webrtc = options.find(o => (o.protocol === 'webrtc' || o.type === 'play_webrtc') && o.url)
    const hls = options.find(o => (o.protocol === 'hls' || o.type === 'play_hls') && o.url)
    if (recommended === 'hls' || !webrtc?.url) {
      if (hls?.url) return startHlsPlayback(pb)
      if (allowFallback) return fallbackToHls()
      setPlayPhase('failed')
      setPlayDetail('No playable WebRTC or HLS URL returned by backend.')
      return
    }

    setPlayerError(null)
    stopPlayback()
    setActiveTransport('webrtc')
    const cfg = buildConfig({ whepUrl: webrtc.url, iceServers: webrtc.iceServers || pb.iceServers || [] })
    const player = new WebRtcPlayer(cfg, {
      onPhase: (p: WebRtcPhase, d?: string) => {
        setPlayPhase(p)
        if (d) setPlayDetail(d)
        if (p === 'ended') setPlayDetail('Stream ended')
        if (p === 'disconnected') setRecoveryState('grace_period')
        else if (p === 'reconnecting') { setRecoveryState('reconnecting'); setRecoveryAttempts(a => a + 1) }
        else if (p === 'connected') setRecoveryState('recovered')
        else if (p === 'failed') setRecoveryState('failed')
      },
      onTrack: (stream: MediaStream) => { setHostStream(stream); if (videoRef.current) { videoRef.current.srcObject = stream; void tryPlay() } },
      onError: (message: string) => setPlayerError(message),
      onStats: (metrics: MediaHealthMetrics) => setHealthMetrics(metrics),
      onMediaFlowing: () => { setRecoveryState('recovered'); setTimeout(() => setRecoveryState('idle'), 3000) },
    })
    playerRef.current = player
    let ok = false
    try { ok = await player.play(5) } catch { ok = false }
    if (sessionEndedRef.current || playerRef.current !== player) {
      await player.stop()
      return
    }
    if (!ok) {
      setPlayerError('Unable to establish WebRTC playback.')
      if (allowFallback) await fallbackToHls()
      return
    }
    if (!statsTimerRef.current) {
      statsTimerRef.current = window.setInterval(async () => {
        const metrics = await playerRef.current?.getStats()
        if (metrics) setHealthMetrics(metrics)
      }, 4000)
    }
  }, [fallbackToHls, startHlsPlayback, stopPlayback])

  const joinViewer = useCallback(async (isMounted?: () => boolean) => {
    if (!id || joinedRef.current || joiningRef.current) return null
    if (!tokenRef.current) {
      setJoinError('Sign in to join and participate in this live session.')
      return null
    }

    const sessionId = id
    const joinUserId = currentUserIdRef.current
    const attempt = ++joinAttemptRef.current
    joiningRef.current = true
    setJoinError(null)
    try {
      const joined = await liveApi.join(sessionId)
      const isCurrent = attempt === joinAttemptRef.current
        && roomIdRef.current === sessionId
        && (!isMounted || isMounted())
        && !!tokenRef.current
        && currentUserIdRef.current === joinUserId
        && !sessionEndedRef.current
        && isLiveStatus(sessionStatusRef.current)
        && isLiveStatus(joined.session?.status)
      if (!isCurrent) {
        if (roomIdRef.current === sessionId && joined.session && !isLiveStatus(joined.session.status)) {
          setSession(joined.session)
        }
        await liveApi.leave(sessionId, { viewerSessionId: joined.viewerSessionId || undefined }).catch(() => {})
        return null
      }
      viewerSessionIdRef.current = joined.viewerSessionId || undefined
      joinedRef.current = true
      setPlayback(joined.playback)
      if (joined.viewerCount != null) setViewerCount(joined.viewerCount)
      if (joined.session) setSession(joined.session)
      await startPlayback(joined.playback)
      return joined
    } catch (e: any) {
      if (attempt !== joinAttemptRef.current) return null
      joinedRef.current = false
      viewerSessionIdRef.current = undefined
      if ((isMounted && !isMounted()) || roomIdRef.current !== sessionId) return null
      const status = e?.status ?? e?.statusCode
      setJoinError(status === 401 ? 'Sign in to join and chat in this live session.' : (e?.message || 'Unable to join live session'))
      return null
    } finally {
      if (attempt === joinAttemptRef.current) joiningRef.current = false
    }
  }, [id, setSession, startPlayback])

  const leaveViewer = useCallback(async (report = false) => {
    if (!id || !joinedRef.current) return
    const viewerSessionId = viewerSessionIdRef.current
    joinedRef.current = false
    viewerSessionIdRef.current = undefined
    if (report) {
      liveApi.reportConnection(id, { role: 'viewer', state: 'left', viewerSessionId }).catch(() => {})
    }
    await liveApi.leave(id, { viewerSessionId }).catch(() => {})
  }, [id])

  useEffect(() => {
    if (!id) return
    let mounted = true
    if (initializedRoomIdRef.current !== id) {
      initializedRoomIdRef.current = id
      joinAttemptRef.current += 1
      joiningRef.current = false
      joinedRef.current = false
      viewerSessionIdRef.current = undefined
      sessionEndedRef.current = false
      fallbackUsedRef.current = false
      setActiveTransport(null)
      sessionStatusRef.current = ''
      previousSessionStatusRef.current = ''
      liveTransitionPendingRef.current = false
      snapshotAppliedRef.current = false
    }
    ;(async () => {
      try {
        const pb = await liveApi.playback(id)
        if (mounted) setPlayback(pb)
      } catch {}

      try {
        const latest = await liveApi.getSession(id)
        if (mounted) setSession(latest)
      } catch {}

      try {
        const hist = await liveApi.listChat(id, 30)
        if (mounted) setMessages(Array.isArray(hist) ? hist : [])
      } catch {
        if (mounted) setMessages([])
      }
    })()

    const hb = setInterval(() => {
      if (id && joinedRef.current && tokenRef.current) liveApi.heartbeat(id, { viewerSessionId: viewerSessionIdRef.current }).catch(() => {})
    }, 20000)

    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        void leaveViewer()
      } else if (document.visibilityState === 'visible' && isLiveStatus(sessionStatusRef.current) && !joinedRef.current && !joiningRef.current && tokenRef.current) {
        void joinViewer()
      }
    }
    const onPageHide = () => {
      void leaveViewer(true)
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      mounted = false
      clearInterval(hb)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onPageHide)
      stopPlayback()
      void leaveViewer(true)
      void guestPublisherRef.current?.stop().catch(() => {})
      guestPublisherRef.current = null
    }
  }, [id, setSession, leaveViewer, stopPlayback])

  useEffect(() => {
    if (authLoading || token || sessionEndedRef.current) return
    joinAttemptRef.current += 1
    joiningRef.current = false
    liveTransitionPendingRef.current = isLiveStatus(sessionStatusRef.current)
    void leaveViewer(true)
    stopPlayback()
    if (isLiveStatus(sessionStatusRef.current)) {
      setJoinError('Sign in to join and participate in this live session.')
    }
  }, [authLoading, token, leaveViewer, stopPlayback])

  useEffect(() => {
    if (session && session.id !== id) {
      sessionStatusRef.current = ''
      previousSessionStatusRef.current = ''
      return
    }

    const status = (session?.status || '').toUpperCase()
    const enteredLive = isLiveStatus(status) && !isLiveStatus(previousSessionStatusRef.current)
    previousSessionStatusRef.current = status
    sessionStatusRef.current = status
    if (enteredLive) liveTransitionPendingRef.current = true

    if (isTerminalLiveStatus(status)) {
      liveTransitionPendingRef.current = false
      if (!sessionEndedRef.current) {
        sessionEndedRef.current = true
        joinAttemptRef.current += 1
        joiningRef.current = false
        setPlayPhase('ended')
        setPlayDetail('Stream ended')
        setRecoveryState('idle')
        setRecoveryAttempts(0)
        void leaveViewer(true)
        stopPlayback()
      }
      return
    }

    if (authLoading || !isLiveStatus(status) || !liveTransitionPendingRef.current) return
    if (!token) {
      setJoinError('Sign in to join and participate in this live session.')
      return
    }

    liveTransitionPendingRef.current = false
    void joinViewer(() => mountedRef.current)
  }, [session?.id, session?.status, id, authLoading, token, joinViewer, leaveViewer, stopPlayback])

  const transportNote = useMemo(() => {
    if (!playback) return null
    const opts = playback.options || []
    if (opts.some((o) => !!o?.url)) return null
    return 'WebRTC/HLS playback endpoint is not available for this session yet. Backend/MediaMTX must be configured and a verified publisher must be active.'
  }, [playback])

  const sendChat = async (overrideText?: string) => {
    const raw = (overrideText ?? chatText).trim()
    if (!id || !raw || retryAfterSeconds > 0) return
    if (!requireAuth({ action: 'send chat messages' })) return
    const text = raw
    setChatText('')
    setChatError(null)
    try {
      const message = await liveApi.sendChat(id, text)
      upsertMessage(message)
    } catch (err: any) {
      setChatText(text)
      setChatError(err?.message || 'Unable to send message')
      if (err?.code === 'slow_mode') setRetryAfterSeconds(err.retryAfterSeconds || 1)
      if ((err?.status ?? err?.statusCode) === 401) setJoinError('Sign in to send chat messages.')
    }
  }

  const toggleHeart = async () => {
    if (!id || heartLoading || !requireAuth({ action: 'react to LIVE' })) return
    setHeartLoading(true)
    try {
      const state = await liveApi.setHeart(id, !heartState.reacted)
      setHeartState({ reacted: state.reacted, totalHearts: state.totalHearts })
    } catch (err: any) {
      setChatError(err?.message || 'Unable to update heart reaction')
    } finally {
      setHeartLoading(false)
    }
  }

  const handleStageTap = useCallback((e: ReactMouseEvent<HTMLElement>) => {
    const now = Date.now()
    if (now - lastTapRef.current < 300) {
      if (pauseTimerRef.current) { clearTimeout(pauseTimerRef.current); pauseTimerRef.current = null }
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const key = now + Math.random()
      setHeartBursts(prev => [...prev.slice(-11), { key, x, y }])
      window.setTimeout(() => setHeartBursts(prev => prev.filter(h => h.key !== key)), 1100)
      if (!heartState.reacted) void toggleHeart()
    } else {
      pauseTimerRef.current = setTimeout(() => {
        const v = videoRef.current
        if (v) {
          if (v.paused) { void v.play().catch(() => {}); setPaused(false) }
          else { v.pause(); setPaused(true) }
        }
      }, 300)
    }
    lastTapRef.current = now
  }, [heartState.reacted])

  const handleStageTouchStart = useCallback((e: React.TouchEvent<HTMLElement>) => {
    const t = e.touches[0]
    touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now() }
    touchTimerRef.current = setTimeout(() => {
      if (touchStartRef.current) setQuickMenu({ x: touchStartRef.current.x, y: touchStartRef.current.y })
    }, 550)
  }, [])

  const handleStageTouchMove = useCallback((e: React.TouchEvent<HTMLElement>) => {
    const s = touchStartRef.current
    if (!s) return
    const t = e.touches[0]
    if (Math.hypot(t.clientX - s.x, t.clientY - s.y) > 12) {
      if (touchTimerRef.current) clearTimeout(touchTimerRef.current)
      touchTimerRef.current = null
      touchStartRef.current = null
    }
  }, [])

  const handleStageTouchEnd = useCallback(() => {
    if (touchTimerRef.current) { clearTimeout(touchTimerRef.current); touchTimerRef.current = null }
    touchStartRef.current = null
  }, [])

  const renderMobileChatMessage = (message: LiveChatMessage, index: number) => {
    const authorName = message.author?.displayName || message.author?.username || `User ${String(message.userId).slice(-4)}`
    const key = message.id || `${message.createdAt}-${index}`
    const type = message.type || 'text'
    const authorRole = (message as any).authorRole || (message as any).role
    const nameClass = authorRole === 'moderator' || authorRole === 'co-host'
      ? 'lv-msg__name lv-msg__name--mod'
      : authorRole === 'vip' || (message as any).author?.isVip
        ? 'lv-msg__name lv-msg__name--vip'
        : 'lv-msg__name'
    // Gift event pill
    if (type === 'gift') {
      return (
        <div key={key} className="lv-msg lv-msg--gift">
          <Gift className="h-4 w-4 shrink-0 text-[var(--lv-gold)]" />
          <span className="lv-msg__name lv-msg__name--vip">{authorName}</span>
          <span className="lv-msg__text">{message.content}</span>
        </div>
      )
    }
    // System / join / leave event
    if (type !== 'text' && type !== 'chat') {
      return (
        <p key={key} className="lv-msg lv-msg--system">
          <span className="lv-msg__text">{message.content}</span>
        </p>
      )
    }
    // Regular chat pill — gradient name + message
    return (
      <div key={key} className="lv-msg">
        <span className={nameClass}>{authorName}</span>
        <span className="lv-msg__text">{message.content}</span>
      </div>
    )
  }

  const togglePin = async (message: LiveChatMessage) => {
    if (!id || !canManageChat) return
    try {
      if (message.pinnedAt) {
        const result = await liveApi.unpinChat(id, message.id)
        setChatSettings(prev => ({ ...prev, pinnedMessage: null }))
        setMessages(prev => prev.map(item => item.id === result.id ? { ...item, pinnedAt: null, pinnedBy: null } : item))
      } else {
        const pinned = await liveApi.pinChat(id, message.id)
        setChatSettings(prev => ({ ...prev, pinnedMessage: pinned }))
        setMessages(prev => prev.map(item => ({ ...item, pinnedAt: item.id === pinned.id ? pinned.pinnedAt : null, pinnedBy: item.id === pinned.id ? pinned.pinnedBy : null })))
      }
    } catch (err: any) {
      setChatError(err?.message || 'Unable to update pinned message')
    }
  }

  const hideMessage = async (message: LiveChatMessage) => {
    if (!id || !canManageChat) return
    try {
      await liveApi.hideChat(id, message.id)
      setMessages(prev => prev.filter(item => item.id !== message.id))
      setChatSettings(prev => prev.pinnedMessage?.id === message.id ? { ...prev, pinnedMessage: null } : prev)
    } catch (err: any) {
      setChatError(err?.message || 'Unable to hide message')
    }
  }

  const saveChatSettings = async () => {
    if (!id || !canManageChat) return
    setSettingsSaving(true)
    try {
      const settings = await liveApi.updateChatSettings(id, {
        slowModeSeconds: settingsDraft.slowModeSeconds,
        keywordFilters: settingsDraft.keywordFilters.split(',').map(value => value.trim()).filter(Boolean),
      })
      setChatSettings(prev => ({ ...prev, ...settings }))
      setChatError(null)
    } catch (err: any) {
      setChatError(err?.message || 'Unable to save chat settings')
    } finally {
      setSettingsSaving(false)
    }
  }

  const toggleMute = async () => {
    const v = videoRef.current; if (!v) return
    const next = !muted
    v.muted = next; setMuted(next)
    if (!next) { try { await v.play(); setAutoplayBlocked(false) } catch {} }
  }
  const toggleFullscreen = async () => {
    const el = containerRef.current || videoRef.current; if (!el) return
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await (el as any).requestFullscreen?.() } catch {}
  }
  const retryPlayback = useCallback(async () => {
    if (!id) return
    setPlayPhase('reconnecting')
    setRecoveryState('reconnecting')
    setRecoveryAttempts(0)
    fallbackUsedRef.current = false
    try {
      const fresh = await liveApi.playback(id)
      setPlayback(fresh)
      await startPlayback(fresh)
    } catch (err: any) {
      setPlayerError(err?.message || 'Unable to refresh playback')
      setPlayPhase('failed')
    }
  }, [id, startPlayback])

  if (loading) return (
    <div className="min-h-dvh bg-[var(--ds-bg)] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-[var(--ds-text-secondary)]">
        <div className="h-10 w-10 rounded-full border-2 border-[var(--ds-border)] border-t-[var(--ds-accent)] animate-spin" />
        <div className="tn-body-sm">Loading live room…</div>
      </div>
    </div>
  )
  if (!id) return (
    <div className="min-h-dvh bg-[var(--ds-bg)] p-3 md:p-4 lg:p-6">
      <Link to="/live" className="tn-body-sm text-[var(--ds-accent)] inline-flex items-center gap-1 mb-3"><ArrowLeft className="w-4 h-4" /> Back to LIVE</Link>
      <div className="text-[var(--ds-error)]">Invalid live session.</div>
    </div>
  )
  if (error || !session) return (
    <div className="min-h-dvh bg-[var(--ds-bg)] p-3 md:p-4 lg:p-6">
      <Link to="/live" className="tn-body-sm text-[var(--ds-accent)] inline-flex items-center gap-1 mb-3"><ArrowLeft className="w-4 h-4" /> Back to LIVE</Link>
      <Card className="p-5 max-w-lg">
        <div className="tn-body font-medium text-[var(--ds-error)]">{error || 'Live session not found'}</div>
        <Button variant="secondary" className="mt-3" onClick={() => void refresh()}>Retry</Button>
      </Card>
    </div>
  )

  const ended = isTerminalLiveStatus(session.status)
  const live = isLiveStatus(session.status)
  const creatorName = session.creator?.displayName || session.creator?.username || 'Creator'

  // Host tile content for the multi-creator grid: local broadcast preview for the
  // host, the captured WebRTC/HLS stream for viewers.
  const hostStageVideo = isRoomHost && hostBroadcast?.stream ? (
    <video
      ref={(el) => { if (el && hostBroadcast.stream && el.srcObject !== hostBroadcast.stream) { el.srcObject = hostBroadcast.stream; void el.play().catch(() => {}) } }}
      autoPlay playsInline muted
      className="h-full w-full object-cover bg-black"
    />
  ) : hostStream ? (
    <video
      ref={(el) => { if (el && el.srcObject !== hostStream) { el.srcObject = hostStream; void el.play().catch(() => {}) } }}
      autoPlay playsInline muted
      className="h-full w-full object-cover bg-black"
    />
  ) : hostHlsUrl ? (
    <video src={hostHlsUrl} autoPlay playsInline muted className="h-full w-full object-cover bg-black" />
  ) : null

  return (
    <div className="live-v1 min-h-dvh bg-[var(--ds-bg)]">
      <div className="max-w-7xl mx-auto p-4 md:p-3 md:p-4 lg:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4 max-lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <IconButton label="Back" onClick={handleLeaveRoom} aria-label="Back"><ArrowLeft className="w-4 h-4" /></IconButton>
            <Avatar src={session.creator?.avatarUrl ?? null} size={40} alt={creatorName} />
            <div className="min-w-0">
              <h1 className="text-lg md:text-xl lg:text-2xl font-semibold truncate leading-tight">{session.title || 'Live session'}</h1>
              <p className="tn-body-sm text-[var(--ds-text-muted)] truncate">{creatorName}{session.category ? ` · ${session.category}` : ''}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
            <LiveBadge status={session.status} />
            <Button variant="outline" className="px-3 py-2 text-xs" loading={heartLoading} onClick={toggleHeart} iconLeft={<Heart className={`h-3.5 w-3.5 ${heartState.reacted ? 'fill-[var(--ds-accent)] text-[var(--ds-accent)]' : ''}`} />}>
              {heartState.totalHearts}
            </Button>
            <Button variant="outline" className="px-3 py-2 text-xs" onClick={() => setGiftOpen(true)} iconLeft={<Gift className="h-3.5 w-3.5" />}>
              Gift
            </Button>
            {canManageChat && (
              <Button variant="outline" className="px-3 py-2 text-xs" onClick={() => setBattleCreateOpen(v => !v)}>
                Battle
              </Button>
            )}
            {isRoomHost && (
              <Button variant="outline" className="px-3 py-2 text-xs border-[var(--ds-error)]/30 text-[var(--ds-error)]" onClick={() => setEndLiveConfirmOpen(true)}>
                End LIVE
              </Button>
            )}
            <LiveSocialActions session={session} onBlocked={() => { void leaveViewer(true); stopPlayback(); setJoinError('You blocked this creator and left the LIVE.') }} />
            <button type="button" onClick={toggleViewers} className="inline-flex items-center gap-1.5 tn-body-sm font-medium px-2.5 py-1 rounded-[var(--ds-radius-md)] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] hover:border-[var(--ds-accent)]/50">
              <Users className="w-3.5 h-3.5" /> {formatViewerCount(viewerCount || session.viewerCount || 0)}
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 tn-body-sm px-2.5 py-1 rounded-[var(--ds-radius-md)] border text-[var(--ds-text-muted)] border-[var(--ds-border)]">
              {connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />} {connected ? 'Realtime' : 'Connecting'}
            </span>
          </div>
        </div>

        {!live && !ended && (
          <div className="mb-4 tn-body-sm text-[var(--ds-warning)] bg-[var(--ds-warning-muted)] border border-[var(--ds-warning)]/30 rounded-[var(--ds-radius-lg)] px-4 py-3 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>This session is <strong>{liveStatusLabel(session.status)}</strong> and not accepting viewers as a live broadcast yet. It becomes joinable only when backend status is LIVE.</span>
          </div>
        )}
        {joinError && <div className="mb-4 tn-body-sm text-[var(--ds-warning)] bg-[var(--ds-warning-muted)] border border-[var(--ds-warning)]/30 rounded-[var(--ds-radius-lg)] px-4 py-3 flex items-start gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /><span>{joinError}</span></div>}
        {chatError && <div role="alert" className="mb-4 tn-body-sm text-[var(--ds-error)] bg-[var(--ds-error)]/10 border border-[var(--ds-error)]/30 rounded-[var(--ds-radius-lg)] px-4 py-3">{chatError}</div>}
        {playerError && <div className="mb-4 tn-body-sm text-[var(--ds-warning)] bg-[var(--ds-warning-muted)] border border-[var(--ds-warning)]/30 rounded-[var(--ds-radius-lg)] px-4 py-3 flex items-start gap-2"><AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /><span>Playback: {playerError}</span></div>}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-2 md:gap-3">
          <div className="space-y-4">
            <div ref={containerRef} onClick={handleStageTap} onTouchStart={handleStageTouchStart} onTouchMove={handleStageTouchMove} onTouchEnd={handleStageTouchEnd} className="group relative aspect-video w-full overflow-hidden rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-black max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:aspect-auto max-lg:rounded-none max-lg:border-0">
              {hostBroadcast ? (
                <div className="absolute inset-0 bg-black">
                  <video
                    ref={(el) => { if (el && hostBroadcast.stream && el.srcObject !== hostBroadcast.stream) { el.srcObject = hostBroadcast.stream; void el.play().catch(() => {}) } }}
                    muted playsInline autoPlay
                    className="h-full w-full object-cover bg-black"
                  />
                  <div className="absolute bottom-4 left-4 right-4 hidden items-end justify-between gap-3 lg:flex">
                    <p className="tn-body-sm text-white/70 bg-black/50 px-3 py-1.5 rounded-[var(--ds-radius-md)]">You are broadcasting — viewers see this stream</p>
                    <button type="button" onClick={() => setEndLiveConfirmOpen(true)} className="px-4 py-2 rounded-full text-sm font-black text-white transition active:scale-95" style={{background:'linear-gradient(135deg, #FF4D5E, #C2185B)', boxShadow:'0 0 20px rgba(255,77,94,0.45)'}}>
                      End LIVE
                    </button>
                  </div>
                </div>
              ) : transportNote || ended ? (
                <div className="absolute inset-0 flex items-center justify-center p-3 md:p-4 lg:p-6 text-center">
                  <div className="max-w-md rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3 md:p-4 lg:p-6">
                    <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-[var(--ds-warning-muted)] flex items-center justify-center"><AlertTriangle className="w-6 h-6 text-[var(--ds-warning)]" /></div>
                    <p className="text-lg md:text-xl lg:text-2xl font-semibold font-semibold">{ended ? 'Stream ended' : 'Playback unavailable'}</p>
                    <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1">{ended ? 'This live session is no longer active.' : transportNote}</p>
                    {playback?.status && <p className="tn-body-sm text-[var(--ds-text-muted)] mt-3">Session status: {playback.status}</p>}
                  </div>
                </div>
              ) : (
                <>
                  <video ref={videoRef} playsInline autoPlay muted={muted} className="h-full w-full object-contain bg-black max-lg:object-cover" />
                  {(playPhase === 'signaling' || playPhase === 'ice_gathering' || playPhase === 'reconnecting') && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[rgba(3,5,12,0.5)]">
                      <div className="flex flex-col items-center gap-3">
                        <div className="lv-spinner-ring" />
                        <div className="lv-stage-toast !text-[12px] font-bold">{playDetail || 'Connecting…'}</div>
                      </div>
                    </div>
                  )}
                  {autoplayBlocked && (
                    <button onClick={toggleMute} className="lv-chip lv-chip--pink absolute bottom-20 left-1/2 -translate-x-1/2 !px-5 !py-2.5 !text-xs font-extrabold">Tap to unmute 🔊</button>
                  )}
                  {/* Recovery state indicator */}
                  {recoveryState !== 'idle' && (
                    <div className="absolute top-20 left-4 right-4 flex justify-center z-10">
                      <div className="lv-stage-toast">
                        <Loader2 className="w-4 h-4 animate-spin" style={{color:'var(--lv-pink-soft)'}} />
                        {recoveryState === 'grace_period' && 'Connection interrupted — reconnecting…'}
                        {recoveryState === 'reconnecting' && `Reconnecting (attempt ${recoveryAttempts}/5)…`}
                        {recoveryState === 'recovered' && '✓ Connection restored'}
                        {recoveryState === 'failed' && 'Reconnection failed — tap retry'}
                      </div>
                    </div>
                  )}
                  {/* Viewer health metrics (subtle) */}
                  {healthMetrics && (
                    <div className="absolute top-16 right-4 z-10 hidden gap-1.5 lg:flex">
                      <div className="px-2 py-1 rounded bg-black/60 text-white text-xs font-mono">
                        {healthMetrics.rttMs != null ? `${healthMetrics.rttMs}ms` : '—'}
                      </div>
                      <div className="px-2 py-1 rounded bg-black/60 text-white text-xs font-mono">
                        {healthMetrics.inbound?.video?.bytes ? `${Math.round((healthMetrics.inbound.video.bytes * 8) / 1024)}kbps` : '—'}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Multi-creator stage grid: host + up to 16 guests (2/4/6/9/16 layouts) */}
              {gridGuests.length > 0 && !spotlightPid && (
                <LiveVideoStage
                  layout={displayLayout}
                  hostTile={hostStageVideo}
                  hostName={creatorName}
                  hostAvatarUrl={session.creator?.avatarUrl}
                  hostVerified={session.creator?.isVerified}
                  guests={gridGuests}
                  getWhepUrl={getParticipantWhepUrl}
                  iceServers={participantIceServers}
                  canManage={canManageChat}
                  roomFull={roomFull}
                  onAddGuest={() => setAddGuestOpen(true)}
                  onToggleGuestAudio={isRoomHost ? toggleGuestAudio : undefined}
                  onRemoveGuest={isRoomHost ? removeGuestFromStage : undefined}
                />
              )}

              {/* Stage invite / join-request UI for viewers */}
              {!isRoomHost && myParticipation?.state === 'invited' && (
                <div className="lv-invite-card absolute left-1/2 top-24 z-30 w-[min(92vw,360px)] -translate-x-1/2 p-4">
                  <p className="text-[10px] font-black tracking-[0.15em]" style={{color:'var(--lv-pink-soft)'}}>🎉 YOU'RE INVITED</p>
                  <p className="mt-1 text-sm font-semibold text-white/90">{creatorName} invited you on stage</p>
                  <div className="mt-3 flex gap-2">
                    <button type="button" disabled={participationBusy} onClick={() => void respondToInvite(true)} className="flex-1 rounded-full py-2.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-50" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>ACCEPT</button>
                    <button type="button" disabled={participationBusy} onClick={() => void respondToInvite(false)} className="flex-1 rounded-full bg-white/10 py-2.5 text-xs font-black text-white/75 transition active:scale-95 disabled:opacity-50">DECLINE</button>
                  </div>
                </div>
              )}
              {!isRoomHost && myParticipation?.state === 'requested' && (
                <div className="lv-stage-toast absolute left-1/2 top-24 z-30 -translate-x-1/2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" style={{color:'var(--lv-cyan-soft)'}} />
                  Join request sent — waiting for approval
                </div>
              )}
              {/* Welcome card when a viewer gets on stage */}
              {!isRoomHost && stageWelcome && myParticipation?.state === 'active' && !guestStreamRef.current && (
                <div className="lv-welcome-card absolute left-1/2 top-1/2 z-40 w-[min(92vw,360px)] -translate-x-1/2 -translate-y-1/2 p-6 text-center">
                  <div className="relative mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full text-2xl" style={{background:'var(--lv-grad-pink)', boxShadow:'var(--lv-glow-pink)'}}>🎉</div>
                  <p className="relative text-sm font-black tracking-wide text-white">YOU'RE ON STAGE!</p>
                  <p className="relative mt-1 text-xs text-white/60">{creatorName} added you to the live. Go live so viewers can see you.</p>
                  <div className="relative mt-4 flex gap-2">
                    <button type="button" onClick={() => { setStageWelcome(false); void enableGuestCamera() }} disabled={guestPublishing} className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-50" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>
                      {guestPublishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Mic className="h-3.5 w-3.5" /><Video className="h-3.5 w-3.5" /></>} GO LIVE
                    </button>
                    <button type="button" onClick={() => setStageWelcome(false)} className="rounded-full bg-white/10 px-4 py-2.5 text-xs font-bold text-white/70 transition active:scale-95">Later</button>
                  </div>
                </div>
              )}
              {/* Stage toolbar (desktop): layout picker + add guest */}
              {gridGuests.length > 0 && canManageChat && (
                <div className="absolute right-4 top-4 z-20 hidden flex-col items-end gap-2 lg:flex">
                  {layoutMenuOpen && (
                    <div className="flex flex-col gap-1 rounded-2xl border border-white/10 bg-black/70 p-1.5 backdrop-blur-md">
                      {LIVE_LAYOUT_ORDER.map(l => {
                        const { cols, rows } = LIVE_LAYOUT_DIMS[l]
                        const active = displayLayout === l
                        return (
                          <button
                            key={l}
                            type="button"
                            onClick={() => { handleLayoutChange(l); setLayoutMenuOpen(false) }}
                            className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-[11px] font-bold transition ${active ? 'bg-[#F23868]/25 text-white' : 'text-white/70 hover:bg-white/10'}`}
                          >
                            <span className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${Math.min(cols, 4)}, 6px)` }}>
                              {Array.from({ length: Math.min(cols * rows, 16) }).map((_, i) => (
                                <span key={i} className={`h-[6px] w-[6px] rounded-[1px] ${active ? 'bg-[#FF8FAB]' : 'bg-white/30'}`} />
                              ))}
                            </span>
                            {l}-grid
                          </button>
                        )
                      })}
                    </div>
                  )}
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLayoutMenuOpen(v => !v)}
                      aria-label="Change stage layout"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm ring-1 ring-white/15 transition hover:bg-black/75"
                    >
                      <LayoutGrid className="h-4 w-4" />
                    </button>
                    {!roomFull && (
                      <button
                        type="button"
                        onClick={() => setAddGuestOpen(true)}
                        aria-label="Add creator to stage"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F23868]/90 text-white shadow-lg backdrop-blur-sm transition hover:bg-[#F23868]"
                      >
                        <UserPlus className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Incoming cross-room battle invitations */}
              {invites.length > 0 && (
                <div className="absolute left-1/2 top-16 z-30 w-[min(92vw,380px)] -translate-x-1/2 space-y-2">
                  {invites.map(inv => (
                    <BattleInviteCard key={inv.id} invite={inv} onDone={() => setInvites(v => v.filter(x => String(x.id) !== String(inv.id)))} />
                  ))}
                </div>
              )}

              {/* Creator challenge entry — cross-room PK */}
              {canManageChat && !battle && (
                <button
                  type="button"
                  onClick={() => setChallengeOpen(true)}
                  className="group absolute left-1/2 top-16 z-30 flex -translate-x-1/2 items-center gap-2 overflow-hidden rounded-full px-5 py-2.5 text-xs font-black tracking-widest text-white transition active:scale-95"
                  style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}
                >
                  <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  <Swords className="h-4 w-4" /> PK BATTLE
                </button>
              )}

              {/* Battle card — TikTok-style VS banner */}
              {battleVisible && (
                <div className={`absolute left-1/2 top-16 z-30 w-[min(94vw,460px)] -translate-x-1/2 overflow-hidden rounded-3xl border backdrop-blur-xl transition-shadow ${battle.status === 'active' ? 'border-[var(--lv-border-pink)] bg-[rgba(20,8,18,0.92)] shadow-[0_0_50px_rgba(242,56,104,0.4)]' : 'border-white/10 bg-[rgba(10,12,20,0.85)]'}`} style={battle.status === 'active' ? {animation:'lv-welcome-in 0.5s cubic-bezier(0.34,1.56,0.64,1)'} : {}}>
                  {/* top accent strip */}
                  <div className={`h-1 w-full ${battle.status === 'active' ? 'animate-pulse' : ''}`} style={battle.status === 'active' ? {background:'linear-gradient(90deg, var(--lv-pink), var(--lv-violet), var(--lv-cyan))'} : {background:'rgba(255,255,255,0.1)'}} />
                  <div className="px-4 pb-3 pt-2.5">
                    {/* VS scoreboard */}
                    <div className="flex items-center gap-2 text-white">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold leading-tight">{battleNameFor(battle.sideAUserId)}</p>
                        <p className={`mt-0.5 text-3xl font-black tabular-nums leading-none lv-score-a ${battle.status === 'ended' && battle.winnerSide === 'b' ? 'opacity-40 !text-white' : ''}`}>{battle.sideAScore}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-center px-1">
                        <span className={`lv-vs-badge ${battle.status !== 'active' ? '!bg-white/15 !shadow-none !text-white/60' : ''}`}>
                          VS
                        </span>
                        {battleTimeLeft != null && (
                          <p className={`mt-1 font-mono text-sm font-black tabular-nums ${battleTimeLeft <= 30 ? 'animate-pulse' : ''}`} style={battleTimeLeft <= 30 ? {color:'var(--lv-pink-soft)'} : {color:'#fff'}}>
                            {Math.floor(battleTimeLeft / 60)}:{String(battleTimeLeft % 60).padStart(2, '0')}
                          </p>
                        )}
                        <p className="text-[9px] font-bold uppercase tracking-widest text-white/50">
                          {battle.status === 'pending' ? 'Waiting' : battle.status === 'ended' ? 'Ended' : 'LIVE'}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1 text-right">
                        <p className="truncate text-[13px] font-bold leading-tight">{battleNameFor(battle.sideBUserId)}</p>
                        <p className={`mt-0.5 text-3xl font-black tabular-nums leading-none lv-score-b ${battle.status === 'ended' && battle.winnerSide === 'a' ? 'opacity-40 !text-white' : ''}`}>{battle.sideBScore}</p>
                      </div>
                    </div>

                    {/* score tug-of-war bar */}
                    {battle.status === 'active' && (
                      <div className="lv-score-bar mt-2.5">
                        <div className="lv-score-bar__a" style={{ width: `${sideAShare}%` }} />
                        <div className="lv-score-bar__b" style={{ width: `${100 - sideAShare}%` }} />
                        <div className="lv-score-bar__mid" />
                      </div>
                    )}

                    {battle.status === 'active' && battle.crossRoom && battle.challengerSessionPublicId && battle.opponentSessionPublicId && (
                      <button type="button" onClick={() => setDualViewOpen(true)} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-full py-2 text-xs font-black tracking-widest text-white transition active:scale-[0.98]" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>
                        <Swords className="h-3.5 w-3.5" /> WATCH BATTLE
                      </button>
                    )}
                    {battle.status === 'pending' && battlePendingForMe && (
                      <div className="mt-2.5 flex justify-center gap-2">
                        <button type="button" onClick={() => void submitBattle(true)} disabled={battleBusy} className="rounded-full px-5 py-1.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-60" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>ACCEPT</button>
                        <button type="button" onClick={() => void submitBattle(false)} disabled={battleBusy} className="rounded-full bg-white/10 px-5 py-1.5 text-xs font-black text-white/80 transition active:scale-95 disabled:opacity-60">DECLINE</button>
                      </div>
                    )}
                    {battle.status === 'pending' && !battlePendingForMe && <p className="mt-1.5 text-center text-[11px] text-white/60">Waiting for opponent to accept…</p>}
                    {battle.status === 'active' && battle.endsAt && <p className="mt-1.5 text-center text-[10px] text-white/50">Ends {new Date(battle.endsAt).toLocaleTimeString()}</p>}
                    {(battle.status === 'active' || battle.status === 'ended') && (battleInvolvesMe || canManageChat) && (
                      <div className="mt-2 flex justify-center">
                        <button type="button" onClick={() => void endBattleNow()} disabled={battleBusy} className="rounded-full bg-white/10 px-4 py-1 text-[11px] font-bold text-white/70 transition active:scale-95 disabled:opacity-60">End battle</button>
                      </div>
                    )}
                    {battle.status === 'ended' && battle.winnerSide && (
                      <p className="mt-1.5 text-center text-xs font-black" style={{color:'var(--lv-pink-soft)', textShadow:'0 0 14px rgba(242,56,104,0.6)'}}>
                        {battle.winnerSide === 'a' ? '👑' : ''} {battleNameFor(battle.winnerSide === 'a' ? battle.sideAUserId : battle.sideBUserId)} WINS {battle.winnerSide === 'b' ? '👑' : ''}
                      </p>
                    )}
                    {battle.status === 'ended' && !battle.winnerSide && (
                      <p className="mt-1.5 text-center text-xs font-bold text-white/70">🤝 Draw — no winner</p>
                    )}
                    {battle.status === 'ended' && battle.crossRoom && (battleInvolvesMe || canManageChat) && (
                      <div className="mt-2 flex justify-center">
                        <button type="button" onClick={() => setChallengeOpen(true)} className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-black text-white transition active:scale-95" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>
                          <Swords className="h-3 w-3" /> REMATCH
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Battle create panel */}
              {battleCreateOpen && canManageChat && (
                <div className="lv-mini-panel absolute right-3 top-16 z-30 w-64 !bg-[rgba(12,14,24,0.92)]">
                  <p className="mb-2 text-xs font-extrabold tracking-wide text-white">Start battle vs</p>
                  <div className="mb-2 max-h-36 space-y-1 overflow-auto">
                    {participants.filter(p => !p.isHost && p.role !== 'host').length === 0 && <p className="text-xs text-[var(--ds-text-muted)]">No guests to battle — invite someone first.</p>}
                    {participants.filter(p => !p.isHost && p.role !== 'host').map(p => {
                      const uid = String(p.user?.id || p.userPublicId || '')
                      return (
                        <button key={p.publicId} type="button" onClick={() => setBattleOpponentId(uid)} className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs ${battleOpponentId === uid ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-hover)]'}`}>
                          {p.user?.displayName || p.user?.username || `User ${uid.slice(-4)}`}
                        </button>
                      )
                    })}
                  </div>
                  <select value={battleDuration} onChange={e => setBattleDuration(Number(e.target.value))} className="mb-2 w-full rounded-lg border border-[var(--ds-border)] bg-[var(--ds-surface)] px-2 py-1.5 text-xs text-[var(--ds-text-primary)]">
                    <option value={120}>2 minutes</option>
                    <option value={300}>5 minutes</option>
                    <option value={600}>10 minutes</option>
                  </select>
                  <Button onClick={() => void startBattle()} disabled={!battleOpponentId || battleBusy} className="w-full px-3 py-2 text-xs">{battleBusy ? 'Starting…' : 'Start battle'}</Button>
                </div>
              )}

              {/* Long-press quick actions */}
              {quickMenu && (
                <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm lg:hidden" onClick={() => setQuickMenu(null)}>
                  <div className="lv-sheet !rounded-t-[1.75rem]" onClick={e => e.stopPropagation()}>
                    <div className="lv-sheet__grabber" />
                    <div className="grid grid-cols-3 gap-2.5">
                      <button type="button" onClick={() => { void toggleHeart(); setQuickMenu(null) }} className="lv-tile">
                        <span className="lv-tile__icon"><Heart className={`h-5 w-5 ${heartState.reacted ? 'fill-[var(--lv-pink)] text-[var(--lv-pink)]' : ''}`} /></span>
                        Like
                      </button>
                      <button type="button" onClick={() => { shareLive(); setQuickMenu(null) }} className="lv-tile">
                        <span className="lv-tile__icon"><Share2 className="h-5 w-5" /></span>
                        Share
                      </button>
                      <button type="button" onClick={() => { setQuickMenu(null); setViewersOpen(true); void liveApi.listViewers(id!).then(r => setViewers(r?.viewers || [])).catch(() => {}) }} className="lv-tile">
                        <span className="lv-tile__icon"><Users className="h-5 w-5" /></span>
                        Viewers
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Paused overlay */}
              {paused && (
                <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                  <div className="lv-pause-dot">
                    <Play className="h-7 w-7 fill-white text-white" />
                  </div>
                </div>
              )}

              {/* Double-tap heart bursts */}
              {heartBursts.map(h => (
                <Heart key={h.key} className="heart-burst pointer-events-none absolute z-40 h-8 w-8 fill-[var(--ds-error)] text-[var(--ds-error)]" style={{ left: h.x - 16, top: h.y - 16 }} />
              ))}

              {/* Spotlight gift animation */}
              {spotlightGift && (spotlightGift.animationUrl || spotlightGift.imageUrl) && (() => {
                const tier = tierForRarity(spotlightGift.rarity)
                const ts = tierStyle(tier)
                return (
                <div className="gift-spotlight-pop pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2">
                    <img src={spotlightGift.animationUrl || spotlightGift.imageUrl || ''} alt={spotlightGift.giftName} className={`${ts.size} object-contain drop-shadow-[0_0_30px_rgba(236,72,153,0.6)] ${ts.ring}`} />
                    {ts.label && <span className="rounded-full border border-[var(--ds-accent)]/50 bg-black/70 px-3 py-0.5 text-[10px] font-bold tracking-widest text-[var(--ds-accent)]">{ts.label}</span>}
                    <div className="rounded-full px-4 py-1.5 text-center backdrop-blur-md" style={{background:'rgba(8,10,18,0.75)', border:'1px solid rgba(255,201,77,0.3)'}}>
                      <p className="text-sm font-extrabold text-white">{spotlightGift.sender} sent <span style={{color:'var(--lv-gold)'}}>{spotlightGift.giftName}</span></p>
                      <p className="text-[11px] text-white/55">{spotlightGift.coinAmount} coins</p>
                    </div>
                  </div>
                </div>
                )
              })()}

              {/* Gift effects controls + floating gift feed */}
              {giftFeed.length > 0 && (
                <div className="absolute right-3 top-16 z-30 flex flex-col items-end gap-2 lg:top-20">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateGiftPrefs({ sound: !giftPrefs.sound })}
                      aria-label={giftPrefs.sound ? 'Mute gift sounds' : 'Unmute gift sounds'}
                      className={`grid h-8 w-8 place-items-center rounded-full border backdrop-blur-md transition active:scale-90 ${giftPrefs.sound ? 'border-[rgba(255,201,77,0.4)] text-[var(--lv-gold)]' : 'border-white/10 text-white/35'}`}
                      style={{background:'rgba(8,10,18,0.6)'}}
                    >{giftPrefs.sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>
                    <button
                      type="button"
                      onClick={() => updateGiftPrefs({ animations: !giftPrefs.animations })}
                      aria-label={giftPrefs.animations ? 'Disable gift animations' : 'Enable gift animations'}
                      aria-pressed={giftPrefs.animations}
                      className={`grid h-8 w-8 place-items-center rounded-full border backdrop-blur-md transition active:scale-90 ${giftPrefs.animations ? 'border-[rgba(242,56,104,0.5)] text-[var(--lv-pink-soft)]' : 'border-white/10 text-white/35'}`}
                      style={{background:'rgba(8,10,18,0.6)'}}
                    ><Sparkles className="h-4 w-4" /></button>
                  </div>
                  {giftFeed.map(g => (
                    <div key={g.key} className="lv-gift-pill">
                      <div className="lv-gift-pill__icon">
                        {g.imageUrl ? <img src={g.imageUrl} alt="" /> : <Gift className="h-4 w-4 text-[var(--lv-gold)]" />}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-extrabold text-white leading-tight">{g.sender}</p>
                        <p className="truncate text-[11px] text-white/60 leading-tight">
                          sent <span className="lv-gift-pill__name">{g.giftName}</span>
                          {(g.count || 1) > 1 && <span className="ml-1 lv-gift-pill__combo">×{g.count}</span>}
                          {g.comboCount && g.comboCount > 1 && <span className="ml-1 lv-gift-pill__combo" style={{background:'linear-gradient(135deg,#B388FF,#7C4DFF)'}}>COMBO {g.comboCount}</span>}
                          <span className="text-white/40"> · {g.coinAmount}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Gift goal bar + leaderboard */}
              <div className="absolute left-3 top-[calc(env(safe-area-inset-top)+150px)] z-30 flex max-w-[70vw] flex-col gap-2 lg:top-20 lg:max-w-xs">
                <LiveGoalBar goal={liveGoal} isCreator={isRoomHost} sessionId={id ?? ''} onChanged={() => void refreshGoal()} />
                <div className="max-h-[42dvh] overflow-y-auto"><LiveLeaderboardPanel sessionId={id ?? ''} refreshKey={leaderboardKey} /></div>
              </div>
              {goalCompleted && liveGoal?.status === 'completed' && (
                <div className="lv-chip lv-chip--pink pointer-events-none absolute left-1/2 top-24 z-40 -translate-x-1/2 !px-4 !py-1.5 !text-xs font-extrabold" style={{animation:'lv-gift-in 0.6s cubic-bezier(0.34,1.56,0.64,1)'}}>🎉 Goal completed!</div>
              )}

              {/* Guest on-stage prompt: enable camera/mic or leave the stage */}
              {canPublishAsGuest && !hostBroadcast && (
                <div className="lv-welcome-card absolute bottom-24 left-1/2 z-30 w-[min(92vw,340px)] -translate-x-1/2 p-4">
                  <p className="relative text-[10px] font-black tracking-[0.15em]" style={{color:'var(--lv-pink-soft)'}}>YOU'RE ON STAGE</p>
                  <p className="relative mt-0.5 text-sm font-extrabold text-white">{selfParticipant?.user?.displayName || selfParticipant?.user?.username || 'Guest'}</p>
                  <p className="relative mt-0.5 text-[11px] text-white/50">Enable your camera and mic so viewers can see and hear you.</p>
                  <div className="relative mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void enableGuestCamera()}
                      disabled={guestPublishing}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-black text-white transition active:scale-95 disabled:opacity-60"
                      style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}
                    >
                      {guestPublishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Mic className="h-3.5 w-3.5" /><Video className="h-3.5 w-3.5" /></>}
                      {guestPublishing ? 'Enabling…' : 'Go Live'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void leaveStage()}
                      className="lv-chip lv-chip--ghost !px-4 !py-2.5 !text-[11px] font-bold text-white/70"
                    >
                      Leave
                    </button>
                  </div>
                </div>
              )}

              {/* Guest media controls while publishing on stage */}
              {selfParticipant && !selfParticipant.isHost && guestStreamRef.current && (
                <div className="absolute bottom-24 left-1/2 z-30 flex -translate-x-1/2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void toggleGuestMedia('audio')}
                    aria-label={guestMicMuted ? 'Unmute microphone' : 'Mute microphone'}
                    aria-pressed={guestMicMuted}
                    className="lv-action"
                  >
                    <span className={`lv-action__icon ${guestMicMuted ? 'lv-action__icon--danger' : ''}`} style={{width:44,height:44}}>
                      {guestMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void flipGuestCamera()}
                    aria-label="Flip camera"
                    className="lv-action"
                  >
                    <span className="lv-action__icon"><SwitchCamera className="h-5 w-5" /></span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleGuestMedia('video')}
                    aria-label={guestCamMuted ? 'Turn camera on' : 'Turn camera off'}
                    aria-pressed={guestCamMuted}
                    className="lv-action"
                  >
                    <span className={`lv-action__icon ${guestCamMuted ? 'lv-action__icon--danger' : ''}`}>
                      {guestCamMuted ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
                    </span>
                  </button>
                </div>
              )}

              {/* ── Mobile full-screen viewer overlay (lg:hidden) ── */}
              <div className="absolute inset-0 z-20 flex flex-col pointer-events-none lg:hidden">

                {/* ── Top gradient scrim ── */}
                <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/70 via-black/20 to-transparent pointer-events-none" />

                {/* ── Bottom gradient scrim ── */}
                <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/80 via-black/30 to-transparent pointer-events-none" />

                {/* ══ TOP BAR: host info + stats ══ */}
                <div className="pointer-events-auto relative z-10 mx-3 mt-[max(0.5rem,env(safe-area-inset-top))] flex items-center gap-2 rounded-2xl border px-2.5 py-2 backdrop-blur-xl" style={{borderColor:'rgba(242,56,104,0.16)', background:'linear-gradient(180deg, rgba(10,8,18,0.38), rgba(10,8,18,0.22))', backdropFilter:'blur(18px) saturate(140%)', WebkitBackdropFilter:'blur(18px) saturate(140%)', boxShadow:'0 8px 30px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.05)'}}>
                  {/* Host avatar + info pill */}
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <div className="lv-avatar-ring shrink-0">
                      <img
                        src={session.creator?.avatarUrl ?? `https://api.dicebear.com/7.x/thumbs/svg?seed=${creatorName}`}
                        alt={creatorName}
                        className="h-10 w-10 rounded-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-extrabold text-white leading-tight" style={{ textShadow: '0 1px 6px rgba(0,0,0,0.6)' }}>{creatorName}</span>
                        {session.creator?.isVerified && (
                          <svg className="h-3.5 w-3.5 shrink-0 text-[var(--lv-cyan)]" viewBox="0 0 24 24" fill="currentColor"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                        )}
                        <span className="lv-live-badge shrink-0 !px-2 !py-0.5 !text-[9px]">
                          <span className="lv-live-badge__dot" />LIVE
                        </span>
                      </div>
                      <p className="truncate text-[11px] font-medium text-white/60 leading-tight">{session.creator?.username ? `@${session.creator.username}` : 'Streaming now'}</p>
                    </div>
                  </div>

                  {/* Follow button */}
                  {!isRoomHost && creatorId && (
                    <button
                      type="button"
                      disabled={followLoading}
                      onClick={() => void toggleFollowCreator()}
                      className={`lv-follow shrink-0 ${isFollowingCreator ? 'lv-follow--on' : ''}`}
                    >
                      {followLoading ? '…' : isFollowingCreator ? 'Following' : '+ Follow'}
                    </button>
                  )}

                  {/* Stats + controls */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleViewers}
                      aria-label="View viewers"
                      className="lv-viewers"
                    >
                      <Users className="h-3.5 w-3.5 text-[var(--lv-cyan-soft)]" />
                      <span className="lv-viewers__count">{formatViewerCount(viewerCount || session.viewerCount || 0)}</span>
                    </button>
                    {isRoomHost ? (
                      <button
                        type="button"
                        onClick={() => setEndLiveConfirmOpen(true)}
                        aria-label="End LIVE broadcast"
                        className="lv-action"
                      >
                        <span className="lv-action__icon lv-action__icon--danger"><X className="h-4.5 w-4.5" style={{width:18,height:18}} /></span>
                        <span className="lv-action__label">End</span>
                      </button>
                    ) : (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={handleLeaveRoom}
                          aria-label="Close LIVE"
                          className="lv-action"
                        >
                          <span className="lv-action__icon"><X className="h-4 w-4" /></span>
                          <span className="lv-action__label">Close</span>
                        </button>
                        <button
                          type="button"
                          onClick={toggleMute}
                          aria-label={muted ? 'Unmute' : 'Mute'}
                          className="lv-action"
                        >
                          <span className="lv-action__icon" style={{width:34,height:34}}>
                            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={retryPlayback}
                          aria-label="Retry playback"
                          className="lv-action"
                        >
                          <span className="lv-action__icon" style={{width:34,height:34}}>
                            <RefreshCw className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* ══ SECONDARY ROW: category + room label ══ */}
                {(session.category || session.title || stageGuests.length > 0) && (
                  <div className="pointer-events-auto relative z-10 mt-2 flex items-center gap-2 px-3">
                    {session.category && (
                      <span className="lv-chip lv-chip--pink !px-2.5 !py-1 !text-[10px] !font-extrabold tracking-wide">
                        {session.category}
                      </span>
                    )}
                    {session.title && (
                      <span className="lv-chip !px-2.5 !py-1 !text-[11px] font-semibold text-white/90 max-w-[46vw]">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{background:'var(--lv-pink)', boxShadow:'0 0 8px var(--lv-pink)'}} />
                        <span className="truncate">{session.title}</span>
                      </span>
                    )}
                    {stageGuests.length > 0 && (
                      <span className="lv-chip lv-chip--cyan shrink-0 !px-2.5 !py-1 !text-[10px] font-extrabold">
                        <Users className="h-3 w-3" /> Multi-Guest
                      </span>
                    )}
                  </div>
                )}

                {/* ══ FLOATING GIFT FEED (left side, mid-screen) ══ */}
                {giftFeed.length > 0 && (
                  <div className="pointer-events-none absolute left-3 bottom-44 z-30 flex flex-col gap-2 max-w-[72vw]">
                    {giftFeed.map(g => (
                      <div key={g.key} className="lv-gift-pill">
                        <div className="lv-gift-pill__icon">
                          {g.imageUrl
                            ? <img src={g.imageUrl} alt="" />
                            : <Gift className="h-4 w-4 text-[var(--lv-gold)]" />}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-extrabold text-white leading-tight">{g.sender}</p>
                          <p className="truncate text-[11px] text-white/60 leading-tight">
                            sent <span className="lv-gift-pill__name">{g.giftName}</span>
                            {(g.count || 1) > 1 && <span className="ml-1 lv-gift-pill__combo">×{g.count}</span>}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* ══ CHAT MESSAGES (bottom-left, above input) ══ */}
                <div className={`pointer-events-none absolute ${canManageChat ? 'bottom-[calc(env(safe-area-inset-bottom)+130px)]' : 'bottom-[calc(env(safe-area-inset-bottom)+90px)]'} left-3 right-14 z-20 flex flex-col gap-1.5`}>
                  {/* Pinned message */}
                  {chatSettings.pinnedMessage && (
                    <div className="lv-pinned">
                      <Pin className="mt-0.5 h-3 w-3 shrink-0 text-[var(--lv-pink-soft)]" />
                      <div className="min-w-0">
                        <p className="lv-pinned__label">Pinned</p>
                        <p className="lv-pinned__text line-clamp-2">{chatSettings.pinnedMessage.content}</p>
                      </div>
                    </div>
                  )}

                  {/* Chat stream — scroll up when open */}
                  {mobileChatOpen ? (
                    <div className="lv-scroll pointer-events-auto max-h-52 space-y-1.5 overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[rgba(5,7,13,0.55)] p-2.5 backdrop-blur-md">
                      {messages.length === 0 && (
                        <p className="py-3 text-center text-[11px] text-white/45">No messages yet — say hi 👋</p>
                      )}
                      <div className="lv-chat-stream">
                        {messages.map((m, i) => renderMobileChatMessage(m, i))}
                      </div>
                      <div ref={chatEndRef} />
                    </div>
                  ) : (
                    <div className="lv-chat-stream">
                      {messages.slice(-4).map((m, i) => renderMobileChatMessage(m, i))}
                    </div>
                  )}
                </div>

                {/* ══ AMBIENT FLOATING HEARTS (right side) ══ */}
                <div className="pointer-events-none absolute bottom-36 right-3 top-32 z-10 w-12 overflow-hidden">
                  {ambientHearts.map(h => (
                    <Heart
                      key={h.key}
                      className="ambient-heart absolute fill-[var(--ds-error)] text-[var(--ds-error)] drop-shadow-lg"
                      style={{ right: 0, bottom: `${(h.x - 75) * 2}%`, width: h.size, height: h.size }}
                    />
                  ))}
                </div>

                {/* ══ RIGHT SIDE ACTION BUTTONS ══ */}
                <div className="pointer-events-auto absolute right-3 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 flex flex-col items-center gap-3.5">
                  {isRoomHost ? (
                    <>
                      <button type="button" onClick={toggleHostMic} aria-label={hostMicMuted ? 'Unmute broadcast microphone' : 'Mute broadcast microphone'} aria-pressed={hostMicMuted} className="lv-action">
                        <span className={`lv-action__icon ${hostMicMuted ? 'lv-action__icon--danger' : ''}`}>
                          {hostMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                        </span>
                        <span className="lv-action__label">{hostMicMuted ? 'Unmute' : 'Mute'}</span>
                      </button>
                      <button type="button" onClick={() => setAddGuestOpen(true)} aria-label="Open guest queue" className="lv-action relative">
                        <span className="lv-action__icon lv-action__icon--cyan relative">
                          <UserPlus className="h-5 w-5" />
                          {pendingJoinCount > 0 && (
                            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-black text-white" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>{pendingJoinCount}</span>
                          )}
                        </span>
                        <span className="lv-action__label">Guests</span>
                      </button>
                      <button type="button" onClick={() => setGiftOpen(true)} aria-label="Send gift" className="lv-action">
                        <span className="lv-action__icon lv-action__icon--gold">
                          <Gift className="h-5 w-5" style={{color:'var(--lv-gold)'}} />
                        </span>
                        <span className="lv-action__label">Gift</span>
                      </button>
                      <button type="button" onClick={toggleViewers} aria-label="Open live analytics" className="lv-action">
                        <span className="lv-action__icon"><BarChart3 className="h-5 w-5" /></span>
                        <span className="lv-action__label">Stats</span>
                      </button>
                      <button type="button" onClick={() => setMobileToolsOpen(true)} aria-label="Open live settings" className="lv-action">
                        <span className="lv-action__icon"><Settings className="h-5 w-5" /></span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={shareLive} aria-label="Share LIVE" className="lv-action">
                        <span className="lv-action__icon" style={{color:'var(--lv-pink-soft)', borderColor:'rgba(242,56,104,0.3)', boxShadow:'0 0 16px rgba(242,56,104,0.18)'}}><Share2 className="h-5 w-5" /></span>
                        <span className="lv-action__label">Share</span>
                      </button>
                      {!myParticipation && (
                        <button type="button" onClick={() => void requestStageJoin()} disabled={participationBusy} aria-label="Request to join stage" className="lv-action">
                          <span className="lv-action__icon lv-action__icon--accent">
                            {participationBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <UserPlus className="h-5 w-5" />}
                          </span>
                          <span className="lv-action__label">{participationBusy ? '…' : 'Join'}</span>
                        </button>
                      )}
                      <button type="button" onClick={() => setGiftOpen(true)} aria-label="Send gift" className="lv-action">
                        <span className="lv-action__icon lv-action__icon--gold">
                          <Gift className="h-5 w-5" style={{color:'var(--lv-gold)'}} />
                        </span>
                        <span className="lv-action__label">Gift</span>
                      </button>
                      <button type="button" onClick={() => setMobileToolsOpen(true)} aria-label="More LIVE options" className="lv-action">
                        <span className="lv-action__icon" style={{color:'var(--lv-cyan-soft)', borderColor:'var(--lv-border-cyan, rgba(37,244,238,0.3))', background:'linear-gradient(135deg, rgba(37,244,238,0.14), rgba(37,244,238,0.05))', boxShadow:'0 0 16px rgba(37,244,238,0.15)'}}>
                          <MoreHorizontal className="h-5 w-5" />
                        </span>
                        <span className="lv-action__label">More</span>
                      </button>
                    </>
                  )}
                </div>

                {/* ══ BOTTOM BAR: input + quick replies ══ */}
                <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 flex flex-col gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                  {/* Host telemetry strip */}
                  {isRoomHost && (
                    <div className="flex items-center justify-between px-1 text-[10px] font-bold tracking-wide text-white/55">
                      <span className="flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${hostMicMuted ? 'bg-[var(--lv-gold)]' : 'bg-[var(--lv-cyan)]'}`} style={!hostMicMuted ? {boxShadow:'0 0 8px var(--lv-cyan)'} : {}} />
                        {hostMicMuted ? 'MIC MUTED' : '● LIVE STREAMING'}
                      </span>
                    </div>
                  )}
                  {/* Host quick-reply chips */}
                  {canManageChat && (
                    <div className="flex gap-2 overflow-x-auto pb-0.5 scrollbar-none">
                      {['Hi! 👋', 'Thanks for joining!', 'Welcome in! ✨'].map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendChat(q)}
                          className="lv-quick-chip"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Chat input row */}
                  <div className="lv-chat-input">
                    <input
                      value={chatText}
                      onChange={e => setChatText(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendChat() } }}
                      placeholder={retryAfterSeconds > 0 ? `Slow mode (${retryAfterSeconds}s)…` : 'Say something nice…'}
                      disabled={retryAfterSeconds > 0}
                    />
                    {!chatText.trim() && (
                      <button type="button" onClick={() => setChatText(text => `${text}😊`)} aria-label="Add emoji" className="lv-chat-input__emoji">
                        😊
                      </button>
                    )}
                    {chatText.trim() && (
                      <button
                        type="button"
                        onClick={() => void sendChat()}
                        aria-label="Send"
                        className="lv-chat-input__send"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                </div>

              </div>
            </div>

            <Card className="p-4 space-y-3 max-lg:hidden">
              <div className="flex items-center justify-between">
                <h2 className="tn-body font-semibold flex items-center gap-2"><Sparkles className="w-4 h-4 text-[var(--ds-accent)]" /> About this live</h2>
                <Button variant="ghost" onClick={() => void refresh()}>Refresh status</Button>
              </div>
              <p className="tn-body text-[var(--ds-text-secondary)] whitespace-pre-wrap leading-relaxed">{session.description || 'No description provided for this live session.'}</p>
              <div className="flex flex-wrap gap-2 tn-body-sm text-[var(--ds-text-muted)]">
                <span className="px-2.5 py-1 rounded-[var(--ds-radius-md)] bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">Mode: {activeTransport === 'hls' ? 'HLS' : activeTransport === 'webrtc' ? 'WebRTC (WHEP)' : 'Selecting transport'}</span>
                <span className="px-2.5 py-1 rounded-[var(--ds-radius-md)] bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">Realtime: {connected ? 'connected' : 'connecting'}</span>
              </div>
            </Card>
          </div>

          <Card className="flex flex-col h-[620px] lg:h-[calc(100vh-180px)] lg:sticky lg:top-6 overflow-hidden max-lg:hidden">
            <div className="px-4 py-3 border-b border-[var(--ds-border)] flex items-center justify-between">
              <div className="tn-body font-semibold flex items-center gap-2"><MessageCircle className="w-4 h-4 text-[var(--ds-accent)]" /> Live chat</div>
              <div className="tn-body-sm text-[var(--ds-text-muted)]">{messages.length} messages</div>
            </div>
            {canManageChat && (
              <details className="border-b border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] px-4 py-3">
                <summary className="cursor-pointer text-xs font-semibold text-[var(--ds-text-secondary)]">Moderator controls</summary>
                <div className="mt-3 space-y-2">
                  <label className="block text-xs text-[var(--ds-text-secondary)]">Slow mode (seconds)
                    <input type="number" min={0} max={300} value={settingsDraft.slowModeSeconds} onChange={event => setSettingsDraft(prev => ({ ...prev, slowModeSeconds: Number(event.target.value) }))} className="mt-1 w-full rounded border border-[var(--ds-border)] bg-[var(--ds-surface)] px-2 py-1.5 text-sm" />
                  </label>
                  <label className="block text-xs text-[var(--ds-text-secondary)]">Filtered keywords (comma separated)
                    <input value={settingsDraft.keywordFilters} onChange={event => setSettingsDraft(prev => ({ ...prev, keywordFilters: event.target.value }))} className="mt-1 w-full rounded border border-[var(--ds-border)] bg-[var(--ds-surface)] px-2 py-1.5 text-sm" placeholder="spoiler, insult" />
                  </label>
                  <Button className="px-3 py-2 text-xs" loading={settingsSaving} onClick={saveChatSettings}>Save chat settings</Button>
                </div>
              </details>
            )}
            {chatSettings.pinnedMessage && (
              <div className="border-b border-[var(--ds-border)] bg-[var(--ds-accent-muted)] px-4 py-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ds-accent)]"><Pin className="h-3.5 w-3.5" /> Pinned by moderator</div>
                <p className="mt-1 text-sm text-[var(--ds-text-primary)] break-words">{chatSettings.pinnedMessage.content}</p>
              </div>
            )}
            <div className="flex-1 overflow-auto p-3 space-y-2.5">
              {messages.length === 0 && (
                <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center text-[var(--ds-text-muted)] px-6">
                  <MessageCircle className="w-8 h-8 mb-2 opacity-50" />
                  <p className="tn-body-sm font-medium text-[var(--ds-text-secondary)]">No messages yet</p>
                  <p className="tn-body-sm mt-1">Be the first to say something when the chat is open.</p>
                </div>
              )}
              {messages.map((message, index) => {
                const mine = !!currentUserId && (message.userPublicId ? message.userPublicId === currentUserId : String(message.userId) === currentUserId)
                const authorName = message.author?.displayName || message.author?.username || (mine ? 'You' : `User ${String(message.userId).slice(-4)}`)
                return (
                  <div key={message.id || `${message.createdAt}-${index}`} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[90%] rounded-[var(--ds-radius-lg)] px-3 py-2 border ${mine ? 'bg-[var(--ds-accent-muted)] border-[var(--ds-accent)]/30' : 'bg-[var(--ds-surface)] border-[var(--ds-border)]'}`}>
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <span className={`tn-body-sm font-semibold ${mine ? 'text-[var(--ds-accent)]' : 'text-[var(--ds-text-secondary)]'}`}>{authorName}</span>
                        {message.pinnedAt && <Pin className="h-3 w-3 text-[var(--ds-accent)]" aria-label="Pinned" />}
                        <span className="tn-body-sm text-[var(--ds-text-muted)]">{timeAgo(message.createdAt)}</span>
                      </div>
                      <div className="tn-body text-[var(--ds-text-primary)] break-words leading-relaxed">{message.content}</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {canManageChat && (
                          <>
                            <button type="button" onClick={() => void togglePin(message)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ds-text-secondary)] hover:text-[var(--ds-accent)]"><Pin className="h-3 w-3" />{message.pinnedAt ? 'Unpin' : 'Pin'}</button>
                            <button type="button" onClick={() => void hideMessage(message)} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ds-text-secondary)] hover:text-[var(--ds-error)]"><EyeOff className="h-3 w-3" />Hide</button>
                          </>
                        )}
                        {!mine && message.userPublicId && <LiveSocialActions session={session} targetUserId={message.userPublicId} messageId={message.id} safetyOnly onBlocked={() => setMessages(prev => prev.filter(item => item.userPublicId !== message.userPublicId))} />}
                      </div>
                    </div>
                  </div>
                )
              })}
              <div ref={chatEndRef} />
            </div>
            <div className="p-3 border-t border-[var(--ds-border)]">
              {retryAfterSeconds > 0 && <p className="tn-body-sm text-[var(--ds-warning)] mb-2">Slow mode: wait {retryAfterSeconds}s before sending another message.</p>}
              <div className="flex items-end gap-2">
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendChat() } }}
                  placeholder={retryAfterSeconds > 0 ? `Slow mode (${retryAfterSeconds}s)` : 'Say something nice…'}
                  disabled={retryAfterSeconds > 0}
                  className="flex-1 rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 py-2.5 tn-body text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:border-[var(--ds-accent)]"
                />
                <Button onClick={() => void sendChat()} disabled={!chatText.trim() || retryAfterSeconds > 0} aria-label="Send" className="px-4 py-2.5">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
              {!connected && <p className="tn-body-sm text-[var(--ds-text-muted)] mt-2">Realtime chat connects when the live socket is ready. Messages may still load via API.</p>}
            </div>
          </Card>
          <div className="max-lg:hidden">
          <ParticipantList
            sessionId={id}
            currentUserId={currentUserId}
            layout={layout}
            onLayoutChange={handleLayoutChange}
            getParticipantWhepUrl={getParticipantWhepUrl}
            participantIceServers={participantIceServers}
          />
          </div>
        </div>
      </div>
      {mobileToolsOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setMobileToolsOpen(false)}>
          <div className="lv-sheet" onClick={e => e.stopPropagation()}>
            <div className="lv-sheet__grabber" />
            <p className="lv-sheet__title mb-3">Live tools</p>
            <div className="grid grid-cols-4 gap-2.5">
              <button type="button" onClick={() => { isRoomHost ? toggleHostMic() : void toggleMute(); setMobileToolsOpen(false) }} className="lv-tile">
                <span className="lv-tile__icon">{isRoomHost ? (hostMicMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />) : (muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />)}</span>
                {isRoomHost ? (hostMicMuted ? 'Unmute' : 'Mute mic') : (muted ? 'Unmute' : 'Mute')}
              </button>
              <button type="button" onClick={() => { toggleFullscreen(); setMobileToolsOpen(false) }} className="lv-tile">
                <span className="lv-tile__icon"><Maximize className="h-5 w-5" /></span>
                Fullscreen
              </button>
              {isRoomHost && (
                <button type="button" onClick={() => { setMobileToolsOpen(false); setMobileParticipantsOpen(true) }} className="lv-tile lv-tile--cyan">
                  <span className="lv-tile__icon"><UserPlus className="h-5 w-5" /></span>
                  Guests
                </button>
              )}
              {canManageChat && (
                <button type="button" onClick={() => { setMobileToolsOpen(false); setBattleCreateOpen(v => !v) }} className="lv-tile lv-tile--pink">
                  <span className="lv-tile__icon"><Swords className="h-5 w-5" /></span>
                  Battle
                </button>
              )}
            </div>
            <button type="button" onClick={() => setMobileToolsOpen(false)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-white/60 transition active:scale-[0.98]" style={{background:'rgba(255,255,255,0.06)', border:'1px solid var(--lv-border-soft)'}}>
              <X className="h-4 w-4" /> Close
            </button>
          </div>
        </div>
      )}
      {endLiveConfirmOpen && isRoomHost && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm sm:items-center" onClick={() => setEndLiveConfirmOpen(false)}>
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="end-live-title"
            aria-describedby="end-live-description"
            className="lv-sheet !max-w-sm !rounded-3xl !rounded-b-3xl text-white sm:!rounded-3xl"
            onClick={event => event.stopPropagation()}
            style={{animation:'lv-welcome-in 0.45s cubic-bezier(0.34,1.56,0.64,1)'}}
          >
            <div className="lv-sheet__grabber sm:hidden" />
            <div className="mb-4 flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-full" style={{background:'linear-gradient(135deg, rgba(255,77,94,0.25), rgba(194,24,91,0.2))', border:'1px solid rgba(255,143,171,0.3)'}}><Radio className="h-5 w-5" style={{color:'var(--lv-pink-soft)'}} /></span>
              <div>
                <h2 id="end-live-title" className="text-base font-extrabold">End this LIVE?</h2>
                <p id="end-live-description" className="mt-0.5 text-xs text-white/55">Your broadcast and live room will stop.</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setEndLiveConfirmOpen(false)} className="h-11 rounded-full text-sm font-bold text-white/80 transition active:scale-95" style={{background:'rgba(255,255,255,0.08)', border:'1px solid var(--lv-border-soft)'}}>Keep LIVE</button>
              <button type="button" onClick={() => { setEndLiveConfirmOpen(false); void handleEndLive() }} className="h-11 rounded-full text-sm font-black text-white transition active:scale-95" style={{background:'linear-gradient(135deg, #FF4D5E, #C2185B)', boxShadow:'0 0 20px rgba(255,77,94,0.4)'}}>End broadcast</button>
            </div>
          </section>
        </div>
      )}
      {mobileParticipantsOpen && isRoomHost && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm lg:hidden" onClick={() => setMobileParticipantsOpen(false)}>
          <div className="lv-scroll w-full max-w-lg max-h-[75dvh] overflow-y-auto rounded-t-[1.75rem] border border-white/10 p-3" style={{background:'linear-gradient(180deg, var(--lv-ink-3), var(--lv-ink-2))'}} onClick={e => e.stopPropagation()}>
            <ParticipantList
              sessionId={id}
              currentUserId={currentUserId}
              layout={layout}
              onLayoutChange={handleLayoutChange}
              getParticipantWhepUrl={getParticipantWhepUrl}
              participantIceServers={participantIceServers}
            />
          </div>
        </div>
      )}
      {viewersOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center" onClick={() => setViewersOpen(false)}>
          <div className="lv-sheet !max-w-sm !rounded-t-[1.75rem] !rounded-b-[1.75rem] sm:!rounded-3xl" onClick={e => e.stopPropagation()}>
            <div className="lv-sheet__grabber sm:hidden" />
            <div className="mb-3 flex items-center justify-between">
              <h3 className="lv-sheet__title !normal-case !text-sm flex items-center gap-2" style={{color:'#fff'}}>
                <Users className="w-4 h-4" style={{color:'var(--lv-cyan-soft)'}} /> Viewers · <span className="lv-viewers__count !text-[13px]">{formatViewerCount(viewerCount || session.viewerCount || viewers.length)}</span>
              </h3>
              <button type="button" onClick={() => setViewersOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full transition active:scale-90" style={{background:'rgba(255,255,255,0.08)'}}><X className="w-4 h-4 text-white/70" /></button>
            </div>
            {viewers.length === 0 ? (
              <p className="py-8 text-center text-sm text-white/45">No viewer details available</p>
            ) : (
              <div className="lv-scroll max-h-[55dvh] space-y-0.5 overflow-y-auto">
                {viewers.map((v, i) => (
                  <div key={v.userId || `${v.username}-${i}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/5">
                    <div className="lv-avatar-ring" style={{transform:'scale(0.8)'}}>
                      <Avatar src={v.avatarUrl} size={36} alt={v.displayName || v.username || 'Viewer'} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{v.displayName || v.username || 'Viewer'}</p>
                      {v.username && v.displayName && <p className="truncate text-xs text-white/45">@{v.username}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {dualViewOpen && battle?.challengerSessionPublicId && battle?.opponentSessionPublicId && (
        <BattleDualPlayer
          sessionAId={battle.challengerSessionPublicId}
          sessionBId={battle.opponentSessionPublicId}
          nameA={battleNameFor(battle.sideAUserId)}
          nameB={battleNameFor(battle.sideBUserId)}
          battle={battle}
          onClose={() => setDualViewOpen(false)}
        />
      )}
      <AddGuestSheet
        open={addGuestOpen}
        onClose={() => setAddGuestOpen(false)}
        sessionId={String(id)}
        participants={participants}
        capacity={capacity}
      />
      <BattleChallengeSheet
        mySessionId={String(id)}
        open={challengeOpen}
        onClose={() => setChallengeOpen(false)}
        onSent={() => setInvites(v => v)}
      />
      <LiveGiftSheet
        sessionId={id}
        open={giftOpen}
        battle={battle}
        onClose={() => setGiftOpen(false)}
        onSent={(res, gift, price) => {
          const gid = res?.payload?.giftSendId || res?.data?.payload?.giftSendId || res?.giftSendId
          if (gid) seenGiftIdsRef.current.add(String(gid))
          pushGiftFeed({
            key: String(gid || `local-${Date.now()}`),
            sender: 'You',
            giftName: gift.name,
            imageUrl: gift.imageUrl || null,
            animationUrl: gift.animationUrl || null,
            coinAmount: price,
            rarity: gift.rarity,
            comboId: res?.comboId ?? res?.data?.comboId ?? res?.payload?.comboId ?? undefined,
            comboCount: Number(res?.comboCount ?? res?.data?.comboCount ?? res?.payload?.comboCount ?? 0) || undefined,
          })
          playGiftSound(tierForRarity(gift.rarity), giftPrefsRef.current.sound)
        }}
      />
    </div>
  )
}
