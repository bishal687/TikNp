import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common'
import { FollowsService } from '../services/follows.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'
import { FollowUserDto } from '../../common/dto/pagination.dto'

@Controller('users')
export class FollowsController {
  constructor(private readonly followsService: FollowsService) {}

  @Post(':userId/follow')
  @UseGuards(JwtAuthGuard)
  async follow(
    @CurrentUser() user: User,
    @Param('userId') userId: string,
    @Body() dto: FollowUserDto,
  ) {
    const targetId = dto.userId || userId
    return this.followsService.follow(user.id, targetId)
  }

  @Delete(':userId/follow')
  @UseGuards(JwtAuthGuard)
  async unfollow(
    @CurrentUser() user: User,
    @Param('userId') userId: string,
  ) {
    return this.followsService.unfollow(user.id, userId)
  }

  @Get(':userId/follow-status')
  @UseGuards(JwtAuthGuard)
  async followStatus(
    @CurrentUser() user: User,
    @Param('userId') userId: string,
  ) {
    return this.followsService.getFollowStatus(user.id, userId)
  }

  @Get('me/follow-requests')
  @UseGuards(JwtAuthGuard)
  async getPendingFollowRequests(@CurrentUser() user: User) {
    const result = await this.followsService.getPendingFollowRequests(user.id)
    return {
      success: true,
      message: 'Follow requests retrieved successfully',
      data: result,
    }
  }

  @Post('me/follow-requests/:requestId/accept')
  @UseGuards(JwtAuthGuard)
  async acceptFollowRequest(
    @CurrentUser() user: User,
    @Param('requestId') requesterPublicId: string,
  ) {
    const result = await this.followsService.acceptFollowRequest(
      user.id,
      requesterPublicId,
    )
    return {
      success: true,
      message: 'Follow request accepted',
      data: result,
    }
  }

  @Post('me/follow-requests/:requestId/reject')
  @UseGuards(JwtAuthGuard)
  async rejectFollowRequest(
    @CurrentUser() user: User,
    @Param('requestId') requesterPublicId: string,
  ) {
    const result = await this.followsService.rejectFollowRequest(
      user.id,
      requesterPublicId,
    )
    return {
      success: true,
      message: 'Follow request rejected',
      data: result,
    }
  }

  @Delete(':userId/follow-request')
  @UseGuards(JwtAuthGuard)
  async cancelFollowRequest(
    @CurrentUser() user: User,
    @Param('userId') targetPublicId: string,
  ) {
    const result = await this.followsService.cancelFollowRequest(
      user.id,
      targetPublicId,
    )
    return {
      success: true,
      message: 'Follow request cancelled',
      data: result,
    }
  }
}
