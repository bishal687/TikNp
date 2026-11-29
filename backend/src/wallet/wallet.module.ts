import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { Wallet } from './entities/wallet.entity'
import { WalletLedger } from './entities/wallet-ledger.entity'
import { CoinPackage } from './entities/coin-package.entity'
import { PaymentOrder } from './entities/payment-order.entity'
import { User } from '../users/entities/user.entity'
import { WalletService } from './wallet.service'
import { PaymentService } from './payment.service'
import { KhaltiService } from './khalti.service'
import { ESewaService } from './esewa.service'
import { WalletController } from './wallet.controller'
import { ReconciliationService } from './reconciliation.service'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Wallet, WalletLedger, CoinPackage, PaymentOrder, User]),
    AuthModule,
  ],
  providers: [WalletService, PaymentService, KhaltiService, ESewaService, ReconciliationService],
  controllers: [WalletController],
  exports: [WalletService, PaymentService],
})
export class WalletModule {}
