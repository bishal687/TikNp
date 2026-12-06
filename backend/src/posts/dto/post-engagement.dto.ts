import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  Length,
  IsUUID,
  IsEnum,
  IsPositive,
} from 'class-validator'
import { Type } from 'class-transformer'
import { PaginationCursorDto } from '../../common/dto/pagination.dto'

export { PaginationCursorDto }

export class HashtagCursorDto extends PaginationCursorDto {
  @IsOptional()
  @IsEnum(['1h', '24h', '7d', '30d', 'all'])
  period?: string
}

export class CommentDto {
  id: string
  content: string | null
  createdAt: Date | null
  updatedAt: Date | null
  isDeleted: boolean
  user: {
    id: string
    username: string
    displayName: string | null
    avatarUrl: string | null
    isVerified: boolean
  }
  replies: CommentDto[]
  likeCount: number
  isLiked: boolean
}

export class CreateCommentDto {
  @IsOptional()
  @IsUUID()
  postId?: string

  @IsString()
  @Length(1, 500)
  content: string

  @IsOptional()
  @IsUUID()
  parentId: string | null
}

export class EditCommentDto {
  @IsString()
  @Length(1, 500)
  content: string
}

export class CommentPagination {
  nextCursor: string | null
  hasMore: boolean
}

export class CommentsResponse {
  items: CommentDto[]
  pagination: CommentPagination
}

export class SaveToggleResponse {
  saved: boolean
  saveCount: number
}

export class ShareResponse {
  shared: boolean
  shareCount: number
}

export class ViewRecordResponse {
  recorded: boolean
  viewCount: number
}

export class ReportDto {
  id: string
  postId: string
  reporterId: string
  reason: string
  status: string
  createdAt: Date | null
}

export class CreateReportDto {
  @IsOptional()
  @IsUUID()
  postId?: string

  @IsString()
  @Length(1, 100)
  reason: string
}

export class RecordViewDto {
  @IsOptional()
  @IsUUID()
  postId?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  watchDurationSeconds: number | null

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100)
  completionPercentage: number | null
}
