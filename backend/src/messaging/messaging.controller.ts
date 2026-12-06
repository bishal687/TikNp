import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common'
import { MessagingService } from './messaging.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import {
  CreateConversationDto,
  SendMessageDto,
  EditMessageDto,
  GetMessagesDto,
  GetConversationsDto,
  MarkReadDto,
  PresignAttachmentDto,
  AddMessageReactionDto,
} from './dto/messaging.dto'

@Controller('messaging')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  // Conversations
  @Get('conversations')
  @UseGuards(JwtAuthGuard)
  async getConversations(
    @CurrentUser() user: User,
    @Query() dto: GetConversationsDto,
  ) {
    const result = await this.messagingService.getConversations(user.id, dto)
    return { success: true, message: 'Conversations retrieved', data: result }
  }

  @Get('conversations/unread-count')
  @UseGuards(JwtAuthGuard)
  async getUnreadCount(@CurrentUser() user: User) {
    const result = await this.messagingService.getUnreadCount(user.id)
    return { success: true, message: 'Unread count retrieved', data: result }
  }

  @Post('conversations')
  @UseGuards(JwtAuthGuard)
  async createConversation(
    @CurrentUser() user: User,
    @Body() dto: CreateConversationDto,
  ) {
    const result = await this.messagingService.createOrGetConversation(user.id, dto)
    return { success: true, message: 'Conversation ready', data: result }
  }

  @Get('conversations/:conversationId')
  @UseGuards(JwtAuthGuard)
  async getConversation(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
  ) {
    const result = await this.messagingService.getConversation(user.id, conversationId)
    return { success: true, message: 'Conversation retrieved', data: result }
  }

  @Get('conversations/:conversationId/messages')
  @UseGuards(JwtAuthGuard)
  async getMessages(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
    @Query() dto: GetMessagesDto,
  ) {
    const result = await this.messagingService.getMessages(user.id, conversationId, dto)
    return { success: true, message: 'Messages retrieved', data: result }
  }

  @Post('conversations/:conversationId/messages')
  @UseGuards(JwtAuthGuard)
  async sendMessage(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    const result = await this.messagingService.sendMessage(user.id, conversationId, dto)
    return { success: true, message: 'Message sent', data: result }
  }

  @Post('conversations/:conversationId/read')
  @UseGuards(JwtAuthGuard)
  async markAsRead(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
    @Body() dto: MarkReadDto,
  ) {
    const result = await this.messagingService.markAsRead(user.id, conversationId)
    return { success: true, message: 'Messages marked as read', data: result }
  }

  @Delete('conversations/:conversationId')
  @UseGuards(JwtAuthGuard)
  async deleteConversation(
    @CurrentUser() user: User,
    @Param('conversationId') conversationId: string,
  ) {
    const result = await this.messagingService.deleteConversation(user.id, conversationId)
    return { success: true, message: 'Conversation archived', data: result }
  }

  // Messages
  @Patch('messages/:messageId')
  @UseGuards(JwtAuthGuard)
  async editMessage(
    @CurrentUser() user: User,
    @Param('messageId') messageId: string,
    @Body() dto: EditMessageDto,
  ) {
    const result = await this.messagingService.editMessage(user.id, messageId, dto)
    return { success: true, message: 'Message edited', data: result }
  }

  @Delete('messages/:messageId')
  @UseGuards(JwtAuthGuard)
  async deleteMessage(
    @CurrentUser() user: User,
    @Param('messageId') messageId: string,
  ) {
    const result = await this.messagingService.deleteMessage(user.id, messageId)
    return { success: true, message: 'Message deleted', data: result }
  }

  @Post('messages/:messageId/unsend')
  @UseGuards(JwtAuthGuard)
  async unsendMessage(
    @CurrentUser() user: User,
    @Param('messageId') messageId: string,
  ) {
    const result = await this.messagingService.unsendMessage(user.id, messageId)
    return { success: true, message: 'Message unsent', data: result }
  }
  // Privacy settings
  @Get('settings')
  @UseGuards(JwtAuthGuard)
  async getSettings(@CurrentUser() user: User) {
    const result = await this.messagingService.getChatSettings(user.id)
    return { success: true, message: 'Settings retrieved', data: result }
  }

  @Patch('settings')
  @UseGuards(JwtAuthGuard)
  async updateSettings(@CurrentUser() user: User, @Body() dto: any) {
    const result = await this.messagingService.updateChatSettings(user.id, dto)
    return { success: true, message: 'Settings updated', data: result }
  }

  @Post('users/:userId/block')
  @UseGuards(JwtAuthGuard)
  async blockUser(@CurrentUser() user: User, @Param('userId') userId: string) {
    const result = await this.messagingService.blockUser(user.id, userId)
    return { success: true, message: 'User blocked', data: result }
  }

  @Delete('users/:userId/block')
  @UseGuards(JwtAuthGuard)
  async unblockUser(@CurrentUser() user: User, @Param('userId') userId: string) {
    const result = await this.messagingService.unblockUser(user.id, userId)
    return { success: true, message: 'User unblocked', data: result }
  }

  @Post('conversations/:conversationId/mute')
  @UseGuards(JwtAuthGuard)
  async muteConversation(@CurrentUser() user: User, @Param('conversationId') conversationId: string, @Body() dto: any) {
    const result = await this.messagingService.muteConversation(user.id, conversationId, dto?.mutedUntil ?? null, dto?.muted)
    return { success: true, message: 'Conversation mute updated', data: result }
  }

  @Post('conversations/:conversationId/archive')
  @UseGuards(JwtAuthGuard)
  async archiveConversation(@CurrentUser() user: User, @Param('conversationId') conversationId: string) {
    const result = await this.messagingService.archiveConversation(user.id, conversationId)
    return { success: true, message: 'Conversation archived', data: result }
  }

  @Post('conversations/:conversationId/restore')
  @UseGuards(JwtAuthGuard)
  async restoreConversation(@CurrentUser() user: User, @Param('conversationId') conversationId: string) {
    const result = await this.messagingService.restoreConversation(user.id, conversationId)
    return { success: true, message: 'Conversation restored', data: result }
  }

  @Post('conversations/:conversationId/accept')
  @UseGuards(JwtAuthGuard)
  async acceptConversation(@CurrentUser() user: User, @Param('conversationId') conversationId: string) {
    const result = await this.messagingService.acceptConversation(user.id, conversationId)
    return { success: true, message: 'Conversation accepted', data: result }
  }

  @Post('conversations/:conversationId/decline')
  @UseGuards(JwtAuthGuard)
  async declineConversation(@CurrentUser() user: User, @Param('conversationId') conversationId: string) {
    const result = await this.messagingService.declineConversation(user.id, conversationId)
    return { success: true, message: 'Conversation declined', data: result }
  }

  @Get('requests')
  @UseGuards(JwtAuthGuard)
  async getRequests(@CurrentUser() user: User) {
    const result = await this.messagingService.getIncomingRequests(user.id)
    return { success: true, message: 'Requests retrieved', data: result }
  }

  @Post('attachments/upload')
  @UseGuards(JwtAuthGuard)
  async presignAttachmentUpload(@CurrentUser() user: User, @Body() dto: PresignAttachmentDto) {
    const result = await this.messagingService.presignAttachmentUpload(user.id, dto.mimeType, dto.type)
    return { success: true, message: 'Upload URL generated', data: result }
  }
  @Post('requests/:requestId/accept')
  @UseGuards(JwtAuthGuard)
  async acceptRequest(@CurrentUser() user: User, @Param('requestId') requestId: string) {
    const result = await this.messagingService.acceptRequest(user.id, requestId)
    return { success: true, message: 'Request accepted', data: result }
  }

  @Post('requests/:requestId/decline')
  @UseGuards(JwtAuthGuard)
  async declineRequest(@CurrentUser() user: User, @Param('requestId') requestId: string) {
    const result = await this.messagingService.declineRequest(user.id, requestId)
    return { success: true, message: 'Request declined', data: result }
  }

  @Post('messages/:messageId/reactions')
  @UseGuards(JwtAuthGuard)
  async addReaction(@CurrentUser() user: User, @Param('messageId') messageId: string, @Body() dto: AddMessageReactionDto) {
    const result = await this.messagingService.addReaction(user.id, messageId, dto.reaction)
    return { success: true, message: 'Reaction added', data: result }
  }

  @Delete('messages/:messageId/reactions')
  @UseGuards(JwtAuthGuard)
  async removeReaction(@CurrentUser() user: User, @Param('messageId') messageId: string) {
    const result = await this.messagingService.removeReaction(user.id, messageId)
    return { success: true, message: 'Reaction removed', data: result }
  }
}
