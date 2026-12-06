import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In, Not } from 'typeorm'
import { Post } from '../../posts/entities/post.entity'
import { PostMedia } from '../../posts/entities/post-media.entity'
import { Like } from '../../posts/entities/like.entity'
import { Hashtag } from '../../posts/entities/hashtag.entity'
import { PostHashtag } from '../../posts/entities/post-hashtag.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { PostStatus, Visibility, AccountStatus, FollowStatus } from '../../common/dto/enums.dto'
import {
  HashtagCursorDto,
  HashtagDetailDto,
  HashtagPostDto,
  HashtagPagination,
  HashtagPostsResponse,
  RelatedHashtagDto,
  HashtagDetailResponse,
  HashtagSuggestionDto,
  HashtagSuggestionsResponse,
  NormalizeHashtagDto,
  NormalizeHashtagResponseDto,
  HashtagPeriod,
} from '../dto/hashtag.dto'
import { decodeCursorP, encodeCursorP } from '../../common/pagination/cursor.util'

export interface HashtagConfig {
  viewsWeight: number
  likesWeight: number
  commentsWeight: number
  halfLifeHours: number
  maxPostsPerCreator: number
  minViewsForTrending: number
  maxRelatedHashtags: number
  coOccurrenceWindowHours: number
}

export const DEFAULT_HASHTAG_CONFIG: HashtagConfig = {
  viewsWeight: 1.0,
  likesWeight: 5.0,
  commentsWeight: 10.0,
  halfLifeHours: 24,
  maxPostsPerCreator: 3,
  minViewsForTrending: 0,
  maxRelatedHashtags: 10,
  coOccurrenceWindowHours: 168, // 7 days
}

@Injectable()
export class HashtagService {
  private readonly logger = new Logger(HashtagService.name)

  constructor(
    @InjectRepository(Hashtag)
    private readonly hashtagRepository: Repository<Hashtag>,
    @InjectRepository(PostHashtag)
    private readonly postHashtagRepository: Repository<PostHashtag>,
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly postMediaRepository: Repository<PostMedia>,
    @InjectRepository(Like)
    private readonly likeRepository: Repository<Like>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    private readonly dataSource: DataSource,
  ) {}

  private readonly config: HashtagConfig = DEFAULT_HASHTAG_CONFIG;

  /** Trending tags derived from published post usage. */
  async getTrending(limit = 20) {
    const take = Math.min(Math.max(Number(limit) || 20, 1), 50)
    const rows = await this.dataSource.query(
      `SELECT h.name AS tag, count(ph.post_id)::int AS post_count,
              COALESCE(SUM(p.likes_count + p.comments_count + p.views_count), 0)::bigint AS engagement
       FROM hashtags h
       JOIN post_hashtags ph ON ph.hashtag_id = h.id
       JOIN posts p ON p.id = ph.post_id
       WHERE p.status = 'published' AND p.deleted_at IS NULL AND p.visibility = 'public'
       GROUP BY h.name
       ORDER BY post_count DESC, engagement DESC, h.name ASC
       LIMIT $1`,
      [take],
    ).catch(() => [] as any[])
    return {
      hashtags: (rows as any[]).map((r) => ({ tag: String(r.tag), count: Number(r.post_count) })),
    }
  }

