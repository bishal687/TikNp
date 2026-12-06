import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { HashtagService } from '../services/hashtag.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'
import {
  HashtagCursorDto,
  HashtagDetailResponse,
  HashtagPostsResponse,
  RelatedHashtagDto,
  HashtagSuggestionsResponse,
  NormalizeHashtagDto,
  NormalizeHashtagResponseDto,
} from '../dto/hashtag.dto'

@Controller('hashtags')
export class HashtagController {
  constructor(private readonly hashtagService: HashtagService) {}

  /**
   * Normalize a hashtag input (validate format).
   * Public endpoint to allow client-side validation before submission.
   */
  @Get('trending')
  async getTrending(@Query('limit') limit?: string) {
    const data = await this.hashtagService.getTrending(limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Trending hashtags retrieved', data }
  }

  @Get('normalize')
  async normalizeHashtag(
    @Query() dto: NormalizeHashtagDto,
  ): Promise<{
    success: boolean
    message: string
    data: NormalizeHashtagResponseDto
  }> {
    const result = this.hashtagService.normalizeHashtag(dto.input)
    return {
      success: result.valid,
      message: result.valid
        ? 'Hashtag is valid'
        : result.error || 'Invalid hashtag',
      data: result,
    }
  }

  /**
   * Get hashtag suggestions for a query prefix.
   */
  @Get('suggestions')
  @UseGuards(OptionalJwtAuthGuard)
  async getHashtagSuggestions(
    @CurrentUser() user: User | null,
    @Query('q') q: string,
  ): Promise<{
    success: boolean
    message: string
    data: HashtagSuggestionsResponse
  }> {
    const result = await this.hashtagService.getHashtagSuggestions(user?.id ?? null, q)
    return {
      success: true,
      message: 'Hashtag suggestions retrieved successfully',
      data: result,
    }
  }

  /**
   * Get hashtag detail with recent posts, popular posts, and related hashtags.
   */
  @Get(':tag')
  @UseGuards(OptionalJwtAuthGuard)
  async getHashtagDetail(
    @CurrentUser() user: User | null,
    @Param('tag') tag: string,
  ): Promise<{
    success: boolean
    message: string
    data: HashtagDetailResponse
  }> {
    const result = await this.hashtagService.getHashtagDetail(user?.id ?? null, tag)
    return {
      success: true,
      message: 'Hashtag detail retrieved successfully',
      data: result,
    }
  }

  /**
   * Get recent posts for a hashtag with cursor pagination.
   */
  @Get(':tag/posts/recent')
  @UseGuards(OptionalJwtAuthGuard)
  async getRecentPosts(
    @CurrentUser() user: User | null,
    @Param('tag') tag: string,
    @Query() dto: HashtagCursorDto,
  ): Promise<{
    success: boolean
    message: string
    data: HashtagPostsResponse
  }> {
    const result = await this.hashtagService.getRecentPosts(user?.id ?? null, tag, dto)
    return {
      success: true,
      message: 'Recent posts retrieved successfully',
      data: result,
    }
  }

  /**
   * Get popular posts for a hashtag with time-decay ranking.
   */
  @Get(':tag/posts/popular')
  @UseGuards(OptionalJwtAuthGuard)
  async getPopularPosts(
    @CurrentUser() user: User | null,
    @Param('tag') tag: string,
    @Query() dto: HashtagCursorDto,
  ): Promise<{
    success: boolean
    message: string
    data: HashtagPostsResponse
  }> {
    const result = await this.hashtagService.getPopularPosts(user?.id ?? null, tag, dto)
    return {
      success: true,
      message: 'Popular posts retrieved successfully',
      data: result,
    }
  }

  /**
   * Get related hashtags based on co-occurrence.
   */
  @Get(':tag/related')
  @UseGuards(OptionalJwtAuthGuard)
  async getRelatedHashtags(
    @CurrentUser() user: User | null,
    @Param('tag') tag: string,
    @Query('limit') limit?: number,
  ): Promise<{
    success: boolean
    message: string
    data: RelatedHashtagDto[]
  }> {
    const normalized = this.hashtagService.normalizeHashtag(tag)
    if (!normalized.valid) {
      throw new BadRequestException(normalized.error)
    }

    const hashtag = await this.hashtagService.findHashtagByName(
      normalized.normalized,
    )
    if (!hashtag) {
      throw new NotFoundException('Hashtag not found')
    }

    const result = await this.hashtagService.getRelatedHashtags(
      hashtag.id,
      limit,
    )
    return {
      success: true,
      message: 'Related hashtags retrieved successfully',
      data: result,
    }
  }
}
