import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common'
import { Request } from 'express'
import { ExploreService } from './explore.service'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { User } from '../users/entities/user.entity'

@Controller('explore')
export class ExploreController {
  constructor(private readonly exploreService: ExploreService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async getOverview(@Req() req: Request) {
    const user = req.user as User | null
    const data = await this.exploreService.getOverview(user ? user.id : null)
    return { success: true, message: 'Explore overview', data }
  }

  @Get('trending')
  @UseGuards(OptionalJwtAuthGuard)
  async getTrending(@Req() req: Request, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const user = req.user as User | null
    const data = await this.exploreService.getTrendingPosts(user ? user.id : null, cursor, limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Trending posts', data }
  }

  @Get('hashtags/trending')
  async getTrendingHashtags(@Query('limit') limit?: string) {
    const data = await this.exploreService.getTrendingHashtags(limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Trending hashtags', data }
  }

  @Get('creators')
  @UseGuards(OptionalJwtAuthGuard)
  async getCreators(@Req() req: Request, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const user = req.user as User | null
    const data = await this.exploreService.getPopularCreators(user ? user.id : null, cursor, limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Popular creators', data }
  }
}
