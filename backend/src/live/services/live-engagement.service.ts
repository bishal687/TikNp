import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { LiveReaction } from '../entities/live-reaction.entity'
import { LiveSession } from '../entities/live-session.entity'
import { LiveSessionStatus } from '../enums/live.enums'
import { LiveSessionsService } from './live-sessions.service'

@Injectable()
export class LiveEngagementService {
  constructor(
    @InjectRepository(LiveReaction) private readonly reactions: Repository<LiveReaction>,
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    private readonly live: LiveSessionsService,
  ) {}

  async setHeart(publicId: string, userId: string, active: boolean) {
    const viewerId = Number(userId)
    if (!Number.isSafeInteger(viewerId) || viewerId <= 0) {
      throw new ForbiddenException('A valid authenticated user is required')
    }
    await this.live.getSession(publicId, userId)

    const result = await this.sessions.manager.transaction(async manager => {
      const session = await manager.findOne(LiveSession, {
        where: { public_id: publicId },
        lock: { mode: 'pessimistic_write' },
      })
      if (!session) throw new NotFoundException('Live session not found')
      if (session.status !== LiveSessionStatus.LIVE) {
        throw new ConflictException('Reactions are available only while a session is live')
      }

      const where = { live_session_id: session.id, user_id: userId, reaction: 'heart' } as any
      const existing = await manager.findOne(LiveReaction, { where })
      if (active && !existing) {
        await manager.save(LiveReaction, manager.create(LiveReaction, where))
      } else if (!active && existing) {
        await manager.remove(existing)
      }
      const totalHearts = await manager.count(LiveReaction, { where: { live_session_id: session.id, reaction: 'heart' } as any })
      session.total_hearts = totalHearts
      await manager.save(session)
      return totalHearts
    })

    return { sessionId: publicId, reaction: 'heart', active, reacted: active, totalHearts: result }
  }

  async getHeartState(publicId: string, userId?: string) {
    const session = await this.live.getSession(publicId, userId)
    const entity = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!entity) throw new NotFoundException('Live session not found')
    const viewerId = userId ? Number(userId) : 0
    const reacted = Number.isSafeInteger(viewerId) && viewerId > 0
      ? !!(await this.reactions.findOne({ where: { live_session_id: entity.id, user_id: String(viewerId), reaction: 'heart' } as any }))
      : false
    return { sessionId: publicId, reaction: 'heart', reacted, totalHearts: session.totalHearts || 0 }
  }
}
