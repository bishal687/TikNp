import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  LiveAlertIcon, LiveCameraIcon, LiveCameraOffIcon, LiveCheckIcon, CheckCircleIcon, LiveLoaderIcon,
  LogoutIcon, LiveMicIcon, LiveMicOffIcon, LiveScreenIcon, LivePlayIcon, LiveRefreshIcon,
  LiveStopIcon, LiveVolumeIcon, LiveCloseIcon,
} from '../../../components/icons'
import { liveApi } from '../api/liveApi'
import type { LiveSession, LiveStartResponse } from '../types/live.types'
import { formatViewerCount, isLiveStatus } from '../utils/liveFormatting'
import { getLiveErrorMessage } from '../utils/liveErrors'
import { enumerateDevices, getUserMediaSafe, stopStream } from '../webrtc/media-device-manager'
import { buildConfig } from '../webrtc/ice-configuration'
import { WebRtcPublisher } from '../webrtc/webrtc-publisher'
import { broadcastManager } from '../webrtc/broadcastManager'
import type { WebRtcPhase, MediaHealthMetrics, TrackReplaceResult } from '../webrtc/webrtc-types'
import { PageHero } from '../../../components/PageArt'

const TITLE_MAX = 120
const DESC_MAX = 2000
const CATEGORIES = ['Gaming', 'Music', 'Entertainment', 'Education', 'Travel', 'Food', 'Lifestyle', 'Sports', 'Technology', 'Just Chatting'] as const
const VISIBILITY: Array<{ value: 'public' | 'followers_only' | 'private'; label: string; hint: string }> = [
  { value: 'public', label: 'Public', hint: 'Anyone can discover and watch' },
  { value: 'followers_only', label: 'Followers', hint: 'Visible to your followers (per backend rules)' },
  { value: 'private', label: 'Private', hint: 'Restricted visibility (per backend rules)' },
]

type BroadcastState = 'not_configured' | 'setting_up' | 'checking_devices' | 'preview_ready' | 'connecting' | 'waiting_for_publisher' | 'live' | 'reconnecting' | 'ending' | 'ended' | 'failed'
type DiagLevel = 'ready' | 'checking' | 'warning' | 'failed' | 'idle'

