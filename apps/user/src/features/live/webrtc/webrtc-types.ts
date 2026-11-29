export type WebRtcPhase =
  | 'idle'
  | 'requesting_devices'
  | 'preview_ready'
  | 'authorizing'
  | 'signaling'
  | 'ice_gathering'
  | 'connecting'
  | 'connected'
  | 'media_flowing'
  | 'verifying'
  | 'live'
  | 'reconnecting'
  | 'interrupted'
  | 'disconnected'
  | 'failed'
  | 'stopping'
  | 'stopped'
  | 'ended';

export interface IceServerConfig { urls: string | string[]; username?: string; credential?: string }

export interface WebRtcConnectionConfig {
  whipUrl?: string | null
  whepUrl?: string | null
  streamPath?: string | null
  token?: string | null
  iceServers: IceServerConfig[]
  iceTransportPolicy?: 'all' | 'relay'
}

export interface ConnectionSnapshot {
  phase: WebRtcPhase
  detail?: string
  iceConnectionState?: RTCIceConnectionState
  connectionState?: RTCPeerConnectionState
  signalingState?: RTCSignalingState
}

export interface MediaHealthMetrics {
  timestamp: number
  rttMs?: number
  availableOutgoingBitrateKbps?: number
  outbound: {
    audio: { packets: number; bytes: number; packetsLost?: number; jitterMs?: number }
    video: { packets: number; bytes: number; packetsLost?: number; jitterMs?: number; framesEncoded?: number; frameWidth?: number; frameHeight?: number; framesPerSecond?: number }
  }
  inbound: {
    audio: { packets: number; bytes: number; packetsLost?: number; jitterMs?: number }
    video: { packets: number; bytes: number; packetsLost?: number; jitterMs?: number; framesReceived?: number; framesDecoded?: number; frameWidth?: number; frameHeight?: number; framesPerSecond?: number }
  }
  connectionState: RTCPeerConnectionState
  iceConnectionState: RTCIceConnectionState
  mediaFlowing: boolean
}

export interface RecoveryConfig {
  iceDisconnectGraceMs: number
  maxIceRestartAttempts: number
  maxReconnectAttempts: number
  backoffBaseMs: number
  backoffCapMs: number
  recoveryTimeoutMs: number
  statsPollIntervalMs: number
  stableMediaThresholdMs: number
}

export const DEFAULT_RECOVERY_CONFIG: RecoveryConfig = {
  iceDisconnectGraceMs: 4000,
  maxIceRestartAttempts: 3,
  maxReconnectAttempts: 5,
  backoffBaseMs: 1000,
  backoffCapMs: 15000,
  recoveryTimeoutMs: 30000,
  statsPollIntervalMs: 3000,
  stableMediaThresholdMs: 10000,
}

export interface TrackReplaceResult {
  success: boolean
  error?: string
  requiresReconnect?: boolean
}

export interface PublisherCallbacks {
  onPhase?: (phase: WebRtcPhase, detail?: string) => void
  onError?: (error: string) => void
  onStats?: (metrics: MediaHealthMetrics) => void
  onMediaFlowing?: (metrics: MediaHealthMetrics) => void
  onMediaStalled?: (metrics: MediaHealthMetrics) => void
}

export interface PlayerCallbacks {
  onPhase?: (phase: WebRtcPhase, detail?: string) => void
  onTrack?: (stream: MediaStream) => void
  onError?: (error: string) => void
  onStats?: (metrics: MediaHealthMetrics) => void
  onMediaFlowing?: (metrics: MediaHealthMetrics) => void
  onMediaStalled?: (metrics: MediaHealthMetrics) => void
}

export interface WhipResource {
  url: string
  etag?: string
  iceCredentials?: { ufrag: string; pwd: string }
}