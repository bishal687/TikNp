import {
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common'
import { UserService } from '../services/users.service'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../entities/user.entity'
import { UpdateProfileDto, PrivacySettingsDto, PaginationCursorDto } from '../dto/user-profile.dto'

@Controller('users')
export class UsersController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyProfile(@CurrentUser() user: User) {
    const result = await this.userService.getProfile(user.id, user.username)
    return {
      success: true,
      message: 'Profile retrieved successfully',
      data: result,
    }
  }

  @Get('directory')
  @UseGuards(OptionalJwtAuthGuard)
  async directory(@Query('q') q?: string, @Query('limit') limit?: string) {
    const result = await this.userService.listDirectory(q, limit ? parseInt(limit, 10) : 50)
    return { success: true, message: 'Directory retrieved', data: result }
  }

  @Get('me/followers')
  @UseGuards(JwtAuthGuard)
  async getMyFollowers(@CurrentUser() user: User, @Query() dto: PaginationCursorDto) {
    const result = await this.userService.getFollowers(user.id, user.username, dto.cursor ?? null, dto.limit)
    return { success: true, message: 'Followers retrieved', data: result }
  }

  @Get('me/following')
  @UseGuards(JwtAuthGuard)
  async getMyFollowing(@CurrentUser() user: User, @Query() dto: PaginationCursorDto) {
    const result = await this.userService.getFollowing(user.id, user.username, dto.cursor ?? null, dto.limit)
    return { success: true, message: 'Following retrieved', data: result }
  }

  @Get('me/dashboard')
  @UseGuards(JwtAuthGuard)
  async getDashboard(@CurrentUser() user: User) {
    const result = await this.userService.getDashboard(user.id)
    return { success: true, message: 'Dashboard retrieved', data: result }
  }

  @Patch('me/dashboard')
  @UseGuards(JwtAuthGuard)
  async updateDashboard(
    @CurrentUser() user: User,
    @Body() body: { widgetOrder?: string[]; hiddenWidgets?: string[]; layout?: 'compact' | 'expanded' },
  ) {
    const result = await this.userService.updateDashboardPrefs(user.id, body ?? {})
    return { success: true, message: 'Dashboard preferences updated', data: result }
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  async updateMe(@CurrentUser() user: User, @Body() body: any) {
    const result = await this.userService.updateProfileCompat(user.id, body ?? {})
    return { success: true, message: 'Profile updated successfully', data: { user: result } }
  }

  @Get(':username')
  @UseGuards(OptionalJwtAuthGuard)
  async getProfile(
    @CurrentUser() user: User | null,
    @Param('username') username: string,
  ) {
    const result = await this.userService.getProfile(user?.id ?? null, username)
    return {
      success: true,
      message: 'Profile retrieved successfully',
      data: result,
    }
  }

  @Patch('me/profile')
  @UseGuards(JwtAuthGuard)
  async updateProfile(
    @CurrentUser() user: User,
    @Body() dto: UpdateProfileDto,
  ) {
    const result = await this.userService.updateProfile(user.id, dto)
    return {
      success: true,
      message: 'Profile updated successfully',
      data: result,
    }
  }

  @Post('me/avatar/init')
  @UseGuards(JwtAuthGuard)
  async initAvatarUpload(
    @CurrentUser() user: User,
    @Body() dto: { fileName?: string; mimeType: string; size: number },
  ) {
    const data = await this.userService.initAvatarUpload(user.id, dto)
    return {
      success: true,
      message: 'Avatar upload initialized',
      data,
    }
  }

  @Patch('me/avatar')
  @UseGuards(JwtAuthGuard)
  async confirmAvatar(
    @CurrentUser() user: User,
    @Body() dto: { objectKey: string },
  ) {
    const data = await this.userService.confirmAvatar(user.id, dto?.objectKey)
    return {
      success: true,
      message: 'Avatar updated successfully',
      data,
    }
  }

  @Get('me/privacy')
  @UseGuards(JwtAuthGuard)
  async getPrivacySettings(@CurrentUser() user: User) {
    const result = await this.userService.getPrivacySettings(user.id)
    return {
      success: true,
      message: 'Privacy settings retrieved successfully',
      data: result,
    }
  }

  @Patch('me/privacy')
  @UseGuards(JwtAuthGuard)
  async updatePrivacySettings(
    @CurrentUser() user: User,
    @Body() dto: PrivacySettingsDto,
  ) {
    const result = await this.userService.updatePrivacySettings(user.id, dto)
    return {
      success: true,
      message: 'Privacy settings updated successfully',
      data: result,
    }
  }

  @Get('me/blocks')
  @UseGuards(JwtAuthGuard)
  async getBlockedUsers(@CurrentUser() user: User) {
    const result = await this.userService.getBlockedUsers(user.id)
    return { success: true, message: 'Blocked users retrieved', data: result }
  }

  @Post('me/deactivate')
  @UseGuards(JwtAuthGuard)
  async deactivateAccount(@CurrentUser() user: User) {
    const result = await this.userService.deactivateAccount(user.id)
    return { success: true, message: 'Account deactivated', data: result }
  }

  @Post('me/reactivate')
  @UseGuards(JwtAuthGuard)
  async reactivateAccount(@CurrentUser() user: User) {
    const result = await this.userService.reactivateAccount(user.id)
    return { success: true, message: 'Account reactivated', data: result }
  }

  @Delete('me')
  @UseGuards(JwtAuthGuard)
  async deleteAccount(@CurrentUser() user: User) {
    const result = await this.userService.deleteAccount(user.id)
    return { success: true, message: 'Account deleted', data: result }
  }

  @Get(':username/posts')
  @UseGuards(OptionalJwtAuthGuard)
  async getUserPosts(
    @CurrentUser() user: User | null,
    @Param('username') username: string,
    @Query() dto: PaginationCursorDto,
  ) {
    const result = await this.userService.getUserPosts(
      user?.id ?? null,
      username,
      dto.cursor ?? null,
      dto.limit,
    )
    return {
      success: true,
      message: 'User posts retrieved successfully',
      data: result,
    }
  }

  @Get(':username/followers')
  @UseGuards(OptionalJwtAuthGuard)
  async getFollowers(
    @CurrentUser() user: User | null,
    @Param('username') username: string,
    @Query() dto: PaginationCursorDto,
  ) {
    const result = await this.userService.getFollowers(
      user?.id ?? null,
      username,
      dto.cursor ?? null,
      dto.limit,
    )
    return {
      success: true,
      message: 'Followers retrieved successfully',
      data: result,
    }
  }

  @Get(':username/following')
  @UseGuards(OptionalJwtAuthGuard)
  async getFollowing(
    @CurrentUser() user: User | null,
    @Param('username') username: string,
    @Query() dto: PaginationCursorDto,
  ) {
    const result = await this.userService.getFollowing(
      user?.id ?? null,
      username,
      dto.cursor ?? null,
      dto.limit,
    )
    return {
      success: true,
      message: 'Following retrieved successfully',
      data: result,
    }
  }
}
