import {
  Injectable,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { Post } from '../../posts/entities/post.entity'
import { PostMedia } from '../../posts/entities/post-media.entity'
import { Like } from '../../posts/entities/like.entity'
import { Hashtag } from '../../posts/entities/hashtag.entity'
import { PostHashtag } from '../../posts/entities/post-hashtag.entity'
import { Mention } from '../../posts/entities/mention.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { PostStatus, Visibility, AccountStatus, FollowStatus } from '../../common/dto/enums.dto'
import {
  ExploreCursorDto,
  TrendingVideoDto,
  TrendingHashtagDto,
  PopularCreatorDto,
  ExplorePagination,
  TrendingVideosResponse,
  PopularCreatorsResponse,
  TrendingHashtagsResponse,
} from '../dto/explore.dto'

export interface TrendingConfig {
  viewsWeight: number
  likesWeight: number
  commentsWeight: number
  halfLifeHours: number
  maxPostsPerCreator: number
  minViewsForTrending: number
}

export const DEFAULT_TRENDING_CONFIG: TrendingConfig = {
  viewsWeight: 1.0,
  likesWeight: 5.0,
  commentsWeight: 10.0,
  halfLifeHours: 24,
  maxPostsPerCreator: 3,
  minViewsForTrending: 0,
}

@Injectable()
export class TrendingService {
  private readonly logger = new Logger(TrendingService.name)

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
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    private readonly dataSource: DataSource,
  ) {}

  private readonly config: TrendingConfig = DEFAULT_TRENDING_CONFIG;

  /**
   * Compute trending score for a post using time-decayed engagement.
   *
   * Formula: score = (views * w_views + likes * w_likes + comments * w_comments) * decay_factor
   *   decay_factor = 2^(-age_hours / half_life_hours)
   *
   * This ensures recent engagement matters more than old engagement.
   */
  private computeTrendingScore(
    views: number,
    likes: number,
    comments: number,
    publishedAt: Date | null,
  ): number {
    const engagementScore =
      views * this.config.viewsWeight +
      likes * this.config.likesWeight +
      comments * this.config.commentsWeight

    if (!publishedAt) {
      return engagementScore
    }

    const ageMs = Date.now() - publishedAt.getTime()
    const ageHours = ageMs / (1000 * 60 * 60)
    const decayFactor = Math.pow(2, -ageHours / this.config.halfLifeHours)

    return engagementScore * decayFactor
  }

  /**
   * Get the set of user IDs blocked by or blocking the viewer (both directions).
   */
  private async getBlockedUserIds(viewerId: number): Promise<Set<number>> {
    const blockedByViewer = await this.blockRepository.find({
      where: { blocker_id: viewerId },
    })
    const blockedViewer = await this.blockRepository.find({
      where: { blocked_id: viewerId },
    })

    const blockedIds = new Set<number>()
    for (const b of blockedByViewer) {
      blockedIds.add(b.blocked_id)
    }
    for (const b of blockedViewer) {
      blockedIds.add(b.blocker_id)
    }
    return blockedIds
  }

  /**
   * Build the base query for eligible posts: published, non-deleted, active accounts,
   * not blocked, respecting privacy (public or followers-only for followed users).
   */
  private async getEligiblePostsQuery(
    viewerId: number | null,
    category?: string,
  ): Promise<{
    postIds: number[]
    posts: Array<{
      id: number
      public_id: string
      user_id: number
      caption: string | null
      visibility: string
      published_at: Date | null
      likes_count: number
      comments_count: number
      views_count: number
      creator_public_id: string
      creator_username: string
      creator_full_name: string | null
      creator_avatar_storage_key: string | null
      creator_is_verified: boolean
      creator_account_status: string
    }>
  }> {
    const queryBuilder = this.dataSource
      .createQueryBuilder()
      .select('post.id', 'id')
      .addSelect('post.public_id', 'public_id')
      .addSelect('post.user_id', 'user_id')
      .addSelect('post.caption', 'caption')
      .addSelect('post.visibility', 'visibility')
      .addSelect('post.published_at', 'published_at')
      .addSelect('post.likes_count', 'likes_count')
      .addSelect('post.comments_count', 'comments_count')
      .addSelect('post.views_count', 'views_count')
      .addSelect('user.public_id', 'creator_public_id')
      .addSelect('user.username', 'creator_username')
      .addSelect('user.full_name', 'creator_full_name')
      .addSelect('user.avatar_storage_key', 'creator_avatar_storage_key')
      .addSelect('user.is_verified', 'creator_is_verified')
      .addSelect('user.account_status', 'creator_account_status')
      .from(Post, 'post')
      .innerJoin(User, 'user', 'user.id = post.user_id AND user.deleted_at IS NULL')

    // Only active accounts
    queryBuilder.andWhere('user.account_status = :accountStatus', {
      accountStatus: AccountStatus.ACTIVE,
    })

    // Only published, non-deleted posts
    queryBuilder.andWhere('post.status = :status', { status: PostStatus.PUBLISHED })
    queryBuilder.andWhere('post.deleted_at IS NULL')

    // Public posts are visible to everyone; followers_only requires a follow relationship
    if (viewerId) {
      queryBuilder.andWhere(
        'post.visibility = :publicVisibility OR post.visibility = :followersOnlyVisibility',
        {
          publicVisibility: Visibility.PUBLIC,
          followersOnlyVisibility: Visibility.FOLLOWERS_ONLY,
        },
      )
      // For followers_only posts, viewer must follow the creator
      queryBuilder
        .leftJoin(
          Follow,
          'follow',
          'follow.follower_id = :viewerId AND follow.following_id = user.id AND follow.status = :accepted',
          { viewerId, accepted: FollowStatus.ACCEPTED },
        )
        .andWhere(
          '(post.visibility = :publicVisibility OR follow.id IS NOT NULL)',
          { publicVisibility: Visibility.PUBLIC },
        )
    } else {
      // Unauthenticated viewers only see public posts
      queryBuilder.andWhere('post.visibility = :publicVisibility', {
        publicVisibility: Visibility.PUBLIC,
      })
    }

    // Exclude blocked users
    const blockedIds = await this.getBlockedUserIds(viewerId ?? 0)
    if (blockedIds.size > 0) {
      queryBuilder.andWhere('user.id NOT IN (:...blockedIds)', {
        blockedIds: Array.from(blockedIds),
      })
    }

    const rawResults = await queryBuilder.getRawMany()

    const posts = rawResults.map((row) => ({
      id: row.id,
      public_id: row.public_id,
      user_id: row.user_id,
      caption: row.caption,
      visibility: row.visibility,
      published_at: row.published_at,
      likes_count: parseInt(row.likes_count, 10) || 0,
      comments_count: parseInt(row.comments_count, 10) || 0,
      views_count: parseInt(row.views_count, 10) || 0,
      creator_public_id: row.creator_public_id,
      creator_username: row.creator_username,
      creator_full_name: row.creator_full_name,
      creator_avatar_storage_key: row.creator_avatar_storage_key,
      creator_is_verified: row.creator_is_verified,
      creator_account_status: row.creator_account_status,
    }))

    return {
      postIds: posts.map((p) => p.id),
      posts,
    }
  }

  /**
   * Get trending videos with cursor-based pagination.
   */
  async getTrendingVideos(
    viewerId: number | null,
    dto: ExploreCursorDto = { limit: 20 },
  ): Promise<TrendingVideosResponse> {
    const take = Math.min(Math.max(dto.limit ?? 20, 1), 50)
    const periodHours = this.parsePeriod(dto.period)

    const { posts } = await this.getEligiblePostsQuery(viewerId, dto.category)

    // Filter by period if specified
    let filteredPosts = posts
    if (periodHours) {
      const cutoff = new Date(Date.now() - periodHours * 60 * 60 * 1000)
      filteredPosts = posts.filter((p) => p.published_at && new Date(p.published_at) >= cutoff)
    }

    // Compute trending scores and sort
    const scoredPosts = filteredPosts.map((p) => ({
      ...p,
      trendingScore: this.computeTrendingScore(
        p.views_count,
        p.likes_count,
        p.comments_count,
        p.published_at,
      ),
    }))

    scoredPosts.sort((a, b) => b.trendingScore - a.trendingScore || b.id - a.id)

    // Apply creator diversity cap
    const creatorPostCount = new Map<number, number>()
    const diversePosts = scoredPosts.filter((p) => {
      const count = creatorPostCount.get(p.user_id) || 0
      if (count >= this.config.maxPostsPerCreator) {
        return false
      }
      creatorPostCount.set(p.user_id, count + 1)
      return true
    })

    // Cursor-based pagination
    let startIndex = 0
    if (dto.cursor) {
      const [cursorScore, cursorId] = this.decodeTrendingCursor(dto.cursor)
      if (cursorScore !== null && cursorId !== null) {
        startIndex = diversePosts.findIndex(
          (p) =>
            p.trendingScore < cursorScore ||
            (p.trendingScore === cursorScore && p.id < cursorId),
        )
        if (startIndex === -1) {
          startIndex = diversePosts.length
        }
      }
    }

    const pagePosts = diversePosts.slice(startIndex, startIndex + take)
    const hasMore = startIndex + take < diversePosts.length

    const postIds = pagePosts.map((p) => p.id)

    // Batch load media
    const mediaList =
      postIds.length > 0
        ? await this.postMediaRepository.find({
            where: { post_id: In(postIds) },
            order: { display_order: 'ASC' },
          })
        : []

    // Batch load likes for viewer
    const likedPostIds = new Set<number>()
    if (viewerId && postIds.length > 0) {
      const viewerLikes = await this.likeRepository.find({
        where: { user_id: viewerId, post_id: In(postIds) },
      })
      for (const l of viewerLikes) {
        likedPostIds.add(l.post_id)
      }
    }

    // Batch load hashtags
    const postHashtags =
      postIds.length > 0
        ? await this.postHashtagRepository.find({ where: { post_id: In(postIds) } })
        : []
    const hashtagIds = Array.from(new Set(postHashtags.map((ph) => ph.hashtag_id)))
    const hashtagsList =
      hashtagIds.length > 0
        ? await this.hashtagRepository.find({ where: { id: In(hashtagIds) } })
        : []
    const hashtagById = new Map<number, string>()
    for (const h of hashtagsList) {
      hashtagById.set(h.id, h.name)
    }
    const hashtagsByPost = new Map<number, string[]>()
    for (const ph of postHashtags) {
      if (!hashtagsByPost.has(ph.post_id)) {
        hashtagsByPost.set(ph.post_id, [])
      }
      hashtagsByPost.get(ph.post_id)!.push(hashtagById.get(ph.hashtag_id) || '')
    }

    // Group media by post
    const mediaByPost = new Map<number, typeof mediaList[number][]>()
    for (const m of mediaList) {
      if (!mediaByPost.has(m.post_id)) {
        mediaByPost.set(m.post_id, [])
      }
      mediaByPost.get(m.post_id)!.push(m)
    }

    const items: TrendingVideoDto[] = pagePosts.map((p) => {
      const media = (mediaByPost.get(p.id) || []).map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: `/api/v1/media/${m.storage_key}`,
        thumbnailUrl: m.thumbnail_key ? `/api/v1/media/${m.thumbnail_key}` : null,
        width: m.width,
        height: m.height,
        duration: m.duration_seconds,
        position: m.display_order,
      }))

      return {
        id: p.public_id,
        caption: p.caption,
        publishedAt: p.published_at,
        viewsCount: p.views_count,
        likesCount: p.likes_count,
        commentsCount: p.comments_count,
        trendingScore: Math.round(p.trendingScore * 100) / 100,
        creator: {
          id: p.creator_public_id,
          username: p.creator_username,
          displayName: p.creator_full_name,
          avatarUrl: null,
          isVerified: p.creator_is_verified,
        },
        media,
        hashtags: hashtagsByPost.get(p.id) || [],
      }
    })

    const nextCursor =
      hasMore && items.length > 0
        ? this.encodeTrendingCursor(
            items[items.length - 1].trendingScore,
            pagePosts[pagePosts.length - 1].id,
          )
        : null

    return {
      items,
      pagination: { nextCursor, hasMore },
    }
  }

  /**
   * Get trending hashtags ranked by recent usage and engagement.
   */
  async getTrendingHashtags(
    viewerId: number | null,
    dto: ExploreCursorDto = { limit: 20 },
  ): Promise<TrendingHashtagsResponse> {
    const take = Math.min(Math.max(dto.limit ?? 20, 1), 50)
    const periodHours = this.parsePeriod(dto.period)

    // Get eligible post IDs (respecting privacy/blocks)
    const { postIds, posts } = await this.getEligiblePostsQuery(viewerId)

    // Filter posts by period
    let periodPostIds = postIds
    if (periodHours) {
      const cutoff = new Date(Date.now() - periodHours * 60 * 60 * 1000)
      periodPostIds = posts
        .filter((p) => p.published_at && new Date(p.published_at) >= cutoff)
        .map((p) => p.id)
    }

    if (periodPostIds.length === 0) {
      return {
        items: [],
        pagination: { nextCursor: null, hasMore: false },
      }
    }

    // Get post_hashtags for these posts
    const postHashtags = await this.postHashtagRepository.find({
      where: { post_id: In(periodPostIds) },
    })

    // Aggregate hashtag usage and engagement
    const hashtagStats = new Map<
      number,
      { id: number; name: string; usageCount: number; engagementScore: number }
    >()

    for (const ph of postHashtags) {
      const post = posts.find((p) => p.id === ph.post_id)
      const engagement =
        (post?.likes_count || 0) * 5 + (post?.comments_count || 0) * 10 +
        (post?.views_count || 0) * 1

      if (!hashtagStats.has(ph.hashtag_id)) {
        hashtagStats.set(ph.hashtag_id, {
          id: ph.hashtag_id,
          name: '',
          usageCount: 0,
          engagementScore: 0,
        })
      }
      const stats = hashtagStats.get(ph.hashtag_id)!
      stats.usageCount += 1
      stats.engagementScore += engagement
    }

    // Load hashtag names
    const hashtagIds = Array.from(hashtagStats.keys())
    const hashtags = await this.hashtagRepository.find({ where: { id: In(hashtagIds) } })
    for (const h of hashtags) {
      const stats = hashtagStats.get(h.id)
      if (stats) {
        stats.name = h.name
      }
    }

    // Sort by engagement score (trending), then usage count
    const sortedHashtags = Array.from(hashtagStats.values())
      .filter((h) => h.name)
      .sort((a, b) => b.engagementScore - a.engagementScore || b.usageCount - a.usageCount)

    // Cursor pagination
    let startIndex = 0
    if (dto.cursor) {
      const [cursorScore, cursorName] = this.decodeHashtagCursor(dto.cursor)
      if (cursorScore !== null && cursorName) {
        startIndex = sortedHashtags.findIndex(
          (h) =>
            h.engagementScore < cursorScore ||
            (h.engagementScore === cursorScore && h.name < cursorName),
        )
        if (startIndex === -1) {
          startIndex = sortedHashtags.length
        }
      }
    }

    const pageHashtags = sortedHashtags.slice(startIndex, startIndex + take)
    const hasMore = startIndex + take < sortedHashtags.length

    const items: TrendingHashtagDto[] = pageHashtags.map((h) => ({
      id: h.id.toString(),
      name: h.name,
      usageCount: h.usageCount,
      trendingScore: Math.round(h.engagementScore * 100) / 100,
      postCount: h.usageCount,
    }))

    const nextCursor =
      hasMore && items.length > 0
        ? this.encodeHashtagCursor(
            items[items.length - 1].trendingScore,
            items[items.length - 1].name,
          )
        : null

    return {
      items,
      pagination: { nextCursor, hasMore },
    }
  }

  /**
   * Get popular creators ranked by follower growth and content engagement.
   */
  async getPopularCreators(
    viewerId: number | null,
    dto: ExploreCursorDto = { limit: 20 },
  ): Promise<PopularCreatorsResponse> {
    const take = Math.min(Math.max(dto.limit ?? 20, 1), 50)

    // Get all active users with their post counts and follower counts
    const users = await this.userRepository.find({
      where: {
        account_status: AccountStatus.ACTIVE,
        deleted_at: IsNull(),
      },
    })

    // Get follower counts for each user
    const followerCounts = await this.followRepository
      .createQueryBuilder('follow')
      .select('follow.following_id', 'userId')
      .addSelect('COUNT(*)', 'followerCount')
      .where('follow.status = :status', { status: FollowStatus.ACCEPTED })
      .groupBy('follow.following_id')
      .getRawMany()

    const followerCountMap = new Map<number, number>()
    for (const fc of followerCounts) {
      followerCountMap.set(parseInt(fc.userId, 10), parseInt(fc.followerCount, 10))
    }

    // Get post counts per user
    const postCounts = await this.postRepository
      .createQueryBuilder('post')
      .select('post.user_id', 'userId')
      .addSelect('COUNT(*)', 'postCount')
      .where('post.status = :status', { status: PostStatus.PUBLISHED })
      .andWhere('post.deleted_at IS NULL')
      .groupBy('post.user_id')
      .getRawMany()

    const postCountMap = new Map<number, number>()
    for (const pc of postCounts) {
      postCountMap.set(parseInt(pc.userId, 10), parseInt(pc.postCount, 10))
    }

    // Get total engagement (likes + comments) per user's posts
    const engagementResult = await this.dataSource
      .createQueryBuilder()
      .select('post.user_id', 'userId')
      .addSelect('COALESCE(SUM(post.likes_count), 0)', 'totalLikes')
      .addSelect('COALESCE(SUM(post.comments_count), 0)', 'totalComments')
      .addSelect('COALESCE(SUM(post.views_count), 0)', 'totalViews')
      .from(Post, 'post')
      .where('post.status = :status', { status: PostStatus.PUBLISHED })
      .andWhere('post.deleted_at IS NULL')
      .groupBy('post.user_id')
      .getRawMany()

    const engagementMap = new Map<
      number,
      { likes: number; comments: number; views: number }
    >()
    for (const e of engagementResult) {
      engagementMap.set(parseInt(e.userId, 10), {
        likes: parseInt(e.totalLikes, 10) || 0,
        comments: parseInt(e.totalComments, 10) || 0,
        views: parseInt(e.totalViews, 10) || 0,
      })
    }

    // Exclude blocked users
    const blockedIds = await this.getBlockedUserIds(viewerId ?? 0)

    // Compute creator trending score
    const scoredCreators = users
      .filter((u) => !blockedIds.has(u.id))
      .map((u) => {
        const followerCount = followerCountMap.get(u.id) || 0
        const postCount = postCountMap.get(u.id) || 0
        const engagement = engagementMap.get(u.id) || { likes: 0, comments: 0, views: 0 }

        // Score: followers (weighted) + recent content + engagement
        const score =
          followerCount * 2 +
          postCount * 5 +
          engagement.likes * 0.5 +
          engagement.comments * 1 +
          engagement.views * 0.1

        return {
          id: u.public_id,
          username: u.username,
          displayName: u.full_name,
          avatarUrl: null,
          isVerified: u.is_verified,
          followerCount,
          postCount,
          trendingScore: Math.round(score * 100) / 100,
        }
      })
      .sort((a, b) => b.trendingScore - a.trendingScore)

    // Cursor pagination
    let startIndex = 0
    if (dto.cursor) {
      const [cursorScore, cursorUsername] = this.decodeCreatorCursor(dto.cursor)
      if (cursorScore !== null && cursorUsername) {
        startIndex = scoredCreators.findIndex(
          (c) =>
            c.trendingScore < cursorScore ||
            (c.trendingScore === cursorScore && c.username < cursorUsername),
        )
        if (startIndex === -1) {
          startIndex = scoredCreators.length
        }
      }
    }

    const pageCreators = scoredCreators.slice(startIndex, startIndex + take)
    const hasMore = startIndex + take < scoredCreators.length

    const nextCursor =
      hasMore && pageCreators.length > 0
        ? this.encodeCreatorCursor(
            pageCreators[pageCreators.length - 1].trendingScore,
            pageCreators[pageCreators.length - 1].username,
          )
        : null

    return {
      items: pageCreators,
      pagination: { nextCursor, hasMore },
    }
  }

  /**
   * Get explore overview with featured content, trending, creators, hashtags, categories.
   */
  async getOverview(viewerId: number | null): Promise<{
    featured: TrendingVideoDto[]
    trendingVideos: TrendingVideoDto[]
    popularCreators: PopularCreatorDto[]
    trendingHashtags: TrendingHashtagDto[]
    categories: Array<{
      id: string
      name: string
      description: string | null
      postCount: number
    }>
  }> {
    // Featured: top 6 trending videos
    const featuredResult = await this.getTrendingVideos(viewerId, {
      limit: 6,
    })

    // Trending videos: next 10
    const trendingResult = await this.getTrendingVideos(viewerId, {
      limit: 10,
    })

    // Popular creators: top 8
    const creatorsResult = await this.getPopularCreators(viewerId, {
      limit: 8,
    })

    // Trending hashtags: top 10
    const hashtagsResult = await this.getTrendingHashtags(viewerId, {
      limit: 10,
    })

    // Predefined categories (static data, not schema-driven)
    const categories = [
      {
        id: 'music',
        name: 'Music',
        description: 'Music performances and audio content',
        postCount: 0,
      },
      {
        id: 'dance',
        name: 'Dance',
        description: 'Dance and movement videos',
        postCount: 0,
      },
      {
        id: 'comedy',
        name: 'Comedy',
        description: 'Funny and entertaining content',
        postCount: 0,
      },
      {
        id: 'food',
        name: 'Food',
        description: 'Cooking, recipes, and food exploration',
        postCount: 0,
      },
      {
        id: 'travel',
        name: 'Travel',
        description: 'Travel destinations and adventures',
        postCount: 0,
      },
      {
        id: 'tech',
        name: 'Technology',
        description: 'Tech reviews, tutorials, and innovations',
        postCount: 0,
      },
    ]

    return {
      featured: featuredResult.items,
      trendingVideos: trendingResult.items,
      popularCreators: creatorsResult.items,
      trendingHashtags: hashtagsResult.items,
      categories,
    }
  }

  // ---- Cursor encoding/decoding ----

  private parsePeriod(period?: string): number | null {
    if (!period) return null
    const match = period.match(/^(\d+)(h|d)$/)
    if (!match) return null
    const value = parseInt(match[1], 10)
    const unit = match[2]
    return unit === 'h' ? value : value * 24
  }

  private encodeTrendingCursor(score: number, id: number): string {
    return Buffer.from(JSON.stringify({ s: score, i: id })).toString('base64')
  }

  private decodeTrendingCursor(cursor: string): [number | null, number | null] {
    try {
      const payload = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
      return [payload.s ?? null, payload.i ?? null]
    } catch {
      return [null, null]
    }
  }

  private encodeHashtagCursor(score: number, name: string): string {
    return Buffer.from(JSON.stringify({ s: score, n: name })).toString('base64')
  }

  private decodeHashtagCursor(cursor: string): [number | null, string | null] {
    try {
      const payload = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
      return [payload.s ?? null, payload.n ?? null]
    } catch {
      return [null, null]
    }
  }

  private encodeCreatorCursor(score: number, username: string): string {
    return Buffer.from(JSON.stringify({ s: score, u: username })).toString('base64')
  }

  private decodeCreatorCursor(cursor: string): [number | null, string | null] {
    try {
      const payload = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'))
      return [payload.s ?? null, payload.u ?? null]
    } catch {
      return [null, null]
    }
  }
}
