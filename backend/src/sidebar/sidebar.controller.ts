import { Controller, Get, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { SidebarService } from './sidebar.service'

@Controller('sidebar')
export class SidebarController {
  constructor(private readonly sidebarService: SidebarService) {}

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  async getSummary(@CurrentUser() user: User) {
    const data = await this.sidebarService.getSummary(user.id)
    return {
      success: true,
      message: 'Sidebar summary retrieved',
      data,
    }
  }

  @Get('following')
  @UseGuards(JwtAuthGuard)
  async getFollowing(@CurrentUser() user: User) {
    const data = await this.sidebarService.getFollowingAccounts(user.id)
    return {
      success: true,
      message: 'Following accounts retrieved',
      data,
    }
  }
}
