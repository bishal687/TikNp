import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  Optional,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull, In } from 'typeorm'
import { Comment } from '../entities/comment.entity'
import { Post } from '../entities/post.entity'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { Like } from '../entities/like.entity'
import { evaluatePostVisibility, hasAcceptedFollow, isBlocked } from '../../common/privacy/content-visibility'
import { AccountStatus } from '../../common/dto/enums.dto'
import {
  CommentDto,
  CreateCommentDto,
  EditCommentDto,
  CommentPagination,
  CommentsResponse,
} from '../dto/post-engagement.dto'
import { decodeCursor, encodeCursor } from '../../common/pagination/cursor.util'
import { NotificationsService } from '../../notifications/notifications.service'
import { InterestService } from '../../feed/interest.service'
import { NotificationType } from '../../notifications/entities/notification.entity'

@Injectable()
export class CommentService {
  private readonly logger = new Logger(CommentService.name)

  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Like)
    private readonly likeRepository: Repository<Like>,
    private readonly dataSource: DataSource,
    private readonly notificationsService: NotificationsService,
    @Optional() private readonly interestService?: InterestService,
  ) {}

  private visibilityContext() {
    return {
      users: this.userRepository,
      follows: this.dataSource.getRepository(Follow),
      blocks: this.dataSource.getRepository(Block),
      privacySettings: this.dataSource.getRepository(UserPrivacySettings),
    }
  }

  /**
   * Get comments for a post with cursor pagination.
   * Returns top-level comments with their replies (one level only).
   */
  async getComments(
    viewerId: number | null,
    postPublicId: string,
    cursor: string | null,
    limit: number = 20,
  ): Promise<CommentsResponse> {
    const post = await this.postRepository.findOne({
      where: { public_id: postPublicId },
    })
    if (!post) {
      throw new NotFoundException('Post not found')
    }
    const visibility = await evaluatePostVisibility(post, viewerId, this.visibilityContext())
    if (!visibility.allowed) throw new NotFoundException('Post not found')

    const take = Math.min(Math.max(limit, 1), 50)

    // Get top-level comments (no parent_id)
    const queryBuilder = this.commentRepository
      .createQueryBuilder('comment')
      .leftJoinAndSelect('comment.user', 'user')
      .where('comment.post_id = :postId', { postId: post.id })
      .andWhere('comment.parent_id IS NULL')
      .andWhere('comment.deleted_at IS NULL')
      .andWhere('user.deleted_at IS NULL')
      .andWhere("user.account_status = 'active'")
      .orderBy('comment.created_at', 'DESC')
      .addOrderBy('comment.id', 'DESC')
      .take(take + 1)

    if (cursor) {
      const [cursorCreatedAt, cursorId] = decodeCursor(cursor)
      if (cursorCreatedAt && cursorId) {
        queryBuilder.andWhere(
          '(comment.created_at < :cursorCreatedAt) OR (comment.created_at = :cursorCreatedAt AND comment.id < :cursorId)',
          { cursorCreatedAt, cursorId },
        )
      }
    }

    const rawComments = await queryBuilder.getMany()
    const hasMore = rawComments.length > take
    const comments = hasMore ? rawComments.slice(0, take) : rawComments

    // Load replies for each comment (one level only)
    const commentIds = comments.map((c) => c.id)
    let repliesByParentId = new Map<number, Comment[]>()
    if (commentIds.length > 0) {
      const replies = await this.commentRepository
        .createQueryBuilder('reply')
        .leftJoinAndSelect('reply.user', 'user')
        .where('reply.parent_id IN (:...commentIds)', { commentIds })
        .andWhere('reply.deleted_at IS NULL')
        .andWhere('user.deleted_at IS NULL')
        .andWhere("user.account_status = 'active'")
        .orderBy('reply.created_at', 'ASC')
        .getMany()

      repliesByParentId = new Map<number, Comment[]>()
      for (const reply of replies) {
        if (!repliesByParentId.has(reply.parent_id!)) {
          repliesByParentId.set(reply.parent_id!, [])
        }
        repliesByParentId.get(reply.parent_id!)!.push(reply)
      }
    }

    // Load like status for viewer on comments
    let likedCommentIds = new Set<number>()
    if (viewerId && commentIds.length > 0) {
      const commentLikes = await this.likeRepository.find({
        where: { user_id: viewerId },
      })
      // We need to check which likes are on comments, not posts
      // Since likes table has post_id but not comment_id, we need a different approach
      // For now, we'll load comment likes via a separate approach
    }

    const items: CommentDto[] = await Promise.all(
      comments.map(async (comment) => {
        const replies = repliesByParentId.get(comment.id) || []
        return {
          id: comment.public_id || comment.id.toString(),
          content: comment.deleted_at ? null : comment.content,
          createdAt: comment.created_at,
          updatedAt: comment.updated_at,
          isDeleted: !!comment.deleted_at,
          user: {
            id: comment.user.public_id,
            username: comment.user.username,
            displayName: comment.user.full_name,
            avatarUrl: null,
            isVerified: comment.user.is_verified,
          },
          replies: replies.map((r) => ({
            id: r.public_id || r.id.toString(),
            content: r.deleted_at ? null : r.content,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            isDeleted: !!r.deleted_at,
            user: {
              id: r.user.public_id,
              username: r.user.username,
              displayName: r.user.full_name,
              avatarUrl: null,
              isVerified: r.user.is_verified,
            },
            replies: [],
            likeCount: 0,
            isLiked: false,
          })),
          likeCount: 0,
          isLiked: false,
        }
      }),
    )

    const nextCursor =
      hasMore && comments.length > 0
        ? encodeCursor(comments[take - 1].created_at, comments[take - 1].id)
        : null

    return {
      items,
      pagination: { nextCursor, hasMore },
    }
  }

  /**
   * Create a new comment (top-level or reply).
   */
  async createComment(
    viewerId: number,
    dto: CreateCommentDto,
  ): Promise<CommentDto> {
    const post = await this.postRepository.findOne({
      where: { public_id: dto.postId },
    })
    if (!post || post.deleted_at !== null) {
      throw new NotFoundException('Post not found')
    }

    const visibility = await evaluatePostVisibility(post, viewerId, this.visibilityContext())
    if (!visibility.allowed) throw new NotFoundException('Post not found')
    if (post.comments_enabled === false) throw new ForbiddenException('Comments are disabled for this post')
    await this.assertCanComment(viewerId, post)
    await this.assertCanMention(viewerId, dto.content)

    // For replies, verify parent comment exists and belongs to same post
    let parentComment: Comment | null = null
    if (dto.parentId) {
      parentComment = await this.commentRepository.findOne({
        where: { public_id: dto.parentId },
      })
      if (!parentComment || parentComment.deleted_at !== null) {
        throw new NotFoundException('Parent comment not found')
      }
      if (parentComment.post_id !== post.id) {
        throw new ForbiddenException('Parent comment does not belong to this post')
      }
      // Replies are one level only - parent cannot be a reply itself
      if (parentComment.parent_id !== null) {
        throw new ForbiddenException('Replies to replies are not allowed')
      }
    }

    const comment = this.commentRepository.create({
      post_id: post.id,
      user_id: viewerId,
      parent_id: parentComment?.id ?? null,
      content: dto.content,
    })
    await this.commentRepository.save(comment)
    if (this.interestService && comment.post_id) {
      await this.interestService.recordInteraction(comment.user_id, comment.post_id, 'comment').catch((e) => this.logger.warn(`interest comment failed: ${e?.message ?? e}`))
    }

    // Notify the post owner (top-level comment) or the parent comment author (reply).
    const isReply = dto.parentId !== null && dto.parentId !== undefined
    if (isReply && parentComment) {
      await this.notificationsService.createNotification({
        actorId: viewerId,
        recipientId: parentComment.user_id,
        type: NotificationType.COMMENT_REPLY,
        targetType: 'comment',
        targetId: comment.id,
        postId: post.id,
        commentId: comment.id,
        metadata: { post_public_id: post.public_id },
      })
    } else if (!isReply) {
      await this.notificationsService.createNotification({
        actorId: viewerId,
        recipientId: post.user_id,
        type: NotificationType.COMMENT,
        targetType: 'comment',
        targetId: comment.id,
        postId: post.id,
        commentId: comment.id,
        metadata: { post_public_id: post.public_id },
      })
    }

    // Notify users mentioned in the comment content.
    const mentionedUsernames = this.extractMentions(dto.content)
    if (mentionedUsernames.length > 0) {
      const mentionedUsers = await this.userRepository.find({
        where: { username: In(mentionedUsernames), deleted_at: IsNull() },
      })
      for (const mentionedUser of mentionedUsers) {
        await this.notificationsService.createNotification({
          actorId: viewerId,
          recipientId: mentionedUser.id,
          type: NotificationType.MENTION,
          targetType: 'comment',
          targetId: comment.id,
          postId: post.id,
          commentId: comment.id,
          metadata: { post_public_id: post.public_id },
        })
      }
    }

    // Load the saved comment with user
    const savedComment = await this.commentRepository.findOne({
      where: { id: comment.id },
      relations: { user: true },
    })

    return {
      id: savedComment!.public_id || savedComment!.id.toString(),
      content: savedComment!.content,
      createdAt: savedComment!.created_at,
      updatedAt: savedComment!.updated_at,
      isDeleted: false,
      user: {
        id: savedComment!.user.public_id,
        username: savedComment!.user.username,
        displayName: savedComment!.user.full_name,
        avatarUrl: null,
        isVerified: savedComment!.user.is_verified,
      },
      replies: [],
      likeCount: 0,
      isLiked: false,
    }
  }

  /**
   * Edit a comment (owner only).
   */
  async editComment(
    viewerId: number,
    commentPublicId: string,
    dto: EditCommentDto,
  ): Promise<CommentDto> {
    const comment = await this.commentRepository.findOne({
      where: { public_id: commentPublicId },
      relations: { user: true },
    })
    if (!comment || comment.deleted_at !== null) {
      throw new NotFoundException('Comment not found')
    }

    if (comment.user_id !== viewerId) {
      throw new ForbiddenException('You can only edit your own comments')
    }

    comment.content = dto.content
    await this.commentRepository.save(comment)

    return {
      id: comment.public_id || comment.id.toString(),
      content: comment.content,
      createdAt: comment.created_at,
      updatedAt: comment.updated_at,
      isDeleted: false,
      user: {
        id: comment.user.public_id,
        username: comment.user.username,
        displayName: comment.user.full_name,
        avatarUrl: null,
        isVerified: comment.user.is_verified,
      },
      replies: [],
      likeCount: 0,
      isLiked: false,
    }
  }

  /**
   * Delete a comment (owner only) - soft delete.
   */
  async deleteComment(viewerId: number, commentPublicId: string): Promise<{ deleted: boolean }> {
    const comment = await this.commentRepository.findOne({
      where: { public_id: commentPublicId },
    })
    if (!comment || comment.deleted_at !== null) {
      throw new NotFoundException('Comment not found')
    }

    if (comment.user_id !== viewerId) {
      throw new ForbiddenException('You can only delete your own comments')
    }

    await this.commentRepository.softRemove(comment)
    return { deleted: true }
  }

  // ---- Private helper methods ----

  private async assertCanComment(viewerId: number, post: Post): Promise<void> {
    const viewer = await this.userRepository.findOne({ where: { id: viewerId, deleted_at: IsNull() } })
    if (!viewer || viewer.account_status !== AccountStatus.ACTIVE) throw new ForbiddenException('Account is not active')
    if (viewerId === post.user_id) return

    const settings = await this.dataSource.getRepository(UserPrivacySettings).findOne({ where: { user_id: post.user_id } })
    const policy = settings?.who_can_comment ?? 'everyone'
    if (!['everyone', 'followers', 'no_one'].includes(policy) || policy === 'no_one') {
      throw new ForbiddenException('Cannot comment on this post')
    }
    const follows = this.dataSource.getRepository(Follow)
    if (policy === 'followers' && !await hasAcceptedFollow(viewerId, post.user_id, follows)) {
      throw new ForbiddenException('Cannot comment on this post')
    }
  }

  private async assertCanMention(viewerId: number, content: string): Promise<void> {
    const usernames = this.extractMentions(content)
    if (usernames.length === 0) return
    const mentionedUsers = await this.userRepository.find({ where: { username: In(usernames), deleted_at: IsNull() } })
    const follows = this.dataSource.getRepository(Follow)
    const blocks = this.dataSource.getRepository(Block)
    for (const target of mentionedUsers) {
      if (target.id === viewerId) continue
      if (target.account_status !== AccountStatus.ACTIVE || await isBlocked(viewerId, target.id, blocks)) {
        throw new ForbiddenException('Cannot mention one or more users')
      }
      const settings = await this.dataSource.getRepository(UserPrivacySettings).findOne({ where: { user_id: target.id } })
      const policy = settings?.who_can_mention ?? 'everyone'
      if (!['everyone', 'followers', 'no_one'].includes(policy) || policy === 'no_one') {
        throw new ForbiddenException('Cannot mention one or more users')
      }
      if ((settings?.is_private ?? target.is_private) || policy === 'followers') {
        if (!await hasAcceptedFollow(viewerId, target.id, follows)) {
          throw new ForbiddenException('Cannot mention one or more users')
        }
      }
    }
  }

  private extractMentions(content: string): string[] {
    if (!content) return []
    const set = new Set<string>()
    const re = /@(\w+)/g
    let m: RegExpExecArray | null
    while ((m = re.exec(content)) !== null) {
      set.add(m[1])
    }
    return Array.from(set)
  }

}
