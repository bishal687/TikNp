import { Injectable, Logger } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, In } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'
import { Post } from '../posts/entities/post.entity'
import { ForYouRankingService } from './for-you-ranking.service'
import { Follow } from '../follows/entities/follow.entity'
import { applyPostVisibility } from '../common/privacy/content-visibility'
import { randomUUID } from 'crypto'

@Injectable()
export class ForYouSnapshotService {
  private readonly logger = new Logger(ForYouSnapshotService.name)
  private readonly redis: Redis

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly forYouRanking: ForYouRankingService,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
  ) {
    this.redis = new Redis({
      host: this.configService.get('redis.host', 'localhost'),
      port: this.configService.get('redis.port', 6379),
      password: this.configService.get('redis.password'),
      maxRetriesPerRequest: 1,
    })
    this.redis.on('error', () => { /* best-effort cache */ })
  }

  /**
   * Build (or load from cache) a ranked snapshot of For You candidate post IDs.
   * Returns ordered IDs, snapshot id, resume position, and whether a fresh snapshot was started.
   */
  async buildSnapshot(viewerId: number | null, cursor?: string, sessionId?: string): Promise<{
    orderedIds: number[]
    snapId: string | null
    pos: number
    restarted: boolean
  }> {
    const sidOk = typeof sessionId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(sessionId)
    const viewerKey = viewerId ? `u:${viewerId}` : sidOk ? `a:${sessionId}` : `a:req:${randomUUID()}`
    const SNAP_TTL = 180

    let orderedIds: number[] = []
    let snapId: string | null = null
    let pos = 0
    let snapshotRestarted = false

    if (cursor) {
      try {
        const parsed = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8'))
        if (parsed && typeof parsed.s === 'string' && Number.isInteger(parsed.p) && parsed.p >= 0) {
          snapId = parsed.s
          pos = parsed.p
          const raw = await this.redis.get(`feed:foryou:${viewerKey}:${snapId}`)
          if (raw) orderedIds = JSON.parse(raw).map(Number)
        }
      } catch { /* malformed -> fresh snapshot below */ }
    }

    if (!orderedIds.length) {
      snapshotRestarted = !!cursor
      const candidates = await this.generateForYouCandidates(viewerId)
      const candidatePosts = await this.postRepository.find({ where: { id: In([...candidates.keys()]) } }).catch(() => [] as Post[])
      const scored = await this.forYouRanking.rank(viewerId, candidatePosts)
      for (const p of candidatePosts) (p as any).sources = candidates.get(Number(p.id)) ?? []
      const sorted = this.forYouRanking.sortCandidates(candidatePosts, scored)
      const rerankedIds = await this.forYouRanking.rerank(viewerId, sorted as any, scored)
      const order = new Map(rerankedIds.map((id, i) => [Number(id), i]))
      orderedIds = [...candidates.keys()].sort((a, b) => (order.get(a) ?? 9999) - (order.get(b) ?? 9999))
      snapId = randomUUID()
      try { await this.redis.set(`feed:foryou:${viewerKey}:${snapId}`, JSON.stringify(orderedIds), 'EX', SNAP_TTL) } catch {}
      pos = 0
    }

    return { orderedIds, snapId, pos, restarted: snapshotRestarted }
  }

  /**
   * Consume snapshot positions, revalidate eligibility, bounded refill.
   * Returns the page of post IDs, next cursor position, and exhaustion flag.
   */
  async fillPage(
    orderedIds: number[],
    pos: number,
    take: number,
    viewerId: number | null,
  ): Promise<{
    pageIds: number[]
    nextPos: number
    exhausted: boolean
  }> {
    const pageIds: number[] = []
    let cursorPos = pos
    let exhausted = false
    for (let iter = 0; iter < 3 && pageIds.length < take && cursorPos < orderedIds.length; iter++) {
      const window = orderedIds.slice(cursorPos, cursorPos + take * 3)
      if (!window.length) break
      const qb = this.dataSource.createQueryBuilder(Post, 'p')
        .leftJoinAndSelect('p.user', 'u')
        .where('p.id IN (:...window)', { window })
        .andWhere("p.status = 'published'")
        .andWhere('p.deleted_at IS NULL')
      applyPostVisibility(qb, 'p', 'u', viewerId)
      const eligible = await qb.getMany().catch(() => [] as Post[])
      const byId = new Map(eligible.map(p => [Number(p.id), p]))
      for (const id of window) {
        if (pageIds.length >= take) break
        const p = byId.get(Number(id))
        if (p) pageIds.push(Number(id))
        cursorPos++
      }
      if (cursorPos >= orderedIds.length) exhausted = true
    }
    return { pageIds, nextPos: cursorPos, exhausted }
  }

  /**
   * Phase 3.2 — bounded candidate generation for For You.
   * Union of labeled sources, deduped by post id, capped at 300.
   */
  private async generateForYouCandidates(viewerId: number | null): Promise<Map<number, string[]>> {
    const LIMITS = { interest: 150, fresh: 100, quality: 100, followed: 50, explore: 50 }
    const POOL_CAP = 300
    const out = new Map<number, string[]>()
    const add = (id: number, src: string) => {
      const k = Number(id)
      if (!out.has(k)) out.set(k, [])
      if (!out.get(k)!.includes(src)) out.get(k)!.push(src)
    }

    const videoExists = (alias: string) => `EXISTS (SELECT 1 FROM post_media pm WHERE pm.post_id = ${alias}.id AND pm.processing_status = 'completed' AND pm.media_type = 'video')`

    const baseQb = (alias = 'p') => {
      const qb = this.dataSource.createQueryBuilder(Post, alias)
        .leftJoinAndSelect(`${alias}.user`, 'u')
        .where(`${alias}.status = 'published'`)
        .andWhere(`${alias}.deleted_at IS NULL`)
        .andWhere(videoExists(alias))
      applyPostVisibility(qb, alias, 'u', viewerId)
      return qb
    }

    if (viewerId) {
      const interests = await this.dataSource.query(
        `SELECT dimension, dimension_key, score::float AS s FROM user_interest_scores WHERE user_id = $1 AND score > 0`, [viewerId],
      ).catch(() => [])
      const tagKeys = (interests as any[]).filter(r => r.dimension === 'hashtag').map(r => String(r.dimension_key).toLowerCase())
      const creatorKeys = (interests as any[]).filter(r => r.dimension === 'creator').map(r => Number(r.dimension_key))
      if (tagKeys.length || creatorKeys.length) {
        const conds: string[] = []
        const params: any[] = []
        if (tagKeys.length) { params.push(tagKeys); conds.push(`EXISTS (SELECT 1 FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = p.id AND LOWER(h.name) = ANY($${params.length}))`) }
        if (creatorKeys.length) { params.push(creatorKeys); conds.push(`p.user_id = ANY($${params.length})`) }
        const idRows = await this.dataSource.query(
          `SELECT DISTINCT p.id FROM posts p
           WHERE p.status = 'published' AND p.deleted_at IS NULL AND (${conds.join(' OR ')})
           ORDER BY p.published_at DESC LIMIT $${params.length + 1}`,
          [...params, LIMITS.interest],
        ).catch(() => [] as any[])
        const ids = (idRows as any[]).map(r => Number(r.id))
        if (ids.length) {
          const rows = await baseQb().andWhere('p.id IN (:...ids)', { ids }).getMany().catch(() => [] as Post[])
          for (const p of rows as Post[]) add(p.id, 'interest')
        }
      }
    }

    const fresh = await baseQb().orderBy('p.published_at', 'DESC').take(LIMITS.fresh).getMany().catch(() => [] as Post[])
    for (const p of fresh as Post[]) add(p.id, 'fresh')

    const quality = await baseQb()
      .andWhere(`p.published_at > now() - interval '7 days'`)
      .orderBy(`(p.likes_count + 2*p.comments_count) / GREATEST(p.views_count, 50)`, 'DESC')
      .addOrderBy('p.published_at', 'DESC')
      .take(LIMITS.quality).getMany().catch(() => [] as Post[])
    for (const p of quality as Post[]) add(p.id, 'quality')

    if (viewerId) {
      const followed = await this.followRepository.find({ where: { follower_id: viewerId, status: 'accepted' as any } })
      const fids = followed.map(f => f.following_id)
      if (fids.length) {
        const rows = await baseQb().andWhere('p.user_id IN (:...fids)', { fids })
          .orderBy('p.published_at', 'DESC').take(LIMITS.followed).getMany().catch(() => [] as Post[])
        for (const p of rows as Post[]) add(p.id, 'followed')
      }
    }

    const explore = await baseQb()
      .andWhere(`p.published_at > now() - interval '14 days'`)
      .orderBy('md5(p.id::text)', 'ASC')
      .take(LIMITS.explore).getMany().catch(() => [] as Post[])
    for (const p of explore as Post[]) add(p.id, 'explore')

    const priority = ['interest', 'followed', 'quality', 'fresh', 'explore']
    const seen = new Set<number>()
    const result = new Map<number, string[]>()
    for (const src of priority) {
      for (const [id, labels] of out) {
        if (labels.includes(src) && !seen.has(id) && result.size < POOL_CAP) {
          seen.add(id); result.set(id, labels)
        }
      }
    }
    return result
  }
}
