import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from '../users/entities/user.entity'
import { Post } from '../posts/entities/post.entity'
import { LiveSession } from '../live/entities/live-session.entity'
import { WithdrawalRequest } from '../withdrawals/entities/withdrawal-request.entity'
import { AuthModule } from '../auth/auth.module'
import { AdminOverviewService } from './admin-overview.service'
import { AdminOverviewController } from './admin-overview.controller'

@Module({
  imports: [TypeOrmModule.forFeature([User, Post, LiveSession, WithdrawalRequest]), AuthModule],
  providers: [AdminOverviewService],
  controllers: [AdminOverviewController],
})
export class AdminOverviewModule {}
