import { test, describe } from 'node:test'
import assert from 'node:assert'
import { WalletService } from '../src/wallet/wallet.service'
import { Wallet } from '../src/wallet/entities/wallet.entity'
import { CoinPackage } from '../src/wallet/entities/coin-package.entity'
import { PaymentOrder } from '../src/wallet/entities/payment-order.entity'
import { WalletLedger } from '../src/wallet/entities/wallet-ledger.entity'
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
      const found = store.find((e) => arr.some((w) => Object.entries(w).every(([k, v]) => {
        if (isNullOp(v)) return e[k] === null
        if (v === null) return e[k] === null
        return e[k] === v
      })))
      return found ? { ...found } : undefined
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
    update: async (criteria: any, values: any) => {
      let affected = 0
      for (const entry of store) {
        if (Object.entries(criteria).every(([key, value]) => entry[key] === value)) {
          Object.assign(entry, values)
          affected++
        }
      }
      return { affected }
    },
    count: async (opts: any) => store.length,
    [Symbol.for('store')]: store,
  } as any
}

function makeService(overrides: any = {}) {
  const userStore = overrides.users ?? [makeUser(1)]
  const walletStore = overrides.wallets ?? []
  const packageStore = overrides.packages ?? [
    { id: 1, public_id: 'pkg-1', name: 'Starter', coins: 100, bonus_coins: 0, price_npr: 100, is_active: true, sort_order: 1, description: '100 coins', created_at: new Date(), updated_at: new Date() },
  ]
  const orderStore = overrides.orders ?? []
  const ledgerStore = overrides.ledger ?? []

  const walletRepository = repo(walletStore)
  const ledgerRepository = repo(ledgerStore)
  const packageRepository = repo(packageStore)
  const orderRepository = repo(orderStore)
  const userRepository = repo(userStore)

  const dataSource = {
    transaction: async (cb: any) => {
      const manager = {
        getRepository: (entity: any) => {
          if (entity && entity.name === 'Wallet') return walletRepository
          if (entity && entity.name === 'WalletLedger') return ledgerRepository
          if (entity && entity.name === 'PaymentOrder') return orderRepository
          if (entity && entity.name === 'CoinPackage') return packageRepository
          if (entity && entity.name === 'User') return userRepository
          return repo([])
        },
      }
      return cb(manager)
    },
    createQueryBuilder: () => {
      const qb: any = {
        where: () => qb,
        andWhere: () => qb,
        orderBy: () => qb,
        addOrderBy: () => qb,
        take: () => qb,
        getMany: async () => [...ledgerStore].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
      }
      return qb
    },
  } as any

  const config = { feePercent: 10, khaltiSecretKey: '', esewaSecretKey: '', esewaFormUrl: 'https://epay.test/form' }
  const configService = { get: (key: string) => key === 'wallet' ? config : key === 'wallet.esewaFormUrl' ? config.esewaFormUrl : undefined } as any

  const service = new WalletService(
    walletRepository, ledgerRepository, packageRepository, orderRepository, userRepository,
    dataSource, configService,
  )
  return { service, walletStore, packageStore, orderStore, ledgerStore, walletRepository, orderRepository, ledgerRepository }
}

