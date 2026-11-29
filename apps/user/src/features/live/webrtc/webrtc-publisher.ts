import {
  backoffDelay,
  safeClosePc,
  sleep,
  createAbortController,
  shouldRetryOnError,
  collectMediaStats,
  createMediaFlowDetector,
  createGraceTimer,
} from './connection-state'
import { withToken, extractIceCredentialsFromSdp, createIceRestartOffer, resolveResourceUrl } from './ice-configuration'
import type { WebRtcConnectionConfig, WebRtcPhase, PublisherCallbacks, TrackReplaceResult, RecoveryConfig, MediaHealthMetrics } from './webrtc-types'
import { DEFAULT_RECOVERY_CONFIG } from './webrtc-types'

interface PublisherState {
  phase: WebRtcPhase
  generation: number
  iceRestartAttempts: number
  reconnectAttempts: number
  stopped: boolean
  resourceUrl: string | null
  etag: string | null
  currentIceCredentials: { ufrag: string; pwd: string } | null
  recoveryAbortController: AbortController | null
  mediaFlowDetector: ReturnType<typeof createMediaFlowDetector> | null
  graceTimer: ReturnType<typeof createGraceTimer> | null
}

export class WebRtcPublisher {
  private pc: RTCPeerConnection | null = null
  private stream: MediaStream | null = null
  private state: PublisherState
  private config: RecoveryConfig

  constructor(
    private cfg: WebRtcConnectionConfig,
    private cb: PublisherCallbacks = {},
    recoveryConfig?: Partial<RecoveryConfig>
  ) {
    this.config = { ...DEFAULT_RECOVERY_CONFIG, ...recoveryConfig }
    this.state = this.createInitialState()
  }

  private createInitialState(): PublisherState {
    return {
      phase: 'idle',
      generation: 0,
      iceRestartAttempts: 0,
      reconnectAttempts: 0,
      stopped: false,
      resourceUrl: null,
      etag: null,
      currentIceCredentials: null,
      recoveryAbortController: null,
      mediaFlowDetector: null,
      graceTimer: null,
    }
  }

  attachStream(stream: MediaStream) {
    this.stream = stream
  }

  private setPhase(phase: WebRtcPhase, detail?: string) {
    if (this.state.stopped) return
    this.state.phase = phase
    this.cb.onPhase?.(phase, detail)
  }

  async start(maxAttempts = 5): Promise<boolean> {
    this.state.stopped = false
    this.state.reconnectAttempts = 0

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.state.stopped) return false

      try {
        const ok = await this.connectOnce()
        if (ok) return true
      } catch (e: any) {
        if (!shouldRetryOnError(e)) {
          this.cb.onError?.(e?.message || 'Publish connection failed')
          this.setPhase('failed', e?.message || 'Non-retryable error')
          return false
        }
        this.cb.onError?.(e?.message || 'Publish connection failed')
      }

      if (this.state.stopped) return false

