import { Repository, SelectQueryBuilder } from 'typeorm'
import { AccountStatus, FollowStatus, PostStatus, Visibility } from '../dto/enums.dto'
import { Post } from '../../posts/entities/post.entity'
import { User } from '../../users/entities/user.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'

export interface VisibilityContext {
  users: Repository<User>
  follows: Repository<Follow>
  blocks: Repository<Block>
  privacySettings?: Repository<UserPrivacySettings>
}

export type VisibilityResult =
  | { allowed: true }
  | { allowed: false; reason: 'post_unavailable' | 'account_unavailable' | 'blocked' | 'private_account' | 'private_post' | 'followers_only'; isBlocked: boolean }

export async function isBlocked(viewerId: number | null | undefined, authorId: number, blocks: Repository<Block>): Promise<boolean> {
  if (!viewerId) return false
  return !!(await blocks.findOne({
    where: [
      { blocker_id: viewerId, blocked_id: authorId },
      { blocker_id: authorId, blocked_id: viewerId },
    ],
  }))
}

export async function hasAcceptedFollow(viewerId: number | null | undefined, authorId: number, follows: Repository<Follow>): Promise<boolean> {
  if (!viewerId) return false
  return !!(await follows.findOne({
    where: { follower_id: viewerId, following_id: authorId, status: FollowStatus.ACCEPTED },
  }))
}

export async function isPrivateAccount(user: User, context: VisibilityContext): Promise<boolean> {
  const settings = await context.privacySettings?.findOne({ where: { user_id: user.id } })
  return settings?.is_private ?? user.is_private
}

export async function evaluatePostVisibility(
  post: Post,
  viewerId: number | null | undefined,
  context: VisibilityContext,
  author?: User | null,
): Promise<VisibilityResult> {
  if (post.deleted_at || post.status !== PostStatus.PUBLISHED) {
    return { allowed: false, reason: 'post_unavailable', isBlocked: false }
  }

  const postAuthor = author ?? await context.users.findOne({ where: { id: post.user_id } })
  if (!postAuthor || postAuthor.deleted_at || postAuthor.account_status !== AccountStatus.ACTIVE) {
    return { allowed: false, reason: 'account_unavailable', isBlocked: false }
  }

  if (await isBlocked(viewerId, postAuthor.id, context.blocks)) {
    return { allowed: false, reason: 'blocked', isBlocked: true }
  }

  if (viewerId === postAuthor.id) return { allowed: true }

  const isPrivate = await isPrivateAccount(postAuthor, context)
  const following = await hasAcceptedFollow(viewerId, postAuthor.id, context.follows)
  if (isPrivate && !following) {
    return { allowed: false, reason: 'private_account', isBlocked: false }
  }
  if (post.visibility === Visibility.PRIVATE) {
    return { allowed: false, reason: 'private_post', isBlocked: false }
  }
  if (post.visibility === Visibility.FOLLOWERS_ONLY && !following) {
    return { allowed: false, reason: 'followers_only', isBlocked: false }
  }
  if (post.visibility !== Visibility.PUBLIC && post.visibility !== Visibility.FOLLOWERS_ONLY) {
    return { allowed: false, reason: 'post_unavailable', isBlocked: false }
  }

  return { allowed: true }
}

export function applyPostVisibility(
  query: SelectQueryBuilder<any>,
  postAlias: string,
  userAlias: string,
  viewerId: number | null | undefined,
): void {
  const post = postAlias
  const user = userAlias
  const viewer = viewerId ?? 0
  const follow = `${postAlias}_visibility_follow`
  const blockedByViewer = `${postAlias}_visibility_blocked_by_viewer`
  const blockedViewer = `${postAlias}_visibility_blocked_viewer`
  const privateAccount = `COALESCE((SELECT privacy.is_private FROM user_privacy_settings privacy WHERE privacy.user_id = ${user}.id), ${user}.is_private)`

  query
    .andWhere(`${post}.status = :${postAlias}_visibility_status`, { [`${postAlias}_visibility_status`]: PostStatus.PUBLISHED })
    .andWhere(`${post}.deleted_at IS NULL`)
    .andWhere(`${user}.deleted_at IS NULL`)
    .andWhere(`${user}.account_status = :${postAlias}_visibility_account`, { [`${postAlias}_visibility_account`]: AccountStatus.ACTIVE })
    .andWhere(`NOT EXISTS (
      SELECT 1 FROM blocks ${blockedByViewer}
      WHERE ${blockedByViewer}.blocker_id = :${postAlias}_visibility_viewer
        AND ${blockedByViewer}.blocked_id = ${user}.id
    )`, { [`${postAlias}_visibility_viewer`]: viewer })
    .andWhere(`NOT EXISTS (
      SELECT 1 FROM blocks ${blockedViewer}
      WHERE ${blockedViewer}.blocker_id = ${user}.id
        AND ${blockedViewer}.blocked_id = :${postAlias}_visibility_viewer
    )`)
    .andWhere(`(
      ${post}.user_id = :${postAlias}_visibility_viewer
      OR (
        (${privateAccount}) = false
        AND ${post}.visibility = :${postAlias}_visibility_public
      )
      OR (
        EXISTS (
          SELECT 1 FROM follows ${follow}
          WHERE ${follow}.follower_id = :${postAlias}_visibility_viewer
            AND ${follow}.following_id = ${user}.id
            AND ${follow}.status = :${postAlias}_visibility_follow_status
        )
        AND (
          ${post}.visibility = :${postAlias}_visibility_followers
          OR ((${privateAccount}) = true AND ${post}.visibility = :${postAlias}_visibility_public)
        )
      )
    )`, {
      [`${postAlias}_visibility_public`]: Visibility.PUBLIC,
      [`${postAlias}_visibility_followers`]: Visibility.FOLLOWERS_ONLY,
      [`${postAlias}_visibility_follow_status`]: FollowStatus.ACCEPTED,
    })
}

export function applyUserSearchVisibility(
  query: SelectQueryBuilder<any>,
  userAlias: string,
  viewerId: number | null | undefined,
): void {
  const viewer = viewerId ?? 0
  query
    .andWhere(`${userAlias}.deleted_at IS NULL`)
    .andWhere(`${userAlias}.account_status = :${userAlias}_visibility_account`, { [`${userAlias}_visibility_account`]: AccountStatus.ACTIVE })
    .andWhere(`NOT EXISTS (
      SELECT 1 FROM blocks ${userAlias}_visibility_blocked_by_viewer
      WHERE ${userAlias}_visibility_blocked_by_viewer.blocker_id = :${userAlias}_visibility_viewer
        AND ${userAlias}_visibility_blocked_by_viewer.blocked_id = ${userAlias}.id
    )`, { [`${userAlias}_visibility_viewer`]: viewer })
    .andWhere(`NOT EXISTS (
      SELECT 1 FROM blocks ${userAlias}_visibility_blocked_viewer
      WHERE ${userAlias}_visibility_blocked_viewer.blocker_id = ${userAlias}.id
        AND ${userAlias}_visibility_blocked_viewer.blocked_id = :${userAlias}_visibility_viewer
    )`)
}
