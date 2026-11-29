import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Gift } from './entities/gift.entity'
import { GiftCategory } from './entities/gift-category.entity'
import { GiftSend } from './entities/gift-send.entity'
import { GiftService } from './gift.service'
import { GiftController } from './gift.controller'

@Module({
  imports: [
    TypeOrmModule.forFeature([Gift, GiftCategory, GiftSend]),
  ],
  providers: [GiftService],
  controllers: [GiftController],
  exports: [GiftService],
})
export class GiftsModule {}
