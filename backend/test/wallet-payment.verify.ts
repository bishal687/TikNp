import { afterEach, describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import * as crypto from 'node:crypto'
import {
  BadRequestException,
  ForbiddenException,
  INestApplication,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common'
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { PaymentService } from '../src/wallet/payment.service'
import { WalletService } from '../src/wallet/wallet.service'
import { ESewaService } from '../src/wallet/esewa.service'
import { KhaltiService } from '../src/wallet/khalti.service'
import { WalletController } from '../src/wallet/wallet.controller'
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard'
import { PaymentOrder } from '../src/wallet/entities/payment-order.entity'
import { Wallet } from '../src/wallet/entities/wallet.entity'
import { WalletLedger } from '../src/wallet/entities/wallet-ledger.entity'

const ORDER_ID = '11111111-1111-4111-8111-111111111111'
const PRODUCT_CODE = 'EPAYTEST'
const ESEWA_REF = 'esewa-ref-1'
const walletConfig = {
  esewaMerchantCode: PRODUCT_CODE,
  esewaSecretKey: 'unit-test-signing-key',
  esewaStatusUrl: 'https://provider.test/status/',
  esewaFormUrl: 'https://provider.test/esewa/form',
  khaltiSecretKey: 'unit-test-khalti-key',
  khaltiInitiateUrl: 'https://provider.test/khalti/initiate/',
  khaltiLookupUrl: 'https://provider.test/khalti/lookup/',
  providerTimeoutMs: 5000,
  feePercent: 10,
}

function makeOrder(overrides: Partial<PaymentOrder> = {}): PaymentOrder {
  return {
    id: 1,
    public_id: ORDER_ID,
    user_id: 7,
    wallet_id: 10,
    package_id: 20,
    provider: 'esewa',
    status: 'INITIATED',
    amount_npr: 100,
    fee_npr: 10,
    net_npr: 90,
    coins_to_grant: 100,
    idempotency_key: 'checkout-key-that-is-longer-than-the-ledger-column',
    provider_reference: ORDER_ID,
    provider_transaction_id: null,
    redirect_url: null,
    verified_at: null,
    metadata: null,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  }
}

function matches(entity: any, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => entity[key] === value)
}

function makeHarness(orderOverrides: Partial<PaymentOrder> = {}, khaltiOverrides: any = {}) {
  const state = {
    order: makeOrder(orderOverrides),
    wallet: { id: 10, user_id: 7, balance: 0, status: 'active' } as Wallet,
    ledger: [] as WalletLedger[],
  }
  let failNextLedgerSave = false
  let transactionTail = Promise.resolve()

  const orderRepository = {
    findOne: async ({ where }: any) => matches(state.order, where) ? { ...state.order } : null,
  }
  const dataSource = {
    transaction: async (callback: (manager: any) => Promise<any>) => {
      const previous = transactionTail
      let release!: () => void
      transactionTail = new Promise<void>((resolve) => { release = resolve })
      await previous

      const draft = {
        order: { ...state.order },
        wallet: { ...state.wallet },
        ledger: state.ledger.map((entry) => ({ ...entry })),
      }
      const repository = (kind: 'order' | 'wallet' | 'ledger') => ({
        findOne: async ({ where }: any) => {
          if (kind === 'ledger') return draft.ledger.find((entry) => matches(entry, where)) ?? null
          return matches(draft[kind], where) ? draft[kind] : null
        },
        create: (dto: any) => ({ ...dto }),
        save: async (entity: any) => {
          if (kind === 'ledger' && failNextLedgerSave) {
            failNextLedgerSave = false
            throw new Error('database failure with sensitive connection detail')
          }
          if (kind === 'ledger') {
            entity.id ??= draft.ledger.length + 1
            draft.ledger.push(entity)
          }
          return entity
        },
      })
      const manager = {
        getRepository: (entity: any) => {
          if (entity === PaymentOrder) return repository('order')
          if (entity === Wallet) return repository('wallet')
          if (entity === WalletLedger) return repository('ledger')
          throw new Error('Unexpected repository')
        },
      }

      try {
        const result = await callback(manager)
        // Commit all drafts together, mirroring a database transaction.
        state.order = draft.order
        state.wallet = draft.wallet
        state.ledger = draft.ledger
        return result
      } finally {
        release()
      }
    },
  }
  const configService = {
    get: (key: string) => key === 'wallet' ? walletConfig : key === 'wallet.esewaFormUrl' ? walletConfig.esewaFormUrl : undefined,
  } as any
  const walletService = new WalletService(
    {} as any, {} as any, {} as any, orderRepository as any, {} as any,
    dataSource as any, configService,
  )
  const esewaService = new ESewaService(configService)
  const khaltiService = {
    initiate: async () => ({ pidx: 'pidx-1', paymentUrl: 'https://provider.test/khalti/pay' }),
    lookup: async () => ({}),
    verifyLookup: () => ({ ok: true, transactionId: 'khalti-txn-1', pidx: 'pidx-1' }),
    ...khaltiOverrides,
  }
  const paymentService = new PaymentService(walletService, khaltiService as any, esewaService, configService)

  return {
    state,
    paymentService,
    esewaService,
    khaltiService,
    failNextCredit: () => { failNextLedgerSave = true },
  }
}

function callbackData(esewaService: ESewaService): Record<string, unknown> {
  return {
    ...esewaService.getPaymentFields({
      amountNpr: 100,
      transactionUuid: ORDER_ID,
      successUrl: 'https://api.test/callback',
      failureUrl: 'https://app.test/failed',
    }),
    ref_id: ESEWA_REF,
  }
}

function completeStatus(overrides: Record<string, unknown> = {}) {
  return {
    status: 'COMPLETE',
    transaction_uuid: ORDER_ID,
    product_code: PRODUCT_CODE,
    total_amount: '100.00',
    ref_id: ESEWA_REF,
    ...overrides,
  }
}

function mockStatus(data: unknown = completeStatus()): any {
  return mock.method(globalThis as any, 'fetch', async () => ({
    ok: true,
    json: async () => data,
  }))
}

afterEach(() => {
  mock.restoreAll()
})

describe('payment initiation integrity', () => {
  it('eSewa initiation stores one stable reference and reuses the redirect', async () => {
    const harness = makeHarness({ status: 'CREATED', provider_reference: null, redirect_url: null })
    const first = await harness.paymentService.initiateEsewa(7, ORDER_ID)
    const second = await harness.paymentService.initiateEsewa(7, ORDER_ID)
    assert.equal(first.formUrl, walletConfig.esewaFormUrl)
    assert.deepEqual(second, first)
    assert.equal(harness.state.order.provider_reference, ORDER_ID)
    assert.equal(harness.state.order.status, 'INITIATED')
  })

  it('concurrent Khalti initiation permits one provider request', async () => {
    let calls = 0
    const harness = makeHarness(
      { provider: 'khalti', status: 'CREATED', provider_reference: null, redirect_url: null, metadata: null },
      { initiate: async () => { calls++; return { pidx: 'pidx-1', paymentUrl: 'https://provider.test/pay' } } },
    )
    const results = await Promise.allSettled([
      harness.paymentService.initiateKhalti(7, ORDER_ID),
      harness.paymentService.initiateKhalti(7, ORDER_ID),
    ])
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1)
    assert.equal(results.filter((result) => result.status === 'rejected').length, 1)
    assert.equal(calls, 1)
    assert.equal(harness.state.order.status, 'INITIATED')
    assert.equal(harness.state.order.provider_reference, 'pidx-1')
  })

  it('provider failure releases the initiation claim for retry', async () => {
    const harness = makeHarness(
      { provider: 'khalti', status: 'CREATED', provider_reference: null, redirect_url: null, metadata: null },
      { initiate: async () => { throw new Error('provider unavailable') } },
    )
    await assert.rejects(() => harness.paymentService.initiateKhalti(7, ORDER_ID), /provider unavailable/)
    assert.equal(harness.state.order.status, 'CREATED')
    assert.deepEqual(harness.state.order.metadata, {})
  })

  it('a stale provider response cannot overwrite a newer successful order', async () => {
    const harness = makeHarness(
      { provider: 'khalti', status: 'CREATED', provider_reference: null, redirect_url: null, metadata: null },
      { initiate: async () => {
        harness.state.order.status = 'SUCCESS'
        harness.state.order.updated_at = new Date(Date.now() + 1000)
        return { pidx: 'stale-pidx', paymentUrl: 'https://provider.test/pay' }
      } },
    )
    await assert.rejects(() => harness.paymentService.initiateKhalti(7, ORDER_ID), /Order changed/)
    assert.equal(harness.state.order.status, 'SUCCESS')
    assert.equal(harness.state.order.provider_reference, null)
  })
})

