import {
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { PostEvent, PostEventType } from '../posts/entities/post-event.entity'
import { PostView } from '../posts/entities/post-view.entity'
import { InterestService } from './interest.service'
import { ForYouSnapshotService } from './for-you-snapshot.service'
import { User } from '../users/entities/user.entity'
import { Block } from '../users/entities/block.entity'
import { Follow } from '../follows/entities/follow.entity'
import { StorageService } from '../storage/storage.service'

@Injectable()
export class FeedService {
  private readonly logger = new Logger(FeedService.name)
  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly mediaRepository: Repository<PostMedia>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(PostEvent)
    private readonly postEventRepository: Repository<PostEvent>,
    @InjectRepository(PostView)
    private readonly postViewRepository: Repository<PostView>,
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
    private readonly interestService: InterestService,
    private readonly forYouSnapshot: ForYouSnapshotService,
  ) {}

  async getForYouFeed(viewerId: number | null, cursor?: string, limit = 10, sessionId?: string) {
    const take = Math.min(Math.max(limit, 1), 20)

    const { orderedIds, snapId, pos, restarted } = await this.forYouSnapshot.buildSnapshot(viewerId, cursor, sessionId)
    const { pageIds, nextPos, exhausted } = await this.forYouSnapshot.fillPage(orderedIds, pos, take, viewerId)

    const posts = await this.dataSource.getRepository(Post).find({
      where: { id: In(pageIds) },
      relations: { user: true },
    }).catch(() => [] as Post[])
    const postById = new Map(posts.map(p => [Number(p.id), p]))
    const items = pageIds.map(id => postById.get(id)).filter(Boolean) as Post[]

    let followedIds: number[] = []
    if (viewerId) {
      const follows = await this.followRepository.find({ where: { follower_id: viewerId, status: 'accepted' as any } })
      followedIds = follows.map((f) => f.following_id)
    }

    // Batch load media
    const postIds = items.map((p) => p.id)
    const mediaList = postIds.length > 0
      ? await this.mediaRepository.find({ where: { post_id: In(postIds), processing_status: 'completed', media_type: 'video' }, order: { display_order: 'ASC' } })
      : []
    const mediaByPost = new Map<number, PostMedia[]>()
    for (const m of mediaList) {
      const pid = Number(m.post_id)
      if (!mediaByPost.has(pid)) mediaByPost.set(pid, [])
      mediaByPost.get(pid)!.push(m)
    }

    // Batch like/save status for viewer
    let likedSet = new Set<number>()
    let savedSet = new Set<number>()
    if (viewerId && postIds.length > 0) {
      const likes = await this.dataSource.getRepository('likes').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => [])
      likedSet = new Set((likes as any[]).map((l) => Number(l.post_id)))
      const saves = await this.dataSource.getRepository('saves').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => [])
      savedSet = new Set((saves as any[]).map((s) => Number(s.post_id)))
    }

    // Batch share/save counts + hashtags (parity with the following feed shape)
    const shareCountByPost = new Map<number, number>()
    const saveCountByPost = new Map<number, number>()
    const hashtagsByPost = new Map<number, string[]>()
    if (postIds.length > 0) {
      const [shareRows, saveRows, hashtagRows] = await Promise.all([
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM shares WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM saves WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        this.dataSource.query(`SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`, [postIds]).catch(() => [] as any[]),
      ])
      for (const r of shareRows as any[]) shareCountByPost.set(Number(r.post_id), Number(r.c))
      for (const r of saveRows as any[]) saveCountByPost.set(Number(r.post_id), Number(r.c))
      for (const r of hashtagRows as any[]) {
        const pid = Number(r.post_id)
        if (!hashtagsByPost.has(pid)) hashtagsByPost.set(pid, [])
        hashtagsByPost.get(pid)!.push(String(r.name))
      }
    }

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
        media: await Promise.all(media.map(async (m) => ({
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

    const hasMore = !exhausted && nextPos < orderedIds.length
    const nextCursor = hasMore && items.length > 0 && snapId
      ? Buffer.from(JSON.stringify({ s: snapId, p: nextPos })).toString('base64')
      : null

    return { items: feedItems, nextCursor, hasMore, snapshotRestarted: restarted }
  }

  private static readonly EVENT_TYPES = new Set<PostEventType>(['impression', 'progress', 'complete', 'replay', 'skip', 'not_interested'])
  private static readonly UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/

  /**
   * POST /feed/events — durable, idempotent event ledger.
   * post_events.event_id UNIQUE is the final idempotency guarantee;
   * post_views rows are upserted monotonically per (viewer, post, session).
   */
  async recordFeedEvents(viewerId: number | null, body: { sessionId?: string; events?: any[] }) {
    const sessionId = String(body?.sessionId || '')
    const events = Array.isArray(body?.events) ? body.events : []
    if (!FeedService.UUID_RE.test(sessionId)) return { accepted: 0, rejected: events.length }

    const valid = events
      .filter((e) => e && FeedService.EVENT_TYPES.has(e.type) && FeedService.UUID_RE.test(String(e.eventId || e.event_id || '')) && Number.isFinite(Number(e.postId ?? e.post_id)))
      .slice(0, 100)
    if (!valid.length) return { accepted: 0, rejected: events.length - valid.length }

    const postIds = [...new Set(valid.map((e) => Number(e.postId ?? e.post_id)))]

    return this.dataSource.transaction(async (manager) => {
      let accepted = 0
      const insertedEvents: PostEvent[] = []
      for (const e of valid) {
        const postId = Number(e.postId ?? e.post_id)
        const type = e.type as PostEventType
        const watchSeconds = e.watchSeconds ?? e.watch_seconds
        const completionPct = e.completionPct ?? e.completion_pct
        const mediaDuration = e.mediaDuration ?? e.media_duration
        const eventId = String(e.eventId ?? e.event_id)
        const inserted = await manager.query(
          `INSERT INTO post_events (event_id, post_id, user_id, session_id, type, watch_seconds, completion_pct, media_duration)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (event_id) DO NOTHING RETURNING *`,
          [eventId, postId, viewerId, sessionId, type,
            watchSeconds != null ? Number(watchSeconds) : null,
            completionPct != null ? Number(completionPct) : null,
            mediaDuration != null ? Number(mediaDuration) : null],
        )
        if (inserted.length) {
          accepted++
          insertedEvents.push(inserted[0])
        }
      }

      // Monotonic post_views upsert for watch-bearing events
      for (const e of valid) {
        const postId = Number(e.postId ?? e.post_id)
        const watch = e.watchSeconds ?? e.watch_seconds
        const pct = e.completionPct ?? e.completion_pct
        if (watch == null && pct == null) continue
        const ws = watch != null ? Number(watch) : null
        const cp = pct != null ? Number(pct) : null
        if (viewerId) {
          await manager.query(
            `INSERT INTO post_views (post_id, user_id, session_id, watch_duration_seconds, completion_percentage, viewed_at)
             VALUES ($1,$2,$3,$4,$5, now())
             ON CONFLICT (post_id, user_id, session_id) WHERE user_id IS NOT NULL AND session_id IS NOT NULL DO UPDATE SET
               watch_duration_seconds = GREATEST(post_views.watch_duration_seconds, EXCLUDED.watch_duration_seconds),
               completion_percentage = GREATEST(post_views.completion_percentage, EXCLUDED.completion_percentage),
               viewed_at = now()`,
            [postId, viewerId, sessionId, ws, cp],
          ).catch(() => {})
        } else {
          await manager.query(
            `INSERT INTO post_views (post_id, user_id, session_id, watch_duration_seconds, completion_percentage, viewed_at)
             VALUES ($1,NULL,$2,$3,$4, now())
             ON CONFLICT (post_id, session_id) WHERE user_id IS NULL AND session_id IS NOT NULL DO UPDATE SET
               watch_duration_seconds = GREATEST(post_views.watch_duration_seconds, EXCLUDED.watch_duration_seconds),
               completion_percentage = GREATEST(post_views.completion_percentage, EXCLUDED.completion_percentage),
               viewed_at = now()`,
            [postId, sessionId, ws, cp],
          ).catch(() => {})
        }
      }

      // Interest scoring for newly inserted events only (idempotent via event set)
      if (viewerId && insertedEvents.length) {
        try {
          const dimsByPost = await this.interestService.getDimensionsForPosts(manager, postIds)
          const typed = insertedEvents.map((r: any) => ({ ...r, type: r.type as PostEventType })) as PostEvent[]
          await this.interestService.applyEventScores(manager, typed, dimsByPost)
        } catch (err) {
          this.logger.warn(`interest scoring skipped: ${(err as Error).message}`)
        }
      }

      return { accepted, rejected: events.length - accepted }
    })
  }

  private async signGet(objectKey: string): Promise<string | null> {
    try {
      const { url } = await this.storageService.presignGet(objectKey, 3600)
      return url
    } catch {
      return null
    }
  }

  private encodeCursor(createdAt: Date | null, id: number): string {
    return Buffer.from(JSON.stringify({ p: createdAt ? new Date(createdAt).toISOString() : null, i: id })).toString('base64')
  }

  private decodeCursor(cursor: string): [Date | null, number | null] {
    try {
      const parsed = JSON.parse(Buffer.from(cursor, 'base64').toString('utf8'))
      return [parsed.p ? new Date(parsed.p) : null, Number.isFinite(parsed.i) ? Number(parsed.i) : null]
    } catch {
      return [null, null]
    }
  }
}
