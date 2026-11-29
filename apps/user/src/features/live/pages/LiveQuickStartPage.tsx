import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Radio, AlertTriangle } from 'lucide-react'
import { liveApi } from '../api/liveApi'
import { WebRtcPublisher } from '../webrtc/webrtc-publisher'
import { buildConfig } from '../webrtc/ice-configuration'
import { getUserMediaSafe } from '../webrtc/media-device-manager'
import { broadcastManager } from '../webrtc/broadcastManager'
import type { LiveSession } from '../types/live.types'

const STEPS = [
  'Requesting camera & microphone…',
  'Creating your session…',
  'Preparing broadcast…',
]

type Stage = 'setup' | 'title' | 'publishing' | 'error'

export default function LiveQuickStartPage() {
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>('setup')
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [title, setTitle] = useState('')
  const streamRef = useRef<MediaStream | null>(null)
  const sessionRef = useRef<LiveSession | null>(null)
  const startedRef = useRef(false)
  const mountedRef = useRef(false)

  // Track real mount state separately — StrictMode remounts must not cancel the flow
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Stage 1: camera/mic permission + session create (studio-equivalent ops)
  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true

    const run = async () => {
      try {
        setStep(0)
        const { stream, error: camErr } = await getUserMediaSafe({ video: { facingMode: 'user' }, audio: true })
        if (!mountedRef.current) return
        if (!stream) throw new Error(camErr || 'Camera/microphone unavailable')
        streamRef.current = stream

        setStep(1)
        let session: LiveSession
        try {
          session = await liveApi.createSession({ title: 'LIVE now', visibility: 'public' })
        } catch (e: any) {
          // 409 = an active session already exists — reuse it instead of failing
          if (e?.status === 409 || e?.statusCode === 409 || e?.response?.status === 409) {
            const existing = await liveApi.creatorMe().catch(() => null)
            if (!existing || ['ENDED', 'FAILED', 'CANCELLED'].includes(String(existing.status || '').toUpperCase())) {
              throw new Error('You already have a live session in progress. Close it first.')
            }
            session = existing
          } else {
            throw e
          }
        }
        if (!mountedRef.current) return
        sessionRef.current = session

        setStep(2)
        setStage('title')
      } catch (e: any) {
        if (!mountedRef.current) return
        setError(e?.message || 'Could not start LIVE setup')
        setStage('error')
        try { streamRef.current?.getTracks().forEach(t => t.stop()) } catch {}
      }
    }

    void run()
    return () => {
      // Real unmount before session exists — release camera
      if (!broadcastManager.get() && !sessionRef.current) {
        try { streamRef.current?.getTracks().forEach(t => t.stop()) } catch {}
      }
    }
  }, [])

  const goLive = async () => {
    const session = sessionRef.current
    const stream = streamRef.current
    if (!session || !stream) return
    const t = title.trim()
    if (!t) { setError('Give your LIVE a title to continue.'); setStage('error'); return }
    setError('')
    setStage('publishing')

    let publisher: WebRtcPublisher | null = null
    try {
      // Save the chosen title
      try { await liveApi.updateSession(session.id, { title: t }) } catch { /* non-fatal */ }

      const prep = await liveApi.prepareSession(session.id)
      const publishInfo = (prep as any)?.publish
      if (!publishInfo?.whipUrl) throw new Error('No publish URL from backend')

      const cfg = buildConfig({ whipUrl: publishInfo.whipUrl, streamPath: publishInfo.streamPath, token: publishInfo.token, iceServers: publishInfo.iceServers })
      publisher = new WebRtcPublisher(cfg, {})
      publisher.attachStream(stream)
      const ok = await publisher.start(5)
      if (!ok) throw new Error('WebRTC publish failed — check network and MediaMTX')

      for (let i = 0; i < 12; i++) {
        try {
          const v = await liveApi.verifyPublisher(session.id)
          if (v?.verified === true || String(v?.session?.status || '').toUpperCase() === 'LIVE') {
            broadcastManager.register({ sessionId: String(session.id), publisher, stream, startedAt: Date.now() })
            navigate(`/live/${encodeURIComponent(session.id)}`, { replace: true })
            return
          }
        } catch { /* retry */ }
        await new Promise(r => setTimeout(r, 1500))
      }
      throw new Error('Stream verification timed out')
    } catch (e: any) {
      setError(e?.message || 'Could not start broadcast')
      setStage('error')
      try { await publisher?.stop() } catch {}
      try { stream.getTracks().forEach(tr => tr.stop()) } catch {}
      streamRef.current = null
    }
  }

  const back = () => {
    const s = sessionRef.current
    // Cancel the session if it never went live, so it doesn't block future Go LIVE
    if (s && !broadcastManager.get()) {
      const st = String(s.status || '').toUpperCase()
      if (!['LIVE', 'PUBLISHING', 'ENDED', 'FAILED', 'CANCELLED'].includes(st)) {
        void liveApi.cancelSession(s.id, { reason: 'user_cancelled' }).catch(() => {})
      }
    }
    try { streamRef.current?.getTracks().forEach(t => t.stop()) } catch {}
    streamRef.current = null
    sessionRef.current = null
    navigate('/', { replace: true })
  }

  // Title stage
  if (stage === 'title') {
    return (
      <div className="live-v1 fixed inset-0 z-[70] flex flex-col overflow-hidden" style={{background:'var(--lv-ink)'}}>
        <div className="pointer-events-none absolute inset-0" style={{background:'radial-gradient(ellipse at top, rgba(242,56,104,0.16), transparent 60%)'}} />
        <div className="pointer-events-none absolute inset-0" style={{background:'var(--lv-grad-vignette)'}} />
        {/* Live camera preview */}
        <div className="relative mx-auto mt-6 w-[min(92vw,380px)]">
          <div className="lv-card-in relative aspect-[9/13] overflow-hidden rounded-[2rem] shadow-2xl" style={{border:'1px solid rgba(242,56,104,0.35)', boxShadow:'var(--lv-glow-pink), 0 24px 60px rgba(0,0,0,0.6)'}}>
            <video
              ref={(el) => { const s = streamRef.current; if (el && s && el.srcObject !== s) { el.srcObject = s; void el.play().catch(() => {}) } }}
              autoPlay playsInline muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            <div className="lv-live-badge absolute left-3 top-3 !text-[10px]">
              <span className="lv-live-badge__dot" />PREVIEW
            </div>
          </div>
        </div>
        <div className="relative flex flex-1 flex-col items-center justify-center px-6 -mt-2">
          <h1 className="text-xl font-bold text-white">Name your LIVE</h1>
          <p className="mt-1.5 text-sm text-white/60">Camera is ready — tell viewers what you're doing.</p>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && title.trim()) void goLive() }}
            placeholder="e.g. Morning vibes with Aarav"
            maxLength={80}
            autoFocus
            className="mt-6 w-full max-w-sm rounded-full border px-5 py-3.5 text-center text-[15px] font-bold text-white placeholder-white/35 outline-none backdrop-blur-md transition"
            style={{borderColor:'var(--lv-border)', background:'rgba(255,255,255,0.06)'}}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--lv-border-pink)'; e.currentTarget.style.boxShadow = '0 0 0 3px rgba(242,56,104,0.2), var(--lv-glow-pink)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--lv-border)'; e.currentTarget.style.boxShadow = 'none' }}
          />
          <div className="mt-6 flex w-full max-w-sm gap-3">
            <button type="button" onClick={back} className="lv-chip lv-chip--ghost flex-1 justify-center !py-3 !text-sm font-bold text-white/75">
              Cancel
            </button>
            <button type="button" onClick={() => void goLive()} disabled={!title.trim()} className="flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-sm font-black tracking-wide text-white transition active:scale-[0.97] disabled:opacity-40" style={{background:'var(--lv-grad-pink-hot)', boxShadow:'var(--lv-glow-pink)'}}>
              <Radio className="h-4 w-4" /> GO LIVE
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Publishing / setup / error
  return (
    <div className="live-v1 fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden px-6 text-center" style={{background:'var(--lv-ink)'}}>
      <div className="pointer-events-none absolute inset-0" style={{background:'radial-gradient(ellipse at center, rgba(242,56,104,0.14), transparent 65%)'}} />
      <div className="pointer-events-none absolute inset-0" style={{background:'var(--lv-grad-vignette)'}} />
      {stage === 'error' ? (
        <>
          <div className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border" style={{borderColor:'rgba(255,77,94,0.35)', background:'rgba(255,77,94,0.12)', animation:'lv-welcome-in 0.4s cubic-bezier(0.34,1.56,0.64,1)'}}>
            <AlertTriangle className="h-7 w-7" style={{color:'#FF8FAB'}} />
          </div>
          <h1 className="relative text-lg font-extrabold text-white">Couldn't go LIVE</h1>
          <p className="relative mt-2 max-w-xs text-sm text-white/60">{error}</p>
          <button type="button" onClick={back} className="lv-chip lv-chip--ghost relative mt-6 !px-6 !py-2.5 !text-sm font-bold">
            Go back
          </button>
        </>
      ) : (
        <>
          <div className="relative mb-6 flex h-16 w-16 items-center justify-center rounded-full" style={{background:'rgba(242,56,104,0.15)', border:'1px solid rgba(242,56,104,0.3)', animation:'lv-badge-glow 2.4s ease-in-out infinite'}}>
            <Radio className={`h-7 w-7 ${stage === 'publishing' ? 'live-badge-pulse' : ''}`} style={{color:'var(--lv-pink-soft)'}} />
          </div>
          <h1 className="relative text-lg font-extrabold text-white">{stage === 'publishing' ? 'Going LIVE…' : 'Setting up your camera…'}</h1>
          <p className="relative mt-1.5 text-sm font-medium text-white/70">
            {stage === 'publishing' ? 'Connecting publisher & verifying…' : STEPS[Math.min(step, STEPS.length - 1)]}
          </p>
          <div className="relative mt-6 flex gap-1.5">
            {STEPS.map((_, i) => (
              <span key={i} className={`h-1.5 w-8 rounded-full transition-all duration-500 ${stage === 'publishing' ? 'bg-[var(--lv-pink)]' : i <= step ? '' : 'bg-white/15'}`} style={stage !== 'publishing' && i <= step ? {background:'var(--lv-grad-pink-hot)', boxShadow:'0 0 8px rgba(242,56,104,0.6)'} : {}} />
            ))}
          </div>
          <div className="lv-spinner-ring relative mt-6 !h-5 !w-5 !border-2" />
        </>
      )}
    </div>
  )
}
