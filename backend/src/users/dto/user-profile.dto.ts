import { IsString, IsOptional, IsUrl, MaxLength, IsEnum, IsBoolean } from 'class-validator'
import { Visibility, AccountStatus } from '../../common/dto/enums.dto'
import { PaginationCursorDto } from '../../common/dto/pagination.dto'

export { PaginationCursorDto }

export class UserProfileDto {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  cover_url: string | null
  website: string | null
  facebook_url: string | null
  youtube_url: string | null
  instagram_url: string | null
  location: string | null
  is_verified: boolean
  is_private: boolean
  account_status: string
  follower_count: number
  following_count: number
  post_count: number
  created_at: Date | null
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  full_name?: string

  @IsOptional()
  @IsString()
  @MaxLength(30)
  username?: string

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  website?: string

  @IsOptional()
  @IsString()
  @IsUrl()
  @MaxLength(2048)
  facebook_url?: string

  @IsOptional()
  @IsString()
  @IsUrl()
  @MaxLength(2048)
  youtube_url?: string

  @IsOptional()
  @IsString()
  @IsUrl()
  @MaxLength(2048)
  instagram_url?: string

  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string
}

export class PrivacySettingsDto {
  @IsOptional()
  @IsBoolean()
  is_private?: boolean

  @IsOptional()
  @IsString()
  @IsEnum(['everyone', 'followers', 'no_one'])
  who_can_message?: string

  @IsOptional()
  @IsString()
  @IsEnum(['everyone', 'followers', 'no_one'])
  who_can_comment?: string

  @IsOptional()
  @IsString()
  @IsEnum(['everyone', 'followers', 'no_one'])
  who_can_mention?: string

  @IsOptional()
  @IsBoolean()
  show_activity_status?: boolean

  @IsOptional()
  @IsBoolean()
  show_following_list?: boolean
}

export class UserBriefDto {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  is_verified: boolean
}

export class FollowerFollowingDto {
  items: UserBriefDto[]
  pagination: {
    nextCursor: string | null
    hasMore: boolean
  }
}

export class FollowRequestDto {
  id: string
  follower_id: string
  follower_username: string
  follower_display_name: string | null
  follower_avatar_url: string | null
  created_at: Date | null
}
