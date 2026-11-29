import { Injectable, BadRequestException, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import * as crypto from 'node:crypto'

const SIGNED_FIELDS = 'total_amount,transaction_uuid,product_code'

export type EsewaVerification = { ok: true; refId: string } | { ok: false; reason: string }

@Injectable()
export class ESewaService {
  constructor(private readonly configService: ConfigService) {}

  private get cfg() {
    return this.configService.get('wallet') as any
  }

  private get timeoutMs(): number {
    const configured = Number(this.cfg?.providerTimeoutMs)
    if (!Number.isFinite(configured) || configured <= 0) return 5000
    return Math.min(Math.max(configured, 100), 30_000)
  }

  getMerchantCode(): string {
    const productCode = this.cfg?.esewaMerchantCode
    if (typeof productCode !== 'string' || !productCode.trim()) {
      throw new BadRequestException('eSewa is not configured')
    }
    return productCode
  }

  generateSignature(totalAmount: number | string, transactionUuid: string, productCode: string): string {
    const cfg = this.cfg
    if (!cfg?.esewaSecretKey) throw new BadRequestException('eSewa is not configured')
    const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`
    const hmac = crypto.createHmac('sha256', cfg.esewaSecretKey)
    hmac.update(message)
    return hmac.digest('base64')
  }

  getPaymentFields(params: { amountNpr: number; transactionUuid: string; successUrl: string; failureUrl: string }) {
    const productCode = this.getMerchantCode()
    const totalAmount = params.amountNpr
    const signature = this.generateSignature(totalAmount, params.transactionUuid, productCode)
    return {
      amount: totalAmount,
      tax_amount: 0,
      total_amount: totalAmount,
      transaction_uuid: params.transactionUuid,
      product_code: productCode,
      product_service_charge: 0,
      product_delivery_charge: 0,
      success_url: params.successUrl,
      failure_url: params.failureUrl,
      signed_field_names: SIGNED_FIELDS,
      signature,
    }
  }

  async verifyStatus(productCode: string, totalAmount: number, transactionUuid: string) {
    if (!this.cfg?.esewaSecretKey || !this.cfg?.esewaStatusUrl) {
      throw new BadRequestException('eSewa is not configured')
    }
    const url = `${this.cfg.esewaStatusUrl}?product_code=${encodeURIComponent(productCode)}&total_amount=${totalAmount}&transaction_uuid=${encodeURIComponent(transactionUuid)}`
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) })
      if (!res.ok) throw new ServiceUnavailableException('eSewa status check failed')
      return await res.json()
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error
      throw new ServiceUnavailableException('eSewa status check failed')
    }
  }

  verifyCallback(data: any, expectedAmount: number, expectedUuid: string, expectedProductCode: string): EsewaVerification {
    if (!data || typeof data !== 'object') return { ok: false, reason: 'Invalid eSewa callback' }
    if (data.signed_field_names !== SIGNED_FIELDS || typeof data.signature !== 'string') {
      return { ok: false, reason: 'Invalid eSewa callback signature' }
    }
    if (!this.matchesCurrency(data)) return { ok: false, reason: 'Currency mismatch' }
    if (data.transaction_uuid !== expectedUuid) return { ok: false, reason: 'Order mismatch' }
    if (data.product_code !== expectedProductCode) return { ok: false, reason: 'Merchant product mismatch' }
    if (!this.matchesAmount(data.total_amount, expectedAmount)) return { ok: false, reason: 'Amount mismatch' }

    let expectedSignature: string
    try {
      expectedSignature = this.generateSignature(data.total_amount, expectedUuid, expectedProductCode)
    } catch {
      return { ok: false, reason: 'eSewa is not configured' }
    }
    const supplied = Buffer.from(data.signature, 'base64')
    const expected = Buffer.from(expectedSignature, 'base64')
    if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) {
      return { ok: false, reason: 'Invalid eSewa callback signature' }
    }

    const refId = this.refId(data)
    if (!refId) return { ok: false, reason: 'Invalid eSewa callback' }
    return { ok: true, refId }
  }

  verifyStatusResponse(data: any, expectedAmount: number, expectedUuid: string, expectedProductCode: string): EsewaVerification {
    if (!data || typeof data !== 'object') return { ok: false, reason: 'Invalid eSewa status response' }
    if (data.status !== 'COMPLETE') return { ok: false, reason: 'Payment is not complete' }
    if (!this.matchesCurrency(data)) return { ok: false, reason: 'Currency mismatch' }
    if (data.transaction_uuid !== expectedUuid) return { ok: false, reason: 'Order mismatch' }
    if (data.product_code !== expectedProductCode) return { ok: false, reason: 'Merchant product mismatch' }
    if (!this.matchesAmount(data.total_amount, expectedAmount)) return { ok: false, reason: 'Amount mismatch' }
    const refId = this.refId(data)
    if (!refId) return { ok: false, reason: 'Invalid eSewa status response' }
    return { ok: true, refId }
  }

  private matchesAmount(value: unknown, expectedAmount: number): boolean {
    if (typeof value !== 'string' && typeof value !== 'number') return false
    if (!/^\d+(\.\d+)?$/.test(String(value))) return false
    return Number(value) === expectedAmount
  }

  private matchesCurrency(data: any): boolean {
    // The legacy v2 status contract has no currency field; amount_npr is NPR.
    return data.currency === undefined || String(data.currency).toUpperCase() === 'NPR'
  }

  private refId(data: any): string | null {
    if (typeof data.ref_id !== 'string' && typeof data.ref_id !== 'number') return null
    const refId = String(data.ref_id).trim()
    return refId || null
  }
}
