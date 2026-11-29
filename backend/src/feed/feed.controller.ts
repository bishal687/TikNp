import { Controller, Get, Post, Body, Query, UseGuards, Req, HttpCode } from '@nestjs/common'
import { Request } from 'express'
import { FeedService } from './feed.service'
import { PostsService } from '../posts/services/posts.service'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller('feed')
export class FeedController {
  constructor(private readonly feedService: FeedService, private readonly postsService: PostsService) {}

  @Get('for-you')
  @UseGuards(OptionalJwtAuthGuard)
  async getForYou(
    @Req() req: Request,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('sid') sid?: string,
  ) {
    const user = req.user as User | null
    const viewerId = user ? user.id : null
    const data = await this.feedService.getForYouFeed(viewerId, cursor, limit ? parseInt(limit, 10) : 10, sid)
    return { success: true, message: 'Feed retrieved', data }
  }

  @Post('events')
  @HttpCode(200)
  @UseGuards(OptionalJwtAuthGuard)
  async recordEvents(@Req() req: Request, @Body() body: { sessionId?: string; events?: any[] }) {
    const user = req.user as User | null
    const data = await this.feedService.recordFeedEvents(user ? user.id : null, body || {})
    return { success: true, message: 'Events recorded', data }
  }

  @Get('following')
  @UseGuards(JwtAuthGuard)
  async getFollowing(
    @CurrentUser() user: User,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.postsService.getFollowingFeed(user.id, cursor ?? null, limit ? parseInt(limit, 10) : 10)
    return { success: true, message: 'Following feed retrieved', data: { items: result.items, nextCursor: result.pagination.nextCursor, hasMore: result.pagination.hasMore } }
  }
}
