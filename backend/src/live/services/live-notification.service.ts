import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { NotificationsService } from '../../notifications/notifications.service'
import { NotificationType } from '../../notifications/entities/notification.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { LiveSession } from '../entities/live-session.entity'

@Injectable()
export class LiveNotificationService {
  constructor(
    private readonly notifications: NotificationsService,
    @InjectRepository(Follow) private readonly follows: Repository<Follow>,
  ) {}

  async notifyLiveStarted(session: LiveSession) {
    if (session.visibility === 'private') return { notified: 0 }
    const creatorId = Number(session.creator_id)
    const followers = await this.follows.createQueryBuilder('f')
      .innerJoin(User, 'recipient', 'recipient.id = f.follower_id')
      .where('f.following_id = :creatorId', { creatorId })
      .andWhere('f.status = :status', { status: 'accepted' })
      .andWhere('recipient.account_status = :accountStatus', { accountStatus: 'active' })
      .andWhere('recipient.deleted_at IS NULL')
      .andWhere(`NOT EXISTS (
        SELECT 1 FROM blocks b1
        WHERE b1.blocker_id = recipient.id AND b1.blocked_id = :creatorId
      )`)
      .andWhere(`NOT EXISTS (
        SELECT 1 FROM blocks b2
        WHERE b2.blocker_id = :creatorId AND b2.blocked_id = recipient.id
      )`)
      .select('recipient.id', 'id')
      .getRawMany<{ id: string }>()

    const cfg = session.config || {}
    let notified = 0
    for (let offset = 0; offset < followers.length; offset += 25) {
      const batch = followers.slice(offset, offset + 25)
      await Promise.all(batch.map(async follower => {
        try {
          await this.notifications.createNotification({
            actorId: creatorId,
            recipientId: Number(follower.id),
            type: NotificationType.LIVE_STARTED,
            targetType: 'live',
            targetId: Number(session.id),
            liveSessionId: Number(session.id),
            metadata: {
              session_public_id: session.public_id,
              title: session.title,
              category: typeof cfg.category === 'string' ? cfg.category : null,
              thumbnailUrl: typeof cfg.thumbnailUrl === 'string' ? cfg.thumbnailUrl : null,
              scheduledAt: session.scheduled_at,
            },
          })
          notified++
        } catch (err: any) {
          if (err?.code !== '23505') throw err
        }
      }))
    }
    return { notified }
  }
}
