import {
  Controller,
  Get,
  UseGuards,
} from '@nestjs/common'
import { PostsService } from '../services/posts.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'

@Controller('users')
export class DraftsController {
  constructor(private readonly postsService: PostsService) {}

  @Get('me/drafts')
  @UseGuards(JwtAuthGuard)
  async getMyDrafts(@CurrentUser() user: User) {
    const drafts = await this.postsService.getDrafts(user.id)
    return { success: true, message: 'Drafts retrieved', data: drafts }
  }
}
