import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common'
import { IsOptional, IsString, MaxLength } from 'class-validator'
import { StoriesService } from './stories.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

class CreateStoryDto {
  @IsString()
  @MaxLength(2048)
  mediaUrl: string

  @IsOptional()
  @IsString()
  @MaxLength(300)
  caption?: string
}

class ReplyStoryDto {
  @IsString()
  @MaxLength(500)
  text: string
}

@Controller('stories')
export class StoriesController {
  constructor(private readonly storiesService: StoriesService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async list(@CurrentUser() user: User | null) {
    const data = await this.storiesService.listStories(user?.id ?? null)
    return { success: true, message: 'Stories retrieved', data }
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async create(@CurrentUser() user: User, @Body() dto: CreateStoryDto) {
    const data = await this.storiesService.createStory(user.id, dto.mediaUrl, dto.caption)
    return { success: true, message: 'Story created', data }
  }

  @Delete(':storyId')
  @UseGuards(JwtAuthGuard)
  async remove(@CurrentUser() user: User, @Param('storyId') storyId: string) {
    const data = await this.storiesService.deleteStory(user.id, storyId)
    return { success: true, message: 'Story deleted', data }
  }

  @Post(':storyId/view')
  @UseGuards(JwtAuthGuard)
  async view(@CurrentUser() user: User, @Param('storyId') storyId: string) {
    const data = await this.storiesService.viewStory(user.id, storyId)
    return { success: true, message: 'Story viewed', data }
  }

  @Post(':storyId/reply')
  @UseGuards(JwtAuthGuard)
  async reply(@CurrentUser() user: User, @Param('storyId') storyId: string, @Body() dto: ReplyStoryDto) {
    const data = await this.storiesService.replyToStory(user.id, storyId, dto.text)
    return { success: true, message: 'Reply sent', data }
  }
}
