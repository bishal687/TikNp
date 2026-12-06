import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
} from 'class-validator'
import { Type } from 'class-transformer'
import { PaginationCursorDto } from '../../common/dto/pagination.dto'
import { Visibility, PostStatus, AccountStatus } from '../../common/dto/enums.dto'

export enum HashtagPeriod {
  HOUR = '1h',
  DAY = '24h',
  WEEK = '7d',
  MONTH = '30d',
  ALL = 'all',
}

export class HashtagCursorDto extends PaginationCursorDto {
  @IsOptional()
  @IsEnum(HashtagPeriod)
  period?: string
}

export class HashtagDetailDto {
  id: string
  name: string
  displayName: string
  usageCount: number
  postCount: number
  trendingScore: number
  isTrending: boolean
  createdAt: Date | null
}

export class HashtagPostDto {
  id: string
  caption: string | null
  visibility: string
  publishedAt: Date | null
  likesCount: number
  commentsCount: number
  viewsCount: number
  sharesCount: number
  savesCount: number
  isLiked: boolean
  isSaved: boolean
  isFollowing: boolean
  creator: {
    id: string
    username: string
    displayName: string | null
    avatarUrl: string | null
    isVerified: boolean
  }
  media: Array<{
    id: string
    type: string
    url: string | null
    thumbnailUrl: string | null
    width: number | null
    height: number | null
    duration: string | null
    position: number
  }>
  hashtags: string[]
}

export class HashtagPagination {
  nextCursor: string | null
  hasMore: boolean
}

export class HashtagPostsResponse {
  items: HashtagPostDto[]
  pagination: HashtagPagination
}

export class RelatedHashtagDto {
  id: string
  name: string
  displayName: string
  usageCount: number
  postCount: number
  coOccurrenceCount: number
  relevanceScore: number
}

export class HashtagDetailResponse {
  hashtag: HashtagDetailDto
  recentPosts: HashtagPostsResponse
  popularPosts: HashtagPostsResponse
  relatedHashtags: RelatedHashtagDto[]
}

export class HashtagSuggestionDto {
  name: string
  displayName: string
  usageCount: number
}

export class HashtagSuggestionsResponse {
  items: HashtagSuggestionDto[]
}

export class NormalizeHashtagDto {
  @IsString()
  input: string
}

export class NormalizeHashtagResponseDto {
  normalized: string
  valid: boolean
  error: string | null
}
