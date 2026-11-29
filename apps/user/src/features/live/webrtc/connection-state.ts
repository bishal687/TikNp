import type { RecoveryConfig, MediaHealthMetrics } from './webrtc-types'

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(resolve, ms)
    if (signal) {
      signal.addEventListener('abort', () => {
        clearTimeout(timeout)
        reject(new Error('Aborted'))
      }, { once: true })
    }
  })
}

export function backoffDelay(attempt: number, base = 1000, cap = 15000): number {
  const exp = Math.min(cap, base * Math.pow(2, Math.max(0, attempt - 1)))
  const jitter = exp * (0.2 * Math.random())
  return Math.floor(exp + jitter)
}

export type CleanupFn = () => void

export function safeClosePc(pc?: RTCPeerConnection | null): CleanupFn[] {
  const cleanups: CleanupFn[] = []
  if (!pc) return cleanups
  try {
    pc.onicecandidate = null
    pc.ontrack = null
    pc.onconnectionstatechange = null
    pc.oniceconnectionstatechange = null
    pc.onsignalingstatechange = null
    pc.onicecandidateerror = null
    pc.onnegotiationneeded = null
    cleanups.push(() => {
      try { pc.close() } catch {}
    })
  } catch {}
  return cleanups
}

export function createAbortController(): AbortController {
  return new AbortController()
}

export function isTerminalPhase(phase: string): boolean {
  return ['failed', 'stopped', 'ended'].includes(phase)
}

export function isRecoveryPhase(phase: string): boolean {
  return ['reconnecting', 'interrupted', 'disconnected'].includes(phase)
}

export function classifyConnectionHealth(pc: RTCPeerConnection | null): MediaHealthMetrics | null {
  if (!pc) return null

  const connectionState = pc.connectionState
  const iceConnectionState = pc.iceConnectionState

  let mediaFlowing = false

  if (connectionState === 'connected' && (iceConnectionState === 'connected' || iceConnectionState === 'completed')) {
    mediaFlowing = true
  }

  return {
    timestamp: Date.now(),
    outbound: {
      audio: { packets: 0, bytes: 0 },
      video: { packets: 0, bytes: 0 },
    },
    inbound: {
      audio: { packets: 0, bytes: 0 },
      video: { packets: 0, bytes: 0 },
    },
    connectionState,
    iceConnectionState,
    mediaFlowing,
  }
}

export function createGraceTimer(
  graceMs: number,
  onExpired: () => void,
  signal?: AbortSignal
): { cancel: () => void; promise: Promise<void> } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  let cancelled = false
  let resolvePromise: (() => void) | null = null

  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve
    timeoutId = setTimeout(() => {
      if (!cancelled) {
        onExpired()
      }
      resolve()
    }, graceMs)
  })

  if (signal) {
    signal.addEventListener('abort', () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
      if (resolvePromise) resolvePromise()
    }, { once: true })
  }

  return {
    cancel: () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
      if (resolvePromise) resolvePromise()
    },
    promise,
  }
}

export function createRecoveryLock(): { tryLock: () => boolean; unlock: () => void } {
  let locked = false
  return {
    tryLock: () => {
      if (locked) return false
      locked = true
      return true
    },
    unlock: () => {
      locked = false
    },
  }
}

export function shouldRetryOnError(error: unknown): boolean {
  if (!error) return false
  const message = typeof error === 'object' && error !== null && 'message' in error
    ? String((error as { message: unknown }).message)
    : String(error)
  const lower = message.toLowerCase()
  if (lower.includes('unauthorized') || lower.includes('401') || lower.includes('403')) return false
  if (lower.includes('forbidden') || lower.includes('revoked') || lower.includes('expired')) return false
  if (lower.includes('session ended') || lower.includes('cancelled')) return false
  return true
}

export function resetRetryCounters(): { attempt: number; iceRestartAttempts: number } {
  return { attempt: 0, iceRestartAttempts: 0 }
}

