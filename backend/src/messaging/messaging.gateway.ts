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
import { Logger } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { randomUUID } from 'crypto'
import { MessagingService } from './messaging.service'
import { AuthService } from '../auth/services/auth.service'
import { getAuthSecrets } from '../auth/auth-secrets'

interface AuthedSocket extends Socket {
  userId?: number
  userPublicId?: string
}

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: (origin, cb) => {
      const allowed = (process.env.CORS_ORIGINS ?? 'http://localhost:5173').split(',')
      if (!origin || allowed.includes(origin)) cb(null, true)
      else cb(new Error('Not allowed by CORS'), false)
    },
    credentials: true,
  },
})
export class MessagingGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(MessagingGateway.name)
  private readonly connections = new Map<number, Set<string>>()

  @WebSocketServer()
  server: Server

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly messagingService: MessagingService,
    private readonly authService: AuthService,
  ) {}

  async handleConnection(client: AuthedSocket) {
    try {
      const token =
        (client.handshake.auth && client.handshake.auth.token) ||
        (client.handshake.query && client.handshake.query.token)
      if (!token || typeof token !== 'string') {
        client.disconnect(true)
        return
      }
      const { access } = getAuthSecrets(this.configService)
      const payload = await this.jwtService.verifyAsync(token, { secret: access })
      const userId = Number(payload.sub ?? payload.id)
      if (!Number.isSafeInteger(userId) || userId <= 0 || payload.purpose !== 'access') {
        client.disconnect(true)
        return
      }
      const user = await this.authService.findUserById(userId)
      if (!user) {
        client.disconnect(true)
        return
      }
      client.userId = user.id
      client.userPublicId = user.public_id
      await client.join(`user:${client.userId}`)
      if (!this.connections.has(client.userId)) this.connections.set(client.userId, new Set())
      this.connections.get(client.userId)!.add(client.id)
      if (this.connections.get(client.userId)!.size === 1) {
        await this.messagingService.setPresence(client.userId, true)
        this.server.to(`user:${client.userId}`).emit('presence:update', { userId: client.userId, online: true })
      }
    } catch (err: any) {
      this.logger.warn(`WS auth failed: ${err?.message ?? err}`)
      client.disconnect(true)
    }
  }

  async handleDisconnect(client: AuthedSocket) {
    if (client.userId) {
      const set = this.connections.get(client.userId)
      if (set) {
        set.delete(client.id)
        if (set.size === 0) {
          this.connections.delete(client.userId)
          await this.messagingService.setPresence(client.userId, false).catch(() => {})
          this.server.to(`user:${client.userId}`).emit('presence:update', { userId: client.userId, online: false })
        }
      }
    }
  }

  @SubscribeMessage('conversation:join')
  async handleJoinConversation(client: AuthedSocket, @MessageBody() data: { conversationId: string }) {
    if (!client.userId || !data?.conversationId) return
    const ok = await this.messagingService.isParticipant(client.userId, data.conversationId)
    if (!ok) {
      client.emit('conversation:error', { conversationId: data.conversationId, error: 'Not a participant' })
      return
    }
    await client.join(`conv:${data.conversationId}`)
    client.emit('conversation:joined', { conversationId: data.conversationId })
  }

  @SubscribeMessage('conversation:leave')
  async handleLeaveConversation(client: AuthedSocket, @MessageBody() data: { conversationId: string }) {
    if (!data?.conversationId) return
    await client.leave(`conv:${data.conversationId}`)
  }

  @SubscribeMessage('message:send')
  async handleMessageSend(client: AuthedSocket, @MessageBody() data: any) {
    if (!client.userId || !data?.conversationId) return
    const ok = await this.messagingService.isParticipant(client.userId, data.conversationId)
    if (!ok) {
      client.emit('message:error', { error: 'Not a participant' })
      return
    }
    try {
      const message = await this.messagingService.sendMessage(client.userId, data.conversationId, {
        clientMessageId: data.clientMessageId ?? randomUUID(),
        type: data.type ?? 'TEXT',
        content: data.content,
        sharedPostId: data.sharedPostId,
        attachments: data.attachments,
      })
      this.server.to(`conv:${data.conversationId}`).emit('message:new', message as any)
      // notify participants' user rooms for sidebar/message-list reconciliation without requiring conv room membership
      this.emitSidebarUpdate(data.conversationId)
      return { event: 'message:ack', data: { messageId: message.id } }
    } catch (err: any) {
      client.emit('message:error', { error: err?.message ?? 'Send failed' })
    }
  }

  @SubscribeMessage('typing:start')
  async handleTypingStart(client: AuthedSocket, @MessageBody() data: { conversationId: string }) {
    if (!client.userId || !data?.conversationId) return
    const ok = await this.messagingService.isParticipant(client.userId, data.conversationId)
    if (!ok) return
    client.to(`conv:${data.conversationId}`).emit('typing:start', { userId: client.userId, conversationId: data.conversationId })
  }

  @SubscribeMessage('typing:stop')
  async handleTypingStop(client: AuthedSocket, @MessageBody() data: { conversationId: string }) {
    if (!client.userId || !data?.conversationId) return
    const ok = await this.messagingService.isParticipant(client.userId, data.conversationId)
    if (!ok) return
    client.to(`conv:${data.conversationId}`).emit('typing:stop', { userId: client.userId, conversationId: data.conversationId })
  }

  @SubscribeMessage('message:read')
  async handleMarkRead(client: AuthedSocket, @MessageBody() data: { conversationId: string }) {
    if (!client.userId || !data?.conversationId) return
    const ok = await this.messagingService.isParticipant(client.userId, data.conversationId)
    if (!ok) return
    const result = await this.messagingService.markAsRead(client.userId, data.conversationId)
    this.server.to(`conv:${data.conversationId}`).emit('message:read', { conversationId: data.conversationId, readCount: result.readCount })
    this.emitSidebarUpdate(data.conversationId)
  }

  emitNewMessage(conversationId: string, message: any) {
    this.server.to(`conv:${conversationId}`).emit('message:new', message)
    this.emitSidebarUpdate(conversationId)
  }

  private async emitSidebarUpdate(conversationId: string) {
    try {
      const participantIds = await this.messagingService.getParticipantIds(conversationId)
      for (const uid of participantIds) {
        this.server.to(`user:${uid}`).emit('sidebar:messages', { conversationId })
      }
    } catch {
      // best-effort; clients reconcile via REST
    }
  }
}
