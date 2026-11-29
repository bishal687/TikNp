import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common'
import { WithdrawalsService } from './withdrawals.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../auth/guards/admin.guard'
import { RequireStaffPermission } from '../auth/decorators/staff-permission.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller()
export class WithdrawalsController {
  constructor(private readonly service: WithdrawalsService) {}

  // Creator
  @Get('creator/withdrawals/eligibility')
  @UseGuards(JwtAuthGuard)
  async eligibility(@CurrentUser() user: User) {
    const data = await this.service.getEligibility(user.id)
    return { success: true, message: 'Eligibility', data }
  }

  @Get('creator/withdrawals')
  @UseGuards(JwtAuthGuard)
  async list(@CurrentUser() user: User, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const data = await this.service.listRequests(user.id, cursor, limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Withdrawals', data }
  }

  @Post('creator/withdrawals')
  @UseGuards(JwtAuthGuard)
  async create(@CurrentUser() user: User, @Body() body: { amountMinor: number; method: string; payoutMethodId?: string; idempotencyKey?: string }) {
    const data = await this.service.createRequest(user.id, body.amountMinor, body.method, body.payoutMethodId, body.idempotencyKey)
    return { success: true, message: 'Withdrawal requested', data }
  }

  @Get('creator/withdrawals/:id')
  @UseGuards(JwtAuthGuard)
  async get(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.service.getRequest(user.id, id)
    return { success: true, message: 'Withdrawal', data }
  }

  @Post('creator/withdrawals/:id/cancel')
  @UseGuards(JwtAuthGuard)
  async cancel(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.service.cancelRequest(user.id, id)
    return { success: true, message: 'Cancelled', data }
  }

  @Get('creator/payout-methods')
  @UseGuards(JwtAuthGuard)
  async listMethods(@CurrentUser() user: User) {
    const data = await this.service.listMethods(user.id)
    return { success: true, message: 'Payout methods', data }
  }

  @Post('creator/payout-methods')
  @UseGuards(JwtAuthGuard)
  async addMethod(@CurrentUser() user: User, @Body() body: { method: string; accountIdentifier: string; accountName?: string }) {
    const data = await this.service.addMethod(user.id, body.method, body.accountIdentifier, body.accountName)
    return { success: true, message: 'Method added', data }
  }

  @Post('creator/payout-methods/:id/delete')
  @UseGuards(JwtAuthGuard)
  async deleteMethod(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.service.deleteMethod(user.id, id)
    return { success: true, message: 'Method removed', data }
  }

  // Admin
  @Get('admin/withdrawals')
  @RequireStaffPermission('withdrawals:read')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async adminList(@Query('status') status?: string, @Query('cursor') cursor?: string, @Query('limit') limit?: string) {
    const data = await this.service.listAllForAdmin(status, cursor, limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Withdrawals', data }
  }

  @Post('admin/withdrawals/:id/approve')
  @RequireStaffPermission('withdrawals:approve')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async approve(@CurrentUser() user: User, @Param('id') id: string, @Body() body: { reason?: string }) {
    const data = await this.service.transition(user.id, id, 'APPROVED', user.id, body?.reason)
    return { success: true, message: 'Approved', data }
  }

  @Post('admin/withdrawals/:id/reject')
  @RequireStaffPermission('withdrawals:approve')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async reject(@CurrentUser() user: User, @Param('id') id: string, @Body() body: { reason: string }) {
    const data = await this.service.transition(user.id, id, 'REJECTED', user.id, body.reason)
    return { success: true, message: 'Rejected', data }
  }

  @Get('admin/withdrawals/:id/audit')
  @RequireStaffPermission('withdrawals:audit')
  @UseGuards(JwtAuthGuard, AdminGuard)
  async audit(@Param('id') id: string) {
    const data = await this.service.getAudit(id)
    return { success: true, message: 'Audit', data }
  }
}