export async function collectMediaStats(pc: RTCPeerConnection): Promise<MediaHealthMetrics> {
  const report = await pc.getStats()

  let rttMs: number | undefined
  let availableOutgoingBitrateKbps: number | undefined

  const outbound = {
    audio: { packets: 0, bytes: 0, packetsLost: 0, jitterMs: 0 },
    video: { packets: 0, bytes: 0, packetsLost: 0, jitterMs: 0, framesEncoded: 0, frameWidth: 0, frameHeight: 0, framesPerSecond: 0 },
  }

  const inbound = {
    audio: { packets: 0, bytes: 0, packetsLost: 0, jitterMs: 0 },
    video: { packets: 0, bytes: 0, packetsLost: 0, jitterMs: 0, framesReceived: 0, framesDecoded: 0, frameWidth: 0, frameHeight: 0, framesPerSecond: 0 },
  }

  report.forEach((stat) => {
    if (stat.type === 'candidate-pair' && (stat.state === 'succeeded' || stat.nominated)) {
      if (typeof stat.currentRoundTripTime === 'number') {
        rttMs = Math.round(stat.currentRoundTripTime * 1000)
      }
      if (typeof stat.availableOutgoingBitrate === 'number') {
        availableOutgoingBitrateKbps = Math.round(stat.availableOutgoingBitrate / 1000)
      }
    }
    if (stat.type === 'transport' && typeof stat.roundTripTime === 'number' && rttMs == null) {
      rttMs = Math.round(stat.roundTripTime * 1000)
    }

    if (stat.type === 'outbound-rtp') {
      const kind = stat.kind === 'audio' ? 'audio' : 'video'
      outbound[kind].packets += stat.packetsSent || 0
      outbound[kind].bytes += stat.bytesSent || 0
      outbound[kind].packetsLost += stat.packetsLost || 0
      if (kind === 'video') {
        outbound.video.framesEncoded += stat.framesEncoded || 0
        outbound.video.frameWidth = stat.frameWidth || outbound.video.frameWidth
        outbound.video.frameHeight = stat.frameHeight || outbound.video.frameHeight
      }
    }

    if (stat.type === 'inbound-rtp') {
      const kind = stat.kind === 'audio' ? 'audio' : 'video'
      inbound[kind].packets += stat.packetsReceived || 0
      inbound[kind].bytes += stat.bytesReceived || 0
      inbound[kind].packetsLost += stat.packetsLost || 0
      if (typeof stat.jitter === 'number') {
        inbound[kind].jitterMs = Math.round(stat.jitter * 1000)
      }
      if (kind === 'video') {
        inbound.video.framesReceived += stat.framesReceived || 0
        inbound.video.framesDecoded += stat.framesDecoded || 0
        inbound.video.frameWidth = stat.frameWidth || inbound.video.frameWidth
        inbound.video.frameHeight = stat.frameHeight || inbound.video.frameHeight
      }
    }

    if (stat.type === 'remote-inbound-rtp' && typeof stat.roundTripTime === 'number' && rttMs == null) {
      rttMs = Math.round(stat.roundTripTime * 1000)
    }
  })

  const mediaFlowing = (outbound.audio.packets > 0 || outbound.video.packets > 0) &&
                       (inbound.audio.packets > 0 || inbound.video.packets > 0)

  return {
    timestamp: Date.now(),
    rttMs,
    availableOutgoingBitrateKbps,
    outbound,
    inbound,
    connectionState: pc.connectionState,
    iceConnectionState: pc.iceConnectionState,
    mediaFlowing,
  }
}

export function createMediaFlowDetector(
  pc: RTCPeerConnection,
  onMediaFlowing: (metrics: MediaHealthMetrics) => void,
  onMediaStalled: (metrics: MediaHealthMetrics) => void,
  config: Pick<RecoveryConfig, 'statsPollIntervalMs' | 'stableMediaThresholdMs'>
): { start: () => void; stop: () => void } {
  let intervalId: ReturnType<typeof setInterval> | null = null
  let lastMetrics: MediaHealthMetrics | null = null
  let stableSince = 0
  let wasFlowing = false

  const tick = async () => {
    if (!pc || pc.connectionState === 'closed') {
      stop()
      return
    }
    try {
      const metrics = await collectMediaStats(pc)
      const now = Date.now()

      if (metrics.mediaFlowing) {
        if (!wasFlowing) {
          wasFlowing = true
          stableSince = now
        }
        if (now - stableSince >= config.stableMediaThresholdMs) {
          onMediaFlowing(metrics)
        }
      } else {
        wasFlowing = false
        if (lastMetrics && lastMetrics.mediaFlowing) {
          onMediaStalled(metrics)
        }
      }
      lastMetrics = metrics
    } catch {}
  }

  return {
    start: () => {
      if (intervalId) return
      intervalId = setInterval(tick, config.statsPollIntervalMs)
      tick()
    },
    stop: () => {
      if (intervalId) {
        clearInterval(intervalId)
        intervalId = null
      }
    },
  }
}