describe('WalletService', () => {
  test('getOrCreateWallet creates wallet for user', async () => {
    const { service, walletStore } = makeService()
    const w = await service.getOrCreateWallet(1)
    assert.ok(w.id)
    assert.strictEqual(Number(w.balance), 0)
    assert.strictEqual(walletStore.length, 1)
  })

  test('getWallet returns balance', async () => {
    const { service } = makeService()
    const w = await service.getWallet(1)
    assert.strictEqual(w.balance, 0)
    assert.strictEqual(w.status, 'active')
  })

  test('getPackages returns active packages', async () => {
    const { service } = makeService()
    const pkgs = await service.getPackages()
    assert.strictEqual(pkgs.length, 1)
    assert.strictEqual(pkgs[0].totalCoins, 100)
  })

  test('createPurchaseOrder calculates 10% fee', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    assert.strictEqual(order.amountNpr, 100)
    assert.strictEqual(order.feeNpr, 10)
    assert.strictEqual(order.netNpr, 90)
    assert.strictEqual(order.coinsToGrant, 100)
  })

  test('createPurchaseOrder is idempotent', async () => {
    const { service } = makeService()
    const o1 = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    const o2 = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    assert.strictEqual(o1.orderId, o2.orderId)
  })

  test('createPurchaseOrder rejects inactive package', async () => {
    const { service } = makeService({ packages: [{ id: 1, public_id: 'pkg-1', name: 'X', coins: 10, bonus_coins: 0, price_npr: 10, is_active: false, sort_order: 1, created_at: new Date(), updated_at: new Date() }] })
    await assert.rejects(() => service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'k'), /not found/)
  })

  test('creditWalletForOrder credits coins and creates ledger entry', async () => {
    const { service, walletStore, ledgerStore } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    // transition to SUCCESS via getOrderEntity + transition
    const entity = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(entity, 'INITIATED')
    const initiated = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(initiated, 'SUCCESS')
    const result = await service.creditWalletForOrder(order.orderId, 'txn-1')
    assert.strictEqual(result.credited, true)
    assert.strictEqual(walletStore[0].balance, 100)
    assert.strictEqual(ledgerStore.length, 1)
    assert.strictEqual(ledgerStore[0].coin_amount, 100)
    assert.strictEqual(ledgerStore[0].fee_amount_npr, 10)
    assert.strictEqual(ledgerStore[0].gross_amount_npr, 100)
  })

  test('creditWalletForOrder is idempotent (no double credit)', async () => {
    const { service, walletStore, ledgerStore } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    const entity = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(entity, 'INITIATED')
    const initiated = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(initiated, 'SUCCESS')
    await service.creditWalletForOrder(order.orderId, 'txn-1')
    const result2 = await service.creditWalletForOrder(order.orderId, 'txn-1')
    assert.strictEqual(result2.alreadyCredited, true)
    assert.strictEqual(walletStore[0].balance, 100) // not 200
    assert.strictEqual(ledgerStore.length, 1) // not 2
  })

  test('transitionOrder rejects invalid transition', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    const entity = await service.getOrderEntity(1, order.orderId)
    await assert.rejects(() => service.transitionOrder(entity, 'SUCCESS'), /Invalid state transition/)
  })

  test('eSewa initiation claims one stable provider reference and reuses it', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'esewa', 'key-esewa')
    const first = await service.claimOrderInitiation(1, order.orderId, 'esewa')
    const second = await service.claimOrderInitiation(1, order.orderId, 'esewa')
    assert.strictEqual(first.reused, false)
    assert.strictEqual(first.order.status, 'INITIATED')
    assert.strictEqual(first.order.provider_reference, order.orderId)
    assert.strictEqual(second.reused, true)
    assert.strictEqual(second.order.provider_reference, order.orderId)
    assert.strictEqual(second.order.redirect_url, 'https://epay.test/form')
  })

  test('Khalti initiation rejects concurrent claims and permits a clean abort', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-claim')
    const claimed = await service.claimOrderInitiation(1, order.orderId, 'khalti')
    await assert.rejects(() => service.claimOrderInitiation(1, order.orderId, 'khalti'), /already in progress/)
    await service.abortOrderInitiation(order.orderId, claimed.order.updated_at)
    const entity = await service.getOrderEntity(1, order.orderId)
    assert.strictEqual(entity.status, 'CREATED')
    assert.deepStrictEqual(entity.metadata, {})
  })

  test('stale initiation completion and abort cannot overwrite a newer success', async () => {
    const { service, orderStore } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-stale')
    const claimed = await service.claimOrderInitiation(1, order.orderId, 'khalti')
    orderStore[0].status = 'SUCCESS'
    orderStore[0].updated_at = new Date(Date.now() + 1000)
    await assert.rejects(
      () => service.completeOrderInitiation(order.orderId, claimed.order.updated_at, 'pidx', 'https://pay.test'),
      /Order changed/,
    )
    await service.abortOrderInitiation(order.orderId, claimed.order.updated_at)
    assert.strictEqual(orderStore[0].status, 'SUCCESS')
    assert.strictEqual(orderStore[0].provider_reference, undefined)
  })

  test('transitionOrder compare-and-swap rejects a stale status write', async () => {
    const { service, orderStore } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-cas')
    const stale = await service.getOrderEntity(1, order.orderId)
    orderStore[0].status = 'INITIATED'
    orderStore[0].updated_at = new Date(Date.now() + 1000)
    await assert.rejects(() => service.transitionOrder(stale, 'INITIATED'), /changed during transition/)
    assert.strictEqual(orderStore[0].status, 'INITIATED')
  })

  test('getTransactions returns ledger entries', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    const entity = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(entity, 'INITIATED')
    const initiated = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(initiated, 'SUCCESS')
    await service.creditWalletForOrder(order.orderId, 'txn-1')
    const txs = await service.getTransactions(1)
    assert.strictEqual(txs.items.length, 1)
    assert.strictEqual(txs.items[0].coins, 100)
  })

  test('getReceipt returns receipt details', async () => {
    const { service } = makeService()
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    const entity = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(entity, 'INITIATED')
    const initiated = await service.getOrderEntity(1, order.orderId)
    await service.transitionOrder(initiated, 'SUCCESS')
    await service.creditWalletForOrder(order.orderId, 'txn-1')
    const txs = await service.getTransactions(1)
    const receipt = await service.getReceipt(1, txs.items[0].id)
    assert.strictEqual(receipt.coins, 100)
    assert.strictEqual(receipt.feeNpr, 10)
    assert.strictEqual(receipt.grossNpr, 100)
  })

  test('user isolation: cannot access another user order', async () => {
    const { service } = makeService({ users: [makeUser(1), makeUser(2)] })
    const order = await service.createPurchaseOrder(1, 'pkg-1', 'khalti', 'key-1')
    await assert.rejects(() => service.getOrder(2, order.orderId), /do not own/)
  })
})
