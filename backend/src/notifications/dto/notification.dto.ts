import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsEnum,
  IsArray,
  IsUUID,
} from 'class-validator'
import { Type } from 'class-transformer'
import { NotificationType } from '../entities/notification.entity'

export class NotificationDto {
  id: string
  type: NotificationType
  text: string
  actor: {
    id: string
    username: string
    name: string | null
    avatarUrl: string | null
    isVerified: boolean
  } | null
  target_type: string | null
  target_id: number | null
  post_id: number | null
  comment_id: number | null
  follow_id: number | null
  read: boolean
  created_at: Date
  metadata: Record<string, any> | null
}

export class NotificationsListResponse {
  items: NotificationDto[]
  pagination: {
    nextCursor: string | null
    hasMore: boolean
  }
  unreadCount: number
}

export class UnreadCountResponse {
  unreadCount: number
}

export class MarkReadResponse {
  success: boolean
}

export class MarkAllReadResponse {
  success: boolean
  markedCount: number
}

export class DeleteNotificationResponse {
  success: boolean
}

export class ClearNotificationsResponse {
  success: boolean
  deletedCount: number
}

export class GetNotificationsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number

  @IsOptional()
  @IsString()
  cursor?: string

  @IsOptional()
  @IsEnum(NotificationType)
  type?: NotificationType

  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  unreadOnly?: boolean
}

export class MarkReadDto {
  @IsUUID()
  notificationId: string
}
