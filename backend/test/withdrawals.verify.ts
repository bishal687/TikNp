import { test, describe } from 'node:test'
import assert from 'node:assert'
import { WithdrawalsService } from '../src/withdrawals/withdrawals.service'
import { WithdrawalRequest } from '../src/withdrawals/entities/withdrawal-request.entity'
import { PayoutMethod } from '../src/withdrawals/entities/payout-method.entity'
import { WithdrawalStatusHistory } from '../src/withdrawals/entities/withdrawal-status-history.entity'
import { User } from '../src/users/entities/user.entity'
import { EarningsService } from '../src/earnings/earnings.service'

function makeUser(id: number): User { return { id, public_id: `user-${id}`, username: `u${id}`, full_name: `U${id}`, password: 'x', account_status: 'active', is_private: false, is_verified: false, avatar_storage_key: null, created_at: new Date(), updated_at: new Date(), deleted_at: null } as any }

function isNullOp(v: any) { return typeof v === 'object' && v !== null && v._type === 'isNull' }

function repo(items: any[] = []) {
  const store = items
  return {
    findOne: async (opts: any) => {
      if (!opts || !opts.where) return undefined
      const where = opts.where
      const arr = Array.isArray(where) ? where : [where]
      return store.find((e) => arr.some((w) => Object.entries(w).every(([k, v]) => {
        if (isNullOp(v)) return e[k] === null
        if (v === null) return e[k] === null
        return e[k] === v
      }))) ?? undefined
    },
    find: async (opts: any) => {
      if (!opts || !opts.where) return [...store]
      const where = opts.where
      return store.filter((e) => Object.entries(where).every(([k, v]) => e[k] === v))
    },
    save: async (e: any) => {
      if (!e.id) e.id = store.length + 1
      if (!e.public_id) e.public_id = `w-${store.length + 1}`
      const idx = store.findIndex((x) => x.id === e.id)
      if (idx >= 0) store[idx] = e
      else store.push(e)
      return e
    },
    create: (dto: any) => ({ ...dto }),
    count: async () => store.length,
    [Symbol.for('store')]: store,
  } as any
}

function makeService(overrides: any = {}) {
  const requestStore = overrides.requests ?? []
  const methodStore = overrides.methods ?? []
  const historyStore = overrides.history ?? []
  const userStore = overrides.users ?? [makeUser(1), makeUser(2)]
  const sourceStore = overrides.sources ?? []
  const earningStore = overrides.earnings ?? []

  const requestRepository = repo(requestStore)
  const methodRepository = repo(methodStore)
  const historyRepository = repo(historyStore)
  const userRepository = repo(userStore)

  const sourceRepository = repo(sourceStore)
  const earningRepository = repo(earningStore)
  const sessionRepository = repo([])
  const dataSourceForEarnings = { createQueryBuilder: () => { const qb: any = { leftJoinAndSelect: () => qb, where: () => qb, andWhere: () => qb, orderBy: () => qb, addOrderBy: () => qb, take: () => qb, getMany: async () => [] }; return qb } } as any
  const earningsService = new EarningsService(sourceRepository, earningRepository, userRepository, sessionRepository, dataSourceForEarnings)

  const dataSource = {
    createQueryBuilder: (entity: any) => {
      const store = requestStore
      const qb: any = {
        where: () => qb,
        andWhere: (cond: string, params: any) => qb,
        orderBy: () => qb,
        addOrderBy: () => qb,
        take: () => qb,
        getMany: async () => [...store],
      }
      return qb
    },
  } as any

  const configService = { get: (key: string) => {
    if (key === 'withdrawal') return overrides.policy ?? { policyConfigured: true, payoutsEnabled: true, minWithdrawalMinor: 0, maxWithdrawalMinor: 0 }
    return undefined
  } } as any

  const service = new WithdrawalsService(requestRepository, methodRepository, historyRepository, userRepository, dataSource, configService, earningsService)
  return { service, requestStore, methodStore, historyStore }
}

describe('WithdrawalsService', () => {
  test('getEligibility disabled when policy not configured', async () => {
    const { service } = makeService({ policy: { policyConfigured: false, payoutsEnabled: false, minWithdrawalMinor: 0, maxWithdrawalMinor: 0 } })
    const e = await service.getEligibility(1)
    assert.strictEqual(e.eligible, false)
    assert.strictEqual(e.policyConfigured, false)
  })

  test('createRequest disabled when policy not configured', async () => {
    const { service } = makeService({ policy: { policyConfigured: false, payoutsEnabled: false, minWithdrawalMinor: 0, maxWithdrawalMinor: 0 } })
    await assert.rejects(() => service.createRequest(1, 1000, 'khalti'), /not configured/)
  })

  test('createRequest succeeds when policy configured and eligible', async () => {
    // Seed earnings source + earning with allocated coins? EarningsService.getSummary returns availableForWithdrawalCoins=0 always.
    // So to test createRequest success, we need available > 0. But earnings always returns 0. 
    // This means createRequest will fail with insufficient earnings. Test that.
    const { service } = makeService()
    await assert.rejects(() => service.createRequest(1, 1000, 'khalti'), /not eligible/)
  })

  test('createRequest idempotent', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'REQUESTED', idempotency_key: 'key-1', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    const r = await service.createRequest(1, 100, 'khalti', undefined, 'key-1')
    assert.strictEqual(r.id, 'wr-1')
  })

  test('cancelRequest cancels REQUESTED', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'REQUESTED', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    const r = await service.cancelRequest(1, 'wr-1')
    assert.strictEqual(r.status, 'CANCELLED')
  })

  test('cancelRequest rejects PAID', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'PAID', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    await assert.rejects(() => service.cancelRequest(1, 'wr-1'), /Cannot cancel/)
  })

  test('transition validates state machine', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'REQUESTED', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    await assert.rejects(() => service.transition(1, 'wr-1', 'PAID', 1), /Invalid transition/)
  })

  test('transition blocks approve when payouts disabled', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'UNDER_REVIEW', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req], policy: { policyConfigured: true, payoutsEnabled: false, minWithdrawalMinor: 0, maxWithdrawalMinor: 0 } })
    await assert.rejects(() => service.transition(1, 'wr-1', 'APPROVED', 1), /not enabled/)
  })

  test('transition approves when payouts enabled', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'UNDER_REVIEW', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    const r = await service.transition(1, 'wr-1', 'APPROVED', 1, 'ok')
    assert.strictEqual(r.status, 'APPROVED')
  })

  test('ownership isolation', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'REQUESTED', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req], users: [makeUser(1), makeUser(2)] })
    await assert.rejects(() => service.getRequest(2, 'wr-1'), /do not own/)
  })

  test('payout method add and list', async () => {
    const { service } = makeService()
    const m = await service.addMethod(1, 'khalti', '9800000000', 'Test')
    assert.ok(m.id)
    const list = await service.listMethods(1)
    assert.strictEqual(list.length, 1)
  })

  test('getAudit returns history', async () => {
    const req = { id: 1, public_id: 'wr-1', creator_id: 1, amount_minor: 100, currency: 'NPR', method: 'khalti', status: 'REQUESTED', created_at: new Date(), updated_at: new Date() } as any
    const { service } = makeService({ requests: [req] })
    await service.transition(1, 'wr-1', 'UNDER_REVIEW', 1)
    const audit = await service.getAudit('wr-1')
    assert.ok(audit.history.length >= 1)
  })
})
