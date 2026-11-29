import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { CreatorEarningsSource } from './entities/creator-earnings-source.entity'
import { CreatorEarning } from './entities/creator-earning.entity'
import { CreatorRevenuePolicy } from './entities/creator-revenue-policy.entity'
import { User } from '../users/entities/user.entity'
import { EarningsService } from './earnings.service'
import { CreatorRevenuePolicyService } from './creator-revenue-policy.service'
import { EarningsController } from './earnings.controller'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([CreatorEarningsSource, CreatorEarning, CreatorRevenuePolicy, User]),
    AuthModule,
  ],
  providers: [EarningsService, CreatorRevenuePolicyService],
  controllers: [EarningsController],
  exports: [EarningsService, CreatorRevenuePolicyService],
})
export class EarningsModule {}
