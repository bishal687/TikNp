import { test, describe } from 'node:test'
import assert from 'assert/strict'
import { GiftService } from '../../src/gifts/gift.service'

/** Fake query-builder chain capturing where/order/skip/take and returning preset rows. */
function fakeSendRepo(rows: any[]) {
  const captured: any = {}
  const qb: any = {
    leftJoinAndSelect() { return qb },
    where(clause: string, params: any) { captured.where = clause; captured.params = params; return qb },
    orderBy(c: string, d: string) { captured.order1 = [c, d]; return qb },
    addOrderBy(c: string, d: string) { captured.order2 = [c, d]; return qb },
    skip(n: number) { captured.skip = n; return qb },
    take(n: number) { captured.take = n; return qb },
    async getManyAndCount() { return [rows.slice(captured.skip ?? 0, (captured.skip ?? 0) + (captured.take ?? 20)), rows.length] },
  }
  return { repo: { createQueryBuilder: () => qb } as any, captured }
}

function makeSvc(sendRows: any[]) {
  const { repo, captured } = fakeSendRepo(sendRows)
  const svc = new GiftService({} as any, {} as any, repo)
  return { svc, captured }
}

const sampleSend = (over: any = {}) => ({
  id: 42, public_id: 'gs-uuid-1', session_id: 7, sender_id: 11, creator_id: 22,
  gift_id: 3, coin_amount: 99, created_at: new Date('2026-01-01'),
  gift: { name: 'Lion', image_url: 'https://x/lion.png' },
  creator: { public_id: 'creator-pub', username: 'star' },
  sender: { public_id: 'sender-pub', username: 'fan' },
  ...over,
})

describe('CG-5.1 — gift history', () => {
  test('sent direction filters by sender_id and returns creator counterparty', async () => {
    const { svc, captured } = makeSvc([sampleSend()])
    const res = await svc.history(11, 'sent', 1, 20)
    assert.match(captured.where, /sender_id/)
    assert.equal(captured.params.uid, 11)
    assert.equal(res.items[0].counterparty.username, 'star') // creator for sent
    assert.equal(res.items[0].coinAmount, 99) // snapshot, not catalog price
    assert.equal(res.items[0].id, 'gs-uuid-1') // public UUID, not internal id 42
  })

  test('received direction filters by creator_id and returns sender counterparty', async () => {
    const { svc, captured } = makeSvc([sampleSend()])
    const res = await svc.history(22, 'received', 1, 20)
    assert.match(captured.where, /creator_id/)
    assert.equal(res.items[0].counterparty.username, 'fan')
  })

  test('limit clamped to 50, ordering is created_at DESC + id DESC', async () => {
    const { svc, captured } = makeSvc([sampleSend()])
    await svc.history(1, 'sent', 1, 999)
    assert.equal(captured.take, 50)
    assert.deepEqual(captured.order1, ['s.created_at', 'DESC'])
    assert.deepEqual(captured.order2, ['s.id', 'DESC'])
  })

  test('deleted gift falls back safely; pagination math correct', async () => {
    const { svc } = makeSvc([sampleSend({ gift: null })])
    const res = await svc.history(11, 'sent', 1, 10)
    assert.equal(res.items[0].giftName, 'Unknown gift')
    assert.equal(res.pagination.page, 1)
    assert.equal(res.pagination.limit, 10)
  })

  test('empty history returns empty items with total 0', async () => {
    const { svc } = makeSvc([])
    const res = await svc.history(99, 'sent')
    assert.equal(res.items.length, 0)
    assert.equal(res.pagination.total, 0)
    assert.equal(res.pagination.hasMore, false)
  })

  test('invalid page/limit sanitized (page>=1, limit<=50)', async () => {
    const { svc, captured } = makeSvc([sampleSend()])
    await svc.history(1, 'sent', -5, 0)
    assert.equal(captured.skip, 0) // page clamped to 1 → skip 0
    assert.ok(captured.take <= 50)
  })
})
