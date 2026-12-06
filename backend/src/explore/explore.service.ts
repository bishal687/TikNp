import {
  Injectable,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { User } from '../users/entities/user.entity'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { Block } from '../users/entities/block.entity'
import { Follow } from '../follows/entities/follow.entity'
import { StorageService } from '../storage/storage.service'

@Injectable()
export class ExploreService {
  private readonly logger = new Logger(ExploreService.name)

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly mediaRepository: Repository<PostMedia>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Hashtag)
    private readonly hashtagRepository: Repository<Hashtag>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly storageService: StorageService,
  ) {}

  /* ------------------------------------------------------------------ */
  /* Overview                                                           */
  /* ------------------------------------------------------------------ */

  async getOverview(viewerId: number | null) {
    const [trendingPosts, trendingHashtags, popularCreators] = await Promise.all([
      this.getTrendingPosts(viewerId, undefined, 8),
      this.getTrendingHashtags(8),
      this.getPopularCreators(viewerId, undefined, 8),
    ])
    return {
      trendingPosts: trendingPosts.items,
      trendingHashtags,
      popularCreators: popularCreators.items,
    }
  }

  /* ------------------------------------------------------------------ */
  /* Trending posts                                                     */
  /* ------------------------------------------------------------------ */

  async getTrendingPosts(viewerId: number | null, cursor?: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 50)

    let blockedIds: number[] = []
    if (viewerId) {
      const blocks = await this.blockRepository.find({ where: [{ blocker_id: viewerId }, { blocked_id: viewerId }] })
      blockedIds = blocks.map((b) => (b.blocker_id === viewerId ? b.blocked_id : b.blocker_id))
    }

    const qb = this.dataSource.createQueryBuilder(Post, 'p')
      .leftJoinAndSelect('p.user', 'u')
      .where("p.status = 'published'")
      .andWhere('p.deleted_at IS NULL')
      .andWhere('u.deleted_at IS NULL')
      .andWhere("u.account_status = 'active'")

    if (blockedIds.length > 0) {
      qb.andWhere('p.user_id NOT IN (:...blockedIds)', { blockedIds })
    }

    if (cursor) {
      const [score, id] = this.decodeCursor(cursor)
      // cursor encodes a composite score+id; fall back to id-only
      if (id !== null) {
        qb.andWhere('p.id < :id', { id })
      }
    }

    // Ranking: engagement score = likes + comments*2 + views/100, recency boost
    if (typeof qb.addSelect === 'function') {
      qb.addSelect('(p.likes_count + p.comments_count * 2 + p.views_count / 100)', 'score')
    }
    qb.orderBy('score', 'DESC')
    qb.addOrderBy('p.published_at', 'DESC')
    qb.take(take + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const items = hasMore ? raw.slice(0, take) : raw

    const postIds = items.map((p) => p.id)
    const mediaList = postIds.length > 0
      ? await this.mediaRepository.find({ where: { post_id: In(postIds) }, order: { display_order: 'ASC' } })
      : []
    const mediaByPost = new Map<number, any[]>()
    for (const m of mediaList) {
      if (!mediaByPost.has(m.post_id)) mediaByPost.set(m.post_id, [])
      mediaByPost.get(m.post_id)!.push(m)
    }

    let likedSet = new Set<number>()
    let savedSet = new Set<number>()
    const shareCountByPost = new Map<number, number>()
    const saveCountByPost = new Map<number, number>()
    const hashtagsByPost = new Map<number, string[]>()
    if (postIds.length > 0) {
      const [likeRows, saveRowsViewer, shareRows, saveRows, hashtagRows] = await Promise.all([
        viewerId ? this.dataSource.getRepository('likes').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => []) : Promise.resolve([]),
        viewerId ? this.dataSource.getRepository('saves').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => []) : Promise.resolve([]),
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM shares WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM saves WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        this.dataSource.query(`SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`, [postIds]).catch(() => [] as any[]),
      ])
      likedSet = new Set((likeRows as any[]).map((l) => Number(l.post_id)))
      savedSet = new Set((saveRowsViewer as any[]).map((s) => Number(s.post_id)))
      for (const r of shareRows as any[]) shareCountByPost.set(Number(r.post_id), Number(r.c))
      for (const r of saveRows as any[]) saveCountByPost.set(Number(r.post_id), Number(r.c))
      for (const r of hashtagRows as any[]) {
        const pid = Number(r.post_id)
        if (!hashtagsByPost.has(pid)) hashtagsByPost.set(pid, [])
        hashtagsByPost.get(pid)!.push(String(r.name))
      }
    }

    const followedIds = viewerId
      ? (await this.followRepository.find({ where: { follower_id: viewerId, status: 'accepted' } })).map((f) => f.following_id)
      : []

    const feedItems = await Promise.all(items.map(async (p) => {
      const media = mediaByPost.get(p.id) ?? []
      return {
        id: p.public_id,
        caption: p.caption,
        createdAt: p.created_at,
        publishedAt: p.published_at,
        visibility: p.visibility,
        likesCount: p.likes_count,
        commentsCount: p.comments_count,
        viewsCount: p.views_count,
        sharesCount: shareCountByPost.get(p.id) ?? 0,
        savesCount: saveCountByPost.get(p.id) ?? 0,
        creator: {
          id: p.user.public_id,
          username: p.user.username,
          name: p.user.full_name,
          displayName: p.user.full_name,
          avatarUrl: p.user.avatar_storage_key ? `/api/v1/media/${p.user.avatar_storage_key}` : null,
          isVerified: p.user.is_verified,
        },
        isLiked: likedSet.has(p.id),
        isSaved: savedSet.has(p.id),
        isFollowing: followedIds.includes(p.user_id),
        hashtags: hashtagsByPost.get(p.id) ?? [],
        media: await Promise.all(media.map(async (m: any) => ({
          id: m.public_id,
          type: m.media_type,
          mimeType: m.mime_type,
          url: await this.signGet(m.storage_key),
          thumbnailUrl: m.thumbnail_key ? await this.signGet(m.thumbnail_key) : null,
          width: m.width,
          height: m.height,
          durationSeconds: m.duration_seconds ? Number(m.duration_seconds) : null,
          displayOrder: m.display_order,
          processingStatus: m.processing_status,
        }))),
      }
    }))

    const nextCursor = hasMore && items.length > 0 ? this.encodeCursor(items[items.length - 1].id) : null
    return { items: feedItems, nextCursor, hasMore }
  }

  /* ------------------------------------------------------------------ */
  /* Trending hashtags                                                  */
  /* ------------------------------------------------------------------ */

  async getTrendingHashtags(limit = 20) {
    const hashtags = await this.hashtagRepository.find({
      order: { usage_count: 'DESC' },
      take: Math.min(Math.max(limit, 1), 50),
    })
    return hashtags.map((h) => ({ tag: `#${h.name}`, name: h.name, usageCount: h.usage_count }))
  }

  /* ------------------------------------------------------------------ */
  /* Popular creators                                                   */
  /* ------------------------------------------------------------------ */

  async getPopularCreators(viewerId: number | null, cursor?: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 50)

    let blockedIds: number[] = []
    if (viewerId) {
      const blocks = await this.blockRepository.find({ where: [{ blocker_id: viewerId }, { blocked_id: viewerId }] })
      blockedIds = blocks.map((b) => (b.blocker_id === viewerId ? b.blocked_id : b.blocker_id))
    }

    let followedIds: number[] = []
    if (viewerId) {
      const follows = await this.followRepository.find({ where: { follower_id: viewerId, status: 'accepted' } })
      followedIds = follows.map((f) => f.following_id)
    }

    const qb = this.dataSource.createQueryBuilder(User, 'u')
      .where('u.deleted_at IS NULL')
      .andWhere("u.account_status = 'active'")
      .andWhere('u.is_private = false')

    if (blockedIds.length > 0) {
      qb.andWhere('u.id NOT IN (:...blockedIds)', { blockedIds })
    }

    qb.orderBy('u.created_at', 'DESC')
    qb.take(take + 1)

    if (cursor) {
      const id = parseInt(cursor, 10)
      if (!isNaN(id)) qb.andWhere('u.id < :id', { id })
    }

    const users = await qb.getMany()
    const hasMore = users.length > take
    const items = hasMore ? users.slice(0, take) : users

    const userIds = items.map((u) => u.id)
    const followerCountByUser = new Map<number, number>()
    if (userIds.length > 0) {
      const rows = await this.dataSource.query(
        `SELECT following_id, count(*)::int AS c FROM follows WHERE following_id = ANY($1) AND status = 'accepted' GROUP BY following_id`,
        [userIds],
      ).catch(() => [] as any[])
      for (const r of rows as any[]) followerCountByUser.set(Number(r.following_id), Number(r.c))
    }

    return {
      items: items.map((u) => ({
        id: u.public_id,
        username: u.username,
        name: u.full_name,
        displayName: u.full_name,
        avatarUrl: u.avatar_storage_key ? `/api/v1/media/${u.avatar_storage_key}` : null,
        isVerified: u.is_verified,
        followersCount: followerCountByUser.get(u.id) ?? 0,
        isFollowing: followedIds.includes(u.id),
      })),
      nextCursor: hasMore && items.length > 0 ? String(items[items.length - 1].id) : null,
      hasMore,
    }
  }

  private async signGet(objectKey: string): Promise<string | null> {
    try {
      const { url } = await this.storageService.presignGet(objectKey, 3600)
      return url
    } catch {
      return null
    }
  }

  private encodeCursor(id: number): string {
    return String(id)
  }

  private decodeCursor(cursor: string): [null, number | null] {
    const id = parseInt(cursor, 10)
    return [null, isNaN(id) ? null : id]
  }
}