describe('eSewa payment finalization', () => {
  it('verifies signed callback and status with merchant product code, then credits once', async () => {
    const fetchMock = mockStatus()
    const harness = makeHarness()
    const result = await harness.paymentService.handleEsewaCallback(ORDER_ID, callbackData(harness.esewaService))

    assert.deepEqual(result, { received: true, status: 'SUCCESS', credited: true, alreadyCredited: false })
    const [input, init] = fetchMock.mock.calls[0].arguments
    const url = new URL(String(input))
    assert.equal(url.searchParams.get('product_code'), PRODUCT_CODE)
    assert.equal(url.searchParams.get('total_amount'), '100')
    assert.equal(url.searchParams.get('transaction_uuid'), ORDER_ID)
    assert.ok(init.signal instanceof AbortSignal)
    assert.equal(harness.state.order.status, 'SUCCESS')
    assert.equal(harness.state.order.provider_transaction_id, ESEWA_REF)
    assert.ok(harness.state.order.verified_at instanceof Date)
    assert.equal(harness.state.wallet.balance, 100)
    assert.equal(harness.state.ledger.length, 1)
    assert.equal(harness.state.ledger[0].idempotency_key, 'purchase:1')
  })

  it('rolls back SUCCESS and balance when ledger persistence fails, then permits a verified retry', async () => {
    mockStatus()
    mock.method(Logger.prototype, 'error', () => undefined)
    const harness = makeHarness()
    harness.failNextCredit()

    await assert.rejects(
      harness.paymentService.handleEsewaCallback(ORDER_ID, callbackData(harness.esewaService)),
      (error: any) => error instanceof InternalServerErrorException
        && error.message === 'Payment could not be completed'
        && !error.message.includes('sensitive'),
    )
    assert.equal(harness.state.order.status, 'INITIATED')
    assert.equal(harness.state.order.verified_at, null)
    assert.equal(harness.state.wallet.balance, 0)
    assert.equal(harness.state.ledger.length, 0)

    const retry = await harness.paymentService.handleEsewaCallback(ORDER_ID, callbackData(harness.esewaService))
    assert.equal(retry.credited, true)
    assert.equal(harness.state.wallet.balance, 100)
    assert.equal(harness.state.ledger.length, 1)
  })

  it('handles a duplicate callback without a second financial effect', async () => {
    mockStatus()
    const harness = makeHarness()
    const data = callbackData(harness.esewaService)

    const first = await harness.paymentService.handleEsewaCallback(ORDER_ID, data)
    const second = await harness.paymentService.handleEsewaCallback(ORDER_ID, data)

    assert.equal(first.credited, true)
    assert.deepEqual(second, { received: true, status: 'SUCCESS', credited: false, alreadyCredited: true })
    assert.equal(harness.state.wallet.balance, 100)
    assert.equal(harness.state.ledger.length, 1)
  })

  it('serializes concurrent duplicate callbacks and creates exactly one credit', async () => {
    mockStatus()
    const harness = makeHarness()
    const data = callbackData(harness.esewaService)

    const results = await Promise.all(Array.from({ length: 6 }, () =>
      harness.paymentService.handleEsewaCallback(ORDER_ID, data),
    ))

    assert.equal(results.filter((result) => result.credited).length, 1)
    assert.equal(results.filter((result) => result.alreadyCredited).length, 5)
    assert.equal(harness.state.wallet.balance, 100)
    assert.equal(harness.state.ledger.length, 1)
    assert.equal(harness.state.order.status, 'SUCCESS')
  })

  const callbackMismatches: Array<[string, (data: any, service: ESewaService) => any]> = [
    ['amount', (data, service) => ({ ...data, total_amount: 101, signature: service.generateSignature(101, ORDER_ID, PRODUCT_CODE) })],
    ['currency', (data) => ({ ...data, currency: 'USD' })],
    ['order identity', (data, service) => ({
      ...data,
      transaction_uuid: '22222222-2222-4222-8222-222222222222',
      signature: service.generateSignature(100, '22222222-2222-4222-8222-222222222222', PRODUCT_CODE),
    })],
    ['merchant product', (data, service) => ({ ...data, product_code: 'OTHER', signature: service.generateSignature(100, ORDER_ID, 'OTHER') })],
    ['signature', (data) => ({ ...data, signature: 'invalid' })],
  ]
  for (const [name, mutate] of callbackMismatches) {
    it(`rejects callback ${name} mismatch before contacting the provider`, async () => {
      const fetchMock = mockStatus()
      const harness = makeHarness()
      const data = mutate(callbackData(harness.esewaService), harness.esewaService)

      await assert.rejects(harness.paymentService.handleEsewaCallback(ORDER_ID, data), BadRequestException)
      assert.equal(fetchMock.mock.callCount(), 0)
      assert.equal(harness.state.order.status, 'INITIATED')
      assert.equal(harness.state.wallet.balance, 0)
    })
  }

  const statusMismatches: Array<[string, Record<string, unknown>]> = [
    ['amount', { total_amount: '101' }],
    ['currency', { currency: 'USD' }],
    ['order identity', { transaction_uuid: 'another-order' }],
    ['merchant product', { product_code: 'OTHER' }],
    ['provider status', { status: 'PENDING' }],
  ]
  for (const [name, overrides] of statusMismatches) {
    it(`rejects provider status ${name} mismatch`, async () => {
      mockStatus(completeStatus(overrides))
      const harness = makeHarness()

      await assert.rejects(
        harness.paymentService.handleEsewaCallback(ORDER_ID, callbackData(harness.esewaService)),
        BadRequestException,
      )
      assert.equal(harness.state.order.status, 'INITIATED')
      assert.equal(harness.state.ledger.length, 0)
    })
  }

  it('rejects a callback/status transaction mismatch', async () => {
    mockStatus(completeStatus({ ref_id: 'different-reference' }))
    const harness = makeHarness()

    await assert.rejects(
      harness.paymentService.handleEsewaCallback(ORDER_ID, callbackData(harness.esewaService)),
      /Provider transaction does not match callback/,
    )
    assert.equal(harness.state.wallet.balance, 0)
  })

  it('keeps authenticated verification server-side and idempotent without callback data', async () => {
    mockStatus()
    const harness = makeHarness()

    const first = await harness.paymentService.verifyEsewa(7, ORDER_ID)
    const second = await harness.paymentService.verifyEsewa(7, ORDER_ID)

    assert.equal(first.credited, true)
    assert.equal(second.alreadyCredited, true)
    assert.equal(harness.state.wallet.balance, 100)
  })
})