      this.state.reconnectAttempts = attempt
      this.setPhase('reconnecting', `Retrying publish (${attempt}/${maxAttempts})`)
      await sleep(backoffDelay(attempt, this.config.backoffBaseMs, this.config.backoffCapMs), this.state.recoveryAbortController?.signal)
    }

    this.setPhase('failed', 'Publish failed after retries')
    return false
  }

  private async connectOnce(): Promise<boolean> {
    if (!this.cfg.whipUrl) throw new Error('Missing WHIP publish URL')
    if (!this.stream) throw new Error('No media stream to publish')

    this.cleanupPc()
    this.state.generation++

    this.setPhase('signaling', 'Creating WebRTC offer')

    const pc = new RTCPeerConnection({
      iceServers: this.cfg.iceServers || [],
      iceTransportPolicy: this.cfg.iceTransportPolicy,
    })
    this.pc = pc

    for (const track of this.stream.getTracks()) {
      pc.addTrack(track, this.stream)
    }

    this.setupPcEventHandlers(pc)

    const offer = await pc.createOffer({ offerToReceiveAudio: false, offerToReceiveVideo: false })
    await pc.setLocalDescription(offer)

    await this.waitForIceGatheringComplete(pc)

    const url = withToken(this.cfg.whipUrl, this.cfg.token) || this.cfg.whipUrl
    const headers: Record<string, string> = { 'Content-Type': 'application/sdp' }
    if (this.cfg.token) headers['Authorization'] = `Bearer ${this.cfg.token}`

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: pc.localDescription?.sdp || offer.sdp || '',
    })

    if (res.status === 401 || res.status === 403) throw new Error('Publish authorization rejected')
    if (!res.ok) throw new Error(`Publish signaling failed (${res.status})`)

    this.state.resourceUrl = resolveResourceUrl(res.headers.get('Location'), this.cfg.whipUrl)
    this.state.etag = res.headers.get('ETag') || res.headers.get('etag') || null

    const answerSdp = await res.text()
    if (!answerSdp) throw new Error('Empty SDP answer from server')

    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })

    const iceCreds = extractIceCredentialsFromSdp(pc.localDescription?.sdp || '')
    if (iceCreds) this.state.currentIceCredentials = iceCreds

    this.setPhase('connected', 'Signaling completed')
    this.startMediaFlowDetection(pc)

    return true
  }

  private setupPcEventHandlers(pc: RTCPeerConnection) {
    const currentGeneration = this.state.generation

    pc.oniceconnectionstatechange = () => {
      if (currentGeneration !== this.state.generation) return
      const s = pc.iceConnectionState
      if (s === 'checking') this.setPhase('ice_gathering', 'ICE checking')
      else if (s === 'connected' || s === 'completed') {
        this.setPhase('connected', 'ICE connected')
        this.cancelGraceTimer()
      } else if (s === 'disconnected') {
        this.setPhase('disconnected', 'ICE disconnected')
        this.startGraceTimer()
      } else if (s === 'failed') {
        this.setPhase('interrupted', 'ICE failed')
        this.cancelGraceTimer()
        this.triggerRecovery()
      }
    }

    pc.onconnectionstatechange = () => {
      if (currentGeneration !== this.state.generation) return
      const s = pc.connectionState
      if (s === 'connected') {
        this.setPhase('media_flowing', 'Peer connection connected')
      }
      if (s === 'failed' || s === 'disconnected' || s === 'closed') {
        this.setPhase('interrupted', `Connection ${s}`)
        this.cancelGraceTimer()
        this.triggerRecovery()
      }
    }

    pc.onicecandidateerror = (e) => {
      if (currentGeneration !== this.state.generation) return
      console.warn('[WebRtcPublisher] ICE candidate error:', e.errorText)
    }
  }

  private startGraceTimer() {
    if (this.state.graceTimer) return
    let cancelled = false
    this.state.graceTimer = createGraceTimer(
      this.config.iceDisconnectGraceMs,
      () => {
        if (cancelled) return
        this.triggerRecovery()
      },
      this.state.recoveryAbortController?.signal
    )
    const originalCancel = this.state.graceTimer.cancel
    this.state.graceTimer.cancel = () => {
      cancelled = true
      originalCancel()
    }
  }

  private cancelGraceTimer() {
    if (this.state.graceTimer) {
      this.state.graceTimer.cancel()
      this.state.graceTimer = null
    }
  }

  private triggerRecovery() {
    if (this.state.stopped) return
    if (!this.state.recoveryAbortController) {
      this.state.recoveryAbortController = createAbortController()
    }
    if (this.state.iceRestartAttempts < this.config.maxIceRestartAttempts) {
      this.attemptIceRestart()
    } else {
      this.attemptFullReconnect()
    }
  }

  private async attemptIceRestart() {
    if (!this.pc || this.state.stopped) return
    if (this.state.iceRestartAttempts >= this.config.maxIceRestartAttempts) return

    const currentGen = this.state.generation
    this.state.iceRestartAttempts++
    this.setPhase('reconnecting', `ICE restart attempt ${this.state.iceRestartAttempts}/${this.config.maxIceRestartAttempts}`)

    try {
      const offer = await createIceRestartOffer(this.pc)
      await this.pc.setLocalDescription(offer)

      await this.waitForIceGatheringComplete(this.pc)

      const iceCreds = extractIceCredentialsFromSdp(this.pc.localDescription?.sdp || '')
      if (iceCreds) this.state.currentIceCredentials = iceCreds

      if (!this.state.resourceUrl) {
        throw new Error('No WHIP resource URL for ICE restart')
      }

      const patchHeaders: Record<string, string> = {
        'Content-Type': 'application/trickle-ice-sdpfrag',
      }
      if (this.state.etag) patchHeaders['If-Match'] = this.state.etag
      if (this.cfg.token) patchHeaders['Authorization'] = `Bearer ${this.cfg.token}`

      const patchRes = await fetch(this.state.resourceUrl, {
        method: 'PATCH',
        headers: patchHeaders,
        body: this.pc.localDescription?.sdp || offer.sdp || '',
        signal: this.state.recoveryAbortController?.signal,
      })

      if (patchRes.status === 412 || patchRes.status === 422 || patchRes.status === 428) {
        throw new Error(`ICE restart rejected by server (${patchRes.status})`)
      }
      if (patchRes.status === 401 || patchRes.status === 403) {
        throw new Error('Authorization rejected during ICE restart')
      }
      if (!patchRes.ok) {
        throw new Error(`ICE restart failed (${patchRes.status})`)
      }

      const newEtag = patchRes.headers.get('ETag') || patchRes.headers.get('etag')
      if (newEtag) this.state.etag = newEtag

      const answerSdp = await patchRes.text()
      if (!answerSdp) throw new Error('Empty SDP answer from ICE restart')

      await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })

      this.cancelGraceTimer()
      this.setPhase('connected', 'ICE restart completed')

    } catch (e: any) {
      if (this.state.stopped) return
      if (currentGen !== this.state.generation) return

      this.setPhase('interrupted', `ICE restart failed: ${e?.message || e}`)
      this.attemptFullReconnect()
    }
  }

  private async attemptFullReconnect() {
    if (this.state.stopped) return

    this.setPhase('reconnecting', 'Starting full reconnect')
    await this.cleanupWhipResource()

    this.state.iceRestartAttempts = 0
    await this.connectOnce()
  }

  private async cleanupWhipResource() {
    if (this.state.resourceUrl) {
      try {
        await fetch(this.state.resourceUrl, { method: 'DELETE' })
      } catch {}
      this.state.resourceUrl = null
      this.state.etag = null
    }
  }

  private waitForIceGatheringComplete(pc: RTCPeerConnection): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve()
    return new Promise((resolve) => {
      const timeout = setTimeout(resolve, 5000)
      const check = () => {
        if (pc.iceGatheringState === 'complete') {
          clearTimeout(timeout)
          pc.removeEventListener('icegatheringstatechange', check)
          resolve()
        }
      }
      pc.addEventListener('icegatheringstatechange', check)
      setTimeout(() => {
        pc.removeEventListener('icegatheringstatechange', check)
        resolve()
      }, 5000)
    })
  }

  private startMediaFlowDetection(pc: RTCPeerConnection) {
    if (this.state.mediaFlowDetector) {
      this.state.mediaFlowDetector.stop()
    }
    this.state.mediaFlowDetector = createMediaFlowDetector(
      pc,
      (metrics) => {
        this.cb.onMediaFlowing?.(metrics)
        this.cb.onStats?.(metrics)
      },
      (metrics) => {
        this.cb.onMediaStalled?.(metrics)
        this.cb.onStats?.(metrics)
      },
      {
        statsPollIntervalMs: this.config.statsPollIntervalMs,
        stableMediaThresholdMs: this.config.stableMediaThresholdMs,
      }
    )
    this.state.mediaFlowDetector.start()
  }

  getPeerConnection() { return this.pc }

  async replaceTrack(track: MediaStreamTrack, kind: 'audio' | 'video'): Promise<TrackReplaceResult> {
    if (!this.pc || this.pc.connectionState === 'closed') {
      return { success: false, error: 'PeerConnection is closed', requiresReconnect: true }
    }

    const senders = this.pc.getSenders().filter(s => s.track?.kind === kind)
    if (senders.length === 0) {
      return { success: false, error: `No sender found for ${kind} track`, requiresReconnect: true }
    }

    const sender = senders[0]

    try {
      await sender.replaceTrack(track)
      return { success: true }
    } catch (e: any) {
      if (e.name === 'InvalidModificationError' || e.name === 'InvalidStateError') {
        return { success: false, error: `Track replacement failed: ${e.message}`, requiresReconnect: true }
      }
      return { success: false, error: `Track replacement failed: ${e.message}` }
    }
  }

  async stop() {
    this.state.stopped = true

    if (this.state.recoveryAbortController) {
      this.state.recoveryAbortController.abort()
    }

    this.cancelGraceTimer()

    if (this.state.mediaFlowDetector) {
      this.state.mediaFlowDetector.stop()
      this.state.mediaFlowDetector = null
    }

    await this.cleanupWhipResource()
    this.cleanupPc()

    this.setPhase('stopped', 'Publishing stopped')
  }

  private cleanupPc() {
    safeClosePc(this.pc)
    this.pc = null
  }

  getState() {
    return {
      phase: this.state.phase,
      generation: this.state.generation,
      iceRestartAttempts: this.state.iceRestartAttempts,
      reconnectAttempts: this.state.reconnectAttempts,
      resourceUrl: this.state.resourceUrl,
    }
  }

  async getStats(): Promise<MediaHealthMetrics | null> {
    if (!this.pc) return null
    return collectMediaStats(this.pc)
  }
}