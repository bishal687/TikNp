import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Res,
} from '@nestjs/common'
import { Response } from 'express'
import { EarningsService } from './earnings.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller('creator/earnings')
export class EarningsController {
  constructor(private readonly earningsService: EarningsService) {}

  @Get('summary')
  @UseGuards(JwtAuthGuard)
  async getSummary(@CurrentUser() user: User) {
    const data = await this.earningsService.getSummary(user.id)
    return { success: true, message: 'Earnings summary', data }
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  async getTransactions(
    @CurrentUser() user: User,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    const data = await this.earningsService.getTransactions(user.id, cursor, limit ? parseInt(limit, 10) : 20, status)
    return { success: true, message: 'Earnings transactions', data }
  }

  @Get('transactions/:id')
  @UseGuards(JwtAuthGuard)
  async getTransaction(@CurrentUser() user: User, @Param('id') id: string) {
    const data = await this.earningsService.getTransaction(user.id, id)
    return { success: true, message: 'Earning record', data }
  }

  @Get('pending')
  @UseGuards(JwtAuthGuard)
  async getPending(@CurrentUser() user: User) {
    const data = await this.earningsService.getPending(user.id)
    return { success: true, message: 'Pending earnings', data }
  }

  @Get('export')
  @UseGuards(JwtAuthGuard)
  async export(@CurrentUser() user: User, @Res() res: Response) {
    const csv = await this.earningsService.exportCsv(user.id)
    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', 'attachment; filename="earnings.csv"')
    res.send(csv)
  }
}