describe('Khalti payment finalization', () => {
  it('also rolls back the order transition when wallet credit fails', async () => {
    mock.method(Logger.prototype, 'error', () => undefined)
    const harness = makeHarness({ provider: 'khalti', provider_reference: 'pidx-1' })
    harness.failNextCredit()

    await assert.rejects(harness.paymentService.verifyKhalti(7, ORDER_ID), InternalServerErrorException)
    assert.equal(harness.state.order.status, 'INITIATED')
    assert.equal(harness.state.wallet.balance, 0)
    assert.equal(harness.state.ledger.length, 0)
  })
})

describe('payment provider contracts and bounds', () => {
  it('signs exact eSewa field order with HMAC-SHA256 and accepts a valid callback', () => {
    const service = new ESewaService({ get: () => walletConfig } as any)
    const expected = crypto.createHmac('sha256', walletConfig.esewaSecretKey)
      .update(`total_amount=100,transaction_uuid=${ORDER_ID},product_code=${PRODUCT_CODE}`)
      .digest('base64')
    assert.equal(service.generateSignature(100, ORDER_ID, PRODUCT_CODE), expected)
    assert.deepEqual(service.verifyCallback(callbackData(service), 100, ORDER_ID, PRODUCT_CODE), { ok: true, refId: ESEWA_REF })

    const data = callbackData(service)
    assert.equal(service.verifyCallback({ ...data, signature: undefined }, 100, ORDER_ID, PRODUCT_CODE).ok, false)
    assert.equal(service.verifyCallback({ ...data, signed_field_names: 'transaction_uuid,total_amount,product_code' }, 100, ORDER_ID, PRODUCT_CODE).ok, false)
    assert.equal(service.verifyCallback({ ...data, total_amount: 101 }, 100, ORDER_ID, PRODUCT_CODE).ok, false)

    const decimalData = {
      ...data,
      total_amount: '100.00',
      signature: service.generateSignature('100.00', ORDER_ID, PRODUCT_CODE),
    }
    assert.deepEqual(service.verifyCallback(decimalData, 100, ORDER_ID, PRODUCT_CODE), { ok: true, refId: ESEWA_REF })
    assert.equal(service.verifyCallback({ ...decimalData, signature: data.signature }, 100, ORDER_ID, PRODUCT_CODE).ok, false)
  })

  it('aborts a stalled eSewa status request at the configured bound and sanitizes errors', async () => {
    const service = new ESewaService({ get: () => ({ ...walletConfig, providerTimeoutMs: 100 }) } as any)
    mock.method(globalThis as any, 'fetch', async (_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new Error('sensitive network detail')), { once: true })
    }))

    await assert.rejects(
      service.verifyStatus(PRODUCT_CODE, 100, ORDER_ID),
      (error: any) => error.message === 'eSewa status check failed' && !error.message.includes('sensitive'),
    )
  })

  it('does not expose eSewa provider error bodies or malformed response details', async () => {
    const responses = [
      { ok: false, json: async () => ({ detail: 'sensitive provider response' }) },
      { ok: true, json: async () => { throw new Error('sensitive parser detail') } },
    ]
    mock.method(globalThis as any, 'fetch', async () => responses.shift())
    const service = new ESewaService({ get: () => walletConfig } as any)

    await assert.rejects(service.verifyStatus(PRODUCT_CODE, 100, ORDER_ID), { message: 'eSewa status check failed' })
    await assert.rejects(service.verifyStatus(PRODUCT_CODE, 100, ORDER_ID), { message: 'eSewa status check failed' })
  })

  it('validates eSewa status amount, currency, order, product, and reference', () => {
    const service = new ESewaService({ get: () => walletConfig } as any)
    const data = completeStatus()
    assert.deepEqual(service.verifyStatusResponse(data, 100, ORDER_ID, PRODUCT_CODE), { ok: true, refId: ESEWA_REF })
    for (const overrides of [
      { status: 'PENDING' },
      { total_amount: '101' },
      { currency: 'USD' },
      { transaction_uuid: 'another-order' },
      { product_code: 'OTHER' },
      { ref_id: '' },
    ]) {
      assert.equal(service.verifyStatusResponse({ ...data, ...overrides }, 100, ORDER_ID, PRODUCT_CODE).ok, false)
    }
  })

  it('bounds Khalti calls and sanitizes provider failures', async () => {
    const service = new KhaltiService({ get: () => walletConfig } as any)
    const fetchMock = mock.method(globalThis as any, 'fetch', async () => ({
      ok: false,
      json: async () => ({ detail: 'sensitive provider response' }),
    }))

    await assert.rejects(
      service.initiate({ amountNpr: 100, purchaseOrderId: ORDER_ID, orderName: 'Coins' }),
      { message: 'Khalti initiation failed' },
    )
    await assert.rejects(service.lookup('pidx-1'), { message: 'Khalti lookup failed' })
    assert.ok(fetchMock.mock.calls[0].arguments[1].signal instanceof AbortSignal)
    assert.ok(fetchMock.mock.calls[1].arguments[1].signal instanceof AbortSignal)
  })

  it('validates Khalti order, paisa amount, currency, and transaction identity', () => {
    const service = new KhaltiService({ get: () => walletConfig } as any)
    const data = {
      status: 'Completed',
      purchase_order_id: ORDER_ID,
      total_amount: 10000,
      transaction_id: 'txn-1',
      pidx: 'pidx-1',
    }
    assert.deepEqual(service.verifyLookup(data, 100, ORDER_ID), { ok: true, transactionId: 'txn-1', pidx: 'pidx-1' })
    assert.equal(service.verifyLookup({ ...data, total_amount: 9999 }, 100, ORDER_ID).ok, false)
    assert.equal(service.verifyLookup({ ...data, purchase_order_id: 'other' }, 100, ORDER_ID).ok, false)
    assert.equal(service.verifyLookup({ ...data, currency: 'USD' }, 100, ORDER_ID).ok, false)
    assert.equal(service.verifyLookup({ ...data, transaction_id: null }, 100, ORDER_ID).ok, false)
  })
})

