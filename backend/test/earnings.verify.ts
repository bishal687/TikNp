import { test, describe } from 'node:test'
import assert from 'node:assert'
import { EarningsService } from '../src/earnings/earnings.service'
import { CreatorEarningsSource } from '../src/earnings/entities/creator-earnings-source.entity'
import { CreatorEarning } from '../src/earnings/entities/creator-earning.entity'
import { User } from '../src/users/entities/user.entity'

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
      if (!e.public_id) e.public_id = `e-${store.length + 1}`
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
  const sourceStore = overrides.sources ?? []
  const earningStore = overrides.earnings ?? []
  const userStore = overrides.users ?? [makeUser(1)]

  const sourceRepository = repo(sourceStore)
  const earningRepository = repo(earningStore)
  const userRepository = repo(userStore)

  const dataSource = {
    createQueryBuilder: (entity: any) => {
      const store = entity && entity.name === 'CreatorEarning' ? earningStore : sourceStore
      const qb: any = {
        leftJoinAndSelect: () => qb,
        where: (cond: string, params: any) => { qb._creatorId = params?.creatorId; qb._status = null; return qb },
        andWhere: (cond: string, params: any) => { if (params?.status) qb._status = params.status; return qb },
        orderBy: () => qb,
        addOrderBy: () => qb,
        take: () => qb,
        getMany: async () => {
          let out = [...store].filter((e) => !qb._creatorId || e.creator_id === qb._creatorId)
          if (qb._status) out = out.filter((e) => e.status === qb._status)
          // attach source
          out = out.map((e) => ({ ...e, source: sourceStore.find((s) => s.id === e.source_id) }))
          return out.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        },
      }
      return qb
    },
  } as any

  const service = new EarningsService(sourceRepository, earningRepository, userRepository, dataSource)
  return { service, sourceStore, earningStore }
}

describe('EarningsService', () => {
  test('ingestSource creates source and pending earning', async () => {
    const { service, sourceStore, earningStore } = makeService()
    const res = await service.ingestSource({
      creatorId: 1,
      sourceType: 'live_gift',
      sourceReference: 'gift-txn-1',
      giftCoins: 50,
      sourceTimestamp: new Date(),
    })
    assert.strictEqual(res.alreadyExisted, false)
    assert.ok(res.sourceId)
    assert.ok(res.earningId)
    assert.strictEqual(sourceStore.length, 1)
    assert.strictEqual(earningStore.length, 1)
    assert.strictEqual(earningStore[0].status, 'pending_policy')
    assert.strictEqual(Number(earningStore[0].allocated_coins), 0)
  })

  test('ingestSource is idempotent', async () => {
    const { service, sourceStore, earningStore } = makeService()
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'gift-txn-1', giftCoins: 50, sourceTimestamp: new Date() })
    const res2 = await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'gift-txn-1', giftCoins: 50, sourceTimestamp: new Date() })
    assert.strictEqual(res2.alreadyExisted, true)
    assert.strictEqual(sourceStore.length, 1)
    assert.strictEqual(earningStore.length, 1)
  })

  test('getSummary reports gift coins but zero allocated earnings', async () => {
    const { service } = makeService()
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g1', giftCoins: 100, sourceTimestamp: new Date() })
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g2', giftCoins: 50, sourceTimestamp: new Date() })
    const summary = await service.getSummary(1)
    assert.strictEqual(summary.totalGiftCoinsReceived, 150)
    assert.strictEqual(summary.totalGiftsReceived, 2)
    assert.strictEqual(summary.allocatedEarningsCoins, 0)
    assert.strictEqual(summary.availableForWithdrawalCoins, 0)
    assert.strictEqual(summary.revenuePolicyStatus, 'pending_approval')
  })

  test('getSummary user isolation', async () => {
    const { service } = makeService()
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g1', giftCoins: 100, sourceTimestamp: new Date() })
    const summary2 = await service.getSummary(2)
    assert.strictEqual(summary2.totalGiftCoinsReceived, 0)
  })

  test('getTransactions returns earnings with gift coins', async () => {
    const { service } = makeService()
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g1', giftCoins: 100, sourceTimestamp: new Date() })
    const txs = await service.getTransactions(1)
    assert.strictEqual(txs.items.length, 1)
    assert.strictEqual(txs.items[0].giftCoins, 100)
    assert.strictEqual(txs.items[0].status, 'pending_policy')
  })

  test('getTransaction enforces ownership', async () => {
    const { service } = makeService({ users: [makeUser(1), makeUser(2)] })
    const res = await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g1', giftCoins: 100, sourceTimestamp: new Date() })
    await assert.rejects(() => service.getTransaction(2, res.earningId!), /do not own/)
  })

  test('reconcile detects missing earnings', async () => {
    const { service, sourceStore, earningStore } = makeService()
    // create source without earning (simulate missing)
    sourceStore.push({ id: 1, public_id: 'src-1', creator_id: 1, source_type: 'live_gift', source_reference: 'g-orphan', gift_coins: 10, source_timestamp: new Date(), processed: false, created_at: new Date() })
    const rec = await service.reconcile(1)
    assert.strictEqual(rec.missingEarnings.length, 1)
    assert.strictEqual(rec.status, 'discrepancy')
  })

  test('reconcile ok when consistent', async () => {
    const { service } = makeService()
    await service.ingestSource({ creatorId: 1, sourceType: 'live_gift', sourceReference: 'g1', giftCoins: 100, sourceTimestamp: new Date() })
    const rec = await service.reconcile(1)
    assert.strictEqual(rec.status, 'ok')
  })
})
