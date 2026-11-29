import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { LiveGiftsService } from '../../src/live/services/live-gifts.service'

/** Minimal fake Redis implementing eval() semantics for COMBO_LUA. */
function fakeRedis() {
  const hashes = new Map<string, Map<string, string>>()
  const ttls = new Map<string, number>()
  let now = 1_000_000
  return {
    hashes, ttls,
    setNow(t: number) { now = t },
    async eval(_script: string, _n: number, key: string, windowMs: number, at: number, newComboId: string) {
      let h = hashes.get(key)
      if (!h) { h = new Map(); hashes.set(key, h) }
      const count = Number(h.get('count') ?? 0) + 1
      h.set('count', String(count))
      const expiresAt = Number(at) + Number(windowMs)
      if (count === 1) {
        h.set('comboId', newComboId); h.set('startedAt', String(at)); h.set('lastGiftAt', String(at)); h.set('expiresAt', String(expiresAt))
      } else {
        h.set('lastGiftAt', String(at)); h.set('expiresAt', String(expiresAt)); h.set('count', String(count))
      }
      ttls.set(key, expiresAt)
      return [count, h.get('comboId'), expiresAt]
    },
    async expire(key: string, at: number) { ttls.set(key, at) },
  }
}

function makeSvc(redis: any) {
  const deps: any[] = [null, null, null, null, null, null, { transaction: async (fn: any) => fn({ getRepository: () => ({}) }) }, { ingestSource: async () => ({}) }, { emitGift: () => {} }, { recordScore: async () => ({ scored: false }), emitCommittedBattle: async () => {} }]
  // constructor order: sessionRepo, giftRepo, giftSendRepo, walletRepo, ledgerRepo, userRepo, redis, dataSource, earnings, gateway, battles
  deps[6] = redis
  return new LiveGiftsService(...deps) as any
}

const session: any = { id: 1, public_id: 'sess-pub' }

describe('CG-9.1 — combo integrity', () => {
  test('first gift creates combo count 1, subsequent same-key gifts share comboId', async () => {
    const redis = fakeRedis()
    const svc = makeSvc(redis)
    const r1 = await svc.trackCombo(session, 11, 5, 'gift-send-aaaa1111', new Date(1000))
    const r2 = await svc.trackCombo(session, 11, 5, 'gift-send-bbbb2222', new Date(2000))
    const r3 = await svc.trackCombo(session, 11, 5, 'gift-send-cccc3333', new Date(3000))
    assert.equal(r1.count, 1); assert.equal(r1.isNew, true)
    assert.equal(r2.count, 2); assert.equal(r2.isNew, false)
    assert.equal(r3.count, 3)
    assert.equal(r2.comboId, r1.comboId) // same combo → same ID
    assert.equal(r3.comboId, r1.comboId)
  })

  test('different sender/gift/session produce independent combos', async () => {
    const redis = fakeRedis()
    const svc = makeSvc(redis)
    const a = await svc.trackCombo(session, 11, 5, 'g1-aaaaaaaa', new Date(1000))
    const b = await svc.trackCombo(session, 12, 5, 'g2-bbbbbbbb', new Date(1000)) // diff sender
    const c = await svc.trackCombo(session, 11, 6, 'g3-cccccccc', new Date(1000)) // diff gift
    const d = await svc.trackCombo({ id: 2, public_id: 'sess2' } as any, 11, 5, 'g4-dddddddd', new Date(1000)) // diff session
    const ids = new Set([a.comboId, b.comboId, c.comboId, d.comboId])
    assert.equal(ids.size, 4)
    assert.equal(a.count, 1); assert.equal(b.count, 1); assert.equal(c.count, 1); assert.equal(d.count, 1)
  })

  test('expired combo restarts with new comboId', async () => {
    const svc = makeSvc(null) // memory fallback
    const r1 = await svc.trackCombo(session, 11, 5, 'g1-aaaaaaaa', new Date(0))
    const r2 = await svc.trackCombo(session, 11, 5, 'g2-bbbbbbbb', new Date(0))
    assert.equal(r2.comboId, r1.comboId)
    const r3 = await svc.trackCombo(session, 11, 5, 'g3-cccccccc', new Date(6000)) // past 5s window
    assert.notEqual(r3.comboId, r1.comboId)
    assert.equal(r3.count, 1); assert.equal(r3.isNew, true)
  })

  test('memory fallback: concurrent increments are serialized (single-threaded)', async () => {
    const svc = makeSvc(null)
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) =>
      svc.trackCombo(session, 11, 5, `g${i}-xxxxxxxx`, new Date(1000 + i))))
    const counts = results.map(r => r.count).sort((a, b) => a - b)
    assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    assert.ok(new Set(results.map(r => r.comboId)).size === 1)
  })

  test('redis eval failure falls back to memory without throwing', async () => {
    const badRedis = { eval: async () => { throw new Error('redis down') } }
    const svc = makeSvc(badRedis)
    const r = await svc.trackCombo(session, 11, 5, 'g1-aaaaaaaa', new Date(1000))
    assert.equal(r.count, 1)
    assert.ok(r.comboId)
  })

  test('combo tracking never touches financial repos', async () => {
    const svc = makeSvc(fakeRedis())
    // trackCombo signature takes only session/sender/gift — no wallet/ledger/giftSend args possible
    const r = await svc.trackCombo(session, 11, 5, 'g1-aaaaaaaa', new Date())
    assert.ok(r.comboId && r.count >= 1)
  })
})
