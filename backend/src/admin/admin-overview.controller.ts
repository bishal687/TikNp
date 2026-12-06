import { Controller, Get, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../auth/guards/admin.guard'
import { RequireStaffPermission } from '../auth/decorators/staff-permission.decorator'
import { AdminOverviewService } from './admin-overview.service'

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminOverviewController {
  constructor(private readonly overview: AdminOverviewService) {}

  @Get('overview')
  @RequireStaffPermission('overview:read')
  async getOverview() {
    const data = await this.overview.getOverview()
    return { success: true, message: 'Admin overview', data }
  }
}
