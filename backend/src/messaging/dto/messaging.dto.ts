import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsUUID,
  IsArray,
  ArrayMaxSize,
  ValidateNested,
  IsIn,
  IsNotEmpty,
  IsBoolean,
} from 'class-validator'
import { Type, Transform } from 'class-transformer'
import { MESSAGE_TYPES } from '../entities/conversation.entity'

export class CreateConversationDto {
  @IsUUID()
  recipientId: string

  @IsOptional()
  @IsUUID()
  participantId?: string
}

export class SendMessageDto {
  @IsUUID()
  clientMessageId: string

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsIn(MESSAGE_TYPES)
  type: string

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  content?: string

  @IsOptional()
  @IsUUID()
  replyToMessageId?: string

  @IsOptional()
  @IsUUID()
  sharedPostId?: string

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => AttachmentDto)
  attachments?: AttachmentDto[]
}

export class AttachmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  storageKey: string

  @IsIn(['image', 'video'])
  mediaType: 'image' | 'video'

  @IsOptional()
  @IsString()
  @MaxLength(120)
  mimeType?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  size?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number
}

export class PresignAttachmentDto {
  @IsIn(['image', 'video'])
  type: 'image' | 'video'

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  mimeType: string
}

export class AddMessageReactionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  reaction: string
}

export class EditMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  content: string
}

export class MessagePaginationDto {
  @IsOptional()
  @IsString()
  cursor?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number
}

export class ConversationPaginationDto {
  @IsOptional()
  @IsString()
  cursor?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number

  @IsOptional()
  @IsIn(['inbox', 'pinned', 'archived'])
  filter?: string
}

export class MessageReactionDto {
  @IsUUID()
  messageId: string

  @IsString()
  @IsNotEmpty()
  @MaxLength(32)
  reaction: string
}

export class MessageRequestResponseDto {
  @IsUUID()
  requestId: string

  @IsIn(['accept', 'decline'])
  action: string
}

export class ConversationSettingsDto {
  @IsOptional()
  @IsBoolean()
  muted?: boolean

  @IsOptional()
  @IsBoolean()
  pinned?: boolean

  @IsOptional()
  @IsBoolean()
  archived?: boolean
}

export class DeleteMessageDto {
  @IsUUID()
  messageId: string
}

export class UnsendMessageDto {
  @IsUUID()
  messageId: string
}
export class GetMessagesDto extends MessagePaginationDto {}
export class GetConversationsDto extends ConversationPaginationDto {}
export class MarkReadDto { lastMessageId?: string }
export class MessageDto { id:string; conversationId:string; senderId:string; type:string; content:any; sharedPostId:any; deliveryStatus:string; deliveredAt:any; readAt:any; createdAt:Date; editedAt:any; deletedAt:any; attachments:any[] }
export class ConversationDto { id:string; otherParticipant:any; lastMessage:any; lastMessageAt:any; unreadCount:number; isMuted?:boolean; mutedUntil?:any; isArchived?:boolean; status:string; createdAt:Date }
