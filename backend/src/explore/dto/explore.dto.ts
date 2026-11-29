import {
  IsString,
  IsOptional,
  IsEnum,
} from 'class-validator'
import { PaginationCursorDto } from '../../common/dto/pagination.dto'

export enum ExplorePeriod {
  HOUR = '1h',
  DAY = '24h',
  WEEK = '7d',
  MONTH = '30d',
  ALL = 'all',
}

export class ExploreCursorDto extends PaginationCursorDto {
  @IsOptional()
  @IsString()
  category?: string

  @IsOptional()
  @IsEnum(ExplorePeriod)
  period?: string
}

export class TrendingVideoDto {
  id: string
  caption: string | null
  publishedAt: Date | null
  viewsCount: number
  likesCount: number
  commentsCount: number
  trendingScore: number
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

export class TrendingHashtagDto {
  id: string
  name: string
  usageCount: number
  trendingScore: number
  postCount: number
}

export class PopularCreatorDto {
  id: string
  username: string
  displayName: string | null
  avatarUrl: string | null
  isVerified: boolean
  followerCount: number
  postCount: number
  trendingScore: number
}

export class ExploreOverviewDto {
  featured: TrendingVideoDto[]
  trendingVideos: TrendingVideoDto[]
  popularCreators: PopularCreatorDto[]
  trendingHashtags: TrendingHashtagDto[]
  categories: ExploreCategoryDto[]
}

export class ExploreCategoryDto {
  id: string
  name: string
  description: string | null
  postCount: number
}

export interface ExplorePagination {
  nextCursor: string | null
  hasMore: boolean
}

export interface TrendingVideosResponse {
  items: TrendingVideoDto[]
  pagination: ExplorePagination
}

export interface PopularCreatorsResponse {
  items: PopularCreatorDto[]
  pagination: ExplorePagination
}

export interface TrendingHashtagsResponse {
  items: TrendingHashtagDto[]
  pagination: ExplorePagination
}
