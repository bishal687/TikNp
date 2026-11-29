import {
  IsString,
  IsOptional,
  IsInt,
  IsNumber,
  Min,
  Max,
  IsUUID,
  IsEnum,
  IsPositive,
  IsArray,
  ValidateNested,
  IsIn,
  IsNotEmpty,
  MaxLength,
} from 'class-validator'
import { Type } from 'class-transformer'
import { Visibility } from '../../common/dto/enums.dto'

export class MediaItemDto {
  @IsUUID()
  id: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(32767)
  displayOrder?: number
}

export class CreatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string

  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility
}

export class UploadMediaDto {
  @IsString()
  @IsNotEmpty()
  fileName: string

  @IsString()
  @IsNotEmpty()
  mimeType: string

  @IsInt()
  @Min(1)
  @IsPositive()
  size: number

  @IsIn(['image', 'video'])
  mediaType: 'image' | 'video'

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(32767)
  displayOrder?: number

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  @Max(3600)
  durationSeconds?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(4096)
  width?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsPositive()
  @Max(4096)
  height?: number
}

export class UpdateDraftDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string

  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MediaItemDto)
  media?: MediaItemDto[]
}

export class PublishPostDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  caption?: string

  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility
}

export interface MediaUploadInitResponse {
  mediaId: string
  objectKey: string
  uploadUrl: string
  method: string
  expiresIn: number
  headers?: Record<string, string>
  displayOrder: number
}

export interface MediaStatusItem {
  mediaId: string
  objectKey: string
  mediaType: string
  mimeType: string
  size: number
  displayOrder: number
  uploadStatus: 'pending' | 'uploaded' | 'failed'
  processingStatus: 'pending' | 'processing' | 'completed' | 'failed'
  width: number | null
  height: number | null
  durationSeconds: number | null
  thumbnailUrl: string | null
  url: string | null
  error: string | null
}

export interface MediaStatusResponse {
  postId: string
  allUploaded: boolean
  allProcessed: boolean
  media: MediaStatusItem[]
}

export interface DraftDto {
  postId: string
  caption: string | null
  visibility: string
  status: string
  mediaCount: number
  media: MediaStatusItem[]
  updatedAt: Date
}

export interface PublishResponse {
  postId: string
  status: string
  publishedAt: Date | null
  mediaCount: number
}
