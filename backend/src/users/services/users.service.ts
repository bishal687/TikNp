import { Injectable, Logger, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { User } from '../entities/user.entity'
import { UserPrivacySettings } from '../entities/user-privacy-settings.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Post } from '../../posts/entities/post.entity'
import { PostMedia } from '../../posts/entities/post-media.entity'
import { PostStatus, AccountStatus, Visibility, FollowStatus } from '../../common/dto/enums.dto'
import {
  UserProfileDto,
  UpdateProfileDto,
  PrivacySettingsDto,
  UserBriefDto,
  FollowerFollowingDto,
  FollowRequestDto,
} from '../dto/user-profile.dto'
import { randomUUID } from 'node:crypto'
import { decodeCursor, encodeCursor } from '../../common/pagination/cursor.util'
import { StorageService } from '../../storage/storage.service'

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name)

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(UserPrivacySettings)
    private readonly privacySettingsRepository: Repository<UserPrivacySettings>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly postMediaRepository: Repository<PostMedia>,
    private readonly dataSource: DataSource,
    private readonly storageService: StorageService,
  ) {}

  async getProfile(viewerId: number | null, username: string): Promise<UserProfileDto> {
    const user = await this.userRepository.findOne({
      where: { username, deleted_at: IsNull() },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    // Check if viewer is blocked by this user or has blocked this user
    const isBlocked = await this.checkBlockRelationship(viewerId, user.id)
    if (isBlocked) {
      throw new ForbiddenException('Content is not available')
    }

    // Check privacy - if account is private and viewer is not following, restrict info
    const isFollowing = viewerId ? await this.isFollowing(viewerId, user.id) : false
    const isOwner = viewerId === user.id

    // Get privacy settings
    const privacySettings = await this.privacySettingsRepository.findOne({
      where: { user_id: user.id },
    })
    const isPrivate = privacySettings?.is_private ?? user.is_private

    // If private and viewer is not following and not owner, show limited info
    if (isPrivate && !isFollowing && !isOwner) {
      return {
        id: user.public_id,
        username: user.username,
        display_name: user.full_name,
        bio: null,
        avatar_url: null,
        cover_url: null,
        website: null,
        facebook_url: null,
        youtube_url: null,
        instagram_url: null,
        location: null,
        is_verified: user.is_verified,
        is_private: true,
        account_status: user.account_status,
        follower_count: 0,
        following_count: 0,
        post_count: 0,
        created_at: user.created_at,
      }
    }

    // Get counts
    const followerCount = await this.followRepository.count({
      where: { following_id: user.id, status: FollowStatus.ACCEPTED },
    })
    const followingCount = await this.followRepository.count({
      where: { follower_id: user.id, status: FollowStatus.ACCEPTED },
    })
    const postCount = await this.postRepository.count({
      where: { user_id: user.id, status: PostStatus.PUBLISHED, deleted_at: IsNull() },
    })

    return {
      id: user.public_id,
      username: user.username,
      display_name: user.full_name,
      bio: isPrivate && !isFollowing && !isOwner ? null : user.bio,
      avatar_url: user.avatar_storage_key ? `/api/v1/media/${user.avatar_storage_key}` : null,
      cover_url: user.cover_storage_key ? `/api/v1/media/${user.cover_storage_key}` : null,
      website: user.website,
      facebook_url: user.facebook_url,
      youtube_url: user.youtube_url,
      instagram_url: user.instagram_url,
      location: user.location,
      is_verified: user.is_verified,
      is_private: user.is_private,
      account_status: user.account_status,
      follower_count: followerCount,
      following_count: followingCount,
      post_count: postCount,
      created_at: user.created_at,
    }
  }

  /** Public creator directory (used by the "start a chat"/discover people UI). */
  async listDirectory(query?: string, limit = 50) {
    const take = Math.min(Math.max(Number(limit) || 50, 1), 100)
    const q = (query ?? '').trim()
    const params: any[] = []
    let where = `u.deleted_at IS NULL AND u.account_status = 'active'`
    if (q) {
      params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`)
      where += ` AND (u.username ILIKE $1 OR u.full_name ILIKE $1)`
    }
    params.push(take)
    const rows = await this.dataSource.query(
      `SELECT u.public_id, u.username, u.full_name, u.bio, u.avatar_storage_key, u.is_verified, u.created_at,
              (SELECT count(*)::int FROM follows f WHERE f.following_id = u.id AND f.status = 'accepted') AS followers_count,
              (SELECT count(*)::int FROM follows f WHERE f.follower_id = u.id AND f.status = 'accepted') AS following_count
       FROM users u
       WHERE ${where}
       ORDER BY u.is_verified DESC, followers_count DESC, u.created_at ASC
       LIMIT $${params.length}`,
      params,
    )
    return {
      users: (rows as any[]).map((r) => ({
        id: r.public_id,
        username: r.username,
        email: '',
        displayName: r.full_name ?? r.username,
        avatarUrl: r.avatar_storage_key ? `/api/v1/media/${r.avatar_storage_key}` : null,
        bio: r.bio ?? '',
        role: 'user',
        followersCount: Number(r.followers_count ?? 0),
        followingCount: Number(r.following_count ?? 0),
        isVerified: !!r.is_verified,
        createdAt: r.created_at,
      })),
    }
  }

  async getDashboard(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')

    const profile = await this.getProfile(userId, user.username)
    const [summaryRows, walletRows, recentPostRows, recentNotificationRows, prefsRows] = await Promise.all([
      this.dataSource.query(
        `SELECT
           (SELECT count(*)::int FROM posts p WHERE p.user_id = $1 AND p.status = 'published' AND p.deleted_at IS NULL) AS posts_count,
           (SELECT COALESCE(SUM(p.likes_count), 0)::int FROM posts p WHERE p.user_id = $1 AND p.status = 'published' AND p.deleted_at IS NULL) AS total_likes,
           (SELECT COALESCE(SUM(p.comments_count), 0)::int FROM posts p WHERE p.user_id = $1 AND p.status = 'published' AND p.deleted_at IS NULL) AS total_comments,
           (SELECT count(*)::int FROM notifications n WHERE n.recipient_id = $1 AND n.read = false) AS unread_notifications`,
        [userId],
      ),
      this.dataSource.query(
        `SELECT w.balance,
                COALESCE(SUM(CASE WHEN l.direction = 'credit' THEN l.coin_amount ELSE 0 END), 0)::int AS lifetime_earned,
                COALESCE(SUM(CASE WHEN l.direction = 'debit' THEN l.coin_amount ELSE 0 END), 0)::int AS lifetime_spent
         FROM wallets w
         LEFT JOIN wallet_ledger l ON l.wallet_id = w.id
         WHERE w.user_id = $1
         GROUP BY w.id, w.balance`,
        [userId],
      ).catch(() => [] as any[]),
      this.dataSource.query(
        `SELECT p.public_id, p.caption, p.likes_count, p.published_at, p.created_at,
                (SELECT pm.storage_key FROM post_media pm
                  WHERE pm.post_id = p.id AND pm.processing_status = 'completed'
                  ORDER BY (pm.media_type = 'video') DESC, pm.display_order ASC LIMIT 1) AS media_key
         FROM posts p
         WHERE p.user_id = $1 AND p.status = 'published' AND p.deleted_at IS NULL
         ORDER BY COALESCE(p.published_at, p.created_at) DESC
         LIMIT 5`,
        [userId],
      ),
      this.dataSource.query(
        `SELECT n.public_id, n.type, n.read, n.created_at,
                a.public_id AS actor_public_id, a.username AS actor_username, a.full_name AS actor_name,
                a.avatar_storage_key AS actor_avatar_key, a.is_verified AS actor_verified
         FROM notifications n
         LEFT JOIN users a ON a.id = n.actor_id
         WHERE n.recipient_id = $1
         ORDER BY n.created_at DESC
         LIMIT 5`,
        [userId],
      ),
      this.dataSource.query(
        `SELECT widget_order, hidden_widgets, layout, updated_at FROM user_dashboard_prefs WHERE user_id = $1`,
        [userId],
      ).catch(() => [] as any[]),
    ])

    const unreadRow = summaryRows[0] ?? {}
    const walletRow = walletRows[0] ?? null
    const prefs = prefsRows[0] ?? null

    return {
      user: {
        id: profile.id,
        username: profile.username,
        email: user.email ?? '',
        displayName: profile.display_name ?? profile.username,
        avatarUrl: profile.avatar_url,
        bio: profile.bio ?? '',
        role: 'user',
        followersCount: profile.follower_count,
        followingCount: profile.following_count,
        isVerified: profile.is_verified,
        createdAt: profile.created_at,
      },
      dashboardPrefs: prefs
        ? {
            widgetOrder: Array.isArray(prefs.widget_order) ? prefs.widget_order : [],
            hiddenWidgets: Array.isArray(prefs.hidden_widgets) ? prefs.hidden_widgets : [],
            layout: prefs.layout === 'compact' ? 'compact' : 'expanded',
            updatedAt: prefs.updated_at,
          }
        : null,
      summary: {
        postsCount: Number(unreadRow.posts_count ?? 0),
        totalLikes: Number(unreadRow.total_likes ?? 0),
        totalComments: Number(unreadRow.total_comments ?? 0),
        followersCount: profile.follower_count,
        followingCount: profile.following_count,
        unreadNotifications: Number(unreadRow.unread_notifications ?? 0),
        wallet: walletRow
          ? {
              coinBalance: Number(walletRow.balance ?? 0),
              lifetimeEarned: Number(walletRow.lifetime_earned ?? 0),
              lifetimeSpent: Number(walletRow.lifetime_spent ?? 0),
            }
          : null,
      },
      recentPosts: (recentPostRows as any[]).map((r) => ({
        id: r.public_id,
        caption: r.caption ?? '',
        videoUrl: r.media_key ? `/api/v1/media/${r.media_key}` : null,
        likesCount: Number(r.likes_count ?? 0),
        createdAt: r.published_at ?? r.created_at,
      })),
      recentNotifications: (recentNotificationRows as any[]).map((r) => {
        const actorName = r.actor_name ?? r.actor_username ?? 'Someone'
        const text =
          r.type === 'like' ? `${actorName} liked your post`
          : r.type === 'comment' ? `${actorName} commented on your post`
          : r.type === 'comment_reply' ? `${actorName} replied to your comment`
          : r.type === 'follow' ? `${actorName} started following you`
          : r.type === 'follow_request' ? `${actorName} requested to follow you`
          : r.type === 'follow_accepted' ? `${actorName} accepted your follow request`
          : r.type === 'mention' ? `${actorName} mentioned you`
          : r.type === 'live_started' ? `${actorName} went live`
          : 'New activity'
        return {
          id: r.public_id,
          type: r.type,
          text,
          read: !!r.read,
          createdAt: r.created_at,
          actor: r.actor_public_id
            ? {
                id: r.actor_public_id,
                username: r.actor_username ?? '',
                email: '',
                displayName: r.actor_name ?? r.actor_username ?? '',
                avatarUrl: r.actor_avatar_key ? `/api/v1/media/${r.actor_avatar_key}` : null,
                bio: '',
                role: 'user',
                followersCount: 0,
                followingCount: 0,
                isVerified: !!r.actor_verified,
                createdAt: r.created_at,
              }
            : null,
        }
      }),
    }
  }

  async updateDashboardPrefs(
    userId: number,
    prefs: { widgetOrder?: string[]; hiddenWidgets?: string[]; layout?: 'compact' | 'expanded' },
  ) {
    const widgetOrder = Array.isArray(prefs.widgetOrder) ? JSON.stringify(prefs.widgetOrder) : null
    const hiddenWidgets = Array.isArray(prefs.hiddenWidgets) ? JSON.stringify(prefs.hiddenWidgets) : null
    const layout = prefs.layout === 'compact' || prefs.layout === 'expanded' ? prefs.layout : null
    const rows = await this.dataSource.query(
      `INSERT INTO user_dashboard_prefs (user_id, widget_order, hidden_widgets, layout, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, $4, now())
       ON CONFLICT (user_id) DO UPDATE SET
         widget_order = COALESCE(EXCLUDED.widget_order, user_dashboard_prefs.widget_order),
         hidden_widgets = COALESCE(EXCLUDED.hidden_widgets, user_dashboard_prefs.hidden_widgets),
         layout = COALESCE(EXCLUDED.layout, user_dashboard_prefs.layout),
         updated_at = now()
       RETURNING widget_order, hidden_widgets, layout, updated_at`,
      [userId, widgetOrder, hiddenWidgets, layout],
    )
    const r = rows[0] ?? {}
    return {
      dashboardPrefs: {
        widgetOrder: Array.isArray(r.widget_order) ? r.widget_order : [],
        hiddenWidgets: Array.isArray(r.hidden_widgets) ? r.hidden_widgets : [],
        layout: r.layout === 'compact' ? ('compact' as const) : ('expanded' as const),
        updatedAt: r.updated_at,
      },
    }
  }

  async updateProfileCompat(userId: number, body: any): Promise<UserProfileDto> {
    const dto: UpdateProfileDto = {
      full_name: body?.displayName ?? body?.full_name,
      username: body?.username,
      bio: body?.bio,
      website: body?.websiteUrl ?? body?.website,
      facebook_url: body?.facebookUrl ?? body?.facebook_url,
      youtube_url: body?.youtubeUrl ?? body?.youtube_url,
      instagram_url: body?.instagramUrl ?? body?.instagram_url,
      location: body?.location,
    }
    for (const key of Object.keys(dto) as (keyof UpdateProfileDto)[]) {
      if (dto[key] === undefined) delete dto[key]
    }

    // Avatars are stored as object keys; accept the public /api/v1/media/<key> URL.
    const avatarUrl = typeof body?.avatarUrl === 'string' ? body.avatarUrl : ''
    if (avatarUrl) {
      const key = avatarUrl.startsWith('/api/v1/media/')
        ? avatarUrl.slice('/api/v1/media/'.length)
        : avatarUrl
      if (key.startsWith('avatars/') || key.startsWith('uploads/')) {
        await this.userRepository.update({ id: userId }, { avatar_storage_key: key })
      }
    }

    return this.updateProfile(userId, dto)
  }

  async updateProfile(userId: number, dto: UpdateProfileDto): Promise<UserProfileDto> {
    const user = await this.userRepository.findOne({
      where: { id: userId, deleted_at: IsNull() },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    if (dto.username !== undefined) {
      const username = dto.username.trim().toLowerCase()
      if (!/^[a-z0-9_]{3,30}$/.test(username)) {
        throw new BadRequestException('Invalid username. Use 3-30 lowercase letters, numbers, underscores.')
      }
      if (['me', 'admin', 'api', 'support', 'AVYRA', 'null', 'undefined'].includes(username)) {
        throw new BadRequestException('This username is not available')
      }
      if (username !== user.username) {
        const taken = await this.userRepository.findOne({ where: { username } })
        if (taken) throw new BadRequestException('Username already taken')
        user.username = username
      }
    }
    if (dto.full_name !== undefined) user.full_name = dto.full_name
    if (dto.bio !== undefined) user.bio = dto.bio
    if (dto.website !== undefined) user.website = dto.website
    if (dto.facebook_url !== undefined) user.facebook_url = dto.facebook_url || null
    if (dto.youtube_url !== undefined) user.youtube_url = dto.youtube_url || null
    if (dto.instagram_url !== undefined) user.instagram_url = dto.instagram_url || null
    if (dto.location !== undefined) user.location = dto.location

    await this.userRepository.save(user)

    return this.getProfile(userId, user.username)
  }

  /* ------------------------------------------------------------------ */
  /* Account lifecycle (TikTok-style deactivate / reactivate / delete)  */
  /* ------------------------------------------------------------------ */

  async deactivateAccount(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')
    if (user.account_status === 'deactivated') return { success: true, status: 'deactivated' }
    user.account_status = 'deactivated'
    await this.userRepository.save(user)
    return { success: true, status: 'deactivated' }
  }

  async reactivateAccount(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')
    if (user.account_status === 'suspended') throw new ForbiddenException('Account is suspended')
    user.account_status = 'active'
    await this.userRepository.save(user)
    return { success: true, status: 'active' }
  }

  /** List accounts this user has blocked (Settings â†’ Blocked accounts). */
  async getBlockedUsers(userId: number) {
    const rows = await this.dataSource.query(
      `SELECT u.public_id, u.username, u.full_name, u.avatar_storage_key, u.is_verified, b.created_at
       FROM blocks b JOIN users u ON u.id = b.blocked_id
       WHERE b.blocker_id = $1 AND u.deleted_at IS NULL
       ORDER BY b.created_at DESC`,
      [userId],
    )
    return (rows as any[]).map((r) => ({
      id: r.public_id,
      username: r.username,
      displayName: r.full_name ?? r.username,
      avatarUrl: r.avatar_storage_key ? `/api/v1/media/${r.avatar_storage_key}` : null,
      isVerified: !!r.is_verified,
      blockedAt: r.created_at,
    }))
  }

  /** Permanent deletion â€” soft delete so content/audit rows stay consistent. */
  async deleteAccount(userId: number) {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')
    user.deleted_at = new Date()
    user.account_status = 'deleted'
    await this.userRepository.save(user)
    return { success: true }
  }

  private static readonly AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  private static readonly AVATAR_MAX_BYTES = 5 * 1024 * 1024

  async initAvatarUpload(userId: number, dto: { fileName?: string; mimeType: string; size: number }) {
    const mime = (dto?.mimeType || '').toLowerCase()
    if (!UserService.AVATAR_MIME_TYPES.includes(mime)) {
      throw new BadRequestException('Avatar must be a JPEG, PNG or WebP image')
    }
    const size = Number(dto?.size)
    if (!Number.isFinite(size) || size <= 0 || size > UserService.AVATAR_MAX_BYTES) {
      throw new BadRequestException('Avatar must be under 5MB')
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg'
    const objectKey = `avatars/${userId}/${randomUUID()}.${ext}`
    const upload = await this.storageService.presignUpload(objectKey, mime, 900, true)
    return {
      objectKey,
      uploadUrl: upload.url,
      method: upload.method,
      expiresIn: upload.expiresIn,
      headers: upload.requiredHeaders,
    }
  }

  async confirmAvatar(userId: number, objectKey: string): Promise<UserProfileDto> {
    const key = (objectKey || '').trim()
    if (!key.startsWith(`avatars/${userId}/`) || key.includes('..')) {
      throw new BadRequestException('Invalid avatar object key')
    }
    const user = await this.userRepository.findOne({
      where: { id: userId, deleted_at: IsNull() },
    })
    if (!user) throw new NotFoundException('User not found')
    user.avatar_storage_key = key
    await this.userRepository.save(user)
    return this.getProfile(userId, user.username)
  }

  async getPrivacySettings(userId: number): Promise<PrivacySettingsDto> {
    let settings = await this.privacySettingsRepository.findOne({
      where: { user_id: userId },
    })
    if (!settings) {
      settings = this.privacySettingsRepository.create({ user_id: userId })
      await this.privacySettingsRepository.save(settings)
    }
    return {
      is_private: settings.is_private,
      who_can_message: settings.who_can_message,
      who_can_comment: settings.who_can_comment,
      who_can_mention: settings.who_can_mention,
      show_activity_status: settings.show_activity_status,
      show_following_list: settings.show_following_list,
    }
  }

  async updatePrivacySettings(userId: number, dto: PrivacySettingsDto): Promise<PrivacySettingsDto> {
    let settings = await this.privacySettingsRepository.findOne({
      where: { user_id: userId },
    })
    if (!settings) {
      settings = this.privacySettingsRepository.create({ user_id: userId })
    }

    if (dto.is_private !== undefined) settings.is_private = dto.is_private
    if (dto.who_can_message !== undefined) settings.who_can_message = dto.who_can_message
    if (dto.who_can_comment !== undefined) settings.who_can_comment = dto.who_can_comment
    if (dto.who_can_mention !== undefined) settings.who_can_mention = dto.who_can_mention
    if (dto.show_activity_status !== undefined) settings.show_activity_status = dto.show_activity_status
    if (dto.show_following_list !== undefined) settings.show_following_list = dto.show_following_list

    await this.privacySettingsRepository.save(settings)

    // Keep users.is_private in sync â€” getProfile reads the flag from both sources.
    if (dto.is_private !== undefined) {
      await this.userRepository.update({ id: userId }, { is_private: dto.is_private })
    }
    return this.getPrivacySettings(userId)
  }

  async getUserPosts(viewerId: number | null, username: string, cursor: string | null, limit?: number) {
    const take = Math.min(Math.max(limit ?? 12, 1), 24)
    const user = await this.userRepository.findOne({ where: { username, deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')

    const isOwner = viewerId === user.id
    const isFollowing = viewerId ? await this.isFollowing(viewerId, user.id) : false
    const privacySettings = await this.privacySettingsRepository.findOne({ where: { user_id: user.id } })
    const isPrivate = privacySettings?.is_private ?? user.is_private

    if (isPrivate && !isFollowing && !isOwner) {
      return { items: [], pagination: { nextCursor: null, hasMore: false } }
    }

    const qb = this.dataSource.createQueryBuilder(Post, 'p')
      .where('p.user_id = :userId', { userId: user.id })
      .andWhere("p.status = 'published'")
      .andWhere('p.deleted_at IS NULL')

    if (cursor) {
      const [createdAt, id] = decodeCursor(cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(p.published_at < :ca OR (p.published_at = :ca AND p.id < :id))', { ca: createdAt, id })
      }
    }

    qb.orderBy('p.published_at', 'DESC')
    qb.addOrderBy('p.id', 'DESC')
    qb.take(take + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const posts = hasMore ? raw.slice(0, take) : raw

    const postIds = posts.map((p) => p.id)
    const mediaList = postIds.length > 0
      ? await this.postMediaRepository.find({ where: { post_id: In(postIds) }, order: { display_order: 'ASC' } })
      : []
    const mediaByPost = new Map<number, any[]>()
    for (const m of mediaList) {
      if (!mediaByPost.has(m.post_id)) mediaByPost.set(m.post_id, [])
      mediaByPost.get(m.post_id)!.push(m)
    }

    // Engagement enrichment (parity with feed post shape)
    const shareCountByPost = new Map<number, number>()
    const saveCountByPost = new Map<number, number>()
    const likedSet = new Set<number>()
    const savedSet = new Set<number>()
    const hashtagsByPost = new Map<number, string[]>()
    if (postIds.length > 0) {
      const [shareRows, saveRows, likeRows, saveRowsViewer, hashtagRows] = await Promise.all([
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM shares WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        this.dataSource.query(`SELECT post_id, count(*)::int AS c FROM saves WHERE post_id = ANY($1) GROUP BY post_id`, [postIds]).catch(() => [] as any[]),
        viewerId ? this.dataSource.getRepository('likes').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => []) : Promise.resolve([]),
        viewerId ? this.dataSource.getRepository('saves').find({ where: { user_id: viewerId, post_id: In(postIds) } }).catch(() => []) : Promise.resolve([]),
        this.dataSource.query(`SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`, [postIds]).catch(() => [] as any[]),
      ])
      for (const r of shareRows as any[]) shareCountByPost.set(Number(r.post_id), Number(r.c))
      for (const r of saveRows as any[]) saveCountByPost.set(Number(r.post_id), Number(r.c))
      for (const l of likeRows as any[]) likedSet.add(Number(l.post_id))
      for (const s of saveRowsViewer as any[]) savedSet.add(Number(s.post_id))
      for (const r of hashtagRows as any[]) {
        const pid = Number(r.post_id)
        if (!hashtagsByPost.has(pid)) hashtagsByPost.set(pid, [])
        hashtagsByPost.get(pid)!.push(String(r.name))
      }
    }

    const items = posts.map((p) => ({
      id: p.public_id,
      caption: p.caption,
      visibility: p.visibility,
      publishedAt: p.published_at,
      createdAt: p.created_at,
      likesCount: p.likes_count,
      commentsCount: p.comments_count,
      viewsCount: p.views_count,
      sharesCount: shareCountByPost.get(p.id) ?? 0,
      savesCount: saveCountByPost.get(p.id) ?? 0,
      isLiked: likedSet.has(p.id),
      isSaved: savedSet.has(p.id),
      isFollowing,
      creator: {
        id: user.public_id,
        username: user.username,
        displayName: user.full_name,
        name: user.full_name,
        avatarUrl: user.avatar_storage_key ? `/api/v1/media/${user.avatar_storage_key}` : null,
        isVerified: user.is_verified,
      },
      hashtags: hashtagsByPost.get(p.id) ?? [],
      media: (mediaByPost.get(p.id) ?? []).map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: m.storage_key ? `/api/v1/media/${m.storage_key}` : null,
        thumbnailUrl: m.thumbnail_key ? `/api/v1/media/${m.thumbnail_key}` : null,
        width: m.width,
        height: m.height,
        duration: m.duration_seconds ? Number(m.duration_seconds) : null,
        durationSeconds: m.duration_seconds ? Number(m.duration_seconds) : null,
        position: m.display_order,
        displayOrder: m.display_order,
        processingStatus: m.processingStatus,
      })),
    }))

    const nextCursor = hasMore && posts.length > 0
      ? encodeCursor(posts[posts.length - 1].published_at ?? posts[posts.length - 1].created_at, posts[posts.length - 1].id)
      : null

    return { items, pagination: { nextCursor, hasMore } }
  }

  async getFollowers(
    viewerId: number | null,
    username: string,
    cursor: string | null,
    limit: number = 20,
  ): Promise<FollowerFollowingDto> {
    const user = await this.userRepository.findOne({
      where: { username, deleted_at: IsNull() },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    const take = Math.min(Math.max(limit, 1), 50)

    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .innerJoin(
        Follow,
        'follow',
        'follow.following_id = :userId AND follow.follower_id = user.id AND follow.status = :accepted',
        { userId: user.id, accepted: FollowStatus.ACCEPTED },
      )
      .where('user.deleted_at IS NULL')

    if (cursor) {
      const [cursorCreatedAt, cursorId] = decodeCursor(cursor)
      if (cursorCreatedAt && cursorId) {
        queryBuilder.andWhere(
          '(user.created_at < :cursorCreatedAt) OR (user.created_at = :cursorCreatedAt AND user.id < :cursorId)',
          { cursorCreatedAt, cursorId },
        )
      }
    }

    queryBuilder.orderBy('user.created_at', 'DESC').addOrderBy('user.id', 'DESC').take(take + 1)

    const results = await queryBuilder.getMany()
    const hasMore = results.length > take
    const followers = hasMore ? results.slice(0, take) : results

    const followerDtos: UserBriefDto[] = followers.map((u) => ({
      id: u.public_id,
      username: u.username,
      display_name: u.full_name,
      avatar_url: u.avatar_storage_key ? `/api/v1/media/${u.avatar_storage_key}` : null,
      is_verified: u.is_verified,
    }))

    return {
      items: followerDtos,
      pagination: {
        nextCursor:
          hasMore && followers.length > 0
            ? encodeCursor(followers[take - 1].created_at, followers[take - 1].id)
            : null,
        hasMore,
      },
    }
  }

  async getFollowing(
    viewerId: number | null,
    username: string,
    cursor: string | null,
    limit: number = 20,
  ): Promise<FollowerFollowingDto> {
    const user = await this.userRepository.findOne({
      where: { username, deleted_at: IsNull() },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    const take = Math.min(Math.max(limit, 1), 50)

    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .innerJoin(
        Follow,
        'follow',
        'follow.follower_id = :userId AND follow.following_id = user.id AND follow.status = :accepted',
        { userId: user.id, accepted: FollowStatus.ACCEPTED },
      )
      .where('user.deleted_at IS NULL')

    if (cursor) {
      const [cursorCreatedAt, cursorId] = decodeCursor(cursor)
      if (cursorCreatedAt && cursorId) {
        queryBuilder.andWhere(
          '(user.created_at < :cursorCreatedAt) OR (user.created_at = :cursorCreatedAt AND user.id < :cursorId)',
          { cursorCreatedAt, cursorId },
        )
      }
    }

    queryBuilder.orderBy('user.created_at', 'DESC').addOrderBy('user.id', 'DESC').take(take + 1)

    const results = await queryBuilder.getMany()
    const hasMore = results.length > take
    const followings = hasMore ? results.slice(0, take) : results

    const followingDtos: UserBriefDto[] = followings.map((u) => ({
      id: u.public_id,
      username: u.username,
      display_name: u.full_name,
      avatar_url: u.avatar_storage_key ? `/api/v1/media/${u.avatar_storage_key}` : null,
      is_verified: u.is_verified,
    }))

    return {
      items: followingDtos,
      pagination: {
        nextCursor:
          hasMore && followings.length > 0
            ? encodeCursor(followings[take - 1].created_at, followings[take - 1].id)
            : null,
        hasMore,
      },
    }
  }

  async getFollowRequests(userId: number): Promise<FollowRequestDto[]> {
    const pendingFollows = await this.followRepository.find({
      where: { following_id: userId, status: FollowStatus.PENDING },
      relations: { follower: true },
    })

    return pendingFollows.map((f) => ({
      id: f.id.toString(),
      follower_id: f.follower.public_id,
      follower_username: f.follower.username,
      follower_display_name: f.follower.full_name,
      follower_avatar_url: f.follower.avatar_storage_key
        ? `/api/v1/media/${f.follower.avatar_storage_key}`
        : null,
      created_at: f.created_at,
    }))
  }

  async acceptFollowRequest(userId: number, requesterPublicId: string): Promise<{ status: string }> {
    const follow = await this.followRepository.findOne({
      where: { following_id: userId, status: FollowStatus.PENDING },
      relations: { follower: true },
    })
    if (!follow) {
      throw new NotFoundException('Follow request not found')
    }
    if (follow.follower.public_id !== requesterPublicId) {
      throw new ForbiddenException('Not authorized to accept this request')
    }

    follow.status = FollowStatus.ACCEPTED
    await this.followRepository.save(follow)
    return { status: follow.status }
  }

  async rejectFollowRequest(userId: number, requesterPublicId: string): Promise<{ status: string }> {
    const follow = await this.followRepository.findOne({
      where: { following_id: userId, status: FollowStatus.PENDING },
      relations: { follower: true },
    })
    if (!follow) {
      throw new NotFoundException('Follow request not found')
    }
    if (follow.follower.public_id !== requesterPublicId) {
      throw new ForbiddenException('Not authorized to reject this request')
    }

    await this.followRepository.remove(follow)
    return { status: 'rejected' }
  }

  async cancelFollowRequest(viewerId: number, targetPublicId: string): Promise<{ status: string }> {
    const follow = await this.followRepository.findOne({
      where: { follower_id: viewerId, status: FollowStatus.PENDING },
      relations: { following: true },
    })
    if (!follow) {
      throw new NotFoundException('Follow request not found')
    }
    if (follow.following.public_id !== targetPublicId) {
      throw new ForbiddenException('Not authorized to cancel this request')
    }

    await this.followRepository.remove(follow)
    return { status: 'cancelled' }
  }

  private async checkBlockRelationship(viewerId: number | null, targetId: number): Promise<boolean> {
    if (!viewerId) return false
    const block = await this.dataSource
      .getRepository('blocks')
      .findOne({
        where: [
          { blocker_id: viewerId, blocked_id: targetId },
          { blocker_id: targetId, blocked_id: viewerId },
        ],
      })
    return !!block
  }

  private async isFollowing(viewerId: number, targetId: number): Promise<boolean> {
    const follow = await this.followRepository.findOne({
      where: { follower_id: viewerId, following_id: targetId, status: FollowStatus.ACCEPTED },
    })
    return !!follow
  }

}

