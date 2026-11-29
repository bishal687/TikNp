import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
  Optional,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import { Post } from '../entities/post.entity'
import { PostMedia } from '../entities/post-media.entity'
import { Like } from '../entities/like.entity'
import { Hashtag } from '../entities/hashtag.entity'
import { PostHashtag } from '../entities/post-hashtag.entity'
import { Mention } from '../entities/mention.entity'
import { Save } from '../entities/save.entity'
import { Share } from '../entities/share.entity'
import { PostView } from '../entities/post-view.entity'
import { Report } from '../entities/report.entity'
import { Comment } from '../entities/comment.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { PostStatus, Visibility, AccountStatus, FollowStatus } from '../../common/dto/enums.dto'
import {
  CreatePostDto,
  UploadMediaDto,
  UpdateDraftDto,
  PublishPostDto,
  MediaStatusResponse,
  MediaStatusItem,
  DraftDto,
  PublishResponse,
} from '../dto/create-post.dto'
import { StorageService } from '../../storage/storage.service'
import { MediaProcessingService, ProcessingStatus, MediaMetadata } from '../../media-processing/media-processing.service'
import { HashtagService } from '../../hashtags/services/hashtag.service'
import { randomUUID } from 'crypto'
import { NotificationsService } from '../../notifications/notifications.service'
import { InterestService } from '../../feed/interest.service'
import { NotificationType } from '../../notifications/entities/notification.entity'
import { applyPostVisibility, evaluatePostVisibility } from '../../common/privacy/content-visibility'

export interface FeedPost {
  id: string
  caption: string | null
  visibility: string
  publishedAt: Date | null
  likesCount: number
  commentsCount: number
  viewsCount: number
  sharesCount: number
  savesCount: number
  isLiked: boolean
  isSaved: boolean
  isFollowing: boolean
  creator: {
    id: string
    username: string
    displayName: string | null
    avatarUrl: string | null
    isVerified: boolean
  }
  media: Array<{
    id: string
    type: string
    url: string | null
    thumbnailUrl: string | null
    width: number | null
    height: number | null
    duration: string | null
    position: number
  }>
  hashtags: string[]
  mentions: Array<{
    userId: string
    username: string
    displayName: string | null
  }>
}

export interface FeedPagination {
  nextCursor: string | null
  hasMore: boolean
}

export interface FollowingFeedResponse {
  items: FeedPost[]
  pagination: FeedPagination
}

export interface PostDetailResponse {
  post: FeedPost | null
  isLiked: boolean
  isFollowing: boolean
  isBlocked: boolean
  canView: boolean
  viewError: string | null
}

