import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { GiftSend } from '../../gifts/entities/gift-send.entity'
import { LiveSession } from '../entities/live-session.entity'
import { User } from '../../users/entities/user.entity'
import { LiveGateway } from '../live.gateway'

const MAX_LIMIT = 50

@Injectable()
export class LiveLeaderboardService {
  constructor(
    @InjectRepository(GiftSend) private readonly sends: Repository<GiftSend>,
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly gateway: LiveGateway,
    private readonly dataSource: DataSource,
  ) {}

  private async sessionOr404(publicId: string) {
    const s = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!s) throw new (await import('@nestjs/common')).NotFoundException('LIVE session not found')
    return s
  }

  /** Aggregate committed gift_sends — DB-side GROUP BY, public IDs only. */
  private base(sessionInternalId?: number, creatorInternalId?: number) {
    const qb = this.sends.createQueryBuilder('gs')
      .innerJoin('gs.sender', 'u')
      .select('u.public_id', 'senderPublicId')
      .addSelect('u.username', 'username')
      .addSelect('u.avatar_storage_key', 'avatarKey')
      .addSelect('COUNT(gs.id)', 'giftCount')
      .addSelect('COALESCE(SUM(gs.coin_amount),0)', 'totalCoins')
      .addSelect('MAX(gs.created_at)', 'lastGiftAt')
      .groupBy('u.public_id').addGroupBy('u.username').addGroupBy('u.avatar_storage_key')
      .orderBy('totalCoins', 'DESC').addOrderBy('giftCount', 'DESC').addOrderBy('senderPublicId', 'ASC')
    if (sessionInternalId) qb.where('gs.session_id = :sid', { sid: sessionInternalId })
    if (creatorInternalId) qb.where('gs.creator_id = :cid', { cid: creatorInternalId })
    return qb
  }

  async sessionLeaderboard(sessionPublicId: string, page = 1, limit = 20) {
    const session = await this.sessionOr404(sessionPublicId)
    const take = Math.min(Math.max(1, limit), MAX_LIMIT)
    const skip = (Math.max(1, page) - 1) * take
    const rows = await this.base(Number(session.id)).limit(take).offset(skip).getRawMany()
    const total = await this.countGroups(Number(session.id))
    return {
      items: rows.map((r: any, i: number) => ({ rank: skip + i + 1, senderId: r.senderPublicId, username: r.username ?? 'user', avatarUrl: r.avatarKey ?? null, giftCount: Number(r.giftCount), totalCoins: Number(r.totalCoins), lastGiftAt: r.lastGiftAt })),
      page: Math.max(1, page), limit: take, total,
    }
  }

  async creatorSupporters(creatorPublicId: string, page = 1, limit = 20) {
    const creator = await this.users.findOne({ where: { public_id: creatorPublicId } as any })
    if (!creator) throw new (await import('@nestjs/common')).NotFoundException('Creator not found')
    const take = Math.min(Math.max(1, limit), MAX_LIMIT)
    const skip = (Math.max(1, page) - 1) * take
    const rows = await this.base(undefined, Number(creator.id)).limit(take).offset(skip).getRawMany()
    const total = await this.countGroups(undefined, Number(creator.id))
    return {
      items: rows.map((r: any, i: number) => ({ rank: skip + i + 1, supporterId: r.senderPublicId, username: r.username ?? 'user', avatarUrl: r.avatarKey ?? null, giftCount: Number(r.giftCount), totalCoins: Number(r.totalCoins), lastGiftAt: r.lastGiftAt })),
      page: Math.max(1, page), limit: take, total,
    }
  }

  /** Count distinct senders — grouped getCount() is unreliable in TypeORM. */
  private async countGroups(sessionInternalId?: number, creatorInternalId?: number) {
    const params: number[] = []
    let where = ''
    if (sessionInternalId) { params.push(sessionInternalId); where += ` AND gs.session_id = $${params.length}` }
    if (creatorInternalId) { params.push(creatorInternalId); where += ` AND gs.creator_id = $${params.length}` }
    const row = await this.dataSource.query(
      `SELECT COUNT(*)::int AS c FROM (SELECT 1 FROM gift_sends gs WHERE TRUE${where} GROUP BY gs.sender_id) t`,
      params,
    )
    return Number(Array.isArray(row) ? row[0]?.c : row?.c ?? 0)
  }

  async sessionSummary(sessionPublicId: string) {
    const session = await this.sessionOr404(sessionPublicId)
    const [row, topRows] = await Promise.all([
      this.sends.createQueryBuilder('gs')
        .select('COUNT(gs.id)', 'totalSends').addSelect('COALESCE(SUM(gs.coin_amount),0)', 'totalCoins').addSelect('COUNT(DISTINCT gs.sender_id)', 'uniqueGifters')
        .where('gs.session_id = :sid', { sid: Number(session.id) }).getRawOne(),
      this.base(Number(session.id)).limit(10).getRawMany(),
    ])
    const items = topRows.map((r: any, i: number) => ({
      rank: i + 1,
      senderId: r.senderPublicId,
      username: r.username ?? 'user',
      displayName: r.username ?? 'user',
      avatarUrl: r.avatarKey ?? null,
      giftCount: Number(r.giftCount),
      totalCoins: Number(r.totalCoins),
      coinsContributed: Number(r.totalCoins),
      lastGiftAt: r.lastGiftAt,
    }))
    return {
      sessionId: session.public_id,
      totalSends: Number(row?.totalSends ?? 0),
      totalCoins: Number(row?.totalCoins ?? 0),
      uniqueGifters: Number(row?.uniqueGifters ?? 0),
      // Frontend supporter panels read items/topSupporters from this endpoint.
      items,
      topSupporters: items,
      leaderboard: { items, page: 1, limit: 10, total: items.length },
    }
  }

  /** Lightweight invalidation signal after committed gift — clients refetch. */
  notifySessionGift(sessionPublicId: string) {
    try { this.gateway.emitGoalEvent?.(sessionPublicId, 'live.leaderboard.updated', { sessionId: sessionPublicId, updatedAt: new Date().toISOString() }) } catch {}
  }
}
