import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull } from 'typeorm'
import { Follow } from '../entities/follow.entity'
import { User } from '../../users/entities/user.entity'
import { Block } from '../../users/entities/block.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { FollowStatus } from '../../common/dto/enums.dto'
import { NotificationsService } from '../../notifications/notifications.service'
import { InterestService } from '../../feed/interest.service'
import { NotificationType } from '../../notifications/entities/notification.entity'

@Injectable()
export class FollowsService {
  private readonly logger = new Logger(FollowsService.name)

  constructor(
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    private readonly dataSource: DataSource,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly interestService?: InterestService,
  ) {}

  async follow(
    followerId: number,
    targetPublicId: string,
  ): Promise<{ status: string; followersCount: number }> {
    const targetUser = await this.userRepository.findOne({
      where: { public_id: targetPublicId, deleted_at: IsNull() },
    })
    if (!targetUser || targetUser.account_status !== 'active') {
      throw new NotFoundException('Target user not found')
    }

    if (followerId === targetUser.id) {
      throw new BadRequestException('Cannot follow yourself')
    }
    const follower = await this.userRepository.findOne({ where: { id: followerId, deleted_at: IsNull() } })
    if (!follower || follower.account_status !== 'active') throw new ForbiddenException('Account is not active')

    const existingBlock = await this.blockRepository.findOne({
      where: [
        { blocker_id: followerId, blocked_id: targetUser.id },
        { blocker_id: targetUser.id, blocked_id: followerId },
      ],
    })
    if (existingBlock) {
      throw new ForbiddenException('Cannot follow a blocked user')
    }

    const existingFollow = await this.followRepository.findOne({
      where: { follower_id: followerId, following_id: targetUser.id },
    })
    if (existingFollow) {
      if (existingFollow.status === FollowStatus.ACCEPTED || existingFollow.status === FollowStatus.PENDING) {
        return { status: existingFollow.status, followersCount: await this.countFollowers(targetUser.id) }
      }
      throw new ForbiddenException('Cannot follow this user')
    }

    const privacy = await this.dataSource.getRepository(UserPrivacySettings).findOne({ where: { user_id: targetUser.id } })
    const follow = this.followRepository.create({
      follower_id: followerId,
      following_id: targetUser.id,
      status: (privacy?.is_private ?? targetUser.is_private) ? FollowStatus.PENDING : FollowStatus.ACCEPTED,
    })
    let created = false
    try {
      await this.dataSource.transaction(async (manager) => {
        const repository = manager.getRepository(Follow)
        const concurrent = await repository.findOne({
          where: { follower_id: followerId, following_id: targetUser.id },
          lock: { mode: 'pessimistic_write' },
        })
        if (concurrent) {
          follow.id = concurrent.id
          follow.status = concurrent.status
          return
        }
        await repository.save(follow)
        created = true
      })
    } catch (err: any) {
      if (err?.code !== '23505') throw err
      const concurrent = await this.followRepository.findOne({
        where: { follower_id: followerId, following_id: targetUser.id },
      })
      if (!concurrent) throw err
      return { status: concurrent.status, followersCount: await this.countFollowers(targetUser.id) }
    }

    if (!created) return { status: follow.status, followersCount: await this.countFollowers(targetUser.id) }

    const notificationType = follow.status === FollowStatus.PENDING
      ? NotificationType.FOLLOW_REQUEST
      : NotificationType.FOLLOW
    await this.notificationsService.createNotification({
      actorId: followerId,
      recipientId: targetUser.id,
      type: notificationType,
      targetType: 'follow',
      targetId: follow.id,
      followId: follow.id,
      metadata: { status: follow.status },
    })

    if (follow.status === FollowStatus.ACCEPTED && this.interestService) {
      await this.interestService.recordFollowInterest(followerId, targetUser.id).catch((e) => this.logger.warn(`interest follow failed: ${e?.message ?? e}`))
    }

    this.logger.log(
      `User ${followerId} followed ${targetUser.id} (status: ${follow.status})`,
    )
    return { status: follow.status, followersCount: await this.countFollowers(targetUser.id) }
  }

  private countFollowers(userId: number): Promise<number> {
    return this.followRepository.count({
      where: { following_id: userId, status: FollowStatus.ACCEPTED },
    })
  }

  async unfollow(followerId: number, targetPublicId: string): Promise<{ status: string }> {
    const targetUser = await this.userRepository.findOne({
      where: { public_id: targetPublicId, deleted_at: IsNull() },
    })
    if (!targetUser || targetUser.account_status !== 'active') {
      throw new NotFoundException('Target user not found')
    }

    if (followerId === targetUser.id) {
      throw new BadRequestException('Cannot unfollow yourself')
    }

    const follow = await this.followRepository.findOne({
      where: { follower_id: followerId, following_id: targetUser.id },
    })
    if (!follow) {
      return { status: 'not_following' }
    }

    await this.followRepository.remove(follow)
    this.logger.log(`User ${followerId} unfollowed ${targetUser.id}`)
    return { status: 'unfollowed' }
  }