function makePurchaseService(race = false) {
  const packages = [
    { id: 20, public_id: 'package-1', is_active: true, price_npr: 100, coins: 100, bonus_coins: 0 },
    { id: 21, public_id: 'package-2', is_active: true, price_npr: 200, coins: 200, bonus_coins: 0 },
  ]
  const wallets = [
    { id: 10, user_id: 7, balance: 0, status: 'active' },
    { id: 11, user_id: 8, balance: 0, status: 'active' },
  ]
  const orders: any[] = []
  let idempotencyLookups = 0
  let releaseLookups!: () => void
  const lookupsComplete = new Promise<void>((resolve) => { releaseLookups = resolve })

  const packageRepository = {
    findOne: async ({ where }: any) => packages.find((entry) => Object.entries(where).every(([key, value]) => (entry as any)[key] === value)),
  }
  const walletRepository = {
    findOne: async ({ where }: any) => wallets.find((entry) => Object.entries(where).every(([key, value]) => (entry as any)[key] === value)),
  }
  const orderRepository = {
    findOne: async ({ where }: any) => {
      if (race && where.idempotency_key && orders.length === 0) {
        idempotencyLookups += 1
        if (idempotencyLookups === 2) releaseLookups()
        await lookupsComplete
      }
      return orders.find((entry) => Object.entries(where).every(([key, value]) => entry[key] === value)) ?? null
    },
    create: (dto: any) => ({ ...dto }),
    save: async (order: any) => {
      if (orders.some((entry) => entry.idempotency_key === order.idempotency_key)) {
        throw Object.assign(new Error('duplicate idempotency key'), { code: '23505' })
      }
      order.id = orders.length + 1
      order.public_id = `order-${order.id}`
      orders.push(order)
      return order
    },
  }
  const service = new WalletService(
    walletRepository as any, {} as any, packageRepository as any, orderRepository as any,
    { findOne: async () => null } as any, {} as any, { get: () => ({ feePercent: 10 }) } as any,
  )
  return { service, orders }
}

