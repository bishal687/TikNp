import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'
import { Notification, NotificationType, NotificationTargetType } from './entities/notification.entity'
import { User } from '../users/entities/user.entity'
import {
  GetNotificationsDto,
  NotificationDto,
  NotificationsListResponse,
  UnreadCountResponse,
} from './dto/notification.dto'
import { decodeCursor, encodeCursor } from '../common/pagination/cursor.util'

const UNREAD_CACHE_TTL_SECONDS = 60

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name)
  private readonly redis: Redis

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    @Optional() redis?: Redis,
  ) {
    const redisConfig = this.configService.get('redis') as {
      host: string
      port: number
      password?: string
    } | undefined
    if (!redisConfig && !redis) {
      throw new BadRequestException('Redis is not configured.')
    }
    if (redis) {
      this.redis = redis
    } else if (redisConfig) {
      this.redis = new Redis({
        host: redisConfig.host,
        port: redisConfig.port,
        password: redisConfig.password,
        lazyConnect: true,
        maxRetriesPerRequest: 2,
      })
      void this.redis.connect().catch(() => {})
    } else {
      throw new BadRequestException('Redis is not configured.')
    }
  }

  /* ------------------------------------------------------------------ */
  /* Event generation (idempotent)                                      */
  /* ------------------------------------------------------------------ */

  async createNotification(params: {
    actorId?: number | null
    recipientId: number
    type: NotificationType
    targetType?: NotificationTargetType
    targetId?: number | null
    postId?: number | null
    commentId?: number | null
    followId?: number | null
    liveSessionId?: number | null
    metadata?: Record<string, any> | null
  }): Promise<Notification | null> {
    const {
      actorId,
      recipientId,
      type,
      targetType = null,
      targetId = null,
      postId = null,
      commentId = null,
      followId = null,
      liveSessionId = null,
      metadata = null,
    } = params

    // Never notify a user about their own action.
    if (actorId !== null && actorId !== undefined && actorId === recipientId) {
      return null
    }

    const recipient = await this.userRepository.findOne({
      where: { id: recipientId, deleted_at: IsNull() },
    })
    if (!recipient) {
      return null
    }

    if (actorId !== null && actorId !== undefined) {
      const actor = await this.userRepository.findOne({
        where: { id: actorId, deleted_at: IsNull() },
      })
      if (!actor) {
        return null
      }
    }

    // Idempotency: prevent duplicate notifications for the same
    // actor + recipient + type + target on retries.
    const existing = await this.notificationRepository.findOne({
      where: {
        actor_id: actorId ?? IsNull(),
        recipient_id: recipientId,
        type,
        target_type: targetType ?? undefined,
        target_id: targetId ?? IsNull(),
      },
    })

    if (existing) {
      if (type === NotificationType.LIVE_STARTED) return existing
      // Resurface a previously read notification as unread and refresh time.
      if (existing.read) {
        existing.read = false
        existing.created_at = new Date()
        await this.notificationRepository.save(existing)
        await this.invalidateUnreadCount(recipientId)
      }
      return existing
    }

    const notification = this.notificationRepository.create({
      recipient_id: recipientId,
      actor_id: actorId ?? null,
      type,
      target_type: targetType,
      target_id: targetId ?? null,
      post_id: postId ?? null,
      comment_id: commentId ?? null,
      follow_id: followId ?? null,
      live_session_id: liveSessionId ?? null,
      read: false,
      metadata,
    })
    const saved = await this.notificationRepository.save(notification)
    await this.invalidateUnreadCount(recipientId)
    return saved
  }

  /* ------------------------------------------------------------------ */
  /* Read                                                               */
  /* ------------------------------------------------------------------ */

  async getNotifications(
    recipientId: number,
    dto: GetNotificationsDto,
  ): Promise<NotificationsListResponse> {
    const limit = Math.min(Math.max(dto.limit ?? 20, 1), 100)

    const queryBuilder = this.dataSource
      .createQueryBuilder(Notification, 'n')
      .leftJoinAndSelect('n.actor', 'actor')
      .where('n.recipient_id = :recipientId', { recipientId })

    if (dto.type) {
      queryBuilder.andWhere('n.type = :type', { type: dto.type })
    }
    if (dto.unreadOnly === true) {
      queryBuilder.andWhere('n.read = :read', { read: false })
    }

    if (dto.cursor) {
      const [createdAt, id] = decodeCursor(dto.cursor)
      if (createdAt && id !== null) {
        queryBuilder.andWhere(
          '(n.created_at < :createdAt) OR (n.created_at = :createdAt AND n.id < :id)',
          { createdAt, id },
        )
      }
    }

    queryBuilder.orderBy('n.created_at', 'DESC')
    queryBuilder.addOrderBy('n.id', 'DESC')
    queryBuilder.take(limit + 1)

    const raw = await queryBuilder.getMany()
    const hasMore = raw.length > limit
    const items = hasMore ? raw.slice(0, limit) : raw

    const nextCursor =
      hasMore && items.length > 0
        ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id)
        : null

    const unreadCount = await this.getUnreadCountCached(recipientId)

    return {
      items: items.map((n) => this.toDto(n)),
      pagination: { nextCursor, hasMore },
      unreadCount,
    }
  }

  async getUnreadCount(recipientId: number): Promise<UnreadCountResponse> {
    const count = await this.getUnreadCountCached(recipientId)
    return { unreadCount: count }
  }

  /* ------------------------------------------------------------------ */
  /* Write                                                              */
  /* ------------------------------------------------------------------ */

  async markAsRead(
    recipientId: number,
    notificationPublicId: string,
  ): Promise<{ success: boolean }> {
    const notification = await this.notificationRepository.findOne({
      where: { public_id: notificationPublicId },
    })
    if (!notification) {
      throw new NotFoundException('Notification not found')
    }
    if (notification.recipient_id !== recipientId) {
      throw new ForbiddenException('You do not own this notification')
    }
    if (!notification.read) {
      notification.read = true
      await this.notificationRepository.save(notification)
      await this.invalidateUnreadCount(recipientId)
    }
    return { success: true }
  }

  async markAllAsRead(recipientId: number): Promise<{
    success: boolean
    markedCount: number
  }> {
    const result = await this.notificationRepository.update(
      { recipient_id: recipientId, read: false },
      { read: true },
    )
    const markedCount = result.affected ?? 0
    if (markedCount > 0) {
      await this.invalidateUnreadCount(recipientId)
    }
    return { success: true, markedCount }
  }

  async deleteNotification(
    recipientId: number,
    notificationPublicId: string,
  ): Promise<{ success: boolean }> {
    const notification = await this.notificationRepository.findOne({
      where: { public_id: notificationPublicId },
    })
    if (!notification) {
      throw new NotFoundException('Notification not found')
    }
    if (notification.recipient_id !== recipientId) {
      throw new ForbiddenException('You do not own this notification')
    }
    await this.notificationRepository.remove(notification)
    await this.invalidateUnreadCount(recipientId)
    return { success: true }
  }

  async deleteNotificationByTarget(
    recipientId: number,
    actorId: number,
    type: NotificationType,
    targetType: 'post' | 'comment' | 'follow',
    targetId: number,
  ): Promise<void> {
    await this.notificationRepository.delete({
      recipient_id: recipientId,
      actor_id: actorId,
      type,
      target_type: targetType,
      target_id: targetId,
    })
    await this.invalidateUnreadCount(recipientId)
  }

  async clearNotifications(recipientId: number): Promise<{
    success: boolean
    deletedCount: number
  }> {
    const result = await this.notificationRepository.delete({
      recipient_id: recipientId,
    })
    const deletedCount = result.affected ?? 0
    if (deletedCount > 0) {
      await this.invalidateUnreadCount(recipientId)
    }
    return { success: true, deletedCount }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */

  private async getUnreadCountCached(recipientId: number): Promise<number> {
    const key = `notif:unread:${recipientId}`
    try {
      const cached = await this.redis.get(key)
      if (cached !== null) {
        return Number(cached)
      }
    } catch {
      // Fall through to DB if Redis is unavailable.
    }
    const count = await this.notificationRepository.count({
      where: { recipient_id: recipientId, read: false },
    })
    try {
      await this.redis.set(key, String(count), 'EX', UNREAD_CACHE_TTL_SECONDS)
    } catch {
      // Ignore Redis write failures.
    }
    return count
  }

  private async invalidateUnreadCount(recipientId: number): Promise<void> {
    const key = `notif:unread:${recipientId}`
    try {
      await this.redis.del(key)
    } catch {
      // Ignore Redis failures.
    }
  }

  private toDto(notification: Notification): NotificationDto {
    const actorName = notification.actor
      ? (notification.actor.full_name ?? notification.actor.username)
      : 'Someone'
    const text =
      notification.type === 'like' ? `${actorName} liked your post`
      : notification.type === 'comment' ? `${actorName} commented on your post`
      : notification.type === 'comment_reply' ? `${actorName} replied to your comment`
      : notification.type === 'follow' ? `${actorName} started following you`
      : notification.type === 'follow_request' ? `${actorName} requested to follow you`
      : notification.type === 'follow_accepted' ? `${actorName} accepted your follow request`
      : notification.type === 'mention' ? `${actorName} mentioned you`
      : notification.type === 'live_started' ? `${actorName} went live`
      : 'New activity'
    return {
      id: notification.public_id,
      type: notification.type,
      text,
      actor: notification.actor
        ? {
            id: notification.actor.public_id,
            username: notification.actor.username,
            name: notification.actor.full_name,
            avatarUrl: notification.actor.avatar_storage_key ?? null,
            isVerified: notification.actor.is_verified,
          }
        : null,
      target_type: notification.target_type,
      target_id: notification.target_id,
      post_id: notification.post_id,
      comment_id: notification.comment_id,
      follow_id: notification.follow_id,
      read: notification.read,
      created_at: notification.created_at,
      metadata: notification.metadata,
    }
  }

}