  async getFollowStatus(
    viewerId: number,
    targetPublicId: string,
  ): Promise<{
    status: string | null
    isFollowing: boolean
    isPrivate: boolean
    isBlocked: boolean
  }> {
    const targetUser = await this.userRepository.findOne({
      where: { public_id: targetPublicId, deleted_at: IsNull() },
    })
    if (!targetUser) {
      throw new NotFoundException('Target user not found')
    }

    const follow = await this.followRepository.findOne({
      where: { follower_id: viewerId, following_id: targetUser.id },
    })

    const isBlocked = await this.blockRepository.findOne({
      where: [
        { blocker_id: viewerId, blocked_id: targetUser.id },
        { blocker_id: targetUser.id, blocked_id: viewerId },
      ],
    })

    const privacy = await this.dataSource.getRepository(UserPrivacySettings).findOne({ where: { user_id: targetUser.id } })
    return {
      status: follow?.status ?? null,
      isFollowing: follow?.status === FollowStatus.ACCEPTED,
      isPrivate: privacy?.is_private ?? targetUser.is_private,
      isBlocked: !!isBlocked,
    }
  }

  async getFollowerIds(userId: number): Promise<number[]> {
    const follows = await this.followRepository.find({
      where: { following_id: userId, status: FollowStatus.ACCEPTED },
    })
    return follows.map((f) => f.follower_id)
  }

  async getFollowingIds(userId: number): Promise<number[]> {
    const follows = await this.followRepository.find({
      where: { follower_id: userId, status: FollowStatus.ACCEPTED },
    })
    return follows.map((f) => f.following_id)
  }

  async getFollowingAccounts(userId: number): Promise<{
    id: string
    username: string
    display_name: string | null
    avatar_url: string | null
    is_verified: boolean
  }[]> {
    const follows = await this.followRepository.find({
      where: { follower_id: userId, status: FollowStatus.ACCEPTED },
      relations: { following: true },
      order: { created_at: 'DESC' },
      take: 50,
    })
    return follows.map((f) => ({
      id: f.following.public_id,
      username: f.following.username,
      display_name: f.following.full_name,
      avatar_url: f.following.avatar_storage_key
        ? `/api/v1/media/${f.following.avatar_storage_key}`
        : null,
      is_verified: f.following.is_verified,
    }))
  }

  async getPendingFollowRequests(userId: number): Promise<{
    id: number
    follower_id: number
    follower_public_id: string
    follower_username: string
    follower_full_name: string | null
    follower_avatar_storage_key: string | null
    created_at: Date
  }[]> {
    const pendingFollows = await this.followRepository.find({
      where: { following_id: userId, status: FollowStatus.PENDING },
      relations: { follower: true },
    })
    return pendingFollows.map((f) => ({
      id: f.id,
      follower_id: f.follower_id,
      follower_public_id: f.follower.public_id,
      follower_username: f.follower.username,
      follower_full_name: f.follower.full_name,
      follower_avatar_storage_key: f.follower.avatar_storage_key,
      created_at: f.created_at,
    }))
  }

  async acceptFollowRequest(
    viewerId: number,
    requesterPublicId: string,
  ): Promise<{ status: string }> {
    const requester = await this.userRepository.findOne({
      where: { public_id: requesterPublicId, deleted_at: IsNull() },
    })
    if (!requester) throw new NotFoundException('Follow request not found')

    const follow = await this.followRepository.findOne({
      where: {
        follower_id: requester.id,
        following_id: viewerId,
        status: FollowStatus.PENDING,
      },
    })
    if (!follow) throw new NotFoundException('Follow request not found')

    const blocked = await this.blockRepository.findOne({
      where: [
        { blocker_id: viewerId, blocked_id: requester.id },
        { blocker_id: requester.id, blocked_id: viewerId },
      ],
    })
    if (blocked) throw new ForbiddenException('Cannot accept a follow request from a blocked user')

    follow.status = FollowStatus.ACCEPTED
    await this.followRepository.save(follow)
    if (this.interestService) {
      await this.interestService.recordFollowInterest(requester.id, viewerId).catch((e) => this.logger.warn(`interest follow-accept failed: ${e?.message ?? e}`))
    }

    await this.notificationsService.createNotification({
      actorId: viewerId,
      recipientId: requester.id,
      type: NotificationType.FOLLOW_ACCEPTED,
      targetType: 'follow',
      targetId: follow.id,
      followId: follow.id,
      metadata: { status: follow.status },
    })

    return { status: follow.status }
  }

  async rejectFollowRequest(
    viewerId: number,
    requesterPublicId: string,
  ): Promise<{ status: string }> {
    const requester = await this.userRepository.findOne({
      where: { public_id: requesterPublicId, deleted_at: IsNull() },
    })
    if (!requester) throw new NotFoundException('Follow request not found')

    const follow = await this.followRepository.findOne({
      where: {
        follower_id: requester.id,
        following_id: viewerId,
        status: FollowStatus.PENDING,
      },
    })
    if (!follow) throw new NotFoundException('Follow request not found')

    await this.followRepository.remove(follow)
    return { status: 'rejected' }
  }

  async cancelFollowRequest(
    viewerId: number,
    targetPublicId: string,
  ): Promise<{ status: string }> {
    const target = await this.userRepository.findOne({
      where: { public_id: targetPublicId, deleted_at: IsNull() },
    })
    if (!target) throw new NotFoundException('Follow request not found')

    const follow = await this.followRepository.findOne({
      where: {
        follower_id: viewerId,
        following_id: target.id,
        status: FollowStatus.PENDING,
      },
    })
    if (!follow) throw new NotFoundException('Follow request not found')

    await this.followRepository.remove(follow)
    return { status: 'cancelled' }
  }
}
