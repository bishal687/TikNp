import { Controller, Get, Query, UseGuards } from '@nestjs/common'
import { SearchService } from './search.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async search(@CurrentUser() user: any, @Query('q') q: string, @Query('type') type?: string, @Query('limit') limit?: string) {
    const data = await this.searchService.search(q ?? '', type, limit ? parseInt(limit, 10) : 20, Number(user?.id || user?.sub))
    return { success: true, message: 'Search results', data }
  }

  @Get('trending')
  @UseGuards(JwtAuthGuard)
  async trending(@Query('limit') limit?: string) {
    const data = await this.searchService.trendingHashtags(limit ? parseInt(limit, 10) : 10)
    return { success: true, message: 'Trending hashtags', data }
  }

  @Get('suggestions')
  @UseGuards(JwtAuthGuard)
  async suggestions(@CurrentUser() user: any, @Query('q') q: string, @Query('limit') limit?: string) {
    const data = await this.searchService.suggestions(q ?? '', limit ? parseInt(limit, 10) : 8, Number(user?.id || user?.sub))
    return { success: true, message: 'Suggestions', data }
  }
}
