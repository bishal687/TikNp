import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
  Optional,
  OnModuleDestroy,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { EntityManager, Repository, DataSource, IsNull, In, Not } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import Redis from 'ioredis'
import { randomUUID } from 'crypto'
import { Conversation, MESSAGE_TYPES, MessageType } from './entities/conversation.entity'
import { Message } from './entities/message.entity'
import { MessageAttachment } from './entities/message-attachment.entity'
import { ConversationRead } from './entities/conversation-read.entity'
import { User } from '../users/entities/user.entity'
import { Post } from '../posts/entities/post.entity'
import { Block } from '../users/entities/block.entity'
import { UserPrivacySettings } from '../users/entities/user-privacy-settings.entity'
import { Follow } from '../follows/entities/follow.entity'
import { AccountStatus, FollowStatus } from '../common/dto/enums.dto'
import {
  CreateConversationDto,
  SendMessageDto,
  EditMessageDto,
  GetMessagesDto,
  GetConversationsDto,
  ConversationDto,
  MessageDto,
  AttachmentDto,
} from './dto/messaging.dto'
import { StorageService } from '../storage/storage.service'
import { NotificationsService } from '../notifications/notifications.service'
import { NotificationType } from '../notifications/entities/notification.entity'
import { evaluatePostVisibility, VisibilityContext } from '../common/privacy/content-visibility'
import { decodeCursor, encodeCursor } from '../common/pagination/cursor.util'

interface VerifiedAttachment extends AttachmentDto {
  mimeType: string
  size: number
}

interface PromotedAttachment extends VerifiedAttachment {
  promotedStorageKey: string
}

