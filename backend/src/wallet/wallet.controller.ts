import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common'
import { WalletService } from './wallet.service'
import { PaymentService } from './payment.service'
import { ReconciliationService } from './reconciliation.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../auth/guards/admin.guard'
import { RequireStaffPermission } from '../auth/decorators/staff-permission.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller('wallet')
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
    private readonly paymentService: PaymentService,
    private readonly reconciliation: ReconciliationService,
  ) {}

  /** Admin-only read-only wallet reconciliation report. Never mutates balances. */
  @Get('admin/reconciliation')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @RequireStaffPermission('finance:read')
  async adminReconciliation() {
    const data = await this.reconciliation.runReconciliation()
    return { success: true, message: 'Reconciliation complete', data }
  }

  /** Admin-only read-only payment-order reconciliation. Never mutates orders or wallets. */
  @Get('admin/payment-reconciliation')
  @UseGuards(JwtAuthGuard, AdminGuard)
  @RequireStaffPermission('finance:read')
  async adminPaymentReconciliation() {
    const data = await this.reconciliation.runPaymentReconciliation()
    return { success: true, message: 'Payment reconciliation complete', data }
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  async getWallet(@CurrentUser() user: User) {
    const data = await this.walletService.getWallet(user.id)
    return { success: true, message: 'Wallet retrieved', data }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMyWallet(@CurrentUser() user: User) {
    const data = await this.walletService.getWallet(user.id)
    return { success: true, message: 'Wallet retrieved', data: { wallet: data } }
  }

  @Get('packages')
  async getPackages() {
    const data = await this.walletService.getPackages()
    return { success: true, message: 'Packages retrieved', data }
  }

  @Post('purchases')
  @UseGuards(JwtAuthGuard)
  async createPurchase(
    @CurrentUser() user: User,
    @Body() body: { packageId: string; provider: string; idempotencyKey: string },
  ) {
    const data = await this.walletService.createPurchaseOrder(user.id, body.packageId, body.provider, body.idempotencyKey)
    return { success: true, message: 'Purchase order created', data }
  }

  @Post('purchases/:orderId/khalti')
  @UseGuards(JwtAuthGuard)
  async initiateKhalti(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
  ) {
    const data = await this.paymentService.initiateKhalti(user.id, orderId)
    return { success: true, message: 'Khalti payment initiated', data }
  }

  @Post('purchases/:orderId/esewa')
  @UseGuards(JwtAuthGuard)
  async initiateEsewa(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
  ) {
    const data = await this.paymentService.initiateEsewa(user.id, orderId)
    return { success: true, message: 'eSewa payment initiated', data }
  }

  @Post('purchases/:orderId/verify')
  @UseGuards(JwtAuthGuard)
  async verifyPayment(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
    @Body() body: { provider: string; data?: any },
  ) {
    if (body.provider === 'khalti') {
      const data = await this.paymentService.verifyKhalti(user.id, orderId)
      return { success: true, message: 'Payment verified', data }
    }
    if (body.provider === 'esewa') {
      const data = await this.paymentService.verifyEsewa(user.id, orderId, body.data)
      return { success: true, message: 'Payment verified', data }
    }
    throw new BadRequestException('Unsupported provider')
  }

  @Post('purchases/:orderId/dev-complete')
  @UseGuards(JwtAuthGuard)
  async devCompletePurchase(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
  ) {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException('Not available')
    }
    const data = await this.paymentService.completeDev(user.id, orderId)
    return { success: true, message: 'Dev payment completed', data }
  }

  @Get('purchases/:orderId/esewa/callback')
  async esewaCallbackGet(
    @Param('orderId') orderId: string,
    @Query() data: Record<string, unknown>,
  ) {
    return this.paymentService.handleEsewaCallback(orderId, data)
  }

  @Post('purchases/:orderId/esewa/callback')
  @HttpCode(200)
  async esewaCallbackPost(
    @Param('orderId') orderId: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.paymentService.handleEsewaCallback(orderId, data)
  }

  @Get('purchases/:orderId')
  @UseGuards(JwtAuthGuard)
  async getPurchaseStatus(
    @CurrentUser() user: User,
    @Param('orderId') orderId: string,
  ) {
    const data = await this.walletService.getOrder(user.id, orderId)
    return { success: true, message: 'Order retrieved', data }
  }

  @Get('transactions')
  @UseGuards(JwtAuthGuard)
  async getTransactions(
    @CurrentUser() user: User,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('type') type?: string,
  ) {
    const data = await this.walletService.getTransactions(user.id, cursor, limit ? parseInt(limit, 10) : 20, type)
    return { success: true, message: 'Transactions retrieved', data }
  }

  @Get('transactions/:transactionId/receipt')
  @UseGuards(JwtAuthGuard)
  async getReceipt(
    @CurrentUser() user: User,
    @Param('transactionId') transactionId: string,
  ) {
    const data = await this.walletService.getReceipt(user.id, transactionId)
    return { success: true, message: 'Receipt retrieved', data }
  }
}
