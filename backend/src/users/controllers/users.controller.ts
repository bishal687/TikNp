import {
  Controller,
  Get,
  Patch,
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
