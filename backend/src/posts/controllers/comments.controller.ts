import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common'
import { CommentService } from '../services/comment.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'
import {
  CreateCommentDto,
  EditCommentDto,
  PaginationCursorDto,
  CommentsResponse,
} from '../dto/post-engagement.dto'

@Controller('posts/:postId/comments')
export class CommentsController {
  constructor(private readonly commentService: CommentService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async getComments(
    @CurrentUser() user: User | null,
    @Param('postId') postId: string,
    @Query() dto: PaginationCursorDto,
  ): Promise<CommentsResponse> {
    return this.commentService.getComments(user?.id ?? null, postId, dto.cursor ?? null, dto.limit)
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  async createComment(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentService.createComment(user.id, { ...dto, postId })
  }

  @Patch(':commentId')
  @UseGuards(JwtAuthGuard)
  async editComment(
    @CurrentUser() user: User,
    @Param('commentId') commentId: string,
    @Body() dto: EditCommentDto,
  ) {
    return this.commentService.editComment(user.id, commentId, dto)
  }

  @Delete(':commentId')
  @UseGuards(JwtAuthGuard)
  async deleteComment(
    @CurrentUser() user: User,
    @Param('commentId') commentId: string,
  ) {
    return this.commentService.deleteComment(user.id, commentId)
  }

  @Post(':commentId/replies')
  @UseGuards(JwtAuthGuard)
  async createReply(
    @CurrentUser() user: User,
    @Param('postId') postId: string,
    @Param('commentId') commentId: string,
    @Body() dto: CreateCommentDto,
  ) {
    return this.commentService.createComment(user.id, {
      ...dto,
      postId,
      parentId: commentId,
    })
  }
}
