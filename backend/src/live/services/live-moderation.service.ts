import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { LiveSession } from '../entities/live-session.entity'
import { LiveChatMessage } from '../entities/live-chat-message.entity'
import { LiveParticipant } from '../entities/live-participant.entity'
import { LiveReport } from '../entities/live-report.entity'
import { LiveModerationAction } from '../entities/live-moderation-action.entity'
import { LiveViewerRestriction } from '../entities/live-viewer-restriction.entity'
import { User } from '../../users/entities/user.entity'
import { LiveParticipantRole, LiveParticipantState } from '../enums/live.enums'
import { LiveSessionsService } from './live-sessions.service'
import { CreateLiveReportDto, RestrictLiveViewerDto, UpdateLiveChatSettingsDto } from '../dto/live-moderation.dto'

@Injectable()
export class LiveModerationService {
  constructor(
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    @InjectRepository(LiveChatMessage) private readonly messages: Repository<LiveChatMessage>,
    @InjectRepository(LiveParticipant) private readonly participants: Repository<LiveParticipant>,
    @InjectRepository(LiveReport) private readonly reports: Repository<LiveReport>,
    @InjectRepository(LiveModerationAction) private readonly actions: Repository<LiveModerationAction>,
    @InjectRepository(LiveViewerRestriction) private readonly restrictions: Repository<LiveViewerRestriction>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly live: LiveSessionsService,
  ) {}

  async report(publicId: string, reporterId: string, dto: CreateLiveReportDto) {
    await this.live.getSession(publicId, reporterId)
    const session = await this.requireSession(publicId)
    let targetUserId: string | null = null
    let message: LiveChatMessage | null = null
    if (dto.messageId) {
      message = await this.requireMessage(session, dto.messageId)
      targetUserId = String(message.user_id)
    }
    if (dto.targetUserId) {
      const target = await this.users.findOne({ where: { public_id: dto.targetUserId } as any })
      if (!target) throw new BadRequestException('Reported user was not found')
      targetUserId = String(target.id)
    }
    if (message && dto.targetUserId && targetUserId !== String(message.user_id)) {
      throw new BadRequestException('Reported message and user do not match')
    }

    const report = await this.reports.save(this.reports.create({
      session_id: session.id,
      reporter_id: String(reporterId),
      target_user_id: targetUserId,
      chat_message_id: message?.id ?? null,
      category: dto.category,
      description: dto.description?.trim() || null,
      status: 'OPEN',
    }))
    return { id: report.public_id, sessionId: publicId, category: report.category, status: report.status, createdAt: report.created_at }
  }

  async getSettings(publicId: string, requesterId?: string) {
    await this.live.getSession(publicId, requesterId)
    const session = await this.requireSession(publicId)
    const settings = this.readSettings(session)
    const pinnedMessage = await this.messages.createQueryBuilder('m')
      .where('m.session_id = :sessionId', { sessionId: session.id })
      .andWhere('m.pinned_at IS NOT NULL')
      .orderBy('m.pinned_at', 'DESC')
      .getOne()
    return {
      ...settings,
      pinnedMessage: pinnedMessage ? await this.toChatDto(session, pinnedMessage) : null,
    }
  }

  async updateSettings(publicId: string, userId: string, dto: UpdateLiveChatSettingsDto) {
    const session = await this.requireManager(publicId, userId)
    const current = this.readSettings(session)
    const slowModeSeconds = dto.slowModeSeconds ?? current.slowModeSeconds
    const keywordFilters = dto.keywordFilters === undefined
      ? current.keywordFilters
      : Array.from(new Set(dto.keywordFilters.map(value => value.trim().toLowerCase()).filter(Boolean))).slice(0, 50)
    const cfg = { ...(session.config || {}) }
    cfg.chat = { slowModeSeconds, keywordFilters }
    session.config = cfg
    await this.sessions.save(session)
    const settings = { slowModeSeconds, keywordFilters }
    await this.actions.save(this.actions.create({
      session_id: session.id,
      actor_id: String(userId),
      action_type: 'settings_updated',
      metadata: settings,
    }))
    return settings
  }

  async setPinned(publicId: string, userId: string, messageId: string, pinned: boolean) {
    const session = await this.requireManager(publicId, userId)
    const message = await this.requireMessage(session, messageId)
    if (pinned && message.status !== 'visible') throw new BadRequestException('Only visible messages can be pinned')
    await this.messages.createQueryBuilder()
      .update(LiveChatMessage)
      .set({ pinned_at: null, pinned_by_user_id: null })
      .where('session_id = :sessionId', { sessionId: session.id })
      .andWhere('pinned_at IS NOT NULL')
      .execute()
    if (pinned) {
      message.pinned_at = new Date()
      message.pinned_by_user_id = String(userId)
    } else {
      message.pinned_at = null
      message.pinned_by_user_id = null
    }
    await this.messages.save(message)
    await this.actions.save(this.actions.create({
      session_id: session.id,
      actor_id: String(userId),
      target_user_id: String(message.user_id),
      chat_message_id: message.id,
      action_type: pinned ? 'message_pinned' : 'message_unpinned',
    }))
    return pinned ? this.toChatDto(session, message) : { id: message.public_id, pinned: false }
  }

