import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets'
import { Server, Socket } from 'socket.io'
import { Logger, NotFoundException, OnModuleInit, OnModuleDestroy, Optional, Inject, forwardRef } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { createAdapter } from '@socket.io/redis-adapter'
import Redis from 'ioredis'
import { LiveSessionsService } from './services/live-sessions.service'
import { LiveParticipantService } from './services/live-participant.service'
import { LiveBattlesService } from './services/live-battles.service'
import { AuthService } from '../auth/services/auth.service'
import { getAuthSecrets } from '../auth/auth-secrets'

interface AuthedSocket extends Socket {
  userId?: string
  accessTokenExp?: number
  liveSessionId?: string
  viewerSessionId?: string
  viewerRooms?: Set<string>
  viewerSessionIds?: Map<string, string>
  participantRooms?: Set<string>
}

@WebSocketGateway({
  namespace: '/live',
  cors: {
    origin: (origin, cb) => {
      const allowed = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',')
      if (!origin || allowed.includes(origin)) cb(null, true)
      else cb(new Error('Not allowed by CORS'), false)
    },
    credentials: true,
  },
})
export class LiveGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveGateway.name)

  @WebSocketServer() server: Server

  // Redis adapter clients for Socket.IO (separate from LIVE_REDIS used for presence/count)
  private socketIoPubClient: Redis | null = null
  private socketIoSubClient: Redis | null = null
  private adapterInitialized = false
  private pendingAdapter: ReturnType<typeof createAdapter> | null = null
  private redisRequired = false
  private readonly accessIntervals = new Map<AuthedSocket, NodeJS.Timeout>()

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => LiveSessionsService)) private readonly live: LiveSessionsService,
    private readonly participants: LiveParticipantService,
    private readonly auth: AuthService,
    @Optional() @Inject(forwardRef(() => LiveBattlesService)) private readonly battles?: LiveBattlesService,
  ) {
    this.redisRequired = this.configService.get('app.nodeEnv') === 'production'
  }

  afterInit(server: Server) {
    server.use(async (socket: any, next: (err?: Error) => void) => {
      try {
        const token = socket.handshake?.auth?.token || socket.handshake?.query?.token
        if (!token || typeof token !== 'string') return next(new Error('unauthorized'))
        const { access } = getAuthSecrets(this.configService)
        const payload = await this.jwtService.verifyAsync(token, { secret: access })
        const userId = Number(payload?.sub ?? payload?.id)
        const exp = Number(payload?.exp)
        if (payload?.purpose !== 'access' || !Number.isSafeInteger(userId) || userId <= 0) return next(new Error('unauthorized'))
        if (Number.isFinite(exp) && exp > 0 && exp <= Date.now() / 1000) return next(new Error('unauthorized'))
        return next()
      } catch {
        return next(new Error('unauthorized'))
      }
    })
    if (this.pendingAdapter) {
      server.adapter(this.pendingAdapter)
      this.pendingAdapter = null
      this.logger.log('Socket.IO Redis adapter attached')
    }
  }

  private updateAdapterState() {
    const pubReady = this.socketIoPubClient?.status === 'ready'
    const subReady = this.socketIoSubClient?.status === 'ready'
    this.adapterInitialized = pubReady && subReady
  }

  async onModuleInit() {
    const redisConfig = this.configService.get('redis') as { host: string; port: number; password?: string } | undefined
    if (!redisConfig) {
      if (this.redisRequired) {
        this.logger.error('Redis not configured for LIVE Socket.IO adapter in production. Failing startup.')
        throw new Error('Redis required for Socket.IO adapter in production but not configured')
      }
      this.logger.warn('Redis not configured for LIVE Socket.IO adapter; running in single-instance in-memory mode. Multi-instance event synchronization unavailable.')
      return
    }

    try {
      this.socketIoPubClient = new Redis({
        host: redisConfig.host,
        port: redisConfig.port,
        password: redisConfig.password,
        lazyConnect: true,
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
      })
      this.socketIoSubClient = this.socketIoPubClient.duplicate()

      this.socketIoPubClient.on('error', (err) => {
        this.logger.warn(`Socket.IO Redis publisher error: ${err?.message ?? err}`)
        this.updateAdapterState()
      })
      this.socketIoSubClient.on('error', (err) => {
        this.logger.warn(`Socket.IO Redis subscriber error: ${err?.message ?? err}`)
        this.updateAdapterState()
      })
      this.socketIoPubClient.on('close', () => {
        this.logger.warn('Socket.IO Redis publisher connection closed')
        this.updateAdapterState()
      })
      this.socketIoSubClient.on('close', () => {
        this.logger.warn('Socket.IO Redis subscriber connection closed')
        this.updateAdapterState()
      })
      this.socketIoPubClient.on('reconnect', () => {
        this.logger.log('Socket.IO Redis publisher reconnected')
        this.updateAdapterState()
      })
      this.socketIoSubClient.on('reconnect', () => {
        this.logger.log('Socket.IO Redis subscriber reconnected')
        this.updateAdapterState()
      })
      this.socketIoPubClient.on('ready', () => {
        this.logger.log('Socket.IO Redis publisher ready')
        this.updateAdapterState()
      })
      this.socketIoSubClient.on('ready', () => {
        this.logger.log('Socket.IO Redis subscriber ready')
        this.updateAdapterState()
      })

      await this.socketIoPubClient.connect()
      await this.socketIoSubClient.connect()

      this.pendingAdapter = createAdapter(this.socketIoPubClient, this.socketIoSubClient)
      this.updateAdapterState()
      this.logger.log('Socket.IO Redis adapter initialized for LIVE namespace /live')
    } catch (err: any) {
      this.adapterInitialized = false
      const isProduction = this.configService.get('app.nodeEnv') === 'production'
      if (isProduction) {
        this.logger.error(`Socket.IO Redis adapter initialization failed in production: ${err?.message ?? err}. Failing startup.`)
        throw err
      } else {
        this.logger.warn(`Socket.IO Redis adapter initialization failed: ${err?.message ?? err}. Falling back to single-instance in-memory mode. Multi-instance event synchronization unavailable.`)
      }
    }
  }

  async onModuleDestroy() {
    for (const interval of this.accessIntervals.values()) clearInterval(interval)
    this.accessIntervals.clear()
    if (this.socketIoPubClient) {
      try { await this.socketIoPubClient.quit() } catch {}
      this.socketIoPubClient = null
    }
    if (this.socketIoSubClient) {
      try { await this.socketIoSubClient.quit() } catch {}
      this.socketIoSubClient = null
    }
    this.updateAdapterState()
  }

  async handleConnection(client: AuthedSocket) {
    try {
      const token = (client.handshake.auth && client.handshake.auth.token) || (client.handshake.query && client.handshake.query.token)
      if (!token || typeof token !== 'string') { client.disconnect(true); return }
      const { access } = getAuthSecrets(this.configService)
      const payload = await this.jwtService.verifyAsync(token, { secret: access })
      const userId = Number(payload.sub ?? payload.id)
      if (!Number.isSafeInteger(userId) || userId <= 0 || payload.purpose !== 'access') { client.disconnect(true); return }
      const expiresAt = Number(payload.exp)
      if (Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt <= Date.now() / 1000) { client.disconnect(true); return }
      const user = await this.auth.findUserById(userId)
      if (!user) { client.disconnect(true); return }
      client.userId = String(user.id)
      client.data.userId = String(user.id)
      client.accessTokenExp = Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : undefined
      const interval = setInterval(() => { void this.revalidateSocketAccess(client) }, 30_000)
      interval.unref()
      this.accessIntervals.set(client, interval)
    } catch (err: any) {
      this.logger.warn(`LIVE WS auth failed: ${err?.message ?? err}`)
      client.disconnect(true)
    }
  }

  async handleDisconnect(client: AuthedSocket) {
    const interval = this.accessIntervals.get(client)
    if (interval) clearInterval(interval)
    this.accessIntervals.delete(client)

    const viewerSessions = new Set(client.viewerRooms ?? [])
    if (client.liveSessionId) viewerSessions.add(client.liveSessionId)
    if (client.userId) {
      for (const sessionId of viewerSessions) {
        const viewerSessionId = client.viewerSessionIds?.get(sessionId)
          ?? (client.liveSessionId === sessionId ? client.viewerSessionId : undefined)
        try { await client.leave(`live:${sessionId}`) } catch {}
        try {
          const res = await this.live.leave(sessionId, client.userId, viewerSessionId)
          this.server.to(`live:${sessionId}`).emit('live.viewer.left', { sessionId, viewerCount: res.viewerCount })
          this.server.to(`live:${sessionId}`).emit('live.viewer.count.updated', { sessionId, count: res.viewerCount, updatedAt: new Date().toISOString() })
        } catch {}
      }
    }
    client.viewerRooms?.clear()
    client.viewerSessionIds?.clear()
    client.liveSessionId = undefined
    client.viewerSessionId = undefined

    // Leave all participant rooms on disconnect
    if (client.participantRooms && client.userId) {
      for (const sessionId of client.participantRooms) {
        try {
          await client.leave(`live:participants:${sessionId}`)
        } catch {}
      }
      client.participantRooms.clear()
    }
  }

  @SubscribeMessage('live.session.join')
  async handleJoin(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string; mode?: 'webrtc' | 'hls' }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }
    try {
      const res = await this.live.join(data.sessionId, client.userId, { mode: data.mode } as any)
      await client.join(`live:${data.sessionId}`)
      if (!client.viewerRooms) client.viewerRooms = new Set()
      if (!client.viewerSessionIds) client.viewerSessionIds = new Map()
      client.viewerRooms.add(data.sessionId)
      if (res.viewerSessionId) client.viewerSessionIds.set(data.sessionId, res.viewerSessionId)
      else client.viewerSessionIds.delete(data.sessionId)
      client.liveSessionId = data.sessionId
      client.viewerSessionId = res.viewerSessionId || undefined
      client.emit('live.session.joined', { sessionId: data.sessionId, viewerSessionId: res.viewerSessionId, playback: res.playback, viewerCount: res.viewerCount })
      this.server.to(`live:${data.sessionId}`).emit('live.viewer.joined', { sessionId: data.sessionId, viewerCount: res.viewerCount })
      this.server.to(`live:${data.sessionId}`).emit('live.viewer.count.updated', { sessionId: data.sessionId, count: res.viewerCount, updatedAt: new Date().toISOString() })
      void this.sendBattleSnapshot(client, data.sessionId)
      return { ok: true, sessionId: data.sessionId, viewerCount: res.viewerCount }
    } catch (err: any) {
      client.emit('live.error', { message: err?.message ?? 'join_failed' })
      return { ok: false, error: 'join_failed' }
    }
  }

  @SubscribeMessage('live.session.leave')
  async handleLeave(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string; viewerSessionId?: string }) {
    if (!client.userId || !data?.sessionId) return
    try {
      const viewerSessionId = data.viewerSessionId
        || client.viewerSessionIds?.get(data.sessionId)
        || (client.liveSessionId === data.sessionId ? client.viewerSessionId : undefined)
      const res = await this.live.leave(data.sessionId, client.userId, viewerSessionId)
      await client.leave(`live:${data.sessionId}`)
      client.viewerRooms?.delete(data.sessionId)
      client.viewerSessionIds?.delete(data.sessionId)
      if (client.liveSessionId === data.sessionId) { client.liveSessionId = undefined; client.viewerSessionId = undefined }
      this.server.to(`live:${data.sessionId}`).emit('live.viewer.left', { sessionId: data.sessionId, viewerCount: res.viewerCount })
      this.server.to(`live:${data.sessionId}`).emit('live.viewer.count.updated', { sessionId: data.sessionId, count: res.viewerCount, updatedAt: new Date().toISOString() })
    } catch {}
  }

  /** Authoritative battle snapshot for a session — sent on join and on explicit request. */
  private async sendBattleSnapshot(client: AuthedSocket, sessionPublicId: string) {
    if (!this.battles || !client.userId) return
    try {
      const battle = await this.battles.getCurrent(sessionPublicId)
      if (battle) client.emit('live.battle.snapshot', { sessionId: sessionPublicId, battle })
    } catch {}
  }

  @SubscribeMessage('battle:snapshot.request')
  async handleBattleSnapshotRequest(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }
    // Only viewers/participants of this LIVE room may request its battle snapshot.
    const allowed = client.viewerRooms?.has(data.sessionId) || client.participantRooms?.has(data.sessionId) || client.liveSessionId === data.sessionId
    if (!allowed) { client.emit('live.error', { message: 'not_authorized' }); return }
    await this.sendBattleSnapshot(client, data.sessionId)
  }

  @SubscribeMessage('live.chat.send')
  async handleChat(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string; content: string }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }
    try {
      const msg = await this.live.sendChat(data.sessionId, client.userId, data.content)
      await this.emitChatMessage(data.sessionId, msg)
      client.emit('live.chat.ack', { id: msg.id })
    } catch (err: any) {
      client.emit('live.error', { message: err?.message ?? 'chat_failed' })
    }
  }

  @SubscribeMessage('live.viewer.heartbeat')
  async handleHeartbeat(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string; viewerSessionId?: string }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }
    try {
      const viewerSessionId = data.viewerSessionId
        || client.viewerSessionIds?.get(data.sessionId)
        || (client.liveSessionId === data.sessionId ? client.viewerSessionId : undefined)
      const res = await this.live.heartbeat(data.sessionId, client.userId, viewerSessionId)
      this.server.to(`live:${data.sessionId}`).emit('live.viewer.count.updated', { sessionId: data.sessionId, count: res.viewerCount, updatedAt: res.updatedAt })
    } catch (err: any) {
      client.emit('live.error', { message: err?.message ?? 'heartbeat_failed' })
    }
  }

  @SubscribeMessage('participant:room.join')
  async handleParticipantRoomJoin(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }
    if (!client.participantRooms) client.participantRooms = new Set()

    try {
      // Verify session exists and user is authorized to view it (existing visibility rules)
      await this.live.getSession(data.sessionId, client.userId)

      // Idempotent: already in this participant room
      if (client.participantRooms.has(data.sessionId)) return

      await client.join(`live:participants:${data.sessionId}`)
      client.participantRooms.add(data.sessionId)

      // Emit authoritative snapshot to the joining client
      const snapshot = await this.participants.getSnapshot(data.sessionId)
      client.emit('participant:snapshot', {
        sessionId: data.sessionId,
        participants: snapshot.participants,
        activeParticipantCount: snapshot.activeParticipantCount,
        maxVideoParticipants: snapshot.maxVideoParticipants,
        serverTime: snapshot.serverTime,
      })
    } catch (err: any) {
      client.emit('live.error', { message: err?.message ?? 'participant_join_failed' })
    }
  }

  @SubscribeMessage('participant:room.leave')
  async handleParticipantRoomLeave(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string }) {
    if (!client.userId || !data?.sessionId) return
    if (!client.participantRooms) return

    if (!client.participantRooms.has(data.sessionId)) return

    try {
      await client.leave(`live:participants:${data.sessionId}`)
      client.participantRooms.delete(data.sessionId)
    } catch {}
  }

  @SubscribeMessage('participant:snapshot.request')
  async handleParticipantSnapshotRequest(@ConnectedSocket() client: AuthedSocket, @MessageBody() data: { sessionId: string }) {
    if (!client.userId || !data?.sessionId) return { ok: false, error: 'unauthorized' }
    if (!this.requireActiveAccess(client)) return { ok: false, error: 'session access expired' }

    try {
      await this.live.getSession(data.sessionId, client.userId)
      const snapshot = await this.participants.getSnapshot(data.sessionId)
      client.emit('participant:snapshot', {
        sessionId: data.sessionId,
        participants: snapshot.participants,
        activeParticipantCount: snapshot.activeParticipantCount,
        maxVideoParticipants: snapshot.maxVideoParticipants,
        serverTime: snapshot.serverTime,
      })
    } catch (err: any) {
      client.emit('live.error', { message: err?.message ?? 'snapshot_failed' })
    }
  }

  async revalidateSocketAccess(client: AuthedSocket): Promise<void> {
    if (!client.userId) return
    if (this.isAccessTokenExpired(client)) { client.disconnect(true); return }
    const sessionIds = new Set<string>(client.viewerRooms ?? [])
    if (client.liveSessionId) sessionIds.add(client.liveSessionId)
    for (const sessionId of client.participantRooms ?? []) sessionIds.add(sessionId)
    for (const sessionId of sessionIds) {
      try {
        await this.live.getSession(sessionId, client.userId)
      } catch {
        if (client.participantRooms?.has(sessionId)) {
          try { await client.leave(`live:participants:${sessionId}`) } catch {}
          client.participantRooms.delete(sessionId)
        }
        if (client.viewerRooms?.has(sessionId) || client.liveSessionId === sessionId) {
          const viewerSessionId = client.viewerSessionIds?.get(sessionId)
            ?? (client.liveSessionId === sessionId ? client.viewerSessionId : undefined)
          try { await client.leave(`live:${sessionId}`) } catch {}
          try { await this.live.leave(sessionId, client.userId, viewerSessionId) } catch {}
          client.viewerRooms?.delete(sessionId)
          client.viewerSessionIds?.delete(sessionId)
        }
        if (client.liveSessionId === sessionId) {
          client.liveSessionId = undefined
          client.viewerSessionId = undefined
        }
        client.emit('live.error', { code: 'access_revoked', message: 'Live access is no longer available' })
      }
    }
  }

  private isAccessTokenExpired(client: AuthedSocket): boolean {
    const exp = client.accessTokenExp
    return typeof exp === 'number' && Number.isFinite(exp) && exp <= Date.now() / 1000
  }

  private requireActiveAccess(client: AuthedSocket): boolean {
    if (!this.isAccessTokenExpired(client)) return true
    client.disconnect(true)
    return false
  }

  emitSessionState(sessionId: string, status: string) {
    try { this.server?.to(`live:${sessionId}`).emit('live.session.updated', { sessionId, status, updatedAt: new Date().toISOString() }) } catch {}
    for (const client of this.accessIntervals.keys()) {
      if (client.viewerRooms?.has(sessionId) || client.liveSessionId === sessionId || client.participantRooms?.has(sessionId)) {
        void this.revalidateSocketAccess(client)
      }
    }
  }

  async emitChatMessage(sessionId: string, message: any) {
    try {
      if (!this.server) return
      const blockedIds = await this.live.getChatBlockedUserIds(String(message.userId))
      const sockets = await this.server.in(`live:${sessionId}`).fetchSockets()
      for (const socket of sockets) {
        const recipientId = socket.data?.userId
        if (recipientId && !blockedIds.has(String(recipientId))) {
          socket.emit('live.chat.message', message)
        }
      }
    } catch {}
  }

  emitChatSettingsUpdated(sessionId: string, settings: { slowModeSeconds: number; keywordFilters: string[] }) {
    try { this.server?.to(`live:${sessionId}`).emit('live.chat.settings.updated', { sessionId, ...settings }) } catch {}
  }

  emitChatPinned(sessionId: string, message: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.chat.pinned', { sessionId, message }) } catch {}
  }

  emitChatHidden(sessionId: string, messageId: string) {
    try { this.server?.to(`live:${sessionId}`).emit('live.chat.hidden', { sessionId, messageId }) } catch {}
  }

  emitViewerRestricted(sessionId: string, restriction: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.viewer.restricted', { sessionId, ...restriction }) } catch {}
  }

  emitViewerRestrictionRemoved(sessionId: string, restriction: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.viewer.restriction.removed', { sessionId, ...restriction }) } catch {}
  }

  emitReactionUpdated(data: { sessionId: string; reaction: string; totalHearts: number; active: boolean }) {
    try {
      this.server?.to(`live:${data.sessionId}`).emit('live.reaction.updated', {
        ...data,
        updatedAt: new Date().toISOString(),
      })
    } catch {}
  }

  async emitViewerCountUpdate(sessionId: string) {
    try {
      const res = await this.live.viewerCount(sessionId)
      this.server?.to(`live:${sessionId}`).emit('live.viewer.count.updated', { sessionId, count: res.count, updatedAt: res.updatedAt })
    } catch {}
  }

  // Existing events to viewer room (preserved unchanged)
  emitBattle(sessionId: string, battle: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.battle.updated', { sessionId, battle }) } catch {}
    try { this.server?.to(`live:participants:${sessionId}`).emit('live.battle.updated', { sessionId, battle }) } catch {}
  }

  emitGift(sessionId: string, payload: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.gift.received', { sessionId, ...payload }) } catch {}
    try { this.server?.to(`live:participants:${sessionId}`).emit('live.gift.received', { sessionId, ...payload }) } catch {}
  }

  emitGoalEvent(sessionId: string, event: string, payload: any) {
    try { this.server?.to(`live:${sessionId}`).emit(event, { sessionId, ...payload }) } catch {}
    try { this.server?.to(`live:participants:${sessionId}`).emit(event, { sessionId, ...payload }) } catch {}
  }

  emitParticipantJoined(sessionId: string, participant: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.participant.joined', { sessionId, ...participant }) } catch {}
  }

  emitParticipantLeft(sessionId: string, participantId: string, userId: string) {
    try { this.server?.to(`live:${sessionId}`).emit('live.participant.left', { sessionId, participantId, userId }) } catch {}
  }

  emitParticipantUpdated(sessionId: string, participantId: string, patch: any) {
    try { this.server?.to(`live:${sessionId}`).emit('live.participant.updated', { sessionId, participantId, ...patch }) } catch {}
  }

  emitCapacityReached(sessionId: string, count: number, capacity: number) {
    try { this.server?.to(`live:${sessionId}`).emit('live.capacity.reached', { sessionId, count, capacity }) } catch {}
  }

  // New Phase 2B events to participant room
  emitParticipantJoinedV2(sessionId: string, participant: any) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:joined', { sessionId, ...participant }) } catch {}
  }

  emitParticipantLeftV2(sessionId: string, participantId: string, userId: string) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:left', { sessionId, participantId, userId }) } catch {}
  }

  emitParticipantUpdatedV2(sessionId: string, participantId: string, patch: any) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:updated', { sessionId, participantId, ...patch }) } catch {}
  }

  emitParticipantMediaState(sessionId: string, participantId: string, userId: string, mediaState: { video?: boolean; audio?: boolean }) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:media-state', { sessionId, participantId, userId, mediaState }) } catch {}
  }

  emitParticipantRoleChanged(sessionId: string, participantId: string, userId: string, previousRole: string, newRole: string) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:role-changed', { sessionId, participantId, userId, previousRole, newRole }) } catch {}
  }

  emitCapacityReachedV2(sessionId: string, count: number, capacity: number) {
    try { this.server?.to(`live:participants:${sessionId}`).emit('participant:capacity-reached', { sessionId, count, capacity }) } catch {}
  }

  emitParticipantSnapshot(client: Socket, sessionId: string, participants: any[], activeParticipantCount: number, maxVideoParticipants: number) {
    try {
      client.emit('participant:snapshot', {
        sessionId,
        participants,
        activeParticipantCount,
        maxVideoParticipants,
        serverTime: new Date().toISOString(),
      })
    } catch {}
  }
}
