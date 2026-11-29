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
import { decodeCursor, encodeCursor } from '../../common/pagination/cursor.util'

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

  async updateProfile(userId: number, dto: UpdateProfileDto): Promise<UserProfileDto> {
    const user = await this.userRepository.findOne({
      where: { id: userId, deleted_at: IsNull() },
    })
    if (!user) {
      throw new NotFoundException('User not found')
    }

    if (dto.full_name !== undefined) user.full_name = dto.full_name
    if (dto.bio !== undefined) user.bio = dto.bio
    if (dto.website !== undefined) user.website = dto.website
    if (dto.location !== undefined) user.location = dto.location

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

    const items = posts.map((p) => ({
      id: p.public_id,
      caption: p.caption,
      publishedAt: p.published_at,
      likesCount: p.likes_count,
      commentsCount: p.comments_count,
      viewsCount: p.views_count,
      media: (mediaByPost.get(p.id) ?? []).map((m) => ({
        id: m.public_id,
        type: m.media_type,
        url: m.storage_key ? `/api/v1/media/${m.storage_key}` : null,
        thumbnailUrl: m.thumbnail_key ? `/api/v1/media/${m.thumbnail_key}` : null,
        width: m.width,
        height: m.height,
        durationSeconds: m.duration_seconds ? Number(m.duration_seconds) : null,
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
      users: followerDtos,
      pagination: {
        next_cursor:
          hasMore && followers.length > 0
            ? encodeCursor(followers[take - 1].created_at, followers[take - 1].id)
            : null,
        has_more: hasMore,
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
      users: followingDtos,
      pagination: {
        next_cursor:
          hasMore && followings.length > 0
            ? encodeCursor(followings[take - 1].created_at, followings[take - 1].id)
            : null,
        has_more: hasMore,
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
