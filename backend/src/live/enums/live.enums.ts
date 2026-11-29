export enum LiveSessionStatus {
  CREATED = 'CREATED',
  PREPARING = 'PREPARING',
  PUBLISHING = 'PUBLISHING',
  LIVE = 'LIVE',
  INTERRUPTED = 'INTERRUPTED',
  ENDING = 'ENDING',
  ENDED = 'ENDED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum LiveStreamNodeStatus {
  PROVISIONING = 'PROVISIONING',
  STARTING = 'STARTING',
  HEALTHY = 'HEALTHY',
  DEGRADED = 'DEGRADED',
  DRAINING = 'DRAINING',
  OFFLINE = 'OFFLINE',
  FAILED = 'FAILED',
}

export enum LiveAssignmentRole {
  INGEST_ORIGIN = 'ingest_origin',
  PLAYBACK_WEBRTC = 'playback_webrtc',
  PLAYBACK_HLS = 'playback_hls',
}

export enum LiveAssignmentStatus {
  ACTIVE = 'active',
  STANDBY = 'standby',
  DRAINING = 'draining',
  RELEASED = 'released',
  FAILED = 'failed',
}

export enum LiveEndpointType {
  PUBLISH_WEBRTC = 'publish_webrtc',
  PLAY_WEBRTC = 'play_webrtc',
  PLAY_HLS = 'play_hls',
}

export enum LiveViewerState {
  ACTIVE = 'active',
  LEFT = 'left',
  KICKED = 'kicked',
  BANNED = 'banned',
  EXPIRED = 'expired',
}

export const LIVE_ACTIVE_STATUSES: LiveSessionStatus[] = [
  LiveSessionStatus.CREATED,
  LiveSessionStatus.PREPARING,
  LiveSessionStatus.PUBLISHING,
  LiveSessionStatus.LIVE,
  LiveSessionStatus.INTERRUPTED,
  LiveSessionStatus.ENDING,
]

// Public viewers may join only sessions that are actually LIVE.
export const LIVE_JOINABLE_STATUSES: LiveSessionStatus[] = [
  LiveSessionStatus.LIVE,
]

export function canTransition(from: LiveSessionStatus | string, to: LiveSessionStatus | string): boolean {
  const f = String(from).toUpperCase()
  const t = String(to).toUpperCase()
  if (f === t) return true
  const allowed: Record<string, Set<string>> = {
    [LiveSessionStatus.CREATED]: new Set([LiveSessionStatus.PREPARING, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED]),
    [LiveSessionStatus.PREPARING]: new Set([LiveSessionStatus.PUBLISHING, LiveSessionStatus.LIVE, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED, LiveSessionStatus.ENDING]),
    [LiveSessionStatus.PUBLISHING]: new Set([LiveSessionStatus.LIVE, LiveSessionStatus.INTERRUPTED, LiveSessionStatus.ENDING, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED]),
    [LiveSessionStatus.LIVE]: new Set([LiveSessionStatus.ENDING, LiveSessionStatus.INTERRUPTED, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED]),
    [LiveSessionStatus.INTERRUPTED]: new Set([LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING, LiveSessionStatus.LIVE, LiveSessionStatus.ENDING, LiveSessionStatus.FAILED, LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED]),
    [LiveSessionStatus.ENDING]: new Set([LiveSessionStatus.ENDED, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED]),
    [LiveSessionStatus.ENDED]: new Set(),
    [LiveSessionStatus.FAILED]: new Set(),
    [LiveSessionStatus.CANCELLED]: new Set(),
  }
  return !!allowed[f]?.has(t)
}

export function assertTransition(from: LiveSessionStatus | string, to: LiveSessionStatus | string): void {
  if (!canTransition(from, to)) {
    throw new Error(`Invalid live session transition: ${from} -> ${to}`)
  }
}

export enum LiveParticipantRole {
  HOST = 'host',
  GUEST = 'guest',
  CO_HOST = 'co-host',
  MODERATOR = 'moderator',
}

export const LIVE_PARTICIPANT_ROLES: LiveParticipantRole[] = [
  LiveParticipantRole.HOST,
  LiveParticipantRole.GUEST,
  LiveParticipantRole.CO_HOST,
  LiveParticipantRole.MODERATOR,
]

export enum LiveParticipantState {
  ACTIVE = 'active',
  LEFT = 'left',
  KICKED = 'kicked',
  BANNED = 'banned',
  EXPIRED = 'expired',
}

export const LIVE_PARTICIPANT_STATES: LiveParticipantState[] = [
  LiveParticipantState.ACTIVE,
  LiveParticipantState.LEFT,
  LiveParticipantState.KICKED,
  LiveParticipantState.BANNED,
  LiveParticipantState.EXPIRED,
]
