import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsPositive,
  IsBoolean,
} from 'class-validator'
import { Type } from 'class-transformer'
import { Visibility, PostStatus, FollowStatus } from './enums.dto'

export class PaginationCursorDto {
  @IsOptional()
  @IsString()
  cursor?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number

  @IsOptional()
  @IsString()
  since?: string
}

export class FollowUserDto {
  @IsOptional()
  @IsUUID()
  userId?: string
}

export class FollowStatusResponseDto {
  @IsString()
  @IsOptional()
  status: string | null

  @IsBoolean()
  isFollowing: boolean

  @IsBoolean()
  isPrivate: boolean

  @IsBoolean()
  isBlocked: boolean
}
