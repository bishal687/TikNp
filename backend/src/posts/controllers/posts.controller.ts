import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common'
import { PostsService } from '../services/posts.service'
import { PostGiftsService } from '../services/post-gifts.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'
import {
  HashtagCursorDto,
  RecordViewDto,
  CreateReportDto,
} from '../dto/post-engagement.dto'
import {
  UploadMediaDto,
  UpdateDraftDto,
  PublishPostDto,
} from '../dto/create-post.dto'

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService, private readonly postGifts: PostGiftsService) {}

  /* ------------------------------------------------------------------ */
  /* Create Post                                                        */
  /* ------------------------------------------------------------------ */

  @Post()
  @UseGuards(JwtAuthGuard)
  async createDraft(@CurrentUser() user: User, @Body() body: any) {
    const result = await this.postsService.createPostCompat(user.id, body ?? {})
    return { success: true, message: 'Post created', data: result }
  }

  @Post(':postId/media')
  @UseGuards(JwtAuthGuard)
  async initMediaUpload(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: UploadMediaDto,
  ) {
    const result = await this.postsService.initMediaUpload(user.id, postId, dto)
    return {
      success: true,
      message: 'Upload initialized',
      data: result,
    }
  }

  @Post(':postId/media/:mediaId/cover')
  @UseGuards(JwtAuthGuard)
  async initMediaCoverUpload(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Param('mediaId') mediaId: string,
  ) {
    const result = await this.postsService.initMediaCoverUpload(user.id, postId, mediaId)
    return { success: true, message: 'Cover upload initialized', data: result }
  }

  @Patch(':postId/media/:mediaId/cover')
  @UseGuards(JwtAuthGuard)
  async confirmMediaCoverUpload(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Param('mediaId') mediaId: string,
  ) {
    const result = await this.postsService.confirmMediaCoverUpload(user.id, postId, mediaId)
    return { success: true, message: 'Cover upload confirmed', data: result }
  }

  @Get(':postId/media/status')
  @UseGuards(JwtAuthGuard)
  async getMediaStatus(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.getMediaStatus(user.id, postId)
    return {
      success: true,
      message: 'Media status retrieved',
      data: result,
    }
  }

  @Patch(':postId/draft')
  @UseGuards(JwtAuthGuard)
  async updateDraft(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: UpdateDraftDto,
  ) {
    const result = await this.postsService.updateDraft(user.id, postId, dto)
    return { success: true, message: 'Draft updated', data: result }
  }

  @Patch(':postId')
  @UseGuards(JwtAuthGuard)
  async updatePost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() body: any,
  ) {
    const result = await this.postsService.updatePostCompat(user.id, postId, body ?? {})
    return { success: true, message: 'Post updated', data: result }
  }

  @Post(':postId/publish')
  @UseGuards(JwtAuthGuard)
  async publishPost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: PublishPostDto,
  ) {
    const result = await this.postsService.publishPost(user.id, postId, dto)
    return { success: true, message: 'Post published', data: result }
  }

  @Delete(':postId/draft')
  @UseGuards(JwtAuthGuard)
  async deleteDraft(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.deleteDraft(user.id, postId)
    return { success: true, message: 'Draft deleted', data: result }
  }

  @Delete(':postId')
  @UseGuards(JwtAuthGuard)
  async deletePublishedPost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.deletePublishedPost(user.id, postId)
    return { success: true, message: 'Post deleted', data: result }
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async listPosts(
    @CurrentUser() user: User | null,
    @Query() query: { genre?: string; q?: string; limit?: string; offset?: string },
  ) {
    const data = await this.postsService.listPublicPosts(user?.id ?? null, {
      genre: query.genre,
      q: query.q,
      limit: query.limit ? parseInt(query.limit, 10) : 20,
      offset: query.offset ? parseInt(query.offset, 10) : 0,
    })
    return { success: true, message: 'Posts retrieved', data }
  }

  @Get(':postId')
  @UseGuards(OptionalJwtAuthGuard)
  async getPostById(
    @CurrentUser() user: User | null,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.getPostById(user?.id ?? null, postId)
    return {
      success: result.canView,
      message: result.canView ? 'Post retrieved successfully' : result.viewError ?? 'Post not found',
      data: result.canView ? { post: result.post } : null,
    }
  }

  @Post(':postId/like')
  @UseGuards(JwtAuthGuard)
  async likePost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.setLike(user.id, postId, true)
    return {
      success: true,
      message: result.liked ? 'Post liked' : 'Post unliked',
      data: result,
    }
  }

  @Delete(':postId/like')
  @UseGuards(JwtAuthGuard)
  async unlikePost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.setLike(user.id, postId, false)
    return {
      success: true,
      message: result.liked ? 'Post liked' : 'Post unliked',
      data: result,
    }
  }

  @Post(':postId/save')
  @UseGuards(JwtAuthGuard)
  async savePost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.setSave(user.id, postId, true)
    return {
      success: true,
      message: result.saved ? 'Post saved' : 'Post unsaved',
      data: result,
    }
  }

  @Delete(':postId/save')
  @UseGuards(JwtAuthGuard)
  async unsavePost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.setSave(user.id, postId, false)
    return {
      success: true,
      message: result.saved ? 'Post saved' : 'Post unsaved',
      data: result,
    }
  }

  @Post(':postId/share')
  @UseGuards(JwtAuthGuard)
  async toggleShare(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
  ) {
    const result = await this.postsService.toggleShare(user.id, postId)
    return {
      success: true,
      message: 'Post shared',
      data: result,
    }
  }

  @Post(':postId/gifts')
  @UseGuards(JwtAuthGuard)
  async sendGift(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: { giftId?: string; idempotencyKey?: string },
  ) {
    if (!dto?.giftId) throw new BadRequestException('giftId is required')
    const data = await this.postGifts.sendGift(postId, Number(user.id), dto.giftId, dto.idempotencyKey)
    return { success: true, message: 'Gift sent', data }
  }

  @Post(':postId/view')
  @UseGuards(JwtAuthGuard)
  async recordView(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: RecordViewDto,
  ) {
    const result = await this.postsService.recordView(
      user.id,
      postId,
      dto.watchDurationSeconds,
      dto.completionPercentage,
    )
    return {
      success: true,
      message: 'View recorded',
      data: result,
    }
  }

  @Post(':postId/report')
  @UseGuards(JwtAuthGuard)
  async reportPost(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: CreateReportDto,
  ) {
    const result = await this.postsService.reportPost(user.id, postId, dto.reason)
    return {
      success: result.reported,
      message: result.reported ? 'Post reported' : 'Already reported',
      data: { reported: result.reported },
    }
  }
}
