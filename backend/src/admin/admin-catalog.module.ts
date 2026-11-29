import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Gift } from '../gifts/entities/gift.entity'
import { GiftCategory } from '../gifts/entities/gift-category.entity'
import { GiftSend } from '../gifts/entities/gift-send.entity'
import { CoinPackage } from '../wallet/entities/coin-package.entity'
import { AdminAuditLog } from './entities/admin-audit-log.entity'
import { AdminCatalogService } from './admin-catalog.service'
import { AdminCatalogController } from './admin-catalog.controller'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [TypeOrmModule.forFeature([Gift, GiftCategory, GiftSend, CoinPackage, AdminAuditLog]), AuthModule],
  providers: [AdminCatalogService],
  controllers: [AdminCatalogController],
})
export class AdminCatalogModule {}