@Injectable()
export class MessagingService implements OnModuleDestroy {
  private readonly logger = new Logger(MessagingService.name)
  private readonly redis: Redis
  private readonly ownsRedis: boolean

  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(MessageAttachment)
    private readonly attachmentRepository: Repository<MessageAttachment>,
    @InjectRepository(ConversationRead)
    private readonly conversationReadRepository: Repository<ConversationRead>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(Block)
    private readonly blockRepository: Repository<Block>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly storageService: StorageService,
    private readonly notificationsService: NotificationsService,
    @Optional() redis?: Redis,
  ) {
    const redisConfig = this.configService.get('redis') as { host: string; port: number; password?: string } | undefined
    if (!redisConfig && !redis) {
      throw new BadRequestException('Redis is not configured.')
    }
    this.ownsRedis = !redis
    if (redis) {
      this.redis = redis
    } else if (redisConfig) {
      this.redis = new Redis({ host: redisConfig.host, port: redisConfig.port, password: redisConfig.password, lazyConnect: true, maxRetriesPerRequest: 2 })
      this.redis.on('error', (err) => {
        this.logger.error('Messaging Redis error; presence is unavailable until recovery', err.message)
      })
      void this.redis.connect().catch((err) => {
        this.logger.error('Messaging Redis connection failed', err?.message ?? err)
      })
    } else {
      throw new BadRequestException('Redis is not configured.')
    }
  }

  onModuleDestroy(): void {
    if (this.ownsRedis) this.redis.disconnect()
  }

  /* ------------------------------------------------------------------ */
  /* Conversation management                                             */
  /* ------------------------------------------------------------------ */

  async createOrGetConversation(userId: number, dto: CreateConversationDto): Promise<ConversationDto> {
    const other = await this.userRepository.findOne({ where: { public_id: dto.participantId ?? dto.recipientId, deleted_at: IsNull() } })
    if (!other) throw new NotFoundException('User not found')
    if (other.id === userId) throw new BadRequestException('Cannot create conversation with yourself')
    await this.assertCanMessage(userId, other.id)

    const [a, b] = userId < other.id ? [userId, other.id] : [other.id, userId]

    let conversation = await this.conversationRepository.findOne({
      where: { participant_one_id: a, participant_two_id: b },
    })

    if (conversation && conversation.status !== 'active') {
      throw new ForbiddenException('Conversation is not active')
    }

    if (!conversation) {
      try {
        conversation = this.conversationRepository.create({
          participant_one_id: a,
          participant_two_id: b,
          status: 'active',
        })
        conversation = await this.conversationRepository.save(conversation)
      } catch (err: any) {
        // Race: another request created it; fetch again.
        conversation = await this.conversationRepository.findOne({
          where: { participant_one_id: a, participant_two_id: b },
        })
        if (!conversation) throw err
      }
    }

    if (conversation.status !== 'active') {
      throw new ForbiddenException('Conversation is not active')
    }
    return this.toConversationDto(conversation, userId)
  }

  async getConversations(userId: number, dto: GetConversationsDto) {
    const limit = Math.min(Math.max(dto.limit ?? 20, 1), 100)
    const qb = this.dataSource.createQueryBuilder(Conversation, 'c')
      .where('(c.participant_one_id = :userId OR c.participant_two_id = :userId)', { userId })

    // Archive is per-participant: hide conversations this user deleted/archived,
    // unless they explicitly ask for the archived view.
    const archivedForMe = `((c.participant_one_id = :userId AND c.archived_by_one IS TRUE) OR (c.participant_two_id = :userId AND c.archived_by_two IS TRUE))`
    if (dto.filter === 'archived') {
      qb.andWhere(archivedForMe)
    } else {
      qb.andWhere(`NOT ${archivedForMe}`)
    }

    if (dto.cursor) {
      const [createdAt, id] = decodeCursor(dto.cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(c.last_message_at IS NULL OR c.last_message_at < :ca OR (c.last_message_at = :ca AND c.id < :id))', { ca: createdAt, id })
      }
    }

    qb.orderBy('c.last_message_at', 'DESC', 'NULLS LAST')
    qb.addOrderBy('c.id', 'DESC')
    qb.take(limit + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > limit
    const items = hasMore ? raw.slice(0, limit) : raw

    const conversations: ConversationDto[] = []
    for (const c of items) {
      conversations.push(await this.toConversationDto(c, userId))
    }

    const nextCursor = hasMore && items.length > 0
      ? encodeCursor(items[items.length - 1].last_message_at ?? items[items.length - 1].created_at, items[items.length - 1].id)
      : null

    return {
      items: conversations,
      pagination: { nextCursor, hasMore },
    }
  }

  async getConversation(userId: number, conversationPublicId: string): Promise<ConversationDto> {
    const conversation = await this.findOwnedConversation(userId, conversationPublicId)
    return this.toConversationDto(conversation, userId)
  }

  async deleteConversation(userId: number, conversationPublicId: string): Promise<{ success: boolean }> {
    const conversation = await this.findOwnedConversation(userId, conversationPublicId)
    // User-specific archive: mark archived for this participant.
    if (conversation.participant_one_id === userId) {
      conversation.archived_by_one = true
    } else {
      conversation.archived_by_two = true
    }
    await this.conversationRepository.save(conversation)
    return { success: true }
  }

  /* ------------------------------------------------------------------ */
  /* Messages                                                            */
  /* ------------------------------------------------------------------ */

  async getMessages(userId: number, conversationPublicId: string, dto: GetMessagesDto) {
    const conversation = await this.findOwnedConversation(userId, conversationPublicId)
    const limit = Math.min(Math.max(dto.limit ?? 30, 1), 100)

    const qb = this.dataSource.createQueryBuilder(Message, 'm')
      .leftJoinAndSelect('m.sender', 'sender')
      .leftJoinAndSelect('m.shared_post', 'sharedPost')
      .where('m.conversation_id = :cid AND m.deleted_at IS NULL', { cid: conversation.id })

    if (dto.cursor) {
      const [createdAt, id] = decodeCursor(dto.cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(m.created_at < :ca OR (m.created_at = :ca AND m.id < :id))', { ca: createdAt, id })
      }
    }

    qb.orderBy('m.created_at', 'DESC')
    qb.addOrderBy('m.id', 'DESC')
    qb.take(limit + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > limit
    const items = hasMore ? raw.slice(0, limit) : raw

    // Attachments batch load
    const messageIds = items.map((m) => m.id)
    const attachments = messageIds.length > 0
      ? await this.attachmentRepository.find({ where: { message_id: In(messageIds) }, order: { display_order: 'ASC' } })
      : []
    const attachmentsByMessage = new Map<number, MessageAttachment[]>()
    for (const a of attachments) {
      if (!attachmentsByMessage.has(a.message_id)) attachmentsByMessage.set(a.message_id, [])
      attachmentsByMessage.get(a.message_id)!.push(a)
    }

    const messages: MessageDto[] = items.map((m) => this.toMessageDto(m, attachmentsByMessage.get(m.id) ?? [], conversation.public_id))

    const nextCursor = hasMore && items.length > 0
      ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id)
      : null

    return {
      items: messages.reverse(), // oldest-first for display
      pagination: { nextCursor, hasMore },
    }
  }

  async sendMessage(userId: number, conversationPublicId: string, dto: SendMessageDto): Promise<MessageDto> {
    const conversation = await this.findOwnedConversation(userId, conversationPublicId)
    const otherId = conversation.participant_one_id === userId
      ? conversation.participant_two_id
      : conversation.participant_one_id
    const type = this.normalizeMessageType(dto.type)

    // Re-check authorization on every send; conversation creation is not a grant.
    await this.assertCanMessage(userId, otherId)

    if (dto.content !== undefined && dto.content !== null && typeof dto.content !== 'string') {
      throw new BadRequestException('Message content must be a string')
    }
    if (dto.content && dto.content.length > 4000) throw new BadRequestException('Message too long')
    if (type === 'TEXT' && (!dto.content || dto.content.trim().length === 0)) {
      throw new BadRequestException('Text message cannot be empty')
    }
    if (dto.attachments !== undefined && !Array.isArray(dto.attachments)) {
      throw new BadRequestException('Attachments must be an array')
    }

    let sharedPost: Post | null = null
    if (type === 'SHARED_POST' || type === 'SHARED_VIDEO') {
      if (!dto.sharedPostId || typeof dto.sharedPostId !== 'string') {
        throw new BadRequestException('sharedPostId is required for shared posts')
      }
      const post = await this.postRepository.findOne({ where: { public_id: dto.sharedPostId } })
      const visibility = post ? await evaluatePostVisibility(post, userId, this.postVisibilityContext()) : null
      if (!post || !visibility?.allowed) {
        throw new BadRequestException('Shared post is not available')
      }
      const recipientVisibility = await evaluatePostVisibility(post, otherId, this.postVisibilityContext())
      if (!recipientVisibility.allowed) {
        throw new BadRequestException('Recipient cannot view this shared post')
      }
      sharedPost = post
    }
    if ((type === 'IMAGE' || type === 'VIDEO') && (!dto.attachments || dto.attachments.length === 0)) {
      throw new BadRequestException('Attachments are required for media messages')
    }

    const idempotent = await this.findIdempotentMessage(userId, conversation.id, dto, type, sharedPost)
    if (idempotent) return idempotent

    const verifiedAttachments = await this.verifyAttachments(userId, type, dto.attachments)
    const promotedAttachments = await this.promoteAttachments(userId, verifiedAttachments)
    const sender = await this.assertActiveUser(userId)
    let transactionCallbackCompleted = false
    try {
      const message = await this.dataSource.transaction(async (manager) => {
        const messages = manager.getRepository(Message)
        const attachments = manager.getRepository(MessageAttachment)
        const message = messages.create({
          conversation_id: conversation.id,
          sender_id: userId,
          client_message_id: dto.clientMessageId ?? null,
          type,
          content: dto.content ?? null,
          shared_post_id: sharedPost?.id ?? null,
          delivery_status: 'SENT',
        })
        const saved = await messages.save(message)
        saved.conversation = conversation
        saved.sender = sender
        if (sharedPost) saved.shared_post = sharedPost

        let idx = 0
        for (const att of promotedAttachments) {
          await attachments.save(attachments.create({
            message_id: saved.id,
            media_type: att.mediaType,
            storage_key: att.promotedStorageKey,
            source_storage_key: att.storageKey,
            mime_type: att.mimeType,
            file_size_bytes: att.size,
            display_order: att.displayOrder ?? idx,
            processing_status: 'pending',
          }))
          idx++
        }

        conversation.last_message_id = saved.id
        conversation.last_message_at = saved.created_at
        await manager.getRepository(Conversation).save(conversation)
        await this.ensureReadRow(conversation.id, userId, saved.id, manager)

        const savedAttachments = await attachments.find({ where: { message_id: saved.id }, order: { display_order: 'ASC' } })
        const result = this.toMessageDto(saved, savedAttachments)
        transactionCallbackCompleted = true
        return result
      })
      for (const attachment of verifiedAttachments) {
        await this.storageService.deleteObject(attachment.storageKey)
      }
      return message
    } catch (err: any) {
      // Commit can fail after the callback returns, so only callback failures prove rollback.
      if (!transactionCallbackCompleted) {
        for (const attachment of promotedAttachments) {
          await this.storageService.deleteObject(attachment.promotedStorageKey)
        }
      }
      if (err?.code === '23505') {
        for (const attachment of verifiedAttachments) {
          await this.storageService.deleteObject(attachment.storageKey)
        }
        const concurrent = await this.findIdempotentMessage(userId, conversation.id, dto, type, sharedPost)
        if (concurrent) return concurrent
        if (String(err?.constraint ?? '').includes('message_attachments')) {
          throw new ForbiddenException('Attachment has already been used')
        }
        throw err
      }
      if (transactionCallbackCompleted) {
        this.logger.error(
          `Message transaction outcome is uncertain; retained promoted attachments for reconciliation: ${promotedAttachments.map((attachment) => attachment.promotedStorageKey).join(', ')}`,
        )
      }
      throw err
    }
  }

  private async findIdempotentMessage(
    userId: number,
    conversationId: number,
    dto: SendMessageDto,
    type: MessageType,
    sharedPost: Post | null,
  ): Promise<MessageDto | null> {
    if (!dto.clientMessageId) return null
    const existing = await this.messageRepository.findOne({
      where: { sender_id: userId, client_message_id: dto.clientMessageId },
      relations: { conversation: true, sender: true, shared_post: true },
    })
    if (!existing) return null
    if (existing.conversation_id !== conversationId) {
      throw new ConflictException('clientMessageId was already used in another conversation')
    }
    const attachments = await this.attachmentRepository.find({ where: { message_id: existing.id }, order: { display_order: 'ASC' } })
    const expectedAttachments = (dto.attachments ?? [])
      .map((attachment, index) => ({ ...attachment, displayOrder: attachment.displayOrder ?? index }))
      .sort((a, b) => a.displayOrder - b.displayOrder)
    if (
      existing.type !== type
      || existing.content !== (dto.content ?? null)
      || (sharedPost && existing.shared_post_id !== sharedPost.id)
      || expectedAttachments.length !== attachments.length
      || expectedAttachments.some((attachment, index) =>
        attachment.storageKey !== (attachments[index].source_storage_key ?? attachments[index].storage_key)
        || attachment.mediaType !== attachments[index].media_type)
    ) {
      throw new ConflictException('clientMessageId was already used with a different message')
    }
    return this.toMessageDto(existing, attachments)
  }

  async editMessage(userId: number, messagePublicId: string, dto: EditMessageDto): Promise<MessageDto> {
    const message = await this.findParticipantMessage(userId, messagePublicId)
    if (message.sender_id !== userId) throw new ForbiddenException('You can only edit your own messages')
    // Approved rule: edit within 15 minutes of creation
    const fifteenMin = 15 * 60 * 1000
    if (Date.now() - new Date(message.created_at).getTime() > fifteenMin) {
      throw new BadRequestException('Message can no longer be edited')
    }
    if (message.type !== 'TEXT') throw new BadRequestException('Only text messages can be edited')

    if (dto.content.length > 4000) throw new BadRequestException('Message too long')
    if (message.status === 'unsent') throw new BadRequestException('Cannot edit unsent message')
    message.content = dto.content
    message.edited_at = new Date()
    await this.messageRepository.save(message)

    const attachments = await this.attachmentRepository.find({ where: { message_id: message.id }, order: { display_order: 'ASC' } })
    return this.toMessageDto(message, attachments)
  }

  async deleteMessage(userId: number, messagePublicId: string): Promise<{ success: boolean }> {
    const message = await this.findParticipantMessage(userId, messagePublicId)
    if (message.sender_id !== userId) throw new ForbiddenException('You can only delete your own messages')

    message.deleted_at = new Date()
    message.content = null
    await this.messageRepository.save(message)

    // Clean up attachments
    const attachments = await this.attachmentRepository.find({ where: { message_id: message.id } })
    for (const a of attachments) {
      await this.storageService.deleteObject(a.storage_key)
      if (a.thumbnail_key) await this.storageService.deleteObject(a.thumbnail_key)
    }
    await this.attachmentRepository.delete({ message_id: message.id })

    return { success: true }
  }

  async unsendMessage(userId: number, messagePublicId: string): Promise<{ success: boolean; messageId: string; status: string; unsentAt: Date }> {
    const message = await this.findParticipantMessage(userId, messagePublicId)
    if (message.sender_id !== userId) throw new ForbiddenException('You can only unsend your own messages')
    if (message.status === 'unsent') return { success: true, messageId: message.public_id, status: 'unsent', unsentAt: message.unsent_at! }
    const tenMin = 10 * 60 * 1000
    if (Date.now() - new Date(message.created_at).getTime() > tenMin) throw new BadRequestException('Message can no longer be unsent')
    message.status = 'unsent'
    message.unsent_at = new Date()
    message.content = null
    await this.messageRepository.save(message)
    return { success: true, messageId: message.public_id, status: 'unsent', unsentAt: message.unsent_at }
  }

  async markAsRead(userId: number, conversationPublicId: string): Promise<{ success: boolean; readCount: number }> {
    const conversation = await this.findOwnedConversation(userId, conversationPublicId)
    const otherId = conversation.participant_one_id === userId
      ? conversation.participant_two_id
      : conversation.participant_one_id

    // Mark all unread messages from the other participant as read
    const unreadMessages = await this.messageRepository
      .createQueryBuilder('m')
      .where('m.conversation_id = :cid', { cid: conversation.id })
      .andWhere('m.sender_id = :otherId', { otherId })
      .andWhere('m.read_at IS NULL')
      .andWhere('m.deleted_at IS NULL')
      .andWhere("m.status IS DISTINCT FROM 'unsent'")
      .getMany()

    const now = new Date()
    for (const m of unreadMessages) {
      m.read_at = now
      m.delivery_status = 'READ'
      await this.messageRepository.save(m)
    }

    const lastId = unreadMessages.length > 0 ? unreadMessages[unreadMessages.length - 1].id : null
    await this.ensureReadRow(conversation.id, userId, lastId)

    return { success: true, readCount: unreadMessages.length }
  }

  async getUnreadCount(userId: number): Promise<{ unreadCount: number }> {
    // Count messages in conversations where user is participant, sender != user, read_at IS NULL, not deleted
    const count = await this.messageRepository
      .createQueryBuilder('m')
      .innerJoin('m.conversation', 'c')
      .where('(c.participant_one_id = :userId OR c.participant_two_id = :userId)', { userId })
      .andWhere('m.sender_id != :userId', { userId })
      .andWhere('m.read_at IS NULL')
      .andWhere('m.deleted_at IS NULL')
      .andWhere("m.status IS DISTINCT FROM 'unsent'")
      .getCount()
    return { unreadCount: count }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                            */
  /* ------------------------------------------------------------------ */

  async isParticipant(userId: number, conversationPublicId: string): Promise<boolean> {
    try {
      await this.findOwnedConversation(userId, conversationPublicId)
      return true
    } catch {
      return false
    }
  }

  async getParticipantIds(conversationPublicId: string): Promise<number[]> {
    const conversation = await this.conversationRepository.findOne({ where: { public_id: conversationPublicId } })
    if (!conversation || conversation.status !== 'active') return []
    return [conversation.participant_one_id, conversation.participant_two_id]
  }

  private async findOwnedConversation(userId: number, publicId: string): Promise<Conversation> {
    const conversation = await this.conversationRepository.findOne({ where: { public_id: publicId } })
    if (!conversation) throw new NotFoundException('Conversation not found')
    if (conversation.participant_one_id !== userId && conversation.participant_two_id !== userId) {
      throw new ForbiddenException('You are not a participant in this conversation')
    }
    if (conversation.status !== 'active') {
      throw new ForbiddenException('Conversation is not active')
    }
    const otherId = conversation.participant_one_id === userId
      ? conversation.participant_two_id
      : conversation.participant_one_id
    await Promise.all([this.assertActiveUser(userId), this.assertActiveUser(otherId)])
    return conversation
  }

  private async findParticipantMessage(userId: number, messagePublicId: string): Promise<Message> {
    const message = await this.messageRepository.findOne({ where: { public_id: messagePublicId } })
    if (!message || message.deleted_at) throw new NotFoundException('Message not found')
    if (message.status === 'unsent') throw new BadRequestException('Message is not available')

    const conversation = message.conversation ?? await this.conversationRepository.findOne({
      where: { id: message.conversation_id },
    })
    if (!conversation) throw new NotFoundException('Conversation not found')
    message.conversation = conversation
    await this.findOwnedConversation(userId, conversation.public_id)
    return message
  }

  private async assertActiveUser(userId: number): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user || user.account_status !== AccountStatus.ACTIVE) {
      throw new ForbiddenException('User account is not active')
    }
    return user
  }

  private async assertCanMessage(senderId: number, recipientId: number): Promise<void> {
    await this.assertActiveUser(senderId)
    const recipient = await this.assertActiveUser(recipientId)
    await this.checkBlock(senderId, recipientId)

    const settings = await this.privacySettingsRepository().findOne({ where: { user_id: recipientId } })
    const policy = settings?.who_can_message ?? 'everyone'
    const isPrivate = settings?.is_private ?? recipient.is_private
    if (!['everyone', 'followers', 'no_one'].includes(policy) || policy === 'no_one') {
      throw new ForbiddenException('Cannot message this user')
    }

    // Private accounts and follower-only inboxes both require an accepted
    // follow in the sender -> recipient direction.
    if (isPrivate || policy === 'followers') {
      const follow = await this.dataSource.getRepository(Follow).findOne({
        where: { follower_id: senderId, following_id: recipientId, status: FollowStatus.ACCEPTED },
      })
      if (!follow) throw new ForbiddenException('Cannot message this user')
    }
  }

  private async checkBlock(userId: number, otherId: number): Promise<void> {
    const blocked = await this.blockRepository.findOne({
      where: [
        { blocker_id: userId, blocked_id: otherId },
        { blocker_id: otherId, blocked_id: userId },
      ],
    })
    if (blocked) throw new ForbiddenException('Cannot message this user')
  }

  private normalizeMessageType(value: unknown): MessageType {
    if (typeof value !== 'string') throw new BadRequestException('Invalid message type')
    const type = value.trim().toUpperCase()
    if (!(MESSAGE_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException('Invalid message type')
    }
    return type as MessageType
  }

  private privacySettingsRepository(): Repository<UserPrivacySettings> {
    return this.dataSource.getRepository(UserPrivacySettings)
  }

  private postVisibilityContext(): VisibilityContext {
    return {
      users: this.userRepository,
      follows: this.dataSource.getRepository(Follow),
      blocks: this.blockRepository,
      privacySettings: this.privacySettingsRepository(),
    }
  }

  private mediaUploadConfig() {
    const config = this.configService.get('post') as {
      maxFileSizeBytes?: number
      allowedImageMimeTypes?: string[]
      allowedVideoMimeTypes?: string[]
    } | undefined
    return {
      maxFileSizeBytes: config?.maxFileSizeBytes ?? 100 * 1024 * 1024,
      allowedImageMimeTypes: (config?.allowedImageMimeTypes ?? ['image/jpeg', 'image/png', 'image/webp', 'image/gif']).map((mime) => mime.toLowerCase()),
      allowedVideoMimeTypes: (config?.allowedVideoMimeTypes ?? ['video/mp4', 'video/quicktime', 'video/webm']).map((mime) => mime.toLowerCase()),
    }
  }

  private async promoteAttachments(userId: number, attachments: VerifiedAttachment[]): Promise<PromotedAttachment[]> {
    const promoted: PromotedAttachment[] = []
    try {
      for (const attachment of attachments) {
        const result = await this.storageService.promoteAttachment(attachment.storageKey, userId)
        promoted.push({ ...attachment, promotedStorageKey: result.storageKey })
      }
      return promoted
    } catch (error) {
      for (const attachment of promoted) {
        await this.storageService.deleteObject(attachment.promotedStorageKey)
      }
      throw error
    }
  }

  private async verifyAttachments(
    userId: number,
    messageType: MessageType,
    attachments?: AttachmentDto[],
  ): Promise<VerifiedAttachment[]> {
    if (!attachments?.length) return []
    if (attachments.length > 10) throw new BadRequestException('Too many attachments')

    const config = this.mediaUploadConfig()
    const ownedKeyPattern = new RegExp(`^chat/${userId}/[A-Za-z0-9][A-Za-z0-9._-]*$`)
    const seen = new Set<string>()
    const verified: VerifiedAttachment[] = []

    for (const attachment of attachments) {
      if (!attachment || typeof attachment.storageKey !== 'string' || attachment.storageKey.length > 512) {
        throw new BadRequestException('Invalid attachment storage key')
      }
      if (attachment.mediaType !== 'image' && attachment.mediaType !== 'video') {
        throw new BadRequestException('Invalid attachment media type')
      }
      if (attachment.mimeType !== undefined && typeof attachment.mimeType !== 'string') {
        throw new BadRequestException('Invalid attachment MIME type')
      }
      if (attachment.size !== undefined && (!Number.isSafeInteger(attachment.size) || attachment.size < 0)) {
        throw new BadRequestException('Invalid attachment size')
      }
      if (attachment.displayOrder !== undefined && (!Number.isSafeInteger(attachment.displayOrder) || attachment.displayOrder < 0)) {
        throw new BadRequestException('Invalid attachment display order')
      }
      if (!ownedKeyPattern.test(attachment.storageKey)) {
        throw new ForbiddenException('Attachment storage key is not owned by you')
      }
      if (seen.has(attachment.storageKey)) {
        throw new BadRequestException('Duplicate attachment storage key')
      }
      seen.add(attachment.storageKey)

      const existing = await this.attachmentRepository.findOne({
        where: [
          { storage_key: attachment.storageKey },
          { source_storage_key: attachment.storageKey },
        ],
      })
      if (existing) throw new ForbiddenException('Attachment has already been used')

      const head = await this.storageService.headObject(attachment.storageKey)
      if (!head.exists) throw new BadRequestException('Attachment has not been uploaded')
      if (typeof head.contentLength !== 'number' || !Number.isSafeInteger(head.contentLength) || head.contentLength < 0) {
        throw new BadRequestException('Attachment size could not be verified')
      }
      if (head.contentLength > config.maxFileSizeBytes) {
        throw new BadRequestException('Attachment exceeds the maximum size')
      }

      const declaredMime = attachment.mimeType?.split(';')[0].trim().toLowerCase()
      const storedMime = head.contentType?.split(';')[0].trim().toLowerCase()
      if (!storedMime) {
        throw new BadRequestException('Attachment MIME type could not be verified')
      }
      if (declaredMime && declaredMime !== storedMime) {
        throw new BadRequestException('Attachment MIME type does not match the upload')
      }
      const mimeType = storedMime
      const allowedMimeTypes = attachment.mediaType === 'image'
        ? config.allowedImageMimeTypes
        : config.allowedVideoMimeTypes
      if (!mimeType || !allowedMimeTypes.includes(mimeType)) {
        throw new BadRequestException('Unsupported attachment MIME type')
      }
      if ((messageType === 'IMAGE' || messageType === 'VIDEO') && attachment.mediaType !== messageType.toLowerCase()) {
        throw new BadRequestException('Attachment media type does not match the message type')
      }

      verified.push({ ...attachment, mimeType, size: head.contentLength })
    }
    return verified
  }

  private async ensureReadRow(conversationId: number, userId: number, lastReadMessageId: number | null, manager?: EntityManager): Promise<void> {
    const repository = manager?.getRepository(ConversationRead) ?? this.conversationReadRepository
    let row = await repository.findOne({ where: { conversation_id: conversationId, user_id: userId } })
    if (!row) {
      row = repository.create({ conversation_id: conversationId, user_id: userId })
    }
    if (lastReadMessageId !== null) row.last_read_message_id = lastReadMessageId
    row.last_read_at = new Date()
    await repository.save(row)
  }

  private async toConversationDto(conversation: Conversation, userId: number): Promise<ConversationDto> {
    const otherId = conversation.participant_one_id === userId
      ? conversation.participant_two_id
      : conversation.participant_one_id
    const other = await this.userRepository.findOne({ where: { id: otherId } })

    // Last message
    let lastMessage: Message | null = null
    if (conversation.last_message_id) {
      lastMessage = await this.messageRepository.findOne({
        where: { id: conversation.last_message_id },
        relations: { sender: true, shared_post: true },
      })
    }

    // Unread count: messages from other with read_at IS NULL
    const unreadCount = await this.messageRepository.count({
      where: {
        conversation_id: conversation.id,
        sender_id: otherId,
        read_at: IsNull(),
        status: Not('unsent'),
      },
    })

    // Presence (Redis)
    const isOnline = await this.getPresence(otherId)

    // Per-user conversation settings (mute state)
    const settingsRows = await this.dataSource.query(
      `SELECT muted_until, archived_at FROM conversation_user_settings WHERE conversation_id = $1 AND user_id = $2`,
      [conversation.id, userId],
    ).catch(() => [] as any[])
    const mutedUntil = settingsRows[0]?.muted_until ?? null
    const isMuted = mutedUntil != null && new Date(mutedUntil).getTime() > Date.now()

    const attachments = lastMessage && lastMessage.status !== 'unsent' && !lastMessage.deleted_at
      ? await this.attachmentRepository.find({ where: { message_id: lastMessage.id }, order: { display_order: 'ASC' } })
      : []

    return {
      id: conversation.public_id,
      otherParticipant: {
        id: other?.public_id ?? '',
        username: other?.username ?? '',
        name: other?.full_name ?? null,
        displayName: other?.full_name ?? null,
        avatarUrl: other?.avatar_storage_key ? `/api/v1/media/${other.avatar_storage_key}` : null,
        isVerified: other?.is_verified ?? false,
        isOnline,
      },
      lastMessage: lastMessage ? this.toMessageDto(lastMessage, attachments, conversation.public_id) : null,
      lastMessageAt: conversation.last_message_at,
      unreadCount,
      isMuted,
      mutedUntil,
      isArchived: !!settingsRows[0]?.archived_at,
      status: conversation.status,
      createdAt: conversation.created_at,
    }
  }

  private toMessageDto(message: Message, attachments: MessageAttachment[], conversationPublicId?: string): MessageDto {
    const contentUnavailable = message.status === 'unsent' || !!message.deleted_at
    return {
      id: message.public_id,
      conversationId: conversationPublicId ?? message.conversation?.public_id ?? '',
      senderId: message.sender?.public_id ?? '',
      type: message.type,
      content: contentUnavailable ? null : message.content,
      sharedPostId: contentUnavailable ? null : message.shared_post?.public_id ?? null,
      deliveryStatus: message.delivery_status,
      deliveredAt: message.delivered_at,
      readAt: message.read_at,
      createdAt: message.created_at,
      editedAt: message.updated_at && message.updated_at.getTime() !== message.created_at.getTime() ? message.updated_at : null,
      deletedAt: message.deleted_at,
      attachments: contentUnavailable ? [] : attachments.map((a) => ({
        id: a.public_id,
        mediaType: a.media_type,
        storageKey: a.storage_key,
        mimeType: a.mime_type,
        size: a.file_size_bytes,
        width: a.width,
        height: a.height,
        durationSeconds: a.duration_seconds ? Number(a.duration_seconds) : null,
        thumbnailKey: a.thumbnail_key,
        displayOrder: a.display_order,
        processingStatus: a.processing_status,
      })),
    }
  }

  /* ------------------------------------------------------------------ */
  /* Presence (Redis)                                                   */
  /* ------------------------------------------------------------------ */

  async setPresence(userId: number, online: boolean): Promise<void> {
    const key = `presence:user:${userId}`
    if (online) {
      await this.redis.set(key, '1', 'EX', 120)
    } else {
      await this.redis.del(key)
    }
  }

  private async getPresence(userId: number): Promise<boolean> {
    try {
      const val = await this.redis.get(`presence:user:${userId}`)
      return val === '1'
    } catch {
      return false
    }
  }

  /* ------------------------------------------------------------------ */
  /* WebSocket event helpers (called by gateway)                         */
  /* ------------------------------------------------------------------ */

  async getChatSettings(userId: number) {
    const repo = this.privacySettingsRepository()
    let row = await repo.findOne({ where: { user_id: userId } })
    if (!row) {
      row = repo.create({ user_id: userId })
      await repo.save(row)
    }
    return row
  }
  async updateChatSettings(userId: number, dto: any) {
    const repo = this.privacySettingsRepository()
    let row = await repo.findOne({ where: { user_id: userId } })
    if (!row) row = repo.create({ user_id: userId })
    if (dto.who_can_message !== undefined) {
      if (!['everyone', 'followers', 'no_one'].includes(dto.who_can_message)) {
        throw new BadRequestException('Invalid who_can_message policy')
      }
      row.who_can_message = dto.who_can_message
    }
    if (dto.read_receipts_enabled !== undefined) (row as any).read_receipts_enabled = dto.read_receipts_enabled
    await repo.save(row)
    return row
  }
  async blockUser(userId: number, otherPublicId: string) {
    const other = await this.userRepository.findOne({ where: { public_id: otherPublicId } })
    if (!other) throw new NotFoundException('User not found')
    if (other.id === userId) throw new BadRequestException('Cannot block yourself')
    const existing = await this.blockRepository.findOne({ where: { blocker_id: userId, blocked_id: other.id } })
    if (!existing) await this.blockRepository.save(this.blockRepository.create({ blocker_id: userId, blocked_id: other.id }))
    return { blocked: true }
  }
  async unblockUser(userId: number, otherPublicId: string) {
    const other = await this.userRepository.findOne({ where: { public_id: otherPublicId } })
    if (!other) throw new NotFoundException('User not found')
    await this.blockRepository.delete({ blocker_id: userId, blocked_id: other.id })
    return { blocked: false }
  }
  async muteConversation(userId: number, conversationPublicId: string, mutedUntil: any, muted?: boolean) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    // Explicit unmute wins; otherwise an absent mutedUntil means "mute indefinitely".
    const until = muted === false ? null : (mutedUntil ?? new Date('9999-12-31T00:00:00Z'))
    await this.dataSource.query(`INSERT INTO conversation_user_settings (conversation_id, user_id, muted_until, created_at, updated_at) VALUES ($1,$2,$3,now(),now()) ON CONFLICT (conversation_id,user_id) DO UPDATE SET muted_until=$3, updated_at=now()`, [conv.id, userId, until])
    return { success: true, isMuted: until != null }
  }
  async archiveConversation(userId: number, conversationPublicId: string) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    await this.dataSource.query(`INSERT INTO conversation_user_settings (conversation_id, user_id, archived_at, created_at, updated_at) VALUES ($1,$2,now(),now(),now()) ON CONFLICT (conversation_id,user_id) DO UPDATE SET archived_at=now(), updated_at=now()`, [conv.id, userId])
    return { success: true }
  }
  async restoreConversation(userId: number, conversationPublicId: string) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    await this.dataSource.query(`UPDATE conversation_user_settings SET archived_at=NULL, updated_at=now() WHERE conversation_id=$1 AND user_id=$2`, [conv.id, userId])
    return { success: true }
  }
  async getIncomingRequests(userId: number) {
    const rows = await this.dataSource.query(`SELECT * FROM message_requests WHERE recipient_id=$1 AND status='pending'`, [userId])
    return { items: rows }
  }
  /** Accept/decline by conversation public id (used by the inbox request cards). */
  async acceptConversation(userId: number, conversationPublicId: string) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    const rows = await this.dataSource.query(
      `SELECT id FROM message_requests WHERE conversation_id = $1 AND recipient_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
      [conv.id, userId],
    ).catch(() => [] as any[])
    if (rows[0]) await this.acceptRequest(userId, String(rows[0].id))
    await this.dataSource.query(
      `UPDATE conversations SET status = 'active', updated_at = now() WHERE id = $1 AND status = 'pending'`,
      [conv.id],
    ).catch(() => undefined)
    return { success: true }
  }

  async declineConversation(userId: number, conversationPublicId: string) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    const rows = await this.dataSource.query(
      `SELECT id FROM message_requests WHERE conversation_id = $1 AND recipient_id = $2 AND status = 'pending' ORDER BY created_at DESC LIMIT 1`,
      [conv.id, userId],
    ).catch(() => [] as any[])
    if (rows[0]) await this.declineRequest(userId, String(rows[0].id))
    return { success: true }
  }

  async acceptRequest(userId: number, requestId: string) {
    await this.dataSource.query(`UPDATE message_requests SET status='accepted', decided_at=now(), updated_at=now() WHERE id=$1 AND recipient_id=$2 AND status='pending'`, [requestId, userId])
    return { success: true }
  }
  async declineRequest(userId: number, requestId: string) {
    await this.dataSource.query(`UPDATE message_requests SET status='declined', decided_at=now(), updated_at=now() WHERE id=$1 AND recipient_id=$2 AND status='pending'`, [requestId, userId])
    return { success: true }
  }

  async pinConversation(userId: number, conversationPublicId: string, pinned: boolean) {
    const conv = await this.findOwnedConversation(userId, conversationPublicId)
    await this.dataSource.query(`INSERT INTO conversation_user_settings (conversation_id, user_id, pinned_at, created_at, updated_at) VALUES ($1,$2,$3,now(),now()) ON CONFLICT (conversation_id,user_id) DO UPDATE SET pinned_at=$3, updated_at=now()`, [conv.id, userId, pinned ? new Date() : null])
    return { success: true }
  }

  async addReaction(userId: number, messagePublicId: string, reaction: string) {
    const msg = await this.findParticipantMessage(userId, messagePublicId)
    if (typeof reaction !== 'string' || !reaction.trim() || reaction.trim().length > 32) {
      throw new BadRequestException('Invalid reaction')
    }
    await this.dataSource.query(`INSERT INTO message_reactions (message_id, user_id, reaction) VALUES ($1,$2,$3) ON CONFLICT (message_id,user_id) DO UPDATE SET reaction=$3`, [msg.id, userId, reaction.trim()])
    return { success: true }
  }
  async removeReaction(userId: number, messagePublicId: string) {
    const msg = await this.findParticipantMessage(userId, messagePublicId)
    await this.dataSource.query(`DELETE FROM message_reactions WHERE message_id=$1 AND user_id=$2`, [msg.id, userId])
    return { success: true }
  }

  async presignAttachmentUpload(userId: number, mimeType: string, type: string) {
    if (type !== 'image' && type !== 'video') {
      throw new BadRequestException('Invalid attachment media type')
    }
    if (typeof mimeType !== 'string' || !mimeType.trim()) {
      throw new BadRequestException('Invalid attachment MIME type')
    }
    const normalizedMimeType = mimeType.split(';')[0].trim().toLowerCase()
    const config = this.mediaUploadConfig()
    const allowedMimeTypes = type === 'image' ? config.allowedImageMimeTypes : config.allowedVideoMimeTypes
    if (!allowedMimeTypes.includes(normalizedMimeType)) {
      throw new BadRequestException(`Unsupported ${type} MIME type: ${mimeType}`)
    }
    const key = `chat/${userId}/${Date.now()}-${randomUUID()}`
    const presigned = await this.storageService.presignUpload(key, normalizedMimeType, 900, true)
    return { ...presigned, storageKey: key }
  }

  async markDelivered(messagePublicId: string): Promise<void> {
    const message = await this.messageRepository.findOne({ where: { public_id: messagePublicId } })
    if (!message || message.delivery_status !== 'SENT') return
    message.delivery_status = 'DELIVERED'
    message.delivered_at = new Date()
    await this.messageRepository.save(message)
  }
}
