export type LiveSessionStatus =
  | 'CREATED'
  | 'PREPARING'
  | 'PUBLISHING'
  | 'LIVE'
  | 'INTERRUPTED'
  | 'ENDING'
  | 'ENDED'
  | 'FAILED'
  | 'CANCELLED'

export interface LiveCreatorSummary {
  id: string
  username?: string | null
  displayName?: string | null
  avatarUrl?: string | null
  isVerified?: boolean
}

export interface LiveSession {
  id: string
  creatorId?: string
  title: string
  description?: string | null
  status: LiveSessionStatus | string
  visibility?: string
  streamPath?: string | null
  startedAt?: string | null
  endedAt?: string | null
  scheduledAt?: string | null
  peakViewers?: number
  totalHearts?: number
  totalComments?: number
  totalGifts?: number
  failureReason?: string | null
  createdAt?: string
  updatedAt?: string
  viewerCount?: number
  category?: string | null
  thumbnailUrl?: string | null
  creator?: LiveCreatorSummary | null
  cleanupWarning?: string
}

export interface LiveSessionListResponse {
  items: LiveSession[]
  pagination: { limit: number; offset: number; nextOffset: number | null; hasMore: boolean }
}

export interface IceServerConfig { urls: string | string[]; username?: string; credential?: string }

export interface LivePlaybackOption {
  type: string
  url?: string | null
  protocol?: string
  expiresAt?: string | null
  transport?: Record<string, any>
  iceServers?: IceServerConfig[]
}

export interface LivePlaybackResponse {
  sessionId: string
  status?: string
  recommended?: 'webrtc' | 'hls' | string
  options: LivePlaybackOption[]
  iceServers?: IceServerConfig[]
}

export interface LivePublishDescriptor {
  protocol?: string
  streamPath?: string | null
  token?: string | null
  tokenReturned?: boolean
  reused?: boolean
  expiresAt?: string | null
  signalingBaseUrl?: string | null
  publishBaseUrl?: string | null
  hlsBaseUrl?: string | null
  whipUrl?: string | null
  whepUrl?: string | null
  hlsUrl?: string | null
  iceServers?: IceServerConfig[]
  transport?: Record<string, any>
  verifiedIngestRequired?: boolean
  assignedNodeId?: string | null
  note?: string
}

export interface LiveStartResponse {
  session: LiveSession
  publish: LivePublishDescriptor
  verified?: boolean
  verification?: Record<string, any>
}

export interface LiveJoinResponse {
  session: LiveSession
  viewerSessionId?: string | null
  playback: LivePlaybackResponse
  viewerCount?: number
}

export interface LiveViewerCount {
  sessionId: string
  count: number
  updatedAt?: string
}

export interface LiveUserSummary {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
  isVerified: boolean
}

export interface LiveChatMessage {
  id: string
  sessionId: string
  userId: string
  userPublicId?: string | null
  author?: LiveUserSummary | null
  content: string
  type?: string
  status?: string
  pinnedAt?: string | null
  pinnedBy?: string | null
  createdAt: string
}

export interface LiveChatSettings {
  slowModeSeconds: number
  keywordFilters: string[]
  pinnedMessage?: LiveChatMessage | null
}

export interface LiveHeartState {
  sessionId: string
  reaction: 'heart'
  reacted: boolean
  totalHearts: number
}

export interface LiveReportResult {
  id: string
  sessionId: string
  category: string
  status: string
  createdAt: string
}

export interface LiveViewerRestriction {
  id: string
  sessionId: string
  userId: string
  type: 'muted' | 'banned'
  expiresAt: string | null
  active: boolean
}

export interface LiveConnectionStatus {
  session: LiveSession
  publisher?: {
    state?: string
    verified?: boolean
    verification?: Record<string, any>
  }
  viewerSession?: {
    viewerSessionId?: string
    state?: string
    lastSeenAt?: string | null
  } | null
  viewerCount?: number
  serverTime?: string
}

export type LiveParticipantRole = 'host' | 'guest' | 'co-host' | 'moderator'

export interface LiveParticipant {
  id: string
  publicId: string
  userId: string
  userPublicId?: string | null
  user?: LiveUserSummary | null
  role: LiveParticipantRole
  mediaState: { video: boolean; audio: boolean } | null
  state: string
  joinedAt?: string | null
  leftAt?: string | null
  isHost: boolean
  newlyCreated?: boolean
  previousMediaState?: { video: boolean; audio: boolean } | null
  previousRole?: LiveParticipantRole | null
}

export interface LiveParticipantSnapshotEntry {
  publicId: string
  userId: string
  userPublicId?: string | null
  user?: LiveUserSummary | null
  role: LiveParticipantRole
  mediaState: { video: boolean; audio: boolean } | null
  state: string
  joinedAt: string | null
  isHost: boolean
}

export interface LiveParticipantSnapshot {
  sessionId: string
  participants: LiveParticipantSnapshotEntry[]
  activeParticipantCount: number
  maxVideoParticipants: number
  serverTime: string
}

export interface LiveParticipantList {
  participants: LiveParticipant[]
  count: number
  capacity: number
}

export interface LiveMediaTokenResponse {
  participantId: string
  token: string
  expiresAt?: string | null
  streamPath?: string | null
  whipUrl?: string | null
}

export type LiveLayout = '2' | '4' | '6' | '9' | '16'
