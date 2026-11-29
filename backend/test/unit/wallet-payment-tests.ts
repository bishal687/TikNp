import { test, describe } from 'node:test'
import assert from 'assert/strict'
import { BadRequestException } from '@nestjs/common'
import { WalletService } from '../../src/wallet/wallet.service'

function makeRepo(rows: any[] = []) {
  const data = rows.map(r => ({ ...r }))
  const repo: any = {
    data,
    async findOne(opts: any = {}) {
      const w = opts?.where || {}
      return data.find(r => Object.entries(w).every(([k, v]) => String(r[k]) === String(v))) || null
    },
    async find() { return data.map(r => ({ ...r })) },
    create(o: any) { return { ...o } },
    async save(o: any) {
      if (Array.isArray(o)) return o
      const idx = data.findIndex(r => r.id === o.id)
      if (idx >= 0) { data[idx] = { ...data[idx], ...o }; return data[idx] }
      data.push(o); return o
    },
    async update(where: any, patch: any) {
      let n = 0
      for (const r of data) {
        if (Object.entries(where).every(([k, v]) => String(r[k]) === String(v))) { Object.assign(r, patch); n++ }
      }
      return { affected: n }
    },
    async count() { return data.length },
  }
  return repo
}

function makeWalletService(orderRows: any[] = [], ledgerRows: any[] = [], walletRows: any[] = []) {
  const orderRepo = makeRepo(orderRows)
  const ledgerRepo = makeRepo(ledgerRows)
  const walletRepo = makeRepo(walletRows)
  const txManager = { getRepository: (e: any) => {
    const n = e?.name || ''
    if (n === 'PaymentOrder' || e === 'PaymentOrder') return orderRepo
    if (n === 'WalletLedger' || e === 'WalletLedger') return ledgerRepo
    if (n === 'Wallet' || e === 'Wallet') return walletRepo
    return orderRepo
  } }
  const dataSource: any = { transaction: async (fn: any) => fn(txManager), query: async () => [] }
  const config: any = { get: () => undefined }
  const svc = new WalletService(walletRepo, ledgerRepo, makeRepo(), orderRepo, makeRepo(), dataSource, config)
  return { svc, orderRepo, ledgerRepo, walletRepo }
}

describe('CG-2.1 — late callback & expiry safety', () => {
  test('cancelled order cannot be credited (late provider success rejected)', async () => {
    const order = {
      id: 1, public_id: 'ord-cancelled', status: 'CANCELLED',
      provider_reference: 'pidx-1', provider_transaction_id: null,
      wallet_id: 1, coins_to_grant: 100, amount_npr: 100, fee_npr: 10, net_npr: 90,
      verified_at: null, updated_at: new Date(),
    }
    const { svc, ledgerRepo, walletRepo } = makeWalletService([order], [], [{ id: 1, balance: 0 }])
    await assert.rejects(
      () => svc.creditWalletForOrder('ord-cancelled', 'pidx-1', 'tx-1'),
      (e: any) => e instanceof BadRequestException && /cannot credit/.test(e.message),
    )
    assert.equal(ledgerRepo.data.length, 0)
    assert.equal(Number(walletRepo.data[0].balance), 0)
  })

  test('failed order cannot be credited', async () => {
    const order = { id: 2, public_id: 'ord-failed', status: 'FAILED', provider_reference: 'r', wallet_id: 1, coins_to_grant: 50, amount_npr: 50, fee_npr: 5, net_npr: 45, verified_at: null, updated_at: new Date() }
    const { svc } = makeWalletService([order])
    await assert.rejects(() => svc.creditWalletForOrder('ord-failed', 'r', 't'), BadRequestException)
  })

  test('SUCCESS order with existing purchase ledger does not double-credit', async () => {
    const order = { id: 3, public_id: 'ord-ok', status: 'SUCCESS', provider_reference: 'pidx-9', provider_transaction_id: 'tx-9', wallet_id: 1, coins_to_grant: 100, amount_npr: 100, fee_npr: 10, net_npr: 90, verified_at: new Date(), updated_at: new Date() }
    const ledger = [{ id: 9, wallet_id: 1, payment_order_id: 3, transaction_type: 'purchase', direction: 'credit', coin_amount: 100, status: 'completed', idempotency_key: 'purchase:3' }]
    const wallet = [{ id: 1, balance: 100 }]
    const { svc, walletRepo } = makeWalletService([order], ledger, wallet)
    const res = await svc.creditWalletForOrder('ord-ok', 'pidx-9', 'tx-9')
    assert.equal(res.alreadyCredited, true)
    assert.equal(res.credited, false)
    assert.equal(Number(walletRepo.data[0].balance), 100) // unchanged
  })

  test('provider reference mismatch is rejected before credit', async () => {
    const order = { id: 4, public_id: 'ord-mismatch', status: 'INITIATED', provider_reference: 'pidx-real', provider_transaction_id: null, wallet_id: 1, coins_to_grant: 100, amount_npr: 100, fee_npr: 10, net_npr: 90, verified_at: null, updated_at: new Date() }
    const { svc } = makeWalletService([order])
    await assert.rejects(() => svc.creditWalletForOrder('ord-mismatch', 'pidx-WRONG', 'tx'), BadRequestException)
  })

  test('sweepExpiredOrders only targets stale unpaid states', async () => {
    const { svc, orderRepo } = makeWalletService()
    // Mock the query builder chain
    let capturedSet: any = null, capturedWhere: any = null
    orderRepo.createQueryBuilder = () => ({
      update: () => ({
        set: (s: any) => { capturedSet = s; return qb },
        where: (w: any, p: any) => { capturedWhere = p; return qb },
        andWhere: () => qb,
        execute: async () => ({ affected: 2 }),
      }),
    })
    const qb: any = {}
    // rebuild chain properly
    orderRepo.createQueryBuilder = () => {
      const chain: any = {}
      chain.update = () => chain
      chain.set = (s: any) => { capturedSet = s; return chain }
      chain.where = (_w: string, p: any) => { capturedWhere = p; return chain }
      chain.andWhere = () => chain
      chain.execute = async () => ({ affected: 2 })
      return chain
    }
    const n = await svc.sweepExpiredOrders(24)
    assert.equal(n, 2)
    assert.equal(capturedSet.status, 'CANCELLED')
    assert.deepEqual(capturedWhere.stale.sort(), ['CREATED', 'INITIATED', 'PENDING'])
  })
})