describe('purchase order idempotency', () => {
  it('returns one order when concurrent requests race on the same unique key', async () => {
    const { service, orders } = makePurchaseService(true)
    const [first, second] = await Promise.all([
      service.createPurchaseOrder(7, 'package-1', 'esewa', 'same-checkout'),
      service.createPurchaseOrder(7, 'package-1', 'esewa', 'same-checkout'),
    ])
    assert.equal(first.orderId, second.orderId)
    assert.equal(orders.length, 1)
  })

  it('rejects key reuse for another package or provider', async () => {
    const { service } = makePurchaseService()
    await service.createPurchaseOrder(7, 'package-1', 'esewa', 'same-checkout')
    await assert.rejects(service.createPurchaseOrder(7, 'package-1', 'khalti', 'same-checkout'), BadRequestException)
    await assert.rejects(service.createPurchaseOrder(7, 'package-2', 'esewa', 'same-checkout'), BadRequestException)
  })

  it('does not disclose another user order for a colliding key', async () => {
    const { service } = makePurchaseService()
    await service.createPurchaseOrder(7, 'package-1', 'esewa', 'same-checkout')
    await assert.rejects(service.createPurchaseOrder(8, 'package-1', 'esewa', 'same-checkout'), ForbiddenException)
  })

  it('rejects empty and overlong idempotency keys', async () => {
    const { service } = makePurchaseService()
    await assert.rejects(service.createPurchaseOrder(7, 'package-1', 'esewa', ''), BadRequestException)
    await assert.rejects(service.createPurchaseOrder(7, 'package-1', 'esewa', 'x'.repeat(81)), BadRequestException)
  })
})

