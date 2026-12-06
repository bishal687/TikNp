import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Gift } from './entities/gift.entity'
import { GiftCategory } from './entities/gift-category.entity'
import { GiftSend } from './entities/gift-send.entity'
import { User } from '../users/entities/user.entity'
import { GiftService } from './gift.service'
import { GiftController } from './gift.controller'
import { EarningsModule } from '../earnings/earnings.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Gift, GiftCategory, GiftSend, User]),
    EarningsModule,
  ],
  providers: [GiftService],
  controllers: [GiftController],
  exports: [GiftService],
})
export class GiftsModule {}
