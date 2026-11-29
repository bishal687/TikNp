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
import type { WebRtcConnectionConfig, WebRtcPhase, PlayerCallbacks, RecoveryConfig, MediaHealthMetrics } from './webrtc-types'
import { DEFAULT_RECOVERY_CONFIG } from './webrtc-types'

interface PlayerState {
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
  sessionEnded: boolean
}

export class WebRtcPlayer {
  private pc: RTCPeerConnection | null = null
  private state: PlayerState
  private config: RecoveryConfig

  constructor(
    private cfg: WebRtcConnectionConfig,
    private cb: PlayerCallbacks = {},
    recoveryConfig?: Partial<RecoveryConfig>
  ) {
    this.config = { ...DEFAULT_RECOVERY_CONFIG, ...recoveryConfig }
    this.state = this.createInitialState()
  }

  private createInitialState(): PlayerState {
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
      sessionEnded: false,
    }
  }

  markSessionEnded() {
    this.state.sessionEnded = true
    this.stop()
  }

  async play(maxAttempts = 5): Promise<boolean> {
    this.state.stopped = false
    this.state.sessionEnded = false
    this.state.reconnectAttempts = 0

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (this.state.stopped) return false
      if (this.state.sessionEnded) return false

      try {
        const ok = await this.connectOnce()
        if (ok) return true
      } catch (e: any) {
        if (!shouldRetryOnError(e)) {
          this.cb.onError?.(e?.message || 'Playback connection failed')
          this.setPhase('failed', e?.message || 'Non-retryable error')
          return false
        }
        this.cb.onError?.(e?.message || 'Playback connection failed')
      }

      if (this.state.stopped) return false
      if (this.state.sessionEnded) return false

      this.state.reconnectAttempts = attempt
      this.setPhase('reconnecting', `Retrying playback (${attempt}/${maxAttempts})`)
      await sleep(backoffDelay(attempt, this.config.backoffBaseMs, this.config.backoffCapMs), this.state.recoveryAbortController?.signal)
    }

    this.setPhase('failed', 'Playback failed after retries')
    return false
  }

  private async connectOnce(): Promise<boolean> {
    if (!this.cfg.whepUrl) throw new Error('Missing WHEP playback URL')

    this.cleanupPc()
    this.state.generation++

    this.setPhase('signaling', 'Creating WebRTC playback offer')

    const pc = new RTCPeerConnection({
      iceServers: this.cfg.iceServers || [],
      iceTransportPolicy: this.cfg.iceTransportPolicy,
    })
    this.pc = pc

    pc.addTransceiver('video', { direction: 'recvonly' })
    pc.addTransceiver('audio', { direction: 'recvonly' })

    const inbound = new MediaStream()
    pc.ontrack = (ev) => {
      try {
        inbound.addTrack(ev.track)
      } catch {}
      this.cb.onTrack?.(inbound)
      this.setPhase('media_flowing', 'Receiving media')
    }

    this.setupPcEventHandlers(pc)

    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)

    await this.waitForIceGatheringComplete(pc)

    const url = withToken(this.cfg.whepUrl, this.cfg.token) || this.cfg.whepUrl
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/sdp' },
      body: pc.localDescription?.sdp || offer.sdp || '',
    })

    if (res.status === 401 || res.status === 403) throw new Error('Playback authorization rejected')
    if (!res.ok) throw new Error(`Playback signaling failed (${res.status})`)

    this.state.resourceUrl = resolveResourceUrl(res.headers.get('Location'), this.cfg.whepUrl)
    this.state.etag = res.headers.get('ETag') || res.headers.get('etag') || null

    const answerSdp = await res.text()
    if (!answerSdp) throw new Error('Empty SDP answer from server')

    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })

    const iceCreds = extractIceCredentialsFromSdp(pc.localDescription?.sdp || '')
    if (iceCreds) this.state.currentIceCredentials = iceCreds

    this.setPhase('connected', 'Playback signaling completed')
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
        this.setPhase('connected', 'Peer connection connected')
      }
      if (s === 'failed' || s === 'disconnected' || s === 'closed') {
        this.setPhase('interrupted', `Connection ${s}`)
        this.cancelGraceTimer()
        this.triggerRecovery()
      }
    }

    pc.onicecandidateerror = (e) => {
      if (currentGeneration !== this.state.generation) return
      console.warn('[WebRtcPlayer] ICE candidate error:', e.errorText)
    }
  }

  private startGraceTimer() {
    if (this.state.graceTimer) return
    this.state.graceTimer = createGraceTimer(
      this.config.iceDisconnectGraceMs,
      () => {
        this.triggerRecovery()
      },
      this.state.recoveryAbortController?.signal
    )
  }

  private cancelGraceTimer() {
    if (this.state.graceTimer) {
      this.state.graceTimer.cancel()
      this.state.graceTimer = null
    }
  }

  private triggerRecovery() {
    if (this.state.stopped) return
    if (this.state.sessionEnded) return
    if (!this.state.recoveryAbortController) {
      this.state.recoveryAbortController = createAbortController()
    }

    const supportsWhepRestart = this.checkWhepRestartSupport()

    if (supportsWhepRestart && this.state.iceRestartAttempts < this.config.maxIceRestartAttempts) {
      this.attemptIceRestart()
    } else {
      this.attemptFullReconnect()
    }
  }

  private checkWhepRestartSupport(): boolean {
    return false
  }

  private async attemptIceRestart() {
    if (!this.pc || this.state.stopped) return
    if (this.state.iceRestartAttempts >= this.config.maxIceRestartAttempts) return

    const currentGen = this.state.generation
    this.state.iceRestartAttempts++
    this.setPhase('reconnecting', `WHEP ICE restart attempt ${this.state.iceRestartAttempts}/${this.config.maxIceRestartAttempts}`)

    try {
      const offer = await createIceRestartOffer(this.pc)
      await this.pc.setLocalDescription(offer)

      await this.waitForIceGatheringComplete(this.pc)

      const iceCreds = extractIceCredentialsFromSdp(this.pc.localDescription?.sdp || '')
      if (iceCreds) this.state.currentIceCredentials = iceCreds

      if (!this.state.resourceUrl) {
        throw new Error('No WHEP resource URL for ICE restart')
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
        throw new Error(`WHEP ICE restart rejected by server (${patchRes.status})`)
      }
      if (patchRes.status === 401 || patchRes.status === 403) {
        throw new Error('Authorization rejected during WHEP ICE restart')
      }
      if (!patchRes.ok) {
        throw new Error(`WHEP ICE restart failed (${patchRes.status})`)
      }

      const newEtag = patchRes.headers.get('ETag') || patchRes.headers.get('etag')
      if (newEtag) this.state.etag = newEtag

      const answerSdp = await patchRes.text()
      if (!answerSdp) throw new Error('Empty SDP answer from WHEP ICE restart')

      await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })

      this.cancelGraceTimer()
      this.setPhase('connected', 'WHEP ICE restart completed')

    } catch (e: any) {
      if (this.state.stopped) return
      if (currentGen !== this.state.generation) return

      this.setPhase('interrupted', `WHEP ICE restart failed: ${e?.message || e}`)
      this.attemptFullReconnect()
    }
  }

  private async attemptFullReconnect() {
    if (this.state.stopped) return
    if (this.state.sessionEnded) return

    this.setPhase('reconnecting', 'Starting full playback reconnect')
    await this.cleanupWhepResource()

    this.state.iceRestartAttempts = 0
    await this.connectOnce()
  }

  private async cleanupWhepResource() {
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

    await this.cleanupWhepResource()
    this.cleanupPc()

    this.setPhase('stopped', 'Playback stopped')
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

  private setPhase(phase: WebRtcPhase, detail?: string) {
    if (this.state.stopped) return
    this.state.phase = phase
    this.cb.onPhase?.(phase, detail)
  }
}