function pad(n: number) { return String(n).padStart(2, '0') }
function formatDuration(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`
}
function cx(...v: Array<string | false | null | undefined>) { return v.filter(Boolean).join(' ') }
function toDateTimeLocal(iso?: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
function fromDateTimeLocal(value: string): string | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}

const glass = 'rounded-lg md:rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)]'
const inputCls = 'w-full rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3.5 py-2.5 text-sm text-[var(--ds-text-primary)] placeholder:text-[var(--ds-text-muted)] outline-none transition focus:border-[var(--ds-accent)]/60 focus:ring-2 focus:ring-[var(--ds-accent)]/15 disabled:opacity-50'
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed'
const btnPrimary = `${btnBase} bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] hover:bg-[var(--ds-accent-hover)] active:scale-[0.99]`
const btnGhost = `${btnBase} border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface-elevated)] hover:border-[var(--ds-border-hover)]`

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    on(); mq.addEventListener?.('change', on); return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

function DiagPill({ level, label, detail }: { level: DiagLevel; label: string; detail?: string }) {
  const tone = level === 'ready' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10 border-[var(--ds-success)]/20'
    : level === 'checking' ? 'text-[var(--ds-accent)] bg-[var(--ds-accent)]/10 border-[var(--ds-accent)]/20'
    : level === 'warning' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10 border-[var(--ds-warning)]/20'
    : level === 'failed' ? 'text-[var(--ds-error)] bg-[var(--ds-error)]/10 border-[var(--ds-error)]/20'
    : 'text-[var(--ds-text-secondary)] bg-[var(--ds-surface)] border-[var(--ds-border)]'
  const Icon = level === 'ready' ? CheckCircleIcon : level === 'checking' ? LiveLoaderIcon : level === 'warning' ? LiveAlertIcon : level === 'failed' ? LiveAlertIcon : null
  return (
    <div className={cx('flex items-start gap-2.5 rounded-xl border px-3 py-2.5', tone)}>
      {Icon ? <Icon size="md" color="inherit" className={cx('mt-0.5 shrink-0', level === 'checking' && 'animate-spin')} /> : <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-current opacity-70" />}
      <div className="min-w-0"><div className="text-sm font-medium leading-tight">{label}</div>{detail ? <div className="mt-0.5 text-xs opacity-80 break-words">{detail}</div> : null}</div>
    </div>
  )
}

function ChecklistRow({ ok, checking, label, detail, onRetry }: { ok: boolean; checking?: boolean; label: string; detail?: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className={cx('mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border', ok ? 'border-[var(--ds-success)]/40 bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : checking ? 'border-[var(--ds-accent)]/30 bg-[var(--ds-accent)]/10 text-[var(--ds-accent)]' : 'border-[var(--ds-border-hover)] bg-[var(--ds-surface)] text-[var(--ds-text-muted)]')}>
        {checking ? <LiveLoaderIcon size="sm" color="inherit" className="animate-spin" /> : ok ? <LiveCheckIcon size="sm" color="inherit" /> : <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className={cx('text-sm', ok ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-secondary)]')}>{label}</div>
        {detail ? <div className="text-xs text-[var(--ds-text-muted)] mt-0.5">{detail}</div> : null}
      </div>
      {!ok && onRetry ? <button type="button" onClick={onRetry} className="text-xs font-semibold text-[var(--ds-accent-secondary)] hover:text-white">Retry</button> : null}
    </div>
  )
}

function AudioMeter({ level, enabled, testing }: { level: number; enabled: boolean; testing: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(level * 140)))
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--ds-text-secondary)]">Microphone level {testing ? '(test active)' : ''}</span>
        <span className={cx('font-medium', enabled ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-muted)]')}>{!enabled ? 'Muted' : pct < 3 ? 'No signal' : `${pct}%`}</span>
      </div>
      <div className="h-2.5 rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] overflow-hidden flex gap-0.5 p-0.5" aria-label="Microphone level">
        {Array.from({ length: 20 }).map((_, i) => {
          const on = enabled && pct > (i / 20) * 100
          const hot = i >= 16, warn = i >= 12
          return <span key={i} className={cx('flex-1 rounded-sm transition-[background-color,opacity] duration-75', on ? (hot ? 'bg-[var(--ds-error)]' : warn ? 'bg-[var(--ds-warning)]' : 'bg-[var(--ds-success)]') : 'bg-transparent opacity-30')} />
        })}
      </div>
    </div>
  )
}

function StatusBadge({ state }: { state: BroadcastState }) {
  const map: Record<BroadcastState, { text: string; cls: string; pulse?: boolean }> = {
    not_configured: { text: 'Not configured', cls: 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]' },
    setting_up: { text: 'Setting up', cls: 'bg-[var(--ds-accent)]/10 text-[var(--ds-accent)] border-[var(--ds-accent)]/20' },
    checking_devices: { text: 'Checking devices', cls: 'bg-[var(--ds-accent)]/10 text-[var(--ds-accent)] border-[var(--ds-accent)]/20', pulse: true },
    preview_ready: { text: 'Preview ready', cls: 'bg-[var(--ds-success)]/10 text-[var(--ds-success)] border-[var(--ds-success)]/20' },
    connecting: { text: 'Connecting', cls: 'bg-[var(--ds-warning)]/10 text-[var(--ds-warning)] border-[var(--ds-warning)]/20', pulse: true },
    waiting_for_publisher: { text: 'Waiting for publisher', cls: 'bg-[var(--ds-warning)]/10 text-[var(--ds-warning)] border-[var(--ds-warning)]/20', pulse: true },
    live: { text: 'LIVE', cls: 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] border-[var(--ds-border)]', pulse: true },
    reconnecting: { text: 'Reconnecting', cls: 'bg-[var(--ds-warning)]/10 text-[var(--ds-warning)] border-[var(--ds-warning)]/20', pulse: true },
    ending: { text: 'Ending', cls: 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] border-[var(--ds-border-hover)]' },
    ended: { text: 'Ended', cls: 'bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]' },
    failed: { text: 'Failed', cls: 'bg-[var(--ds-error)]/10 text-[var(--ds-error)] border-[var(--ds-error)]/20' },
  }
  const m = map[state]
  return (
    <span className={cx('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold tracking-wide', m.cls)}>
      <span className={cx('h-2 w-2 rounded-full', state === 'live' ? 'bg-white' : state === 'failed' ? 'bg-[var(--ds-error)]' : state === 'preview_ready' ? 'bg-[var(--ds-success)]' : 'bg-current opacity-70', m.pulse && 'motion-safe:animate-pulse')} />
      {m.text}
    </span>
  )
}

export function LiveCreatorStudioPage() {
  usePrefersReducedMotion() // respect reduced-motion preference in styling choices

  // session/meta
  const [current, setCurrent] = useState<LiveSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [startInfo, setStartInfo] = useState<LiveStartResponse | null>(null)
  const [connStatus, setConnStatus] = useState<any>(null)

  // form
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<string>('')
  const [visibility, setVisibility] = useState<'public' | 'followers_only' | 'private'>('public')
  const [scheduledAt, setScheduledAt] = useState('')
  const [metaDirty, setMetaDirty] = useState(false)
  const [savingMeta, setSavingMeta] = useState(false)

  // devices/preview
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([])
  const [mics, setMics] = useState<MediaDeviceInfo[]>([])
  const [cameraId, setCameraId] = useState('')
  const [micId, setMicId] = useState('')
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null)
  const [camEnabled, setCamEnabled] = useState(true)
  const [micEnabled, setMicEnabled] = useState(true)
  const [mirror, setMirror] = useState(true)
  const [devicePermission, setDevicePermission] = useState<'unknown' | 'granted' | 'denied' | 'prompt'>('unknown')
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [micLevel, setMicLevel] = useState(0)
  const [micTesting, setMicTesting] = useState(false)

  // publishing
  const [phase, setPhase] = useState<WebRtcPhase>('idle')
  const [phaseDetail, setPhaseDetail] = useState('')
  const [verifiedLive, setVerifiedLive] = useState(false)
  const [failures, setFailures] = useState<string[]>([])
  const [iceState, setIceState] = useState<string>('new')
  const [pcState, setPcState] = useState<string>('new')
  const [stats, setStats] = useState<{ rttMs?: number; availableKbps?: number } | null>(null)
  const [healthMetrics, setHealthMetrics] = useState<MediaHealthMetrics | null>(null)
  const [now, setNow] = useState(Date.now())
  const [showEndConfirm, setShowEndConfirm] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [ending, setEnding] = useState(false)
  const [trackReplaceState, setTrackReplaceState] = useState<'idle' | 'pending' | 'success' | 'error'>('idle')
  const [trackReplaceError, setTrackReplaceError] = useState<string | null>(null)
  const [recoveryState, setRecoveryState] = useState<'idle' | 'grace_period' | 'ice_restarting' | 'full_reconnect' | 'recovered' | 'failed'>('idle')
  const [recoveryAttempts, setRecoveryAttempts] = useState(0)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const publisherRef = useRef<WebRtcPublisher | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const rafRef = useRef<number | null>(null)
  const actionLockRef = useRef(false)
  const startReqIdRef = useRef(0)
  const statsTimerRef = useRef<number | null>(null)

  const setActionLock = (v: boolean) => { actionLockRef.current = v; setBusy(v) }

  const stopMeter = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    try { analyserRef.current?.disconnect() } catch {}
    analyserRef.current = null
    if (audioCtxRef.current) { try { audioCtxRef.current.close() } catch {}; audioCtxRef.current = null }
    setMicLevel(0)
  }, [])

  const startMeter = useCallback(async (stream: MediaStream) => {
    stopMeter()
    const audioTracks = stream.getAudioTracks()
    if (!audioTracks.length) return
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext
      if (!Ctx) return
      const ctx: AudioContext = new Ctx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.8
      src.connect(analyser)
      audioCtxRef.current = ctx
      analyserRef.current = analyser
      const data = new Uint8Array(analyser.frequencyBinCount)
      const tick = () => {
        if (!analyserRef.current) return
        analyserRef.current.getByteTimeDomainData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v }
        const rms = Math.sqrt(sum / data.length)
        setMicLevel(rms)
        rafRef.current = requestAnimationFrame(tick)
      }
      tick()
    } catch {
      // audio meter unavailable - do not fake values
    }
  }, [stopMeter])

  const refreshDevices = useCallback(async () => {
    try {
      const d = await enumerateDevices()
      setCameras(d.cameras); setMics(d.microphones)
      setCameraId((prev) => prev || d.cameras[0]?.deviceId || '')
      setMicId((prev) => prev || d.microphones[0]?.deviceId || '')
      if (d.cameras.some(c => c.label) || d.microphones.some(m => m.label)) setDevicePermission('granted')
      return d
    } catch {
      return { cameras: [] as MediaDeviceInfo[], microphones: [] as MediaDeviceInfo[] }
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    try {
      const me = await liveApi.creatorMe().catch(() => null)
      const meStatus = String((me as any)?.status || '').toUpperCase()
      setCurrent(['ENDED', 'FAILED', 'CANCELLED'].includes(meStatus) ? null : me)
      if (me) {
        setTitle(me.title || '')
        setDescription(me.description || '')
        setCategory((me.category || '').trim())
        setVisibility(((me.visibility as any) || 'public'))
        setScheduledAt(toDateTimeLocal(me.scheduledAt))
      }
      setMetaDirty(false)
    } catch (e) {
      setError(getLiveErrorMessage(e, 'Failed to load creator live data'))
    } finally {
      setLoading(false)
      void refreshDevices()
    }
  }, [refreshDevices])

  useEffect(() => { void load() }, [load])
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  const attachStreamToVideo = useCallback((stream: MediaStream | null) => {
    const v = videoRef.current
    if (!v) return
    if (v.srcObject !== stream) v.srcObject = stream
    if (stream) void v.play().catch(() => {})
  }, [])

  useEffect(() => { attachStreamToVideo(previewStream) }, [previewStream, attachStreamToVideo])

  const stopPreview = useCallback((keepIds = true) => {
    stopMeter()
    stopStream(streamRef.current)
    streamRef.current = null
    setPreviewStream(null)
    attachStreamToVideo(null)
    if (!keepIds) { setCameraId(''); setMicId('') }
  }, [attachStreamToVideo, stopMeter])

  const requestPreview = useCallback(async (opts?: { micTest?: boolean }) => {
    if (actionLockRef.current) return
    setError(null); setDeviceError(null); setNotice(null)
    if (!opts?.micTest) setActionLock(true)
    setPhase((p) => (p === 'idle' || p === 'ended' || p === 'failed' || p === 'preview_ready' ? 'requesting_devices' : p))
    const constraints: MediaStreamConstraints = {
      video: cameraId ? { deviceId: { exact: cameraId } } : true,
      audio: micId ? { deviceId: { exact: micId }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true },
    }
    try {
      const res = await getUserMediaSafe(constraints)
      if (res.error || !res.stream) {
        const msg = res.error || 'Failed to access camera/microphone.'
        setDeviceError(msg)
        if (msg.toLowerCase().includes('permission')) setDevicePermission('denied')
        setPhase('failed')
        return
      }
      stopStream(streamRef.current)
      streamRef.current = res.stream
      setPreviewStream(res.stream)
      setCamEnabled(res.stream.getVideoTracks().some(t => t.enabled))
      setMicEnabled(res.stream.getAudioTracks().some(t => t.enabled))
      setDevicePermission('granted')
      setPhase('preview_ready')
      setPhaseDetail('Camera and microphone preview ready')
      void startMeter(res.stream)
      await refreshDevices()
      if (opts?.micTest) { setMicTesting(true); window.setTimeout(() => setMicTesting(false), 2500) }
    } finally {
      if (!opts?.micTest) setActionLock(false)
    }
  }, [cameraId, micId, refreshDevices, startMeter])

  const toggleCam = () => {
    const s = streamRef.current; if (!s) return
    const next = !camEnabled
    s.getVideoTracks().forEach(t => { t.enabled = next })
    setCamEnabled(next)
  }
  const toggleMic = () => {
    const s = streamRef.current; if (!s) return
    const next = !micEnabled
    s.getAudioTracks().forEach(t => { t.enabled = next })
    setMicEnabled(next)
  }

  const switchDevice = async (kind: 'video' | 'audio', id: string) => {
    if (kind === 'video') setCameraId(id); else setMicId(id)
    if (!streamRef.current) return
    if (actionLockRef.current) return
    setActionLock(true)
    try {
      const constraints: MediaStreamConstraints = kind === 'video'
        ? { video: id ? { deviceId: { exact: id } } : true, audio: false }
        : { video: false, audio: id ? { deviceId: { exact: id } } : true }
      const res = await getUserMediaSafe(constraints)
      if (res.error || !res.stream) { setDeviceError(res.error || 'Failed to switch device'); return }
      const old = streamRef.current

      // Use publisher.replaceTrack() for seamless device switching during broadcast
      if (publisherRef.current && (verifiedLive || isLiveStatus(current?.status))) {
        const newTrack = kind === 'video' ? res.stream.getVideoTracks()[0] : res.stream.getAudioTracks()[0]
        if (newTrack) {
          setTrackReplaceState('pending')
          setTrackReplaceError(null)
          const result: TrackReplaceResult = await publisherRef.current.replaceTrack(newTrack, kind)
          if (result.success) {
            setTrackReplaceState('success')
            setFailures(f => [...f.slice(-9), `Switched ${kind} device seamlessly (replaceTrack)`])
            // Stop the temporary stream's other tracks
            res.stream.getTracks().forEach(t => { try { t.stop() } catch {} })
          } else {
            setTrackReplaceState('error')
            setTrackReplaceError(result.error || `Failed to replace ${kind} track`)
            setFailures(f => [...f.slice(-9), `Track replace failed: ${result.error}`])
            if (result.requiresReconnect) {
              // Fall back to local stream update (old behavior)
              setNotice(`Device switched locally; full reconnect required for ${kind}`)
            }
          }
          setTimeout(() => setTrackReplaceState('idle'), 5000)
        } else {
          setTrackReplaceState('error')
          setTrackReplaceError(`No ${kind} track found in new stream`)
        }
      } else {
        // Local preview only (not LIVE yet) - use existing logic
        if (kind === 'video') {
          const newTrack = res.stream.getVideoTracks()[0]
          const oldTrack = old.getVideoTracks()[0]
          if (newTrack) {
            newTrack.enabled = camEnabled
            if (oldTrack) { old.removeTrack(oldTrack); try { oldTrack.stop() } catch {} }
            old.addTrack(newTrack)
          }
          res.stream.getAudioTracks().forEach(t => { try { t.stop() } catch {} })
        } else {
          const newTrack = res.stream.getAudioTracks()[0]
          const oldTrack = old.getAudioTracks()[0]
          if (newTrack) {
            newTrack.enabled = micEnabled
            if (oldTrack) { old.removeTrack(oldTrack); try { oldTrack.stop() } catch {} }
            old.addTrack(newTrack)
          }
          res.stream.getVideoTracks().forEach(t => { try { t.stop() } catch {} })
          void startMeter(old)
        }
        setPreviewStream(old)
        attachStreamToVideo(old)
        setDeviceError(null)
        setFailures(f => [...f.slice(-9), `Switched ${kind} device (preview mode)`])
      }
      await refreshDevices()
    } finally {
      setActionLock(false)
    }
  }

  const saveMetadata = useCallback(async (target = current) => {
    if (!target) return target
    const t = title.trim()
    if (!t) { setError('Title is required (max 120 characters).'); return target }
    if (t.length > TITLE_MAX) { setError(`Title must be ${TITLE_MAX} characters or fewer.`); return target }
    if (description.length > DESC_MAX) { setError(`Description must be ${DESC_MAX} characters or fewer.`); return target }
    const schedule = fromDateTimeLocal(scheduledAt)
    if (scheduledAt && (!schedule || Date.parse(schedule) <= Date.now())) { setError('Schedule must be a future date and time.'); return target }
    setSavingMeta(true); setError(null)
    try {
      const updated = await liveApi.updateSession(target.id, {
        title: t,
        description: description.trim() || undefined,
        visibility,
        category: category || undefined,
        scheduledAt: toDateTimeLocal(target.scheduledAt) !== scheduledAt ? schedule : undefined,
      })
      setCurrent(updated)
      setMetaDirty(false)
      setNotice('Stream settings saved.')
      return updated
    } catch (e) {
      setError(getLiveErrorMessage(e, 'Failed to save stream settings'))
      return target
    } finally {
      setSavingMeta(false)
    }
  }, [category, current, description, scheduledAt, title, visibility])

const createOrUpdateSession = useCallback(async () => {
    if (actionLockRef.current) return
    const t = title.trim()
    if (!t) { setError('Stream title is required.'); return }
    if (t.length > TITLE_MAX) { setError(`Title must be ${TITLE_MAX} characters or fewer.`); return }
    if (description.length > DESC_MAX) { setError(`Description must be ${DESC_MAX} characters or fewer.`); return }
    const schedule = fromDateTimeLocal(scheduledAt)
    if (scheduledAt && (!schedule || Date.parse(schedule) <= Date.now())) { setError('Schedule must be a future date and time.'); return }
    setError(null); setNotice(null); setActionLock(true)
    try {
      if (current && !['ENDED', 'FAILED', 'CANCELLED'].includes((current.status || '').toUpperCase())) {
        await saveMetadata(current)
      } else {
        const payload = {
          title: t,
          visibility,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(category ? { category } : {}),
          ...(schedule ? { scheduledAt: schedule } : {}),
        }
        const s = await liveApi.createSession(payload)
        setCurrent(s); setStartInfo(null); setVerifiedLive(false); setMetaDirty(false)
        setNotice('Session created. Configure devices and start broadcast when ready.')
        const me = await liveApi.creatorMe().catch(() => s)
        if (me) setCurrent(me)
      }
    } catch (e) {
      setError(getLiveErrorMessage(e, 'Failed to create/update session'))
    } finally {
      setActionLock(false)
    }
  }, [category, current, description, scheduledAt, saveMetadata, title, visibility])

  const stopPublishingResources = useCallback(async () => {
    if (statsTimerRef.current) { clearInterval(statsTimerRef.current); statsTimerRef.current = null }
    try { await publisherRef.current?.stop() } catch {}
    publisherRef.current = null
    broadcastManager.clear()
    setRecoveryState('idle')
    setRecoveryAttempts(0)
  }, [])

  const collectPcStats = useCallback(async () => {
    const pc = publisherRef.current?.getPeerConnection?.()
    if (!pc) { setStats(null); return }
    try {
      const report = await pc.getStats()
      let rttMs: number | undefined
      let availableKbps: number | undefined
      report.forEach((stat: any) => {
        if (stat.type === 'candidate-pair' && (stat.state === 'succeeded' || stat.nominated) && typeof stat.currentRoundTripTime === 'number') {
          rttMs = Math.round(stat.currentRoundTripTime * 1000)
          if (typeof stat.availableOutgoingBitrate === 'number') availableKbps = Math.round(stat.availableOutgoingBitrate / 1000)
        }
        if (stat.type === 'transport' && typeof stat.roundTripTime === 'number' && rttMs == null) rttMs = Math.round(stat.roundTripTime * 1000)
      })
      setStats((prev) => ({ rttMs, availableKbps: availableKbps ?? prev?.availableKbps }))
    } catch {
      // stats unavailable - do not fabricate
    }
  }, [])

  const startBroadcasting = useCallback(async () => {
    if (actionLockRef.current) return
    const autoStart = searchParams.get('autostart') === '1'
    const t = title.trim() || (autoStart ? 'LIVE now' : '')
    if (!t) { setError('Stream title is required before going LIVE.'); return }
    if (!streamRef.current) { setError('Camera/microphone preview is required before going LIVE.'); return }
    const audioOk = streamRef.current.getAudioTracks().some(tk => tk.readyState === 'live')
    const videoOk = streamRef.current.getVideoTracks().some(tk => tk.readyState === 'live')
    if (!audioOk && !videoOk) { setError('No active camera or microphone track. Request preview again.'); return }
    const schedule = fromDateTimeLocal(scheduledAt)
    if (scheduledAt && (!schedule || Date.parse(schedule) <= Date.now())) { setError('This session is scheduled for a future time. You can go LIVE when the scheduled time is reached.'); return }

    setActionLock(true); setError(null); setNotice(null); setFailures([]); setVerifiedLive(false)
    const reqId = ++startReqIdRef.current
    try {
      let session = current
      if (!session || ['ENDED', 'FAILED', 'CANCELLED'].includes((session.status || '').toUpperCase())) {
        const payload = {
          title: t,
          visibility,
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(category ? { category } : {}),
          ...(schedule ? { scheduledAt: schedule } : {}),
        }
        try {
          session = await liveApi.createSession(payload)
        } catch (e: any) {
          const msg = e?.message || e?.response?.data?.message || JSON.stringify(e?.response?.data)
          throw new Error(`Create session failed: ${msg}`)
        }
        setCurrent(session)
      } else if (metaDirty || session.title !== t || (session.description || '') !== description.trim() || (session.visibility || 'public') !== visibility || (session.category || '') !== (category || '') || toDateTimeLocal(session.scheduledAt) !== scheduledAt) {
        session = (await saveMetadata(session)) || session
      }
      if (reqId !== startReqIdRef.current) return
      const preStatus = String((session as any)?.status || '').toUpperCase()
      if (preStatus === 'LIVE') {
        setVerifiedLive(true)
        setPhase('live')
        setPhaseDetail('Session is already LIVE')
        setNotice('You are already LIVE.')
        return
      }
      setPhase('authorizing'); setPhaseDetail('Preparing publish session and requesting authorization')
      let prep: any
      try {
        prep = await liveApi.prepareSession(session!.id)
      } catch (e: any) {
        const status = e?.statusCode ?? e?.status ?? e?.response?.status
        if (status === 409) {
          const refreshed = await liveApi.creatorMe().catch(() => null)
          if (refreshed) {
            const rs0 = String((refreshed as any)?.status || '').toUpperCase()
            setCurrent(['ENDED', 'FAILED', 'CANCELLED'].includes(rs0) ? null : refreshed)
          }
          const rs = String((refreshed as any)?.status || (session as any)?.status || '').toUpperCase()
          if (rs === 'LIVE') {
            setVerifiedLive(true)
            setPhase('live')
            setPhaseDetail('Session is already LIVE')
            setNotice('You are already LIVE.')
            return
          }
        }
        throw e
      }
      if (reqId !== startReqIdRef.current) return
      setStartInfo(prep)
      if (prep?.session) { session = prep.session as any; setCurrent(prep.session) }

      const sessionStatus = String((session as any)?.status || '').toUpperCase()
      if (sessionStatus === 'LIVE') {
        setVerifiedLive(true)
        setPhase('live')
        setPhaseDetail('Session is already LIVE')
        return
      }

      const publishInfo = prep?.publish
      if (!publishInfo?.whipUrl) {
        throw new Error('No WebRTC publish (WHIP) URL provided by backend. Publishing cannot start.')
      }

      const cfg = buildConfig({ whipUrl: publishInfo?.whipUrl, streamPath: publishInfo?.streamPath, token: publishInfo?.token, iceServers: publishInfo?.iceServers })
      if (!cfg.whipUrl) {
        setError('No WebRTC publish (WHIP) URL provided by backend. Publishing cannot start.')
        setPhase('failed')
        return
      }

      await stopPublishingResources()
      const pub = new WebRtcPublisher(cfg, {
        onPhase: (p: WebRtcPhase, d?: string) => {
          if (reqId !== startReqIdRef.current) return
          setPhase(p)
          if (d) setPhaseDetail(d)
          const pc = pub.getPeerConnection()
          if (pc) { setIceState(pc.iceConnectionState); setPcState(pc.connectionState) }
          if (p === 'reconnecting') setFailures(f => [...f.slice(-9), d || 'Reconnecting publisher'])
          if (p === 'interrupted') setFailures(f => [...f.slice(-9), d || 'Publisher interrupted'])
          // Track recovery state from phase
          if (p === 'disconnected') {
            setRecoveryState('grace_period')
          } else if (p === 'reconnecting' && d?.includes('ICE restart')) {
            setRecoveryState('ice_restarting')
            setRecoveryAttempts(a => a + 1)
          } else if (p === 'reconnecting') {
            setRecoveryState('full_reconnect')
            setRecoveryAttempts(a => a + 1)
          } else if (p === 'connected' && recoveryState !== 'idle') {
            setRecoveryState('recovered')
            setTimeout(() => setRecoveryState('idle'), 3000)
          } else if (p === 'failed') {
            setRecoveryState('failed')
          }
        },
        onError: (m: string) => { if (reqId === startReqIdRef.current) setFailures((f) => [...f.slice(-9), m]) },
        onStats: (metrics: MediaHealthMetrics) => {
          if (reqId === startReqIdRef.current) {
            setHealthMetrics(metrics)
            setStats({ rttMs: metrics.rttMs, availableKbps: metrics.availableOutgoingBitrateKbps })
          }
        },
        onMediaFlowing: (_metrics: MediaHealthMetrics) => {
          if (reqId === startReqIdRef.current) {
            setFailures(f => [...f.slice(-9), 'Media flow established'])
            setRecoveryState('recovered')
            setTimeout(() => setRecoveryState('idle'), 3000)
          }
        },
        onMediaStalled: (_metrics: MediaHealthMetrics) => {
          if (reqId === startReqIdRef.current) {
            setFailures(f => [...f.slice(-9), 'Media flow stalled'])
          }
        },
      })
      publisherRef.current = pub
      pub.attachStream(streamRef.current)
      setPhase('signaling'); setPhaseDetail('Establishing WebRTC publishing (WHIP)')
      const ok = await pub.start(5)
      if (reqId !== startReqIdRef.current) return
      if (!ok) {
        setPhase('failed')
        setError('WebRTC publishing failed to establish. Check network, ICE/TURN configuration, and MediaMTX availability.')
        return
      }

      // Do not mark LIVE locally: backend verification required
      setPhase('verifying'); setPhaseDetail('Verifying publisher with backend/MediaMTX')
      let verified = false
      let latest: any = null
      for (let i = 0; i < 12; i++) {
        if (reqId !== startReqIdRef.current) return
        try {
          const v = await liveApi.verifyPublisher(session!.id)
          latest = v
          const status = String(v?.session?.status || '').toUpperCase()
          if (v?.verified === true || status === 'LIVE') {
            verified = true
            if (v.session) setCurrent(v.session)
            break
          }
          if (v?.session) setCurrent(v.session)
        } catch (e: any) {
          setFailures(f => [...f.slice(-9), getLiveErrorMessage(e, 'Verification check failed')])
        }
        await new Promise(r => setTimeout(r, 1500))
      }
      if (reqId !== startReqIdRef.current) return
      setVerifiedLive(verified)
      if (verified) {
        broadcastManager.register({ sessionId: String(session!.id), publisher: pub, stream: streamRef.current, startedAt: Date.now() })
        setPhase('live'); setPhaseDetail('Backend verified publisher/media state')
        setNotice('You are LIVE. Session is discoverable only while backend reports LIVE.')
        try {
          const hasToken = (() => { try { return !!localStorage.getItem('tiknp_access_token') } catch { return false } })()
          if (hasToken) {
            const st = await liveApi.connectionStatus(session!.id)
            setConnStatus(st)
            if (st?.session) setCurrent(st.session)
          }
        } catch {}
      } else {
        const st = String(latest?.session?.status || '').toUpperCase()
        setPhase('verifying')
        setPhaseDetail('Peer connection established but backend publisher verification is pending/unavailable. Session is not marked LIVE until verified.')
        if (st !== 'LIVE') setError('Publisher not yet verified by backend/MediaMTX. Session must not be treated as LIVE; ensure MediaMTX auth/external-auth callback can reach backend, then retry.')
      }
      if (!statsTimerRef.current) statsTimerRef.current = window.setInterval(() => { void collectPcStats() }, 4000)
      void collectPcStats()
    } catch (e) {
      if (reqId === startReqIdRef.current) {
        setPhase('failed')
        setError(getLiveErrorMessage(e, 'Failed to start broadcasting'))
      }
    } finally {
      if (reqId === startReqIdRef.current) setActionLock(false)
    }
  }, [category, collectPcStats, current, description, metaDirty, saveMetadata, scheduledAt, stopPublishingResources, title, visibility])

  const cancelCurrentSession = useCallback(async () => {
    if (!current || actionLockRef.current) return
    setActionLock(true); setError(null); setNotice(null)
    try {
      await stopPublishingResources().catch(() => {})
      stopPreview(true)
      try {
        const s = await liveApi.cancelSession(current.id, { reason: 'creator_cancelled' })
        setCurrent(s)
        setNotice((s as any)?.cleanupWarning ? `Session cancelled/destroyed with cleanup warning: ${(s as any).cleanupWarning}` : 'Session cancelled/destroyed. You can create/start a new session now.')
      } catch (e) {
        setError(getLiveErrorMessage(e, 'Failed to cancel/destroy session'))
      }
      setVerifiedLive(false)
      setPhase('ended'); setPhaseDetail('Session cancelled')
       setRecoveryState('idle')
       setRecoveryAttempts(0)
     } finally {
       setActionLock(false)
     }
   }, [current, stopPreview, stopPublishingResources])

  const stopBroadcasting = useCallback(async (fromUser = false, reason = 'creator_stop') => {
    const callApi = fromUser
    if (actionLockRef.current) return
    setActionLock(true); setError(null); setNotice(null); setEnding(true); setPhaseDetail('Stopping broadcast')
    startReqIdRef.current++
    try {
      await stopPublishingResources()
      stopPreview(true)
      if (callApi && current) {
        try { await liveApi.reportConnection(current.id, { role: 'publisher', state: 'stopped', detail: reason }) } catch {}
        try {
          const s = await liveApi.endSession(current.id, { reason })
          setCurrent(s)
          setNotice((s as any)?.cleanupWarning ? `Broadcast ended with cleanup warning: ${(s as any).cleanupWarning}` : 'Broadcast ended. Session stopped on backend.')
        } catch (e) {
          setError(getLiveErrorMessage(e, 'Backend end failed. Publishing resources released locally; verify session state.'))
        }
      } else {
        setNotice('Broadcast resources released.')
      }
      setVerifiedLive(false)
      setPhase('ended'); setPhaseDetail('Broadcast stopped')
       setRecoveryState('idle')
       setRecoveryAttempts(0)
     } finally {
       setEnding(false)
      setShowEndConfirm(false)
      setActionLock(false)
    }
  }, [current, stopPreview, stopPublishingResources])

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const liveRedirectedRef = useRef(false)
  const autoStartRef = useRef(false)

  // Studio is desktop-only — mobile users go straight to quick LIVE
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches) {
      navigate('/live/start', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    if (phase === 'live' && current?.id && !liveRedirectedRef.current) {
      liveRedirectedRef.current = true
      navigate(`/live/${encodeURIComponent(String(current.id))}`)
    }
  }, [phase, current?.id, navigate])

  // Auto-start broadcast when arriving via ?autostart=1 (Go LIVE shortcut)
  useEffect(() => {
    if (searchParams.get('autostart') !== '1' || autoStartRef.current) return
    if (phase === 'preview_ready') {
      autoStartRef.current = true
      void startBroadcasting()
    }
  }, [searchParams, phase, startBroadcasting])

  const sessionRef = useRef<any>(null)
  useEffect(() => { sessionRef.current = current }, [current])

  // cleanup on unmount
  useEffect(() => {
    return () => {
      startReqIdRef.current++
      if (statsTimerRef.current) clearInterval(statsTimerRef.current)
      stopMeter()
      const broadcast = broadcastManager.get()
      if (!broadcast || broadcast.publisher !== publisherRef.current) {
        void publisherRef.current?.stop().catch(() => {})
        stopStream(streamRef.current)
      }
      const s = sessionRef.current as any
      const st = String(s?.status || '').toUpperCase()
      if (s?.id && (st === 'CREATED' || st === 'PREPARING')) {
        void liveApi.cancelSession(s.id, { reason: 'creator_left_studio' }).catch(() => {})
      }
    }
  }, [stopMeter])

  useEffect(() => {
    const onPageHide = () => { void broadcastManager.stop() }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [])

  const connAuthFailedRef = useRef(false)
  const refreshStatus = useCallback(async () => {
    if (!current || connAuthFailedRef.current) return
    const hasToken = (() => { try { return !!localStorage.getItem('tiknp_access_token') } catch { return false } })()
    if (!hasToken) return
    try {
      const s = await liveApi.connectionStatus(current.id)
       setConnStatus(s)
       if (s?.session) setCurrent(s.session)
       if ((s?.session?.status || '').toUpperCase() === 'LIVE' || (s?.publisher?.verified)) {
         setVerifiedLive(true)
         setPhase((p) => (p === 'media_flowing' || p === 'verifying' || p === 'reconnecting' || p === 'idle' || p === 'preview_ready' ? 'live' : p))
       }
       const st = String(s?.session?.status || '').toUpperCase()
       if (['ENDED', 'FAILED', 'CANCELLED'].includes(st)) {
         setVerifiedLive(false)
         setPhase('ended')
       }
    } catch (e: any) {
      const status = e?.statusCode ?? e?.status ?? e?.response?.status
      if (status === 401) {
        connAuthFailedRef.current = true
        setFailures((f) => (f.some((x) => /Authentication required for live status/i.test(x)) ? f : [...f.slice(-9), 'Authentication required for live status. Please sign in again.']))
      }
    }
  }, [current])

  useEffect(() => {
    const status = (current?.status || '').toUpperCase()
    if (!current) return
    if (status === 'LIVE') {
      setVerifiedLive(true)
      setPhase((p) => (['idle', 'ended', 'failed', 'preview_ready', 'verifying', 'reconnecting', 'media_flowing', 'connected', 'authorizing', 'signaling', 'ice_connecting'].includes(p) ? 'live' : p))
    } else if (['ENDED', 'FAILED', 'CANCELLED'].includes(status)) {
      setVerifiedLive(false)
      setPhase((p) => (p === 'ended' ? p : 'ended'))
    }
  }, [current?.status])

  useEffect(() => {
    connAuthFailedRef.current = false
  }, [current?.id])

  useEffect(() => {
    if (!current) return
    const id = window.setInterval(() => { void refreshStatus() }, 8000)
    void refreshStatus()
    return () => clearInterval(id)
  }, [current?.id, refreshStatus])

  useEffect(() => {
    const id = window.setInterval(() => {
      const pc = publisherRef.current?.getPeerConnection?.()
      if (pc) { setIceState(pc.iceConnectionState); setPcState(pc.connectionState) }
    }, 1500)
    return () => clearInterval(id)
  }, [])

  const startedAtMs = current?.startedAt ? new Date(current.startedAt).getTime() : null
  const duration = startedAtMs && isLiveStatus(current?.status) ? formatDuration(now - startedAtMs) : (startedAtMs ? formatDuration(Math.max(0, (current?.endedAt ? new Date(current.endedAt).getTime() : now) - startedAtMs)) : '—')
  const camOk = !!streamRef.current && streamRef.current.getVideoTracks().some(t => t.readyState === 'live')
  const micOk = !!streamRef.current && streamRef.current.getAudioTracks().some(t => t.readyState === 'live')
  const titleOk = title.trim().length > 0 && title.trim().length <= TITLE_MAX
  const isLive = verifiedLive || isLiveStatus(current?.status)

  const broadcastState: BroadcastState = useMemo(() => {
    if (ending) return 'ending'
    if (isLiveStatus(current?.status) || verifiedLive) return 'live'
    if (phase === 'failed') return 'failed'
    if (phase === 'reconnecting' || phase === 'interrupted') return 'reconnecting'
    if (['verifying', 'media_flowing', 'connected', 'authorizing', 'signaling', 'ice_connecting'].includes(phase)) return phase === 'verifying' ? 'waiting_for_publisher' : 'connecting'
    if (phase === 'ended') return 'ended'
    if (phase === 'requesting_devices') return 'checking_devices'
    if (phase === 'preview_ready') return 'preview_ready'
    if (streamRef.current) return 'preview_ready'
    if (title.trim()) return 'setting_up'
    return 'not_configured'
  }, [current?.status, ending, phase, title, verifiedLive])

  const isActivelyPublishing = ['authorizing', 'signaling', 'ice_connecting', 'connected', 'media_flowing', 'verifying', 'reconnecting'].includes(phase) || isLive
  const schedulePending = !!scheduledAt && Date.parse(fromDateTimeLocal(scheduledAt) || '') > Date.now()
  const canGoLive = !busy && !!streamRef.current && titleOk && (camOk || micOk) && !schedulePending && !['authorizing', 'signaling', 'ice_connecting', 'verifying', 'ending'].includes(phase)

  void [startInfo, devicePermission, setShowAdvanced, phaseDetail, failures, iceState, pcState, stats, healthMetrics, showAdvanced, trackReplaceState, trackReplaceError, recoveryAttempts, DiagPill, ChecklistRow]

  return (
    <div className="live-v1 min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)]">
      <div className="mx-auto max-w-[980px] px-4 md:px-6 py-4 md:py-6 space-y-4">
        {/* Header */}
        <PageHero
          variant="studio"
          compact
          eyebrow="TikNP LIVE"
          title="Creator Studio"
          subtitle={isLive ? 'You are broadcasting — manage your stream below.' : 'Preview your camera, set stream details, and go live.'}
          actions={
            <>
              <StatusBadge state={broadcastState} />
              {isLive && <span className="text-xs text-[var(--ds-success)] hidden sm:inline">{formatViewerCount(connStatus?.viewerCount ?? current?.viewerCount ?? 0)} viewers</span>}
              {isLive && current?.id && (
                <Link to={`/live/${encodeURIComponent(String(current.id))}`} className={cx(btnPrimary, 'h-9 px-4 text-sm')}>
                  Open LIVE room
                </Link>
              )}
              <button type="button" onClick={() => void load()} disabled={busy || loading} className={cx(btnGhost, 'h-9 w-9 p-0 text-sm')} aria-label="Refresh studio">
                <LiveRefreshIcon size="md" className={cx((busy || loading) && 'animate-spin')} />
              </button>
              <Link to="/live" className={cx(btnGhost, 'h-9 px-3 text-sm')}>
                <LogoutIcon size="md" />
              </Link>
            </>
          }
        />

        {loading && (
          <div className={cx(glass, 'p-3 flex items-center gap-2 text-sm text-[var(--ds-text-secondary)]')}>
            <LiveLoaderIcon size="md" color="accent" className="animate-spin" /> Loading...
          </div>
        )}
        {error && (
          <div className="rounded-lg md:rounded-2xl border border-[var(--ds-error)]/25 bg-[var(--ds-error)]/10 p-3 flex items-start gap-2">
            <LiveAlertIcon size="md" color="error" className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1 text-sm text-[var(--ds-error)] break-words">{error}</div>
            <button type="button" onClick={() => setError(null)} className="text-[var(--ds-error)]/70 hover:text-white p-1">
              <LiveCloseIcon size="sm" />
            </button>
          </div>
        )}
        {notice && !error && (
          <div className="rounded-lg md:rounded-2xl border border-[var(--ds-success)]/20 bg-[var(--ds-success)]/10 p-3 flex items-start gap-2">
            <CheckCircleIcon size="md" color="success" className="mt-0.5 shrink-0" />
            <div className="text-sm text-[var(--ds-success)] flex-1">{notice}</div>
            <button type="button" onClick={() => setNotice(null)} className="text-[var(--ds-success)]/70 hover:text-white p-1">
              <LiveCloseIcon size="sm" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-2 md:gap-3">
          {/* Preview */}
          <section className="space-y-3">
            <div className="relative aspect-[9/16] max-h-[70vh] mx-auto w-full max-w-[360px] lg:max-w-none lg:aspect-video overflow-hidden rounded-3xl bg-black" style={{border:'1px solid rgba(242,56,104,0.25)', boxShadow:'0 0 40px rgba(242,56,104,0.12), 0 20px 50px rgba(0,0,0,0.5)'}}>
              <video ref={videoRef} muted playsInline autoPlay className={cx('h-full w-full object-cover bg-[var(--ds-media-bg)]', mirror && 'scale-x-[-1]')} />
              {!previewStream && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-3 md:p-4 lg:p-6 bg-[var(--ds-media-bg)]">
                  <div className="h-16 w-16 rounded-lg md:rounded-2xl grid place-items-center bg-[var(--ds-surface)] border border-[var(--ds-border)] mb-3">
                    <LiveCameraIcon size="xl" color="secondary" />
                  </div>
                  <p className="font-semibold">Camera not started</p>
                  <button type="button" disabled={busy} onClick={() => void requestPreview()} className={cx(btnPrimary, 'h-10 px-5 text-sm mt-4')} aria-label="Start device setup">
                    <LiveCameraIcon size="md" color="inherit" /> Start device setup
                  </button>
                </div>
              )}
              {previewStream && !camEnabled && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-white">
                  <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-black/60 border border-white/10">
                    <LiveCameraOffIcon size="xl" color="inherit" /> Camera off
                  </div>
                </div>
              )}
              {/* Overlay badges */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                {isLive && (
                   <span className="lv-live-badge !text-[10px]">
                    <span className="lv-live-badge__dot" /> LIVE
                  </span>
                )}
                {previewStream && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white bg-black/45 border border-white/10">
                    {formatViewerCount(connStatus?.viewerCount ?? current?.viewerCount ?? 0)} viewers
                  </span>
                )}
              </div>
              {previewStream && (
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-white bg-black/45 border border-white/10">
                    {duration}
                  </span>
                </div>
              )}
            </div>

            {/* Quick controls */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button type="button" disabled={!previewStream} onClick={toggleCam} className={cx(btnGhost, 'h-10 px-4 text-sm', !camEnabled && 'border-[var(--ds-warning)]/30 text-[var(--ds-warning)]')}>
                {camEnabled ? <LiveCameraIcon size="md" /> : <LiveCameraOffIcon size="md" />} {camEnabled ? 'Camera on' : 'Camera off'}
              </button>
              <button type="button" disabled={!previewStream} onClick={toggleMic} className={cx(btnGhost, 'h-10 px-4 text-sm', !micEnabled && 'border-[var(--ds-warning)]/30 text-[var(--ds-warning)]')}>
                {micEnabled ? <LiveMicIcon size="md" /> : <LiveMicOffIcon size="md" />} {micEnabled ? 'Mic on' : 'Mic off'}
              </button>
              <button type="button" onClick={() => setMirror(m => !m)} className={cx(btnGhost, 'h-10 px-4 text-sm', mirror && 'border-[var(--ds-accent)]/30')}>
                <LiveScreenIcon size="md" /> Mirror {mirror ? 'on' : 'off'}
              </button>
            </div>
          </section>

          {/* Side panel */}
          <aside className="space-y-3">
            <section className={cx(glass, 'p-4 space-y-3')}>
              <label className="block space-y-1.5">
                <span className="text-sm text-[var(--ds-text-secondary)]">Stream title <span className="text-[var(--ds-accent-secondary)]">*</span></span>
                <input value={title} maxLength={TITLE_MAX} onChange={(e) => { setTitle(e.target.value); setMetaDirty(true) }} className={inputCls} placeholder="What are you streaming?" />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-sm text-[var(--ds-text-secondary)]">Category</span>
                  <select value={category} onChange={(e) => { setCategory(e.target.value); setMetaDirty(true) }} className={inputCls}>
                    <option value="">Select</option>
                    {CATEGORIES.map(c => <option key={c} value={c.toLowerCase()}>{c}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm text-[var(--ds-text-secondary)]">Visibility</span>
                  <select value={visibility} onChange={(e) => { setVisibility(e.target.value as any); setMetaDirty(true) }} className={inputCls}>
                    {VISIBILITY.map(v => <option key={v.value} value={v.value}>{v.label}</option>)}
                  </select>
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm text-[var(--ds-text-secondary)]">Description</span>
                <textarea value={description} maxLength={DESC_MAX} onChange={(e) => { setDescription(e.target.value); setMetaDirty(true) }} rows={3} className={cx(inputCls, 'resize-y min-h-[72px]')} placeholder="Tell viewers what this stream is about" />
              </label>

              <label className="block space-y-1.5">
                <span className="text-sm text-[var(--ds-text-secondary)]">Schedule LIVE (optional)</span>
                <input type="datetime-local" value={scheduledAt} min={toDateTimeLocal(new Date(Date.now() + 60000).toISOString())} onChange={(e) => { setScheduledAt(e.target.value); setMetaDirty(true) }} className={inputCls} />
                <span className="block text-xs text-[var(--ds-text-muted)]">Scheduled sessions appear in discovery. Going LIVE early is blocked until this time.</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1.5">
                  <span className="text-sm text-[var(--ds-text-secondary)] flex items-center gap-2"><LiveCameraIcon size="md" /> Camera</span>
                  <select value={cameraId} onChange={(e) => void switchDevice('video', e.target.value)} className={inputCls}>
                    {cameras.length === 0 && <option value="">Default / grant permission</option>}
                    {cameras.map((c, i) => <option key={c.deviceId || i} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm text-[var(--ds-text-secondary)] flex items-center gap-2"><LiveMicIcon size="md" /> Microphone</span>
                  <select value={micId} onChange={(e) => void switchDevice('audio', e.target.value)} className={inputCls}>
                    {mics.length === 0 && <option value="">Default / grant permission</option>}
                    {mics.map((m, i) => <option key={m.deviceId || i} value={m.deviceId}>{m.label || `Microphone ${i + 1}`}</option>)}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => void requestPreview()} className={cx(btnGhost, 'h-9 px-3 text-xs sm:text-sm')}>
                  <LiveRefreshIcon size="md" /> Refresh preview
                </button>
                <button type="button" disabled={busy || !previewStream} onClick={() => void requestPreview({ micTest: true })} className={cx(btnGhost, 'h-9 px-3 text-xs sm:text-sm')}>
                  <LiveVolumeIcon size="md" /> Test mic
                </button>
              </div>

              <div className="rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3">
                <AudioMeter level={micLevel} enabled={micEnabled && micOk} testing={micTesting} />
              </div>
              {deviceError && (
                <div className="text-xs text-[var(--ds-warning)] bg-[var(--ds-warning)]/10 border border-[var(--ds-warning)]/20 rounded-lg p-2.5">{deviceError}</div>
              )}

              {schedulePending && <div className="rounded-xl border border-[var(--ds-warning)]/30 bg-[var(--ds-warning)]/10 px-3 py-2 text-xs text-[var(--ds-warning)]">Scheduled for {new Date(fromDateTimeLocal(scheduledAt) || '').toLocaleString()}. Save the session to publish it to discovery.</div>}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!isLive ? (
                   <button type="button" disabled={!canGoLive} onClick={() => void startBroadcasting()} className={cx(btnPrimary, 'h-11 flex-1 text-sm min-w-[160px]')}>
                    {busy || ['authorizing', 'signaling', 'ice_connecting', 'verifying'].includes(phase) ? <LiveLoaderIcon size="md" color="inherit" className="animate-spin" /> : <LivePlayIcon size="md" color="inherit" />}
                     {['authorizing', 'signaling', 'ice_connecting'].includes(phase) ? 'Connecting...' : (phase === 'verifying' && !isLive) ? 'Verifying...' : 'Go LIVE'}
                  </button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setShowEndConfirm(true)} className={cx(btnBase, 'h-11 flex-1 text-sm bg-[var(--ds-error)]/15 text-[var(--ds-error)] border border-[var(--ds-error)]/30 hover:bg-[var(--ds-error)]/25 min-w-[160px]')}>
                    <LiveStopIcon size="md" color="inherit" /> End LIVE
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busy || savingMeta || !titleOk} onClick={() => void createOrUpdateSession()} className={cx(btnGhost, 'h-9 px-3 text-xs sm:text-sm')}>
                  {(savingMeta || (busy && !isActivelyPublishing)) ? <LiveLoaderIcon size="md" color="inherit" className="animate-spin" /> : <LiveCheckIcon size="md" color="inherit" />}
                  {current && !['ENDED', 'FAILED', 'CANCELLED'].includes((current.status || '').toUpperCase()) ? (metaDirty ? 'Save settings' : 'Settings saved') : 'Create session'}
                </button>
                {metaDirty && <span className="text-xs text-[var(--ds-warning)]">Unsaved changes</span>}
              </div>

              <div className="text-xs text-[var(--ds-text-secondary)] flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-2.5">
                <span className="inline-flex items-center gap-1.5">
                   <span className={cx('h-2 w-2 rounded-full', isLive ? 'bg-[var(--ds-success)]' : phase === 'failed' ? 'bg-[var(--ds-error)]' : phase === 'reconnecting' ? 'bg-[var(--ds-warning)] animate-pulse' : 'bg-[var(--ds-text-muted)]')} />
                   {isLive ? 'Connection stable' : phase === 'failed' ? 'Connection failed' : phase === 'reconnecting' ? 'Reconnecting' : phase === 'verifying' ? 'Verifying publisher' : 'Not live'}
                </span>
                {isLive ? <span className="text-[var(--ds-text-muted)]">Verified</span> : null}
                {isLive ? <span>Duration: <span className="font-medium text-[var(--ds-text-primary)]">{duration}</span></span> : null}
              </div>

              {current && !['ENDED', 'FAILED', 'CANCELLED'].includes((current.status || '').toUpperCase()) && (
                <button type="button" disabled={busy || ending} onClick={() => void cancelCurrentSession()} className={cx(btnGhost, 'h-9 px-3 text-xs sm:text-sm border-[var(--ds-error)]/20 text-[var(--ds-error)]/90 hover:bg-[var(--ds-error)]/10')}>
                  <LiveCloseIcon size="md" /> Cancel session
                </button>
              )}
            </section>
          </aside>
        </div>

        <div className="h-6 lg:h-0" />
      </div>

      {/* Mobile sticky Go LIVE */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--ds-border)] bg-[var(--ds-bg)]/90 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="max-w-[980px] mx-auto flex gap-2">
                {!isLive ? (
                   <button type="button" disabled={!canGoLive} onClick={() => void startBroadcasting()} className={cx(btnPrimary, 'h-11 flex-1 text-sm')}>
              {busy || ['authorizing', 'signaling', 'ice_connecting', 'verifying'].includes(phase) ? <LiveLoaderIcon size="md" color="inherit" className="animate-spin" /> : <LivePlayIcon size="md" color="inherit" />} Go LIVE
            </button>
          ) : (
            <button type="button" disabled={busy} onClick={() => setShowEndConfirm(true)} className={cx(btnBase, 'h-11 flex-1 text-sm bg-[var(--ds-error)]/15 text-[var(--ds-error)] border border-[var(--ds-error)]/30')}>
              <LiveStopIcon size="md" color="inherit" /> End LIVE
            </button>
          )}
          <button type="button" onClick={() => void requestPreview()} disabled={busy} className={cx(btnGhost, 'h-11 px-4 text-sm')} aria-label="Refresh preview">
            <LiveCameraIcon size="md" />
          </button>
        </div>
      </div>

      {showEndConfirm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-[var(--ds-bg)]/60">
          <div className={cx(glass, 'w-full max-w-md p-5 space-y-4 border-[var(--ds-error)]/15')}>
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl grid place-items-center bg-[var(--ds-error)]/15 border border-[var(--ds-error)]/20 text-[var(--ds-error)]">
                <LiveStopIcon size="md" color="inherit" />
              </span>
              <div>
                <h3 className="font-semibold text-lg">End live broadcast?</h3>
                <p className="text-sm text-[var(--ds-text-secondary)] mt-1">This will stop publishing and end the session.</p>
              </div>
            </div>
            <div className="flex flex-col-reverse sm:flex-row gap-2 sm:justify-end">
              <button type="button" disabled={busy} onClick={() => setShowEndConfirm(false)} className={cx(btnGhost, 'h-10 px-4 text-sm')}>Cancel</button>
              <button type="button" disabled={busy} onClick={() => void stopBroadcasting(true, 'creator_ended')} className={cx(btnBase, 'h-10 px-4 text-sm bg-[var(--ds-error)]/20 text-[var(--ds-error)] border border-[var(--ds-error)]/30 hover:bg-[var(--ds-error)]/30')}>
                {busy ? <LiveLoaderIcon size="md" color="inherit" className="animate-spin" /> : <LiveStopIcon size="md" color="inherit" />} End broadcast
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
