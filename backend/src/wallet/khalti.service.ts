import { Injectable, BadRequestException, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class KhaltiService {
  constructor(private readonly configService: ConfigService) {}

  private get cfg() {
    return this.configService.get('wallet') as any
  }

  private get timeoutMs(): number {
    const configured = Number(this.cfg?.providerTimeoutMs)
    if (!Number.isFinite(configured) || configured <= 0) return 5000
    return Math.min(Math.max(configured, 100), 30_000)
  }

  async initiate(params: { amountNpr: number; purchaseOrderId: string; orderName: string; customerEmail?: string; customerName?: string; customerPhone?: string }) {
    const cfg = this.cfg
    if (!cfg?.khaltiSecretKey) throw new BadRequestException('Khalti is not configured')
    const amountPaisa = params.amountNpr * 100
    const body = {
      return_url: `${cfg.appBaseUrl}/wallet/payment/khalti/callback`,
      website_url: cfg.appBaseUrl,
      amount: amountPaisa,
      purchase_order_id: params.purchaseOrderId,
      purchase_order_name: params.orderName,
      customer_info: {
        name: params.customerName ?? 'AVYRA User',
        email: params.customerEmail ?? 'user@AVYRA.com',
        phone: params.customerPhone ?? '9800000000',
      },
    }
    try {
      const res = await fetch(cfg.khaltiInitiateUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Key ${cfg.khaltiSecretKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      })
      if (!res.ok) throw new ServiceUnavailableException('Khalti initiation failed')
      const data = await res.json()
      if (typeof data?.pidx !== 'string' || !data.pidx || typeof data?.payment_url !== 'string' || !data.payment_url) {
        throw new ServiceUnavailableException('Khalti initiation failed')
      }
      return { pidx: data.pidx, paymentUrl: data.payment_url }
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error
      throw new ServiceUnavailableException('Khalti initiation failed')
    }
  }

  async lookup(pidx: string) {
    const cfg = this.cfg
    if (!cfg?.khaltiSecretKey) throw new BadRequestException('Khalti is not configured')
    try {
      const res = await fetch(cfg.khaltiLookupUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Key ${cfg.khaltiSecretKey}`,
        },
        body: JSON.stringify({ pidx }),
        signal: AbortSignal.timeout(this.timeoutMs),
      })
      if (!res.ok) throw new ServiceUnavailableException('Khalti lookup failed')
      return await res.json()
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error
      throw new ServiceUnavailableException('Khalti lookup failed')
    }
  }

  verifyLookup(
    data: any,
    expectedAmountNpr: number,
    expectedPurchaseOrderId: string,
  ): { ok: true; transactionId: string; pidx?: string } | { ok: false; reason: string } {
    if (!data || typeof data !== 'object') return { ok: false, reason: 'Invalid Khalti lookup response' }
    if (data.status !== 'Completed') return { ok: false, reason: 'Payment is not complete' }
    if (data.currency !== undefined && String(data.currency).toUpperCase() !== 'NPR') {
      return { ok: false, reason: 'Currency mismatch' }
    }
    if (data.purchase_order_id !== expectedPurchaseOrderId) return { ok: false, reason: 'Order mismatch' }
    if (!/^\d+$/.test(String(data.total_amount)) || Number(data.total_amount) !== expectedAmountNpr * 100) {
      return { ok: false, reason: 'Amount mismatch' }
    }
    if (typeof data.transaction_id !== 'string' || !data.transaction_id) {
      return { ok: false, reason: 'Invalid Khalti lookup response' }
    }
    return { ok: true, transactionId: data.transaction_id, pidx: data.pidx }
  }
}