@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name)
  private redisClient: import('ioredis').default | null = null

  private get redis(): import('ioredis').default | null {
    if (this.redisClient !== null) return this.redisClient
    try {
      const cfg = this.configService.get('redis') as { host: string; port: number; password?: string } | undefined
      if (!cfg?.host) { this.redisClient = null; return null }
      const Redis = require('ioredis')
      const client = new Redis({ host: cfg.host, port: cfg.port, password: cfg.password, lazyConnect: true, maxRetriesPerRequest: 1 })
      this.redisClient = client
      void client.connect().catch(() => {})
    } catch {
      this.redisClient = null
    }
    return this.redisClient
  }

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly postMediaRepository: Repository<PostMedia>,
    @InjectRepository(Like)
    private readonly likeRepository: Repository<Like>,
    @InjectRepository(Hashtag)
    private readonly hashtagRepository: Repository<Hashtag>,
    @InjectRepository(PostHashtag)
    private readonly postHashtagRepository: Repository<PostHashtag>,
  @InjectRepository(Mention)
  private readonly mentionRepository: Repository<Mention>,
  @InjectRepository(Save)
  private readonly saveRepository: Repository<Save>,
  @InjectRepository(Share)
  private readonly shareRepository: Repository<Share>,
  @InjectRepository(PostView)
  private readonly postViewRepository: Repository<PostView>,
  @InjectRepository(Report)
  private readonly reportRepository: Repository<Report>,
  @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
    private readonly mediaProcessingService: MediaProcessingService,
    private readonly hashtagService: HashtagService,
    private readonly configService: ConfigService,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly interestService?: InterestService,
  ) {}

  private get postConfig() {
    return this.configService.get('post') as {
      maxMediaPerPost: number
      minMediaPerPost: number
      maxCaptionLength: number
      maxMentions: number
      maxHashtags: number
      maxFileSizeBytes: number
      uploadExpiresInSeconds: number
      allowedImageMimeTypes: string[]
      allowedVideoMimeTypes: string[]
    }
  }

  async getFollowingFeed(
    viewerId: number,
    cursor: string | null,
    limit: number = 20,
  ): Promise<FollowingFeedResponse> {
    const take = Math.min(Math.max(limit, 1), 50)
    const SNAP_TTL = 120

    // ---- Snapshot cursor: {s: snapId, p: position} ----
    let snapId: string | null = null
    let pagePos = 0
    let snapshotIds: number[] | null = null
    if (cursor) {
      try {
        const c = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
        if (c?.s && typeof c.p === 'number') {
          snapId = String(c.s)
          pagePos = c.p
          if (this.redis) {
            const raw = await this.redis.get(`feed:fol:${viewerId}:${snapId}`).catch(() => null)
            if (raw) snapshotIds = JSON.parse(raw)
          }
        }
      } catch { /* invalid cursor -> fresh snapshot */ }
    }

    if (!snapshotIds) {
      const eligible = await this.buildCandidatePool(viewerId)
      const scored = await this.scoreAndRankCandidates(eligible, viewerId)
      const ordered = this.applyCreatorDiversity(scored)
      snapshotIds = ordered.map(s => Number(s.row.id))
      snapId = randomUUID()
      if (this.redis && snapshotIds.length) {
        await this.redis.set(`feed:fol:${viewerId}:${snapId}`, JSON.stringify(snapshotIds), 'EX', SNAP_TTL).catch(() => {})
      }
      pagePos = 0
    }

    // Page slice from snapshot
    const pageIds = (snapshotIds ?? []).slice(pagePos, pagePos + take)
    const hasMore = (snapshotIds ?? []).length > pagePos + take
    let results: any[] = []
    if (pageIds.length) {
      const pageQb = this.buildFollowingBaseQuery(viewerId).andWhere('post.id IN (:...pageIds)', { pageIds })
      const rows = await pageQb.getRawMany()
      const byId = new Map<number, any>(rows.map((r: any) => [Number(r.id), r]))
      results = pageIds.map(id => byId.get(id)).filter(Boolean)
    }
    const nextCursor = hasMore && results.length
      ? Buffer.from(JSON.stringify({ s: snapId, p: pagePos + results.length })).toString('base64')
      : null

    if (results.length === 0) {
      return { items: [], pagination: { nextCursor: null, hasMore: false } }
    }

    const postIds = results.map((row) => row.id)
    const enrichment = await this.loadPostEnrichment(postIds, viewerId)

    const items: FeedPost[] = results.map((row) => {
      const media = (enrichment.mediaByPost.get(Number(row.id)) || []).map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: this.generateMediaUrl(m.storage_key),
        thumbnailUrl: m.thumbnail_key
          ? this.generateMediaUrl(m.thumbnail_key)
          : null,
        width: m.width,
        height: m.height,
        duration: m.duration_seconds,
        position: m.display_order,
      }))

      return {
        id: row.publicId,
        caption: row.caption,
        visibility: row.visibility,
        publishedAt: row.publishedAt,
        likesCount: row.likesCount,
        commentsCount: row.commentsCount,
        viewsCount: row.viewsCount,
        sharesCount: enrichment.shareCountByPost.get(Number(row.id)) ?? 0,
        savesCount: enrichment.saveCountByPost.get(Number(row.id)) ?? 0,
        isLiked: enrichment.likedPostIds.has(Number(row.id)),
        isSaved: enrichment.savedPostIds.has(Number(row.id)),
        isFollowing: true,
        creator: {
          id: row.creatorPublicId,
          username: row.creatorUsername,
          displayName: row.creatorFullName,
          avatarUrl: row.creatorAvatarKey
            ? this.generateMediaUrl(row.creatorAvatarKey)
            : null,
          isVerified: row.creatorIsVerified,
        },
        media,
        hashtags: enrichment.hashtagsByPost.get(Number(row.id)) || [],
        mentions: enrichment.mentionsByPost.get(Number(row.id)) || [],
      }
    })

    return {
      items,
      pagination: { nextCursor, hasMore },
    }
  }

  private buildFollowingBaseQuery(viewerId: number) {
    const qb = this.dataSource
      .createQueryBuilder()
      .select('post.id', 'id')
      .addSelect('post.public_id', 'publicId')
      .addSelect('post.caption', 'caption')
      .addSelect('post.visibility', 'visibility')
      .addSelect('post.published_at', 'publishedAt')
      .addSelect('post.likes_count', 'likesCount')
      .addSelect('post.comments_count', 'commentsCount')
      .addSelect('post.views_count', 'viewsCount')
      .addSelect('post.user_id', 'postUserId')
      .addSelect('u.public_id', 'creatorPublicId')
      .addSelect('u.username', 'creatorUsername')
      .addSelect('u.full_name', 'creatorFullName')
      .addSelect('u.avatar_storage_key', 'creatorAvatarKey')
      .addSelect('u.is_verified', 'creatorIsVerified')
      .addSelect('u.account_status', 'creatorAccountStatus')
      .from(Post, 'post')
      .innerJoin(User, 'u', 'u.id = post.user_id AND u.deleted_at IS NULL')

    qb.innerJoin(
      Follow,
      'follow',
      'follow.follower_id = :viewerId AND follow.following_id = u.id AND follow.status = :accepted',
      { viewerId, accepted: FollowStatus.ACCEPTED },
    )
    applyPostVisibility(qb, 'post', 'u', viewerId)
    return qb
  }

  private async buildCandidatePool(viewerId: number): Promise<any[]> {
    const POOL = 150
    const poolQb = this.buildFollowingBaseQuery(viewerId)
      .orderBy('post.published_at', 'DESC')
      .addOrderBy('post.id', 'DESC')
      .take(POOL)
    const pool = await poolQb.getRawMany()
    const poolIds = pool.map((r: any) => Number(r.id))
    const mediaRows = poolIds.length ? await this.postMediaRepository.find({
      where: { post_id: In(poolIds), processing_status: 'completed' },
      select: { post_id: true, media_type: true } as any,
    }) : []
    const hasVideo = new Set<number>()
    for (const m of mediaRows) if (m.media_type === 'video') hasVideo.add(Number(m.post_id))
    return pool.filter((r: any) => hasVideo.has(Number(r.id)))
  }

  private async scoreAndRankCandidates(eligible: any[], viewerId: number) {
    const poolIds = eligible.map((r: any) => Number(r.id))
    const [interestRows, hashtagRows, viewRows, impressionRows, affinityRows] = await Promise.all([
      this.dataSource.query(`SELECT dimension, dimension_key, score::float AS s FROM user_interest_scores WHERE user_id = $1`, [viewerId]).catch(() => []),
      poolIds.length ? this.dataSource.query(
        `SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`, [poolIds]).catch(() => []) : [],
      poolIds.length ? this.dataSource.query(
        `SELECT post_id, completion_percentage::float AS pct, viewed_at FROM post_views WHERE user_id = $1 AND post_id = ANY($2)`, [viewerId, poolIds]).catch(() => []) : [],
      poolIds.length ? this.dataSource.query(
        `SELECT DISTINCT post_id FROM post_events WHERE user_id = $1 AND type = 'impression' AND created_at > now() - interval '24 hours' AND post_id = ANY($2)`, [viewerId, poolIds]).catch(() => []) : [],
      this.dataSource.query(
        `SELECT p.user_id AS creator, count(*)::int AS c FROM likes l JOIN posts p ON p.id = l.post_id WHERE l.user_id = $1 AND p.user_id IN (SELECT following_id FROM follows WHERE follower_id = $1 AND status = 'accepted') GROUP BY p.user_id`, [viewerId]).catch(() => []),
    ])

    const interest = new Map<string, number>()
    for (const r of interestRows as any[]) interest.set(`${r.dimension}:${String(r.dimension_key).toLowerCase()}`, Number(r.s))
    const tagsByPost = new Map<number, string[]>()
    for (const r of hashtagRows as any[]) {
      const k = String(r.name).trim().toLowerCase().replace(/^#/, '')
      if (!k) continue
      const tpid = Number(r.post_id)
      if (!tagsByPost.has(tpid)) tagsByPost.set(tpid, [])
      tagsByPost.get(tpid)!.push(k)
    }
    const viewByPost = new Map<number, { pct: number | null; at: Date }>()
    for (const r of viewRows as any[]) viewByPost.set(Number(r.post_id), { pct: r.pct, at: new Date(r.viewed_at) })
    const shownRecently = new Set<number>((impressionRows as any[]).map((r: any) => Number(r.post_id)))
    const affinityByCreator = new Map<number, number>((affinityRows as any[]).map((r: any) => [Number(r.creator), Number(r.c)]))

    const now = Date.now()
    const scored = eligible.map((r: any) => {
      const pid = Number(r.id)
      const uid = Number(r.postUserId)
      let hSum = 0
      for (const t of tagsByPost.get(pid) ?? []) hSum += interest.get(`hashtag:${t}`) ?? 0
      const creatorScore = interest.get(`creator:${uid}`) ?? 0
      const interestPts = Math.min(25, (Math.min(10, hSum) / 10) * 25) + Math.min(20, (Math.min(10, creatorScore) / 10) * 20)
      const affPts = Math.min(20, (Math.min(10, affinityByCreator.get(uid) ?? 0) / 10) * 20)
      const ageH = r.publishedAt ? (now - new Date(r.publishedAt).getTime()) / 3600000 : 9999
      const freshPts = Math.exp(-ageH / 72) * 20
      const views = Math.max(20, Number(r.viewsCount ?? 0))
      const eng = (Number(r.likesCount ?? 0) + 2 * Number(r.commentsCount ?? 0)) / views
      const engPts = Math.min(15, eng * 150)
      const v = viewByPost.get(pid)
      let watchPenalty = 0
      if (v) watchPenalty = (v.pct != null && v.pct >= 50) ? -30 : -15
      const shownPenalty = shownRecently.has(pid) ? -20 : 0
      const score = interestPts + affPts + freshPts + engPts + watchPenalty + shownPenalty
      return { row: r, score, uid }
    })

    scored.sort((a, b) => b.score - a.score || new Date(b.row.publishedAt).getTime() - new Date(a.row.publishedAt).getTime() || Number(b.row.id) - Number(a.row.id))
    return scored
  }

  private applyCreatorDiversity(scored: { row: any; score: number; uid: number }[]): { row: any; score: number; uid: number }[] {
    const MAX_CONSEC = 2
    const ordered: typeof scored = []
    const deferred: typeof scored = []
    let consec = 0
    let lastUid = -1
    for (const s of scored) {
      if (s.uid === lastUid && consec >= MAX_CONSEC) { deferred.push(s); continue }
      ordered.push(s)
      consec = s.uid === lastUid ? consec + 1 : 1
      lastUid = s.uid
    }
    ordered.push(...deferred)
    return ordered
  }

  private async loadPostEnrichment(postIds: number[], viewerId: number) {
    const mediaList = await this.postMediaRepository.find({
      where: { post_id: In(postIds), processing_status: 'completed' },
      order: { display_order: 'ASC' },
    })
    const viewerLikes = await this.likeRepository.find({
      where: { user_id: viewerId, post_id: In(postIds) },
    })
    const likedPostIds = new Set(viewerLikes.map((l) => Number(l.post_id)))
    const shareRows = await this.shareRepository.find({
      where: { post_id: In(postIds) },
    })
    const shareCountByPost = new Map<number, number>()
    for (const s of shareRows) {
      shareCountByPost.set(Number(s.post_id), (shareCountByPost.get(s.post_id) ?? 0) + 1)
    }
    const allSaves = await this.saveRepository.find({
      where: { post_id: In(postIds) },
    })
    const saveCountByPost = new Map<number, number>()
    const savedPostIds = new Set<number>()
    for (const s of allSaves) {
      saveCountByPost.set(Number(s.post_id), (saveCountByPost.get(s.post_id) ?? 0) + 1)
      if (s.user_id === viewerId) savedPostIds.add(Number(s.post_id))
    }
    const hashtagsByPost = await this.loadHashtagsForPosts(postIds)
    const mentionsByPost = await this.loadMentionsForPosts(postIds)
    const mediaByPost = new Map<number, typeof mediaList[number][]>()
    for (const m of mediaList) {
      if (!mediaByPost.has(m.post_id)) {
        mediaByPost.set(Number(m.post_id), [])
      }
      mediaByPost.get(m.post_id)!.push(m)
    }

    return {
      mediaByPost,
      likedPostIds,
      shareCountByPost,
      saveCountByPost,
      savedPostIds,
      hashtagsByPost,
      mentionsByPost,
    }
  }

  private async loadHashtagsForPosts(postIds: number[]): Promise<Map<number, string[]>> {
    const postHashtags = await this.postHashtagRepository.find({
      where: { post_id: In(postIds) },
      select: { post_id: true, hashtag_id: true } as any,
    })
    const hashtagIds = Array.from(new Set(postHashtags.map((ph) => ph.hashtag_id)))
    const hashtagsList = hashtagIds.length > 0
      ? await this.hashtagRepository.find({ where: { id: In(hashtagIds) } })
      : []
    const hashtagById = new Map<number, string>()
    for (const h of hashtagsList) {
      hashtagById.set(h.id, h.name)
    }
    const hashtagsByPost = new Map<number, string[]>()
    for (const ph of postHashtags) {
      if (!hashtagsByPost.has(ph.post_id)) {
        hashtagsByPost.set(Number(ph.post_id), [])
      }
      hashtagsByPost.get(Number(ph.post_id))!.push(hashtagById.get(ph.hashtag_id) || '')
    }
    return hashtagsByPost
  }

  private async loadMentionsForPosts(postIds: number[]): Promise<Map<number, Array<{ userId: string; username: string; displayName: string | null }>>> {
    const mentions = await this.mentionRepository.find({
      where: { post_id: In(postIds) },
    })
    const mentionedUserIds = Array.from(new Set(mentions.map((m) => m.mentioned_user_id)))
    const mentionedUsersList = mentionedUserIds.length > 0
      ? await this.userRepository.find({ where: { id: In(mentionedUserIds) } })
      : []
    const userById = new Map<number, User>()
    for (const u of mentionedUsersList) {
      userById.set(u.id, u)
    }
    const mentionsByPost = new Map<number, Array<{ userId: string; username: string; displayName: string | null }>>()
    for (const m of mentions) {
      if (!mentionsByPost.has(m.post_id)) {
        mentionsByPost.set(Number(m.post_id), [])
      }
      const u = userById.get(m.mentioned_user_id)
      mentionsByPost.get(Number(m.post_id))!.push({
        userId: u ? u.public_id : '',
        username: u ? u.username : '',
        displayName: u ? u.full_name : null,
      })
    }
    return mentionsByPost
  }

  private generateMediaUrl(storageKey: string): string {
    return `/api/v1/media/${storageKey}`
  }

  async getPostById(
    viewerId: number | null,
    postPublicId: string,
  ): Promise<PostDetailResponse> {
    const post = await this.postRepository.findOne({
      where: { public_id: postPublicId },
    })
    if (!post || post.deleted_at) {
      return {
        post: null,
        isLiked: false,
        isFollowing: false,
        isBlocked: false,
        canView: false,
        viewError: 'Post not found',
      }
    }

    const postUser = await this.userRepository.findOne({
      where: { id: post.user_id },
    })
    if (!postUser) {
      return {
        post: null,
        isLiked: false,
        isFollowing: false,
        isBlocked: false,
        canView: false,
        viewError: 'Account is not available',
      }
    }
    const visibility = await evaluatePostVisibility(post, viewerId, {
      users: this.userRepository,
      follows: this.followRepository,
      blocks: this.blockRepository,
      privacySettings: this.dataSource.getRepository(UserPrivacySettings),
    }, postUser)
    if (!visibility.allowed) {
      const messages = {
        post_unavailable: 'Post is not available',
        account_unavailable: 'Account is not available',
        blocked: 'Content is not available',
        private_account: 'This is a private account',
        private_post: 'This post is private',
        followers_only: 'This post is followers-only',
      }
      return {
        post: null,
        isLiked: false,
        isFollowing: false,
        isBlocked: visibility.isBlocked,
        canView: false,
        viewError: messages[visibility.reason],
      }
    }

    // Load media
    const mediaList = await this.postMediaRepository.find({
      where: { post_id: post.id },
      order: { display_order: 'ASC' },
    })

    // Load like status
    let isLiked = false
    if (viewerId) {
      const like = await this.likeRepository.findOne({
        where: { user_id: viewerId, post_id: post.id },
      })
      isLiked = !!like
    }

    // Share count + save count + save status for this post
    const shareCount = await this.shareRepository.count({
      where: { post_id: post.id },
    })
    const saveCount = await this.saveRepository.count({
      where: { post_id: post.id },
    })
    let isSaved = false
    if (viewerId) {
      const save = await this.saveRepository.findOne({
        where: { user_id: viewerId, post_id: post.id },
      })
      isSaved = !!save
    }

    // Load follow status
    let isFollowing = false
    if (viewerId) {
      const follow = await this.followRepository.findOne({
        where: { follower_id: viewerId, following_id: post.user_id, status: FollowStatus.ACCEPTED },
      })
      isFollowing = !!follow
    }

    // Load hashtags
    const hashtagsByPost = await this.loadHashtagsForPosts([post.id])
    const hashtags: string[] = hashtagsByPost.get(post.id) || []

    // Load mentions
    const mentionsByPost = await this.loadMentionsForPosts([post.id])
    const mentionList: Array<{ userId: string; username: string; displayName: string | null }> = mentionsByPost.get(post.id) || []

    const postDto: FeedPost = {
      id: post.public_id,
      caption: post.caption,
      visibility: post.visibility,
      publishedAt: post.published_at,
      likesCount: post.likes_count,
      commentsCount: post.comments_count,
      viewsCount: post.views_count,
      sharesCount: shareCount,
      savesCount: saveCount,
      isLiked,
      isSaved,
      isFollowing,
      creator: {
        id: postUser.public_id,
        username: postUser.username,
        displayName: postUser.full_name,
        avatarUrl: null,
        isVerified: postUser.is_verified,
      },
      media: mediaList.map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: this.generateMediaUrl(m.storage_key),
        thumbnailUrl: m.thumbnail_key
          ? this.generateMediaUrl(m.thumbnail_key)
          : null,
        width: m.width,
        height: m.height,
        duration: m.duration_seconds,
        position: m.display_order,
      })),
      hashtags,
      mentions: mentionList,
    }

    return {
      post: postDto,
      isLiked,
      isFollowing,
      isBlocked: false,
      canView: true,
      viewError: null,
    }
  }

  async toggleLike(viewerId: number, postPublicId: string): Promise<{ liked: boolean; likesCount: number }> {
    const post = await this.getViewablePost(viewerId, postPublicId)

    const existingLike = await this.likeRepository.findOne({
      where: { user_id: viewerId, post_id: post.id },
    })

    if (existingLike) {
      await this.likeRepository.remove(existingLike)
      await this.postRepository.decrement({ id: post.id }, 'likes_count', 1)
      // Remove the like notification (reversed interaction).
      await this.notificationsService.deleteNotificationByTarget(
        post.user_id,
        viewerId,
        NotificationType.LIKE,
        'post',
        post.id,
      )
      const updated = await this.postRepository.findOne({ where: { id: post.id } })
      return { liked: false, likesCount: updated?.likes_count ?? 0 }
    }

    await this.likeRepository.insert({
      user_id: viewerId,
      post_id: post.id,
    })
    await this.postRepository.increment({ id: post.id }, 'likes_count', 1)
    if (this.interestService) {
      await this.interestService.recordInteraction(viewerId, post.id, 'like').catch((e) => this.logger.warn(`interest like failed: ${e?.message ?? e}`))
    }

    // Notify the post owner of the new like.
    await this.notificationsService.createNotification({
      actorId: viewerId,
      recipientId: post.user_id,
      type: NotificationType.LIKE,
      targetType: 'post',
      targetId: post.id,
      postId: post.id,
      metadata: { post_public_id: post.public_id },
    })

    const updated = await this.postRepository.findOne({ where: { id: post.id } })
    return { liked: true, likesCount: updated?.likes_count ?? 0 }
  }

  async toggleSave(viewerId: number, postPublicId: string): Promise<{ saved: boolean; saveCount: number }> {
    const post = await this.getViewablePost(viewerId, postPublicId)

    const existingSave = await this.saveRepository.findOne({
      where: { user_id: viewerId, post_id: post.id },
    })

    if (existingSave) {
      await this.saveRepository.remove(existingSave)
      const saveCount = await this.saveRepository.count({
        where: { post_id: post.id },
      })
      return { saved: false, saveCount }
    }

    await this.saveRepository.insert({
      user_id: viewerId,
      post_id: post.id,
    })
    if (this.interestService) {
      await this.interestService.recordInteraction(viewerId, post.id, 'save').catch((e) => this.logger.warn(`interest save failed: ${e?.message ?? e}`))
    }
    const saveCount = await this.saveRepository.count({
      where: { post_id: post.id },
    })
    return { saved: true, saveCount }
  }

  async toggleShare(viewerId: number | null, postPublicId: string): Promise<{ shared: boolean; shareCount: number }> {
    const post = await this.getViewablePost(viewerId, postPublicId)

    await this.shareRepository.insert({
      user_id: viewerId ?? null,
      post_id: post.id,
    })
    if (viewerId && this.interestService) {
      await this.interestService.recordInteraction(viewerId, post.id, 'share').catch((e) => this.logger.warn(`interest share failed: ${e?.message ?? e}`))
    }

    const shareCount = await this.shareRepository.count({
      where: { post_id: post.id },
    })
    return { shared: true, shareCount }
  }

  async recordView(viewerId: number | null, postPublicId: string, watchDurationSeconds?: number | null, completionPercentage?: number | null): Promise<{ recorded: boolean; viewCount: number }> {
    const post = await this.getViewablePost(viewerId, postPublicId)

    await this.postViewRepository.insert({
      user_id: viewerId ?? null,
      post_id: post.id,
      watch_duration_seconds: watchDurationSeconds
        ? watchDurationSeconds.toString()
        : null,
      completion_percentage: completionPercentage
        ? completionPercentage.toString()
        : null,
    })

    await this.postRepository.increment({ id: post.id }, 'views_count', 1)
    const updated = await this.postRepository.findOne({ where: { id: post.id } })
    return { recorded: true, viewCount: updated?.views_count ?? 0 }
  }

  async reportPost(reporterId: number, postPublicId: string, reason: string): Promise<{ reported: boolean }> {
    const post = await this.getViewablePost(reporterId, postPublicId)

    // Check for duplicate active report
    const existingReport = await this.reportRepository.findOne({
      where: { reporter_id: reporterId, post_id: post.id },
    })
    if (existingReport) {
      return { reported: false }
    }

    await this.reportRepository.insert({
      reporter_id: reporterId,
      post_id: post.id,
      reason,
    })
    return { reported: true }
  }

  /* ------------------------------------------------------------------ */
  /* Create Post draft                                                  */
  /* ------------------------------------------------------------------ */

  async createDraft(userId: number, dto: CreatePostDto): Promise<{ postId: string; status: string }> {
    const post = this.postRepository.create({
      user_id: userId,
      caption: dto.caption ?? null,
      visibility: dto.visibility ?? Visibility.PUBLIC,
      status: PostStatus.DRAFT,
    })
    const saved = await this.postRepository.save(post)
    return { postId: saved.public_id, status: saved.status }
  }

  /* ------------------------------------------------------------------ */
  /* Media upload initialization (presigned URL)                        */
  /* ------------------------------------------------------------------ */

  async initMediaUpload(userId: number, postPublicId: string, dto: UploadMediaDto) {
    const cfg = this.postConfig
    const { post, savedMedia } = await this.dataSource.transaction(async (manager) => {
      const postRepo = manager.getRepository(Post)
      const mediaRepo = manager.getRepository(PostMedia)
      const lockedPost = await postRepo.findOne({
        where: { public_id: postPublicId },
        lock: { mode: 'pessimistic_write' },
      })
      const post = this.requireOwnedDraft(lockedPost, userId)
      const allowed = dto.mediaType === 'video' ? cfg.allowedVideoMimeTypes : cfg.allowedImageMimeTypes
      if (!allowed.includes(dto.mimeType.toLowerCase())) {
        throw new BadRequestException(`Unsupported ${dto.mediaType} MIME type: ${dto.mimeType}`)
      }
      if (dto.size > cfg.maxFileSizeBytes) {
        throw new BadRequestException(`File exceeds the maximum size of ${cfg.maxFileSizeBytes} bytes`)
      }
      const existing = await mediaRepo.find({ where: { post_id: post.id } })
      if (existing.length >= cfg.maxMediaPerPost) {
        throw new BadRequestException(`Maximum ${cfg.maxMediaPerPost} media files per post`)
      }
      const displayOrder = dto.displayOrder ?? (existing.length > 0 ? Math.max(...existing.map((m) => m.display_order)) + 1 : 0)
      const media = mediaRepo.create({
        post_id: post.id,
        media_type: dto.mediaType,
        storage_disk: 's3',
        storage_key: this.storageService.buildObjectKey(userId, post.public_id, dto.fileName),
        mime_type: dto.mimeType.toLowerCase(),
        file_size_bytes: dto.size,
        display_order: displayOrder,
        width: dto.width ?? null,
        height: dto.height ?? null,
        duration_seconds: dto.durationSeconds ? String(dto.durationSeconds) : null,
        processing_status: 'pending',
      })
      const savedMedia = await mediaRepo.save(media)
      return { post, savedMedia }
    })
    await this.mediaProcessingService.createJob(savedMedia.public_id, post.id, dto.mediaType)
    const upload = await this.storageService.presignUpload(savedMedia.storage_key, dto.mimeType, cfg.uploadExpiresInSeconds, true)
    return {
      mediaId: savedMedia.public_id,
      objectKey: savedMedia.storage_key,
      uploadUrl: upload.url,
      method: upload.method,
      expiresIn: upload.expiresIn,
      headers: upload.requiredHeaders,
      displayOrder: savedMedia.display_order,
    }
  }

  async initMediaCoverUpload(userId: number, postPublicId: string, mediaPublicId: string) {
    const { media } = await this.findDraftVideoMedia(userId, postPublicId, mediaPublicId)
    const thumbnailKey = this.storageService.buildThumbnailKey(media.storage_key)
    const upload = await this.storageService.presignUpload(thumbnailKey, 'image/jpeg', this.postConfig.uploadExpiresInSeconds)
    return {
      mediaId: media.public_id,
      objectKey: thumbnailKey,
      uploadUrl: upload.url,
      method: upload.method,
      expiresIn: upload.expiresIn,
      headers: upload.requiredHeaders,
    }
  }

  async confirmMediaCoverUpload(userId: number, postPublicId: string, mediaPublicId: string): Promise<DraftDto> {
    const { post, media } = await this.findDraftVideoMedia(userId, postPublicId, mediaPublicId)
    const thumbnailKey = this.storageService.buildThumbnailKey(media.storage_key)
    const head = await this.storageService.headObject(thumbnailKey)
    if (!head.exists) {
      throw new BadRequestException('Cover image not fully uploaded')
    }
    await this.postMediaRepository.update(
      { public_id: media.public_id, post_id: post.id },
      { thumbnail_key: thumbnailKey },
    )
    return this.getDraftDto(post.public_id, userId)
  }

  /* ------------------------------------------------------------------ */
  /* Upload status / completion verification                            */
  /* ------------------------------------------------------------------ */

  async getMediaStatus(userId: number, postPublicId: string) {
    const post = await this.findOwnedDraft(postPublicId, userId)
    const mediaList = await this.postMediaRepository.find({
      where: { post_id: post.id },
      order: { display_order: 'ASC' },
    })
    const items: MediaStatusItem[] = []
    for (const m of mediaList) {
      items.push(await this.toMediaStatusItem(post.public_id, m, true))
    }
    const allUploaded = items.every((i) => i.uploadStatus === 'uploaded')
    const allProcessed = items.every((i) => i.processingStatus === 'completed')
    return { postId: post.public_id, allUploaded, allProcessed, media: items }
  }

  /* ------------------------------------------------------------------ */
  /* Draft updates                                                      */
  /* ------------------------------------------------------------------ */

  async updateDraft(userId: number, postPublicId: string, dto: UpdateDraftDto) {
    const post = await this.findOwnedDraft(postPublicId, userId)
    const cfg = this.postConfig
    if (dto.caption !== undefined && dto.caption !== null && dto.caption.length > cfg.maxCaptionLength) {
      throw new BadRequestException(`Caption exceeds ${cfg.maxCaptionLength} characters`)
    }
    if (dto.caption !== undefined) post.caption = dto.caption
    if (dto.visibility !== undefined) post.visibility = dto.visibility
    await this.postRepository.save(post)

    // Reorder media by public_id + display_order
    if (dto.media) {
      const ids = dto.media.map((item) => item.id)
      const mediaList = await this.postMediaRepository.find({ where: { post_id: post.id, public_id: In(ids) } })
      const ownedIds = new Set(mediaList.map((m) => m.public_id))
      for (const item of dto.media) {
        if (!ownedIds.has(item.id)) {
          throw new BadRequestException(`Media ${item.id} does not belong to this post`)
        }
        if (item.displayOrder !== undefined) {
          await this.postMediaRepository.update({ public_id: item.id, post_id: post.id }, { display_order: item.displayOrder })
        }
      }
    }

    return this.getDraftDto(post.public_id, userId)
  }

  /* ------------------------------------------------------------------ */
  /* Publish post                                                       */
  /* ------------------------------------------------------------------ */

  async publishPost(userId: number, postPublicId: string, dto: PublishPostDto): Promise<PublishResponse> {
    return this.dataSource.transaction(async (manager) => {
      const postRepo = manager.getRepository(Post)
      const mediaRepo = manager.getRepository(PostMedia)
      const userRepo = manager.getRepository(User)
      const mentionRepo = manager.getRepository(Mention)
      const hashtagRepo = manager.getRepository(Hashtag)
      const postHashtagRepo = manager.getRepository(PostHashtag)

      const post = await postRepo.findOne({
        where: { public_id: postPublicId },
        lock: { mode: 'pessimistic_write' },
      })
      if (!post || post.deleted_at !== null) {
        throw new NotFoundException('Post not found')
      }
      if (post.user_id !== userId) {
        throw new ForbiddenException('You do not own this post')
      }
      if (post.status !== PostStatus.DRAFT) {
        throw new BadRequestException('Only drafts can be published')
      }

      const cfg = this.postConfig
      const caption = dto.caption ?? post.caption ?? null
      if (caption !== null && caption.length > cfg.maxCaptionLength) {
        throw new BadRequestException(`Caption exceeds ${cfg.maxCaptionLength} characters`)
      }
      const visibility = dto.visibility ?? post.visibility

      const mediaList = await mediaRepo.find({ where: { post_id: post.id }, order: { display_order: 'ASC' } })
      if (mediaList.length < cfg.minMediaPerPost) {
        throw new BadRequestException(`Minimum ${cfg.minMediaPerPost} media file required`)
      }
      if (mediaList.length > cfg.maxMediaPerPost) {
        throw new BadRequestException(`Maximum ${cfg.maxMediaPerPost} media files per post`)
      }

      // Verify upload completion for every media (object must exist in storage)
      for (const m of mediaList) {
        const head = await this.storageService.headObject(m.storage_key)
        if (!head.exists) {
          throw new BadRequestException(`Media not fully uploaded: ${m.public_id}`)
        }
        if (m.processing_status !== 'completed') {
          throw new BadRequestException(`Media not processed: ${m.public_id}`)
        }
      }

      const mentions = this.extractMentions(caption)
      await this.validateMentions(mentions)

      const tags = this.extractHashtags(caption)
      const normalizedTags: string[] = []
      for (const raw of tags) {
        const result = this.hashtagService.normalizeHashtag(raw)
        if (!result.valid || !result.normalized) {
          throw new BadRequestException(result.error ?? 'Invalid hashtag')
        }
        normalizedTags.push(result.normalized)
      }
      const uniqueTags = Array.from(new Set(normalizedTags))
      if (uniqueTags.length > cfg.maxHashtags) {
        throw new BadRequestException(`Maximum ${cfg.maxHashtags} hashtags per post`)
      }

      // Atomic publish: only a draft can transition to published
      const updated = await postRepo.update(
        { id: post.id, status: PostStatus.DRAFT },
        { caption, visibility, status: PostStatus.PUBLISHED, published_at: new Date() },
      )
      if (updated.affected === 0) {
        throw new BadRequestException('Post was already published or modified')
      }

      // Mentions
      for (const username of mentions) {
        const user = await userRepo.findOne({ where: { username, deleted_at: IsNull() } })
        if (user) {
          await mentionRepo.insert({ post_id: post.id, mentioned_user_id: user.id })
          // Notify the mentioned user.
          await this.notificationsService.createNotification({
            actorId: post.user_id,
            recipientId: user.id,
            type: NotificationType.MENTION,
            targetType: 'post',
            targetId: post.id,
            postId: post.id,
            metadata: { post_public_id: post.public_id },
          })
        }
      }

      // Hashtags
      for (const name of uniqueTags) {
        const hashtag = await this.hashtagService.getOrCreateHashtag(name)
        const existing = await postHashtagRepo.findOne({ where: { post_id: post.id, hashtag_id: hashtag.id } })
        if (!existing) {
          await postHashtagRepo.insert({ post_id: post.id, hashtag_id: hashtag.id })
          await hashtagRepo.increment({ id: hashtag.id }, 'usage_count', 1)
        }
      }

      const published = await postRepo.findOne({ where: { public_id: postPublicId } })
      if (!published) {
        throw new NotFoundException('Post not found')
      }
      return {
        postId: published!.public_id,
        status: published!.status,
        publishedAt: published!.published_at,
        mediaCount: mediaList.length,
      }
    })
  }

  /* ------------------------------------------------------------------ */
  /* Draft list (owner only - never public)                             */
  /* ------------------------------------------------------------------ */

  async getDrafts(userId: number) {
    const posts = await this.postRepository.find({
      where: { user_id: userId, status: PostStatus.DRAFT, deleted_at: IsNull() },
      order: { updated_at: 'DESC' },
    })
    const result: DraftDto[] = []
    for (const post of posts) {
      result.push(await this.getDraftDto(post.public_id, userId))
    }
    return result
  }

  private async getDraftDto(postPublicId: string, userId: number): Promise<DraftDto> {
    const post = await this.postRepository.findOne({ where: { public_id: postPublicId } })
    const mediaList = await this.postMediaRepository.find({
      where: { post_id: post!.id },
      order: { display_order: 'ASC' },
    })
    const media: MediaStatusItem[] = []
    for (const m of mediaList) {
      media.push(await this.toMediaStatusItem(post!.public_id, m, false))
    }
    return {
      postId: post!.public_id,
      caption: post!.caption,
      visibility: post!.visibility,
      status: post!.status,
      mediaCount: mediaList.length,
      media,
      updatedAt: post!.updated_at,
    }
  }

  /* ------------------------------------------------------------------ */
  /* Draft deletion                                                     */
  /* ------------------------------------------------------------------ */

  async deleteDraft(userId: number, postPublicId: string) {
    const post = await this.findOwnedDraft(postPublicId, userId)
    const mediaList = await this.postMediaRepository.find({ where: { post_id: post.id } })
    for (const m of mediaList) {
      await this.storageService.deleteObject(m.storage_key, { strict: true })
      if (m.thumbnail_key) await this.storageService.deleteObject(m.thumbnail_key, { strict: true })
    }
    await this.postRepository.remove(post)
    return { success: true }
  }

  /* ------------------------------------------------------------------ */
  /* Published post deletion (owner only)                               */
  /* ------------------------------------------------------------------ */

  async deletePublishedPost(userId: number, postPublicId: string) {
    const post = await this.postRepository.findOne({ where: { public_id: postPublicId } })
    if (!post || post.deleted_at !== null) {
      throw new NotFoundException('Post not found')
    }
    if (post.user_id !== userId) {
      throw new ForbiddenException('You do not own this post')
    }
    if (post.status !== PostStatus.PUBLISHED) {
      throw new BadRequestException('Only published posts can be deleted')
    }
    const mediaList = await this.postMediaRepository.find({ where: { post_id: post.id } })
    for (const m of mediaList) {
      await this.storageService.deleteObject(m.storage_key, { strict: true })
      if (m.thumbnail_key) await this.storageService.deleteObject(m.thumbnail_key, { strict: true })
    }
    post.status = PostStatus.DELETED
    post.deleted_at = new Date()
    await this.postRepository.save(post)
    return { success: true }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */

  private async getViewablePost(viewerId: number | null, postPublicId: string): Promise<Post> {
    const post = await this.postRepository.findOne({ where: { public_id: postPublicId } })
    if (!post || post.deleted_at) throw new NotFoundException('Post not found')
    const visibility = await evaluatePostVisibility(post, viewerId, {
      users: this.userRepository,
      follows: this.followRepository,
      blocks: this.blockRepository,
      privacySettings: this.dataSource.getRepository(UserPrivacySettings),
    })
    if (!visibility.allowed) throw new NotFoundException('Post not found')
    return post
  }

  private requireOwnedDraft(post: Post | null, userId: number): Post {
    if (!post || post.deleted_at !== null) {
      throw new NotFoundException('Post not found')
    }
    if (post.user_id !== userId) {
      throw new ForbiddenException('You do not own this post')
    }
    if (post.status !== PostStatus.DRAFT) {
      throw new BadRequestException('Post is not a draft')
    }
    return post
  }

  private async findOwnedDraft(postPublicId: string, userId: number): Promise<Post> {
    const post = await this.postRepository.findOne({ where: { public_id: postPublicId } })
    return this.requireOwnedDraft(post, userId)
  }

  private async findDraftVideoMedia(userId: number, postPublicId: string, mediaPublicId: string) {
    const post = await this.findOwnedDraft(postPublicId, userId)
    const media = await this.postMediaRepository.findOne({
      where: { public_id: mediaPublicId, post_id: post.id },
    })
    if (!media || media.post_id !== post.id) {
      throw new NotFoundException('Media not found')
    }
    if (media.media_type !== 'video') {
      throw new BadRequestException('Covers can only be uploaded for video media')
    }
    return { post, media }
  }

  private async signGet(objectKey: string): Promise<string | null> {
    try {
      const { url } = await this.storageService.presignGet(objectKey, 3600)
      return url
    } catch {
      return null
    }
  }

  private async toMediaStatusItem(postPublicId: string, m: PostMedia, triggerProcessing: boolean): Promise<MediaStatusItem> {
    let uploadStatus: 'pending' | 'uploaded' | 'failed' = 'pending'
    try {
      const head = await this.storageService.headObject(m.storage_key)
      uploadStatus = head.exists ? 'uploaded' : 'pending'
    } catch {
      uploadStatus = 'pending'
    }
    let processingStatus = (m.processing_status ?? 'pending') as ProcessingStatus
    if (uploadStatus === 'uploaded' && processingStatus === 'pending' && triggerProcessing) {
      void this.mediaProcessingService
        .processMediaFromStorage(m.public_id, m.post_id, m.media_type, m.storage_key, m.mime_type)
        .catch(() => {})
      processingStatus = 'processing'
    } else {
      const job = await this.mediaProcessingService.getJob(m.public_id)
      if (job) {
        processingStatus = job.status as ProcessingStatus
      }
    }
    const url = await this.signGet(m.storage_key)
    const thumbnailUrl = m.thumbnail_key ? await this.signGet(m.thumbnail_key) : null
    return {
      mediaId: m.public_id,
      objectKey: m.storage_key,
      mediaType: m.media_type,
      mimeType: m.mime_type,
      size: m.file_size_bytes,
      displayOrder: m.display_order,
      uploadStatus,
      processingStatus,
      width: m.width,
      height: m.height,
      durationSeconds: m.duration_seconds ? Number(m.duration_seconds) : null,
      thumbnailUrl,
      url,
      error: null,
    }
  }

  private extractMentions(caption: string | null): string[] {
    if (!caption) return []
    const set = new Set<string>()
    const re = /@(\w+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(caption)) !== null) {
      set.add(m[1])
    }
    return Array.from(set)
  }

  private extractHashtags(caption: string | null): string[] {
    if (!caption) return []
    const set = new Set<string>()
    const re = /#(\w+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(caption)) !== null) {
      set.add(m[1])
    }
    return Array.from(set)
  }

  private async validateMentions(usernames: string[]): Promise<void> {
    const cfg = this.postConfig
    if (usernames.length > cfg.maxMentions) {
      throw new BadRequestException(`Maximum ${cfg.maxMentions} unique mentions per post`)
    }
    if (usernames.length === 0) return
    const users = await this.userRepository.find({ where: { username: In(usernames), deleted_at: IsNull() } })
    const found = new Set(users.map((u) => u.username))
    const missing = usernames.filter((u) => !found.has(u))
    if (missing.length > 0) {
      throw new BadRequestException(`Mentioned users not found: ${missing.join(', ')}`)
    }
  }
}