  async hideMessage(publicId: string, userId: string, messageId: string, reason?: string) {
    const session = await this.requireManager(publicId, userId)
    const message = await this.requireMessage(session, messageId)
    if (message.pinned_at) {
      message.pinned_at = null
      message.pinned_by_user_id = null
    }
    message.status = 'hidden'
    await this.messages.save(message)
    await this.actions.save(this.actions.create({
      session_id: session.id,
      actor_id: String(userId),
      target_user_id: String(message.user_id),
      chat_message_id: message.id,
      action_type: 'message_hidden',
      reason: reason?.trim() || null,
    }))
    return { id: message.public_id, hidden: true }
  }

  async restrictViewer(publicId: string, userId: string, dto: RestrictLiveViewerDto) {
    const session = await this.requireManager(publicId, userId)
    const target = await this.users.findOne({ where: { public_id: dto.userId } as any })
    if (!target) throw new BadRequestException('Viewer was not found')
    if (String(target.id) === String(session.creator_id)) throw new BadRequestException('The session creator cannot be restricted')
    if (String(target.id) === String(userId)) throw new BadRequestException('You cannot restrict yourself')

    await this.restrictions.update(
      { session_id: session.id, user_id: String(target.id), restriction_type: dto.type, is_active: true } as any,
      { is_active: false },
    )
    const expiresAt = dto.durationSeconds ? new Date(Date.now() + dto.durationSeconds * 1000) : null
    const restriction = await this.restrictions.save(this.restrictions.create({
      session_id: session.id,
      user_id: String(target.id),
      restriction_type: dto.type,
      expires_at: expiresAt,
      is_active: true,
    }))
    await this.actions.save(this.actions.create({
      session_id: session.id,
      actor_id: String(userId),
      target_user_id: String(target.id),
      action_type: dto.type === 'banned' ? 'viewer_banned' : 'viewer_muted',
      reason: dto.reason?.trim() || null,
      duration_seconds: dto.durationSeconds ?? null,
    }))
    return {
      id: restriction.id,
      sessionId: publicId,
      userId: dto.userId,
      type: dto.type,
      expiresAt,
      active: true,
    }
  }

  async removeRestriction(publicId: string, userId: string, targetUserId: string, type: 'muted' | 'banned') {
    const session = await this.requireManager(publicId, userId)
    const target = await this.users.findOne({ where: { public_id: targetUserId } as any })
    if (!target) throw new BadRequestException('Viewer was not found')
    const result = await this.restrictions.update(
      { session_id: session.id, user_id: String(target.id), restriction_type: type, is_active: true } as any,
      { is_active: false },
    )
    await this.actions.save(this.actions.create({
      session_id: session.id,
      actor_id: String(userId),
      target_user_id: String(target.id),
      action_type: type === 'banned' ? 'viewer_unbanned' : 'viewer_unmuted',
    }))
    return { success: (result.affected ?? 0) > 0, userId: targetUserId, type }
  }

  private readSettings(session: LiveSession) {
    const chat = session.config?.chat || {}
    const slowModeSeconds = Number.isInteger(chat.slowModeSeconds) ? Math.min(Math.max(chat.slowModeSeconds, 0), 300) : 0
    const keywordFilters = Array.isArray(chat.keywordFilters)
      ? chat.keywordFilters.filter((value: unknown): value is string => typeof value === 'string').slice(0, 50)
      : []
    return { slowModeSeconds, keywordFilters }
  }

  private async requireSession(publicId: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    return session
  }

  private async requireManager(publicId: string, userId: string) {
    const session = await this.requireSession(publicId)
    await this.live.getSession(publicId, userId)
    if (String(session.creator_id) === String(userId)) return session
    const participant = await this.participants.findOne({
      where: {
        live_session_id: session.id,
        user_id: String(userId),
        state: LiveParticipantState.ACTIVE,
        role: In([LiveParticipantRole.HOST, LiveParticipantRole.CO_HOST, LiveParticipantRole.MODERATOR] as any),
      } as any,
    })
    if (!participant) throw new ForbiddenException('Only the host or a session moderator can manage this live session')
    return session
  }

  private async requireMessage(session: LiveSession, publicId: string) {
    const message = await this.messages.findOne({ where: { public_id: publicId, session_id: session.id } as any })
    if (!message) throw new NotFoundException('Chat message not found')
    return message
  }

  private async toChatDto(session: LiveSession, message: LiveChatMessage) {
    const author = await this.users.findOne({ where: { id: Number(message.user_id) } as any })
    return {
      id: message.public_id,
      sessionId: session.public_id,
      userId: String(message.user_id),
      userPublicId: author?.public_id ?? null,
      author: author ? {
        id: author.public_id,
        username: author.username,
        displayName: author.full_name || author.username,
        avatarUrl: author.avatar_storage_key,
        isVerified: author.is_verified,
      } : null,
      content: message.content,
      type: message.type,
      status: message.status,
      pinnedAt: message.pinned_at,
      pinnedBy: message.pinned_by_user_id ? String(message.pinned_by_user_id) : null,
      createdAt: message.created_at,
    }
  }
}