  /**
   * Normalize a hashtag input: strip leading #, lowercase, validate characters.
   * Valid characters: letters, numbers, underscores. No spaces, no accents.
   */
  normalizeHashtag(input: string): NormalizeHashtagResponseDto {
    if (!input || !input.trim()) {
      return { normalized: '', valid: false, error: 'Hashtag cannot be empty' }
    }

    let normalized = input.trim()

    // Strip leading # symbols
    normalized = normalized.replace(/^#+/, '')

    if (!normalized) {
      return { normalized: '', valid: false, error: 'Hashtag cannot be empty' }
    }

    // Validate: only letters, numbers, underscores allowed
    if (!/^[a-zA-Z0-9_]+$/.test(normalized)) {
      return {
        normalized: '',
        valid: false,
        error: 'Hashtag can only contain letters, numbers, and underscores',
      }
    }

    // Length limits
    if (normalized.length < 2) {
      return {
        normalized: '',
        valid: false,
        error: 'Hashtag must be at least 2 characters',
      }
    }

    if (normalized.length > 100) {
      return {
        normalized: '',
        valid: false,
        error: 'Hashtag must be at most 100 characters',
      }
    }

    // Normalize to lowercase for storage and lookup
    normalized = normalized.toLowerCase()

    return { normalized, valid: true, error: null }
  }

  /**
   * Find a hashtag by its normalized name (without creating).
   */
  async findHashtagByName(name: string): Promise<Hashtag | null> {
    return this.hashtagRepository.findOne({
      where: { name },
    })
  }

  /**
   * Get hashtag by normalized name, creating it if it doesn't exist.
   */
  async getOrCreateHashtag(name: string): Promise<Hashtag> {
    let hashtag = await this.hashtagRepository.findOne({
      where: { name },
    })

    if (!hashtag) {
      hashtag = this.hashtagRepository.create({
        name,
        usage_count: 0,
      })
      hashtag = await this.hashtagRepository.save(hashtag)
    }

    return hashtag
  }

  /**
   * Build the base query for eligible posts associated with a hashtag,
   * respecting privacy, blocks, and account status.
   */
  private async getEligiblePostsForHashtag(
    hashtagId: number,
    viewerId: number | null,
    cursor: string | null,
    limit: number,
  ): Promise<{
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
    hasMore: boolean
  }> {
    const take = Math.min(Math.max(limit, 1), 50)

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
      .innerJoin(
        PostHashtag,
        'post_hashtag',
        'post_hashtag.post_id = post.id AND post_hashtag.hashtag_id = :hashtagId',
        { hashtagId },
      )

    // Only active accounts
    queryBuilder.andWhere('user.account_status = :accountStatus', {
      accountStatus: AccountStatus.ACTIVE,
    })

    // Only published, non-deleted posts
    queryBuilder.andWhere('post.status = :status', { status: PostStatus.PUBLISHED })
    queryBuilder.andWhere('post.deleted_at IS NULL')

    // Privacy: public posts visible to all; followers_only requires follow relationship
    if (viewerId) {
      queryBuilder.andWhere(
        'post.visibility = :publicVisibility OR post.visibility = :followersOnlyVisibility',
        {
          publicVisibility: Visibility.PUBLIC,
          followersOnlyVisibility: Visibility.FOLLOWERS_ONLY,
        },
      )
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
      queryBuilder.andWhere('post.visibility = :publicVisibility', {
        publicVisibility: Visibility.PUBLIC,
      })
    }

    // Exclude blocked users in both directions
    const blockedByViewer = await this.blockRepository.find({
      where: { blocker_id: viewerId ?? 0 },
    })
    const blockedViewer = await this.blockRepository.find({
      where: { blocked_id: viewerId ?? 0 },
    })

    const blockedIds = new Set([
      ...blockedByViewer.map((b) => b.blocked_id),
      ...blockedViewer.map((b) => b.blocker_id),
    ])

    if (blockedIds.size > 0) {
      queryBuilder.andWhere('user.id NOT IN (:...blockedIds)', {
        blockedIds: Array.from(blockedIds),
      })
    }

    // Cursor-based pagination (newest first)
    if (cursor) {
      const [cursorPublishedAt, cursorId] = decodeCursorP(cursor)
      if (cursorPublishedAt && cursorId) {
        queryBuilder.andWhere(
          '(post.published_at < :cursorPublishedAt) OR (post.published_at = :cursorPublishedAt AND post.id < :cursorId)',
          { cursorPublishedAt, cursorId },
        )
      }
    }

    queryBuilder.orderBy('post.published_at', 'DESC')
    queryBuilder.addOrderBy('post.id', 'DESC')
    queryBuilder.take(take + 1)

    const rawResults = await queryBuilder.getRawMany()

    const hasMore = rawResults.length > take
    const results = hasMore ? rawResults.slice(0, take) : rawResults

    const posts = results.map((row) => ({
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

    return { posts, hasMore }
  }

  /**
   * Get hashtag detail with statistics.
   */
  async getHashtagDetail(
    viewerId: number | null,
    tag: string,
  ): Promise<HashtagDetailResponse> {
    const normalized = this.normalizeHashtag(tag)
    if (!normalized.valid) {
      throw new BadRequestException(normalized.error)
    }

    const hashtag = await this.hashtagRepository.findOne({
      where: { name: normalized.normalized },
    })

    if (!hashtag) {
      throw new NotFoundException('Hashtag not found')
    }

    // Get recent posts
    const recentResult = await this.getEligiblePostsForHashtag(
      hashtag.id,
      viewerId,
      null,
      10,
    )

    // Get popular posts (with time decay)
    const popularResult = await this.getPopularPostsForHashtag(
      hashtag.id,
      viewerId,
      null,
      10,
    )

    // Get related hashtags (co-occurrence)
    const relatedHashtags = await this.getRelatedHashtags(hashtag.id, 10)

    // Compute trending score
    const trendingScore = this.computeHashtagTrendingScore(
      hashtag.usage_count,
      hashtag.created_at,
    )

    const detailDto: HashtagDetailDto = {
      id: hashtag.id.toString(),
      name: hashtag.name,
      displayName: `#${hashtag.name}`,
      usageCount: hashtag.usage_count,
      postCount: hashtag.usage_count,
      trendingScore: Math.round(trendingScore * 100) / 100,
      isTrending: trendingScore > 100,
      createdAt: hashtag.created_at,
    }

    return {
      hashtag: detailDto,
      recentPosts: {
        items: await this.mapPostsToDto(recentResult.posts, viewerId),
        pagination: { nextCursor: null, hasMore: recentResult.hasMore },
      },
      popularPosts: {
        items: await this.mapPostsToDto(popularResult.posts, viewerId),
        pagination: { nextCursor: null, hasMore: popularResult.hasMore },
      },
      relatedHashtags,
    }
  }

  /**
   * Get recent posts for a hashtag with cursor pagination.
   */
  async getRecentPosts(
    viewerId: number | null,
    tag: string,
    dto: HashtagCursorDto,
  ): Promise<HashtagPostsResponse> {
    const normalized = this.normalizeHashtag(tag)
    if (!normalized.valid) {
      throw new BadRequestException(normalized.error)
    }

    const hashtag = await this.hashtagRepository.findOne({
      where: { name: normalized.normalized },
    })

    if (!hashtag) {
      throw new NotFoundException('Hashtag not found')
    }

    const result = await this.getEligiblePostsForHashtag(
      hashtag.id,
      viewerId,
      dto.cursor ?? null,
      dto.limit ?? 20,
    )

    return {
      items: await this.mapPostsToDto(result.posts, viewerId),
      pagination: {
        nextCursor: result.hasMore && result.posts.length > 0
          ? encodeCursorP(
              result.posts[result.posts.length - 1].published_at,
              result.posts[result.posts.length - 1].id,
            )
          : null,
        hasMore: result.hasMore,
      },
    }
  }

  /**
   * Get popular posts for a hashtag with time-decay ranking.
   */
  async getPopularPosts(
    viewerId: number | null,
    tag: string,
    dto: HashtagCursorDto,
  ): Promise<HashtagPostsResponse> {
    const normalized = this.normalizeHashtag(tag)
    if (!normalized.valid) {
      throw new BadRequestException(normalized.error)
    }

    const hashtag = await this.hashtagRepository.findOne({
      where: { name: normalized.normalized },
    })

    if (!hashtag) {
      throw new NotFoundException('Hashtag not found')
    }

    const result = await this.getPopularPostsForHashtag(
      hashtag.id,
      viewerId,
      dto.cursor ?? null,
      dto.limit ?? 20,
    )

    return {
      items: await this.mapPostsToDto(result.posts, viewerId),
      pagination: {
        nextCursor: result.hasMore && result.posts.length > 0
          ? this.encodeTrendingCursor(
              result.posts[result.posts.length - 1].trending_score,
              result.posts[result.posts.length - 1].id,
            )
          : null,
        hasMore: result.hasMore,
      },
    }
  }

  /**
   * Get popular posts for a hashtag with time-decay scoring.
   */
  private async getPopularPostsForHashtag(
    hashtagId: number,
    viewerId: number | null,
    cursor: string | null,
    limit: number,
  ): Promise<{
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
      trending_score: number
      creator_public_id: string
      creator_username: string
      creator_full_name: string | null
      creator_avatar_storage_key: string | null
      creator_is_verified: boolean
      creator_account_status: string
    }>
    hasMore: boolean
  }> {
    const take = Math.min(Math.max(limit, 1), 50)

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
      .innerJoin(
        PostHashtag,
        'post_hashtag',
        'post_hashtag.post_id = post.id AND post_hashtag.hashtag_id = :hashtagId',
        { hashtagId },
      )

    // Only active accounts
    queryBuilder.andWhere('user.account_status = :accountStatus', {
      accountStatus: AccountStatus.ACTIVE,
    })

    // Only published, non-deleted posts
    queryBuilder.andWhere('post.status = :status', { status: PostStatus.PUBLISHED })
    queryBuilder.andWhere('post.deleted_at IS NULL')

    // Privacy
    if (viewerId) {
      queryBuilder.andWhere(
        'post.visibility = :publicVisibility OR post.visibility = :followersOnlyVisibility',
        {
          publicVisibility: Visibility.PUBLIC,
          followersOnlyVisibility: Visibility.FOLLOWERS_ONLY,
        },
      )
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
      queryBuilder.andWhere('post.visibility = :publicVisibility', {
        publicVisibility: Visibility.PUBLIC,
      })
    }

    // Exclude blocked users
    const blockedByViewer = await this.blockRepository.find({
      where: { blocker_id: viewerId ?? 0 },
    })
    const blockedViewer = await this.blockRepository.find({
      where: { blocked_id: viewerId ?? 0 },
    })

    const blockedIds = new Set([
      ...blockedByViewer.map((b) => b.blocked_id),
      ...blockedViewer.map((b) => b.blocker_id),
    ])

    if (blockedIds.size > 0) {
      queryBuilder.andWhere('user.id NOT IN (:...blockedIds)', {
        blockedIds: Array.from(blockedIds),
      })
    }

    const rawResults = await queryBuilder.getRawMany()

    // Compute trending scores and sort
    const scoredPosts = rawResults.map((row) => ({
      ...row,
      trending_score: this.computePostTrendingScore(
        parseInt(row.views_count, 10) || 0,
        parseInt(row.likes_count, 10) || 0,
        parseInt(row.comments_count, 10) || 0,
        row.published_at,
      ),
    }))

    scoredPosts.sort((a, b) => b.trending_score - a.trending_score || b.id - a.id)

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

    // Cursor-based pagination on trending score
    let startIndex = 0
    if (cursor) {
      const [cursorScore, cursorId] = this.decodeTrendingCursor(cursor)
      if (cursorScore !== null && cursorId !== null) {
        startIndex = diversePosts.findIndex(
          (p) =>
            p.trending_score < cursorScore ||
            (p.trending_score === cursorScore && p.id < cursorId),
        )
        if (startIndex === -1) {
          startIndex = diversePosts.length
        }
      }
    }

    const pagePosts = diversePosts.slice(startIndex, startIndex + take)
    const hasMore = startIndex + take < diversePosts.length

    const posts = pagePosts.map((p) => ({
      id: p.id,
      public_id: p.public_id,
      user_id: p.user_id,
      caption: p.caption,
      visibility: p.visibility,
      published_at: p.published_at,
      likes_count: p.likes_count,
      comments_count: p.comments_count,
      views_count: p.views_count,
      trending_score: p.trending_score,
      creator_public_id: p.creator_public_id,
      creator_username: p.creator_username,
      creator_full_name: p.creator_full_name,
      creator_avatar_storage_key: p.creator_avatar_storage_key,
      creator_is_verified: p.creator_is_verified,
      creator_account_status: p.creator_account_status,
    }))

    return { posts, hasMore }
  }

  /**
   * Get related hashtags based on co-occurrence in posts.
   */
  async getRelatedHashtags(
    hashtagId: number,
    limit: number = 10,
  ): Promise<RelatedHashtagDto[]> {
    const take = Math.min(Math.max(limit, 1), this.config.maxRelatedHashtags)

    // Find posts that use this hashtag
    const postHashtags = await this.postHashtagRepository.find({
      where: { hashtag_id: hashtagId },
    })

    const postIds = postHashtags.map((ph) => ph.post_id)

    if (postIds.length === 0) {
      return []
    }

    // Find other hashtags used in those posts
    const relatedPostHashtags = await this.postHashtagRepository.find({
      where: { post_id: In(postIds), hashtag_id: Not(hashtagId) },
    })

    // Count co-occurrences per hashtag
    const coOccurrenceMap = new Map<number, number>()
    for (const ph of relatedPostHashtags) {
      const count = coOccurrenceMap.get(ph.hashtag_id) || 0
      coOccurrenceMap.set(ph.hashtag_id, count + 1)
    }

    // Get hashtag details
    const relatedHashtagIds = Array.from(coOccurrenceMap.keys())
    const relatedHashtags = await this.hashtagRepository.find({
      where: { id: In(relatedHashtagIds) },
    })

    // Build result sorted by co-occurrence count then usage count
    const result: RelatedHashtagDto[] = relatedHashtags
      .map((h) => ({
        id: h.id.toString(),
        name: h.name,
        displayName: `#${h.name}`,
        usageCount: h.usage_count,
        postCount: h.usage_count,
        coOccurrenceCount: coOccurrenceMap.get(h.id) || 0,
        relevanceScore: 0, // computed below
      }))
      .sort((a, b) => b.coOccurrenceCount - a.coOccurrenceCount || b.usageCount - a.usageCount)
      .slice(0, take)
      .map((h, index) => ({
        ...h,
        relevanceScore: Math.round(((take - index) / take) * 100),
      }))

    return result
  }

  /**
   * Get hashtag suggestions for a query prefix.
   */
  async getHashtagSuggestions(
    viewerId: number | null,
    q: string,
  ): Promise<HashtagSuggestionsResponse> {
    if (!q || !q.trim()) {
      return { items: [] }
    }

    const prefix = q.trim().replace(/^#+/, '').toLowerCase()

    if (!/^[a-zA-Z0-9_]*$/.test(prefix)) {
      return { items: [] }
    }

    const hashtags = await this.hashtagRepository.find({
      where: { name: IsNull() }, // placeholder, replaced below
      take: 20,
    })

    // Use query builder for prefix search
    const suggestions = await this.dataSource
      .createQueryBuilder()
      .select('hashtag.name', 'name')
      .addSelect('hashtag.usage_count', 'usage_count')
      .from(Hashtag, 'hashtag')
      .where('hashtag.name LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('hashtag.usage_count', 'DESC')
      .limit(20)
      .getRawMany()

    return {
      items: suggestions.map((s) => ({
        name: s.name,
        displayName: `#${s.name}`,
        usageCount: parseInt(s.usage_count, 10) || 0,
      })),
    }
  }

  // ---- Private helper methods ----

  private computeHashtagTrendingScore(
    usageCount: number,
    createdAt: Date | null,
  ): number {
    const baseScore = usageCount * 1.0

    if (!createdAt) {
      return baseScore
    }

    const ageMs = Date.now() - createdAt.getTime()
    const ageHours = ageMs / (1000 * 60 * 60)
    const decayFactor = Math.pow(2, -ageHours / this.config.halfLifeHours)

    return baseScore * decayFactor
  }

  private computePostTrendingScore(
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

  private async mapPostsToDto(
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
    }>,
    viewerId: number | null,
  ): Promise<HashtagPostDto[]> {
    if (posts.length === 0) {
      return []
    }

    const postIds = posts.map((p) => p.id)

    // Batch load media
    const mediaList = await this.postMediaRepository.find({
      where: { post_id: In(postIds) },
      order: { display_order: 'ASC' },
    })

    // Batch load likes/saves for viewer + share/save counts
    const likedPostIds = new Set<number>()
    const savedPostIds = new Set<number>()
    const shareCountByPost = new Map<number, number>()
    const saveCountByPost = new Map<number, number>()
    if (viewerId) {
      const viewerLikes = await this.likeRepository.find({
        where: { user_id: viewerId, post_id: In(postIds) },
      })
      for (const l of viewerLikes) {
        likedPostIds.add(l.post_id)
      }
      const viewerSaves = await this.dataSource.getRepository('saves').find({
        where: { user_id: viewerId, post_id: In(postIds) },
      }).catch(() => [])
      for (const s of viewerSaves as any[]) savedPostIds.add(Number(s.post_id))
    }
    const [shareRows, saveRows] = await Promise.all([
      this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM shares WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
      this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM saves WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
    ])
    for (const r of shareRows as any[]) shareCountByPost.set(Number(r.post_id), Number(r.c))
    for (const r of saveRows as any[]) saveCountByPost.set(Number(r.post_id), Number(r.c))

    // Batch load hashtags
    const postHashtags = await this.postHashtagRepository.find({
      where: { post_id: In(postIds) },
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

    return posts.map((p) => {
      const media = (mediaByPost.get(p.id) || []).map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: `/api/v1/media/${m.storage_key}`,
        thumbnailUrl: m.thumbnail_key
          ? `/api/v1/media/${m.thumbnail_key}`
          : null,
        width: m.width,
        height: m.height,
        duration: m.duration_seconds,
        position: m.display_order,
      }))

      return {
        id: p.public_id,
        caption: p.caption,
        visibility: p.visibility,
        publishedAt: p.published_at,
        likesCount: p.likes_count,
        commentsCount: p.comments_count,
        viewsCount: p.views_count,
        sharesCount: shareCountByPost.get(p.id) ?? 0,
        savesCount: saveCountByPost.get(p.id) ?? 0,
        isLiked: likedPostIds.has(p.id),
        isSaved: savedPostIds.has(p.id),
        isFollowing: true,
        creator: {
          id: p.creator_public_id,
          username: p.creator_username,
          displayName: p.creator_full_name,
          avatarUrl: p.creator_avatar_storage_key
            ? `/api/v1/media/${p.creator_avatar_storage_key}`
            : null,
          isVerified: p.creator_is_verified,
        },
        media,
        hashtags: hashtagsByPost.get(p.id) || [],
      }
    })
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
}
