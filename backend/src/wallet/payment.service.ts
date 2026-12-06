import { Injectable, BadRequestException, InternalServerErrorException, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { WalletService } from './wallet.service'
import { KhaltiService } from './khalti.service'
import { ESewaService } from './esewa.service'
import { PaymentOrder } from './entities/payment-order.entity'

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name)

  constructor(
    private readonly walletService: WalletService,
    private readonly khaltiService: KhaltiService,
    private readonly esewaService: ESewaService,
    private readonly configService: ConfigService,
  ) {}

  async initiateKhalti(userId: number, orderId: string) {
    const { order, reused } = await this.walletService.claimOrderInitiation(userId, orderId, 'khalti')
    if (reused) {
      return { pidx: order.provider_reference, paymentUrl: order.redirect_url, orderId: order.public_id }
    }

    let khalti: { pidx: string; paymentUrl: string }
    try {
      khalti = await this.khaltiService.initiate({
        amountNpr: Number(order.amount_npr),
        purchaseOrderId: order.public_id,
        orderName: `AVYRA Coins - ${order.coins_to_grant}`,
      })
    } catch (error) {
      await this.walletService.abortOrderInitiation(order.public_id, order.updated_at)
      throw error
    }
    await this.walletService.completeOrderInitiation(order.public_id, order.updated_at, khalti.pidx, khalti.paymentUrl)
    return { pidx: khalti.pidx, paymentUrl: khalti.paymentUrl, orderId: order.public_id }
  }

  async initiateEsewa(userId: number, orderId: string) {
    const { order } = await this.walletService.claimOrderInitiation(userId, orderId, 'esewa')
    const cfg = this.configService.get('wallet') as any
    const fields = this.esewaService.getPaymentFields({
      amountNpr: Number(order.amount_npr),
      transactionUuid: order.public_id,
      successUrl: `${cfg.apiUrl}/api/v1/wallet/purchases/${order.public_id}/esewa/callback`,
      failureUrl: `${cfg.appBaseUrl}/wallet/payment/failed`,
    })
    return { formUrl: order.redirect_url, fields, orderId: order.public_id }
  }

  async verifyKhalti(userId: number, orderId: string) {
    const order = await this.walletService.getOrderEntity(userId, orderId)
    if (order.provider !== 'khalti') throw new BadRequestException('Order provider is not khalti')
    if (!order.provider_reference) throw new BadRequestException('No provider reference')

    const lookup = await this.khaltiService.lookup(order.provider_reference)
    const result = this.khaltiService.verifyLookup(lookup, Number(order.amount_npr), order.public_id)
    if (!result.ok) throw new BadRequestException(result.reason)
    if (result.pidx && result.pidx !== order.provider_reference) {
      throw new BadRequestException('Provider reference does not match this order')
    }

    return this.completeOrder(order.public_id, order.provider_reference, result.transactionId)
  }

  async verifyEsewa(userId: number, orderId: string, callbackData?: any) {
    const order = await this.walletService.getOrderEntity(userId, orderId)
    const result = await this.verifyEsewaOrder(order, callbackData)
    return this.completeOrder(order.public_id, order.public_id, result.refId)
  }

  /**
   * Dev-only: no live Khalti/eSewa credentials in local Docker stacks, so this
   * completes an owned order through the real ledger/credit path.
   */
  async completeDev(userId: number, orderId: string) {
    let order = await this.walletService.getOrderEntity(userId, orderId)
    if (order.status === 'CREATED') {
      order = await this.walletService.transitionOrder(order, 'PENDING')
    }
    const ref = order.provider_reference ?? `dev_${order.public_id}`
    const credit = await this.walletService.creditWalletForOrder(order.public_id, ref, `dev_${order.public_id}`)
    const wallet = await this.walletService.getWallet(userId)
    return { status: 'SUCCESS', ...credit, wallet }
  }

  async handleEsewaCallback(orderId: string, data: any) {
    const order = await this.walletService.getOrderEntityByPublicId(orderId)
    const result = await this.verifyEsewaOrder(order, data)
    const payment = await this.completeOrder(order.public_id, order.public_id, result.refId)
    return { received: true, ...payment }
  }

  private async verifyEsewaOrder(order: PaymentOrder, callbackData?: any) {
    if (order.provider !== 'esewa') throw new BadRequestException('Order provider is not esewa')
    const productCode = this.esewaService.getMerchantCode()
    const expectedAmount = Number(order.amount_npr)
    const expectedUuid = order.public_id

    let callbackRefId: string | null = null
    if (callbackData !== undefined) {
      const callback = this.esewaService.verifyCallback(callbackData, expectedAmount, expectedUuid, productCode)
      if (!callback.ok) throw new BadRequestException(callback.reason)
      callbackRefId = callback.refId
    }

    // The legacy v2 status API takes merchant product code, amount, then UUID.
    const data = await this.esewaService.verifyStatus(productCode, expectedAmount, expectedUuid)
    const result = this.esewaService.verifyStatusResponse(data, expectedAmount, expectedUuid, productCode)
    if (!result.ok) throw new BadRequestException(result.reason)
    if (callbackRefId && callbackRefId !== result.refId) {
      throw new BadRequestException('Provider transaction does not match callback')
    }
    return result
  }

  private async completeOrder(orderId: string, providerReference: string, providerTransactionId: string) {
    try {
      const credit = await this.walletService.creditWalletForOrder(orderId, providerReference, providerTransactionId)
      return { status: 'SUCCESS', credited: credit.credited, alreadyCredited: credit.alreadyCredited }
    } catch (error) {
      if (error instanceof BadRequestException) throw error
      this.logger.error(`Payment finalization failed for order ${orderId}`)
      throw new InternalServerErrorException('Payment could not be completed')
    }
  }
}

