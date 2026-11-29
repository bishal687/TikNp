import { api } from '../../../services/api'
import type {
  LiveChatMessage,
  LiveChatSettings,
  LiveConnectionStatus,
  LiveHeartState,
  LiveJoinResponse,
  LiveMediaTokenResponse,
  LiveParticipant,
  LiveParticipantList,
  LiveParticipantRole,
  LivePlaybackResponse,
  LiveReportResult,
  LiveSession,
  LiveSessionListResponse,
  LiveStartResponse,
  LiveViewerCount,
  LiveViewerRestriction,
} from '../types/live.types'

type ApiResponse<T> = { success?: boolean; message?: string; data: T }

function unwrap<T>(res: any): T {
  if (res && typeof res === 'object' && 'data' in res) return (res as ApiResponse<T>).data
  return res as T
}

export const liveApi = {
  async listSessions(params?: { status?: string; limit?: number; q?: string; category?: string; offset?: number; following?: boolean; scheduled?: boolean }): Promise<LiveSessionListResponse> {
    const q = new URLSearchParams()
    if (params?.status) q.set('status', params.status)
    if (params?.limit != null) q.set('limit', String(params.limit))
    if (params?.q) q.set('q', params.q)
    if (params?.category) q.set('category', params.category)
    if (params?.offset != null) q.set('offset', String(params.offset))
    if (params?.following != null) q.set('following', String(params.following))
    if (params?.scheduled != null) q.set('scheduled', String(params.scheduled))
    const res = await api.get<ApiResponse<LiveSessionListResponse> | LiveSession[]>(`/live/sessions${q.toString() ? `?${q}` : ''}`)
    const data = unwrap<LiveSessionListResponse | LiveSession[]>(res)
    if (Array.isArray(data)) return { items: data, pagination: { limit: params?.limit ?? 20, offset: params?.offset ?? 0, nextOffset: null, hasMore: false } }
    return data
  },
  async getSession(id: string): Promise<LiveSession> {
    const res = await api.get<ApiResponse<LiveSession> | LiveSession>(`/live/sessions/${encodeURIComponent(id)}`)
    return unwrap<LiveSession>(res)
  },
  async createSession(body: { title: string; description?: string; visibility?: 'public' | 'followers_only' | 'private'; category?: string; scheduledAt?: string | null }): Promise<LiveSession> {
    if (!body.title?.trim()) throw new Error('Title is required')
    const res = await api.post<ApiResponse<LiveSession> | LiveSession>('/live/sessions', body)
    return unwrap<LiveSession>(res)
  },
  async updateSession(id: string, body: { title?: string; description?: string; visibility?: 'public' | 'followers_only' | 'private'; category?: string; scheduledAt?: string | null }): Promise<LiveSession> {
    const res = await api.patch<ApiResponse<LiveSession> | LiveSession>(`/live/sessions/${encodeURIComponent(id)}`, body)
    return unwrap<LiveSession>(res)
  },
  async prepareSession(id: string, body?: { idempotencyKey?: string }): Promise<LiveStartResponse> {
    const res = await api.post<ApiResponse<LiveStartResponse> | LiveStartResponse>(`/live/sessions/${encodeURIComponent(id)}/prepare`, body ?? {})
    return unwrap<LiveStartResponse>(res)
  },
  async startSession(id: string, body?: { idempotencyKey?: string }): Promise<LiveStartResponse> {
    const res = await api.post<ApiResponse<LiveStartResponse> | LiveStartResponse>(`/live/sessions/${encodeURIComponent(id)}/start`, body ?? {})
    return unwrap<LiveStartResponse>(res)
  },
  async stopSession(id: string, body?: { reason?: string }): Promise<LiveSession & { cleanupWarning?: string }> {
    const res = await api.post<ApiResponse<LiveSession & { cleanupWarning?: string }> | (LiveSession & { cleanupWarning?: string })>(`/live/sessions/${encodeURIComponent(id)}/stop`, body ?? {})
    return unwrap<LiveSession & { cleanupWarning?: string }>(res)
  },
  async endSession(id: string, body?: { reason?: string }): Promise<LiveSession & { cleanupWarning?: string }> {
    const res = await api.post<ApiResponse<LiveSession & { cleanupWarning?: string }> | (LiveSession & { cleanupWarning?: string })>(`/live/sessions/${encodeURIComponent(id)}/end`, body ?? {})
    return unwrap<LiveSession & { cleanupWarning?: string }>(res)
  },
  async cancelSession(id: string, body?: { reason?: string }): Promise<LiveSession & { cleanupWarning?: string }> {
    const res = await api.post<ApiResponse<LiveSession & { cleanupWarning?: string }> | (LiveSession & { cleanupWarning?: string })>(`/live/sessions/${encodeURIComponent(id)}/cancel`, body ?? {})
    return unwrap<LiveSession & { cleanupWarning?: string }>(res)
  },
  async verifyPublisher(id: string): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/publisher/verify`, {})
    return unwrap(res)
  },
  async connectionStatus(id: string): Promise<LiveConnectionStatus> {
    const res = await api.get<ApiResponse<LiveConnectionStatus> | LiveConnectionStatus>(`/live/sessions/${encodeURIComponent(id)}/connection-status`)
    return unwrap<LiveConnectionStatus>(res)
  },
  async reportConnection(id: string, body: { role?: 'publisher' | 'viewer'; state?: string; detail?: string; viewerSessionId?: string }): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/report-connection`, body ?? {})
    return unwrap(res)
  },
  async playback(id: string, mode?: 'webrtc' | 'hls'): Promise<LivePlaybackResponse> {
    const q = mode ? `?mode=${mode}` : ''
    const res = await api.get<ApiResponse<LivePlaybackResponse> | LivePlaybackResponse>(`/live/sessions/${encodeURIComponent(id)}/playback${q}`)
    return unwrap<LivePlaybackResponse>(res)
  },
  async join(id: string, body?: { mode?: 'webrtc' | 'hls' }): Promise<LiveJoinResponse> {
    const res = await api.post<ApiResponse<LiveJoinResponse> | LiveJoinResponse>(`/live/sessions/${encodeURIComponent(id)}/join`, body ?? {})
    return unwrap<LiveJoinResponse>(res)
  },
  async leave(id: string, body?: { viewerSessionId?: string }): Promise<{ ok: boolean; viewerCount?: number }> {
    const res = await api.post<ApiResponse<{ ok: boolean; viewerCount?: number }> | { ok: boolean; viewerCount?: number }>(`/live/sessions/${encodeURIComponent(id)}/leave`, body ?? {})
    return unwrap(res)
  },
  async heartbeat(id: string, body?: { viewerSessionId?: string }): Promise<{ ok: boolean; viewerCount?: number; updatedAt?: string }> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/heartbeat`, body ?? {})
    return unwrap(res)
  },
  async viewerCount(id: string): Promise<LiveViewerCount> {
    const res = await api.get<ApiResponse<LiveViewerCount> | LiveViewerCount>(`/live/sessions/${encodeURIComponent(id)}/viewers/count`)
    return unwrap<LiveViewerCount>(res)
  },
  async listViewers(id: string): Promise<{ sessionId: string; viewers: Array<{ userId: string | null; username: string | null; displayName: string | null; avatarUrl: string | null; joinedAt: string | null }> }> {
    const res = await api.get<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/viewers`)
    return unwrap<any>(res)
  },
  async listChat(id: string, limit = 30): Promise<LiveChatMessage[]> {
    try {
      const res = await api.get<ApiResponse<LiveChatMessage[]> | LiveChatMessage[]>(`/live/sessions/${encodeURIComponent(id)}/chat/messages?limit=${limit}`)
      const data = unwrap<LiveChatMessage[]>(res)
      return Array.isArray(data) ? data : []
    } catch {
      return []
    }
  },
  async sendChat(id: string, content: string): Promise<LiveChatMessage> {
    const res = await api.post<ApiResponse<LiveChatMessage> | LiveChatMessage>(`/live/sessions/${encodeURIComponent(id)}/chat/messages`, { content })
    return unwrap<LiveChatMessage>(res)
  },
  async getChatSettings(id: string): Promise<LiveChatSettings> {
    const res = await api.get<ApiResponse<LiveChatSettings> | LiveChatSettings>(`/live/sessions/${encodeURIComponent(id)}/chat/settings`)
    return unwrap<LiveChatSettings>(res)
  },
  async updateChatSettings(id: string, body: { slowModeSeconds?: number; keywordFilters?: string[] }): Promise<Omit<LiveChatSettings, 'pinnedMessage'>> {
    const res = await api.patch<ApiResponse<Omit<LiveChatSettings, 'pinnedMessage'>> | Omit<LiveChatSettings, 'pinnedMessage'>>(`/live/sessions/${encodeURIComponent(id)}/chat/settings`, body)
    return unwrap<Omit<LiveChatSettings, 'pinnedMessage'>>(res)
  },
  async pinChat(id: string, messageId: string): Promise<LiveChatMessage> {
    const res = await api.post<ApiResponse<LiveChatMessage> | LiveChatMessage>(`/live/sessions/${encodeURIComponent(id)}/chat/messages/${encodeURIComponent(messageId)}/pin`, {})
    return unwrap<LiveChatMessage>(res)
  },
  async unpinChat(id: string, messageId: string): Promise<{ id: string; pinned: boolean }> {
    const res = await api.delete<ApiResponse<{ id: string; pinned: boolean }> | { id: string; pinned: boolean }>(`/live/sessions/${encodeURIComponent(id)}/chat/messages/${encodeURIComponent(messageId)}/pin`)
    return unwrap<{ id: string; pinned: boolean }>(res)
  },
  async hideChat(id: string, messageId: string, reason?: string): Promise<{ id: string; hidden: boolean }> {
    const res = await api.delete<ApiResponse<{ id: string; hidden: boolean }> | { id: string; hidden: boolean }>(`/live/sessions/${encodeURIComponent(id)}/chat/messages/${encodeURIComponent(messageId)}`, { body: JSON.stringify({ reason }) })
    return unwrap<{ id: string; hidden: boolean }>(res)
  },
  async reportLive(id: string, body: { category: string; description?: string; targetUserId?: string; messageId?: string }): Promise<LiveReportResult> {
    const res = await api.post<ApiResponse<LiveReportResult> | LiveReportResult>(`/live/sessions/${encodeURIComponent(id)}/reports`, body)
    return unwrap<LiveReportResult>(res)
  },
  async restrictViewer(id: string, userId: string, body: { type: 'muted' | 'banned'; durationSeconds?: number; reason?: string }): Promise<LiveViewerRestriction> {
    const res = await api.post<ApiResponse<LiveViewerRestriction> | LiveViewerRestriction>(`/live/sessions/${encodeURIComponent(id)}/viewers/${encodeURIComponent(userId)}/restrictions`, body)
    return unwrap<LiveViewerRestriction>(res)
  },
  async removeViewerRestriction(id: string, userId: string, type: 'muted' | 'banned'): Promise<{ success: boolean; userId: string; type: string }> {
    const res = await api.delete<ApiResponse<{ success: boolean; userId: string; type: string }> | { success: boolean; userId: string; type: string }>(`/live/sessions/${encodeURIComponent(id)}/viewers/${encodeURIComponent(userId)}/restrictions`, { body: JSON.stringify({ type }) })
    return unwrap<{ success: boolean; userId: string; type: string }>(res)
  },
  async getHeartState(id: string): Promise<LiveHeartState> {
    const res = await api.get<ApiResponse<LiveHeartState> | LiveHeartState>(`/live/sessions/${encodeURIComponent(id)}/reactions/heart`)
    return unwrap<LiveHeartState>(res)
  },
  async setHeart(id: string, active: boolean): Promise<LiveHeartState> {
    const res = active
      ? await api.put<ApiResponse<LiveHeartState> | LiveHeartState>(`/live/sessions/${encodeURIComponent(id)}/reactions/heart`, {})
      : await api.delete<ApiResponse<LiveHeartState> | LiveHeartState>(`/live/sessions/${encodeURIComponent(id)}/reactions/heart`)
    return unwrap<LiveHeartState>(res)
  },
  async creatorMe(): Promise<LiveSession | null> {
    const res = await api.get<ApiResponse<LiveSession | null> | LiveSession | null>('/live/creator/me')
    return unwrap<LiveSession | null>(res)
  },
  async creatorHistory(limit = 20): Promise<LiveSession[]> {
    const res = await api.get<ApiResponse<LiveSession[]> | LiveSession[]>(`/live/creator/me/history?limit=${limit}`)
    return unwrap<LiveSession[]>(res) ?? []
  },

  async listParticipants(id: string): Promise<LiveParticipantList> {
    const res = await api.get<ApiResponse<LiveParticipantList> | LiveParticipantList>(`/live/sessions/${encodeURIComponent(id)}/participants`)
    return unwrap<LiveParticipantList>(res)
  },
  async addParticipant(id: string, body: { userId: string; role?: LiveParticipantRole }): Promise<LiveParticipant> {
    const res = await api.post<ApiResponse<LiveParticipant> | LiveParticipant>(`/live/sessions/${encodeURIComponent(id)}/participants`, body)
    return unwrap<LiveParticipant>(res)
  },
  async updateParticipant(id: string, participantId: string, body: { role?: LiveParticipantRole; mediaState?: { video?: boolean; audio?: boolean } }): Promise<LiveParticipant> {
    const res = await api.patch<ApiResponse<LiveParticipant> | LiveParticipant>(`/live/sessions/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}`, body)
    return unwrap<LiveParticipant>(res)
  },
  async removeParticipant(id: string, participantId: string): Promise<{ ok: boolean }> {
    const res = await api.delete<ApiResponse<{ ok: boolean }> | { ok: boolean }>(`/live/sessions/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}`)
    return unwrap(res)
  },
  async myParticipation(id: string): Promise<LiveParticipant | null> {
    const res = await api.get<ApiResponse<LiveParticipant | null> | LiveParticipant | null>(`/live/sessions/${encodeURIComponent(id)}/participants/me`)
    return unwrap<LiveParticipant | null>(res)
  },
  async respondParticipation(id: string, accept: boolean): Promise<LiveParticipant> {
    const res = await api.post<ApiResponse<LiveParticipant> | LiveParticipant>(`/live/sessions/${encodeURIComponent(id)}/participants/me/respond`, { accept })
    return unwrap<LiveParticipant>(res)
  },
  async requestJoin(id: string): Promise<LiveParticipant> {
    const res = await api.post<ApiResponse<LiveParticipant> | LiveParticipant>(`/live/sessions/${encodeURIComponent(id)}/participants/me/request`, {})
    return unwrap<LiveParticipant>(res)
  },
  async reviewParticipant(id: string, participantId: string, approve: boolean): Promise<LiveParticipant> {
    const res = await api.post<ApiResponse<LiveParticipant> | LiveParticipant>(`/live/sessions/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}/review`, { approve })
    return unwrap<LiveParticipant>(res)
  },
  async updateCapacity(id: string, maxVideoParticipants: number): Promise<{ maxVideoParticipants: number; activeCount: number }> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/capacity`, { maxVideoParticipants })
    return unwrap(res)
  },
  async issueMediaToken(id: string, participantId: string): Promise<LiveMediaTokenResponse> {
    const res = await api.post<ApiResponse<LiveMediaTokenResponse> | LiveMediaTokenResponse>(`/live/sessions/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}/media-token`, {})
    return unwrap<LiveMediaTokenResponse>(res)
  },
  async sendGift(id: string, body: { giftId: string; idempotencyKey?: string; battleId?: string; battleSide?: 'a' | 'b' }): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/gifts`, body)
    return unwrap<any>(res)
  },
  async getBattle(id: string): Promise<any> {
    const res = await api.get<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/battle`)
    return unwrap<any>(res)
  },
  async createBattle(id: string, body: { opponentUserId: string; durationSeconds?: number }): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/sessions/${encodeURIComponent(id)}/battles`, body)
    return unwrap<any>(res)
  },
  async respondBattle(battleId: string, accept: boolean): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/battles/${encodeURIComponent(battleId)}/respond`, { accept })
    return unwrap<any>(res)
  },
  async endBattle(battleId: string): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/battles/${encodeURIComponent(battleId)}/end`, {})
    return unwrap<any>(res)
  },
  async inviteBattle(body: { challengerSessionId: string; opponentSessionId: string; durationSeconds?: number }): Promise<any> {
    const res = await api.post<ApiResponse<any> | any>(`/live/battles/invite`, body)
    return unwrap<any>(res)
  },
  async listBattleInvites(): Promise<any[]> {
    const res = await api.get<ApiResponse<any[]> | any[]>(`/live/battles/invites`)
    const data = unwrap<any[]>(res)
    return Array.isArray(data) ? data : []
  },
  async getBattleById(battleId: string): Promise<any> {
    const res = await api.get<ApiResponse<any> | any>(`/live/battles/${encodeURIComponent(battleId)}`)
    return unwrap<any>(res)
  },
}