describe('eSewa callback registration', () => {
  let app: INestApplication

  afterEach(async () => {
    await app?.close()
  })

  it('registers generated GET and form POST routes without auth at the versioned prefix', async () => {
    // tsx does not emit constructor type metadata; supply what tsc emits for Nest DI.
    Reflect.defineMetadata('design:paramtypes', [WalletService, PaymentService], WalletController)
    const handleEsewaCallback = mock.fn(async () => ({
      received: true,
      status: 'SUCCESS',
      credited: true,
      alreadyCredited: false,
    }))
    const module = await Test.createTestingModule({
      controllers: [WalletController],
      providers: [
        { provide: WalletService, useValue: {} },
        { provide: PaymentService, useValue: { handleEsewaCallback } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile()

    app = module.createNestApplication()
    app.setGlobalPrefix('api/v1')
    await app.init()

    const callbackPath = '/api/v1/wallet/purchases/order-1/esewa/callback'
    const getResponse = await request(app.getHttpServer())
      .get(`${callbackPath}?transaction_uuid=order-1&signature=test`)
      .expect(200)
    assert.equal(getResponse.body.received, true)
    await request(app.getHttpServer())
      .post(callbackPath)
      .send({ transaction_uuid: 'order-1', signature: 'test' })
      .expect(200)

    assert.equal(handleEsewaCallback.mock.callCount(), 2)
    assert.equal(Reflect.getMetadata(PATH_METADATA, WalletController), 'wallet')
    assert.equal(Reflect.getMetadata(PATH_METADATA, WalletController.prototype.esewaCallbackGet), 'purchases/:orderId/esewa/callback')
    assert.equal(Reflect.getMetadata(METHOD_METADATA, WalletController.prototype.esewaCallbackGet), 0)
    assert.equal(Reflect.getMetadata(GUARDS_METADATA, WalletController.prototype.esewaCallbackGet), undefined)
    assert.equal(Reflect.getMetadata(GUARDS_METADATA, WalletController.prototype.esewaCallbackPost), undefined)
  })
})
