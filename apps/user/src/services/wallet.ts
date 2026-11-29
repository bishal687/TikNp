import { api } from './api'

export type WalletProvider = 'khalti' | 'esewa'

export interface WalletBalance {
  balance: number
  currency: string
  status: string
  walletId: string
}

export interface CoinPackage {
  id: string
  name: string
  coins: number
  bonusCoins: number
  totalCoins: number
  priceNpr: number
  description: string | null
}

export type TransactionDirection = 'credit' | 'debit'

export interface WalletTransaction {
  id: string
  type: string
  direction: TransactionDirection
  coins: number
  grossNpr: number | null
  feeNpr: number | null
  netNpr: number | null
  status: string
  providerReference: string | null
  createdAt: string
  description: string
}

export interface WalletTransactionsResponse {
  items: WalletTransaction[]
  pagination: { nextCursor: string | null; hasMore: boolean }
}

export interface PurchaseOrder {
  orderId: string
  status: string
  provider: WalletProvider
  amountNpr: number
  feeNpr: number
  netNpr: number
  coinsToGrant: number
  providerReference: string | null
  redirectUrl: string | null
  createdAt: string
  verifiedAt: string | null
}

export interface KhaltiInitiation {
  pidx: string
  paymentUrl: string
  orderId: string
}

export interface EsewaInitiation {
  formUrl: string
  fields: Record<string, unknown>
  orderId: string
}

export interface VerificationResult {
  status: string
  credited: boolean
  alreadyCredited: boolean
}

export interface WalletReceipt {
  transactionId: string
  type: string
  direction: TransactionDirection
  coins: number
  grossNpr: number | null
  feeNpr: number | null
  netNpr: number | null
  status: string
  provider: string | null
  providerReference: string | null
  createdAt: string
  description: string
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    search.set(key, String(value))
  })
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

const BASE = '/wallet'

export const walletApi = {
  getWallet(): Promise<{ data: WalletBalance }> {
    return api.get(`${BASE}`)
  },

  getPackages(): Promise<{ data: CoinPackage[] }> {
    return api.get(`${BASE}/packages`)
  },

  createPurchase(packageId: string, provider: WalletProvider, idempotencyKey: string): Promise<{ data: PurchaseOrder }> {
    return api.post(`${BASE}/purchases`, { packageId, provider, idempotencyKey })
  },

  initiateKhalti(orderId: string): Promise<{ data: KhaltiInitiation }> {
    return api.post(`${BASE}/purchases/${orderId}/khalti`)
  },

  initiateEsewa(orderId: string): Promise<{ data: EsewaInitiation }> {
    return api.post(`${BASE}/purchases/${orderId}/esewa`)
  },

  verifyPayment(orderId: string, provider: WalletProvider, data?: unknown): Promise<{ data: VerificationResult }> {
    return api.post(`${BASE}/purchases/${orderId}/verify`, { provider, data })
  },

  getOrder(orderId: string): Promise<{ data: PurchaseOrder }> {
    return api.get(`${BASE}/purchases/${orderId}`)
  },

  getTransactions(cursor?: string, limit?: number, type?: string): Promise<WalletTransactionsResponse> {
    return api.get(`${BASE}/transactions${buildQuery({ cursor, limit, type })}`)
  },

  getReceipt(transactionId: string): Promise<{ data: WalletReceipt }> {
    return api.get(`${BASE}/transactions/${transactionId}/receipt`)
  },
}

export function generateIdempotencyKey(packageId: string, provider: WalletProvider): string {
  return `tknp-${packageId}-${provider}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
