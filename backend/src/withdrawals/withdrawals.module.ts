import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { WithdrawalRequest } from './entities/withdrawal-request.entity'
import { PayoutMethod } from './entities/payout-method.entity'
import { WithdrawalStatusHistory } from './entities/withdrawal-status-history.entity'
import { User } from '../users/entities/user.entity'
import { WithdrawalsService } from './withdrawals.service'
import { WithdrawalsController } from './withdrawals.controller'
import { AuthModule } from '../auth/auth.module'
import { EarningsModule } from '../earnings/earnings.module'

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([WithdrawalRequest, PayoutMethod, WithdrawalStatusHistory, User]), AuthModule, EarningsModule],
  providers: [WithdrawalsService],
  controllers: [WithdrawalsController],
  exports: [WithdrawalsService],
})
export class WithdrawalsModule {}
