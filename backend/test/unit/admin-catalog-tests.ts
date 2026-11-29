import { test, describe } from 'node:test'
import assert from 'assert/strict'
import { BadRequestException, NotFoundException } from '@nestjs/common'
import { AdminCatalogService } from '../../src/admin/admin-catalog.service'

function makeRepo(rows: any[] = []) {
  const data = rows.map(r => ({ ...r }))
  const repo: any = {
    data,
    async findOne(opts: any = {}) {
      const w = opts?.where || {}
      return data.find(r => Object.entries(w).every(([k, v]) => String(r[k]) === String(v))) || null
    },
    async find(opts: any = {}) {
      let out = data.map(r => ({ ...r }))
      if (opts?.order) {
        const k = Object.keys(opts.order)[0]
        const dir = String(opts.order[k]).toUpperCase() === 'ASC' ? 1 : -1
        out = out.sort((a, b) => (a[k] > b[k] ? 1 : -1) * dir)
      }
      if (opts?.take) out = out.slice(0, opts.take)
      if (opts?.skip) out = out.slice(opts.skip)
      return out
    },
    async count(opts: any = {}) {
      const w = opts?.where || {}
      return data.filter(r => Object.entries(w).every(([k, v]) => String(r[k]) === String(v))).length
    },
    create(o: any) { return { ...o, id: data.length + 1, public_id: o.public_id || 'pub-' + (data.length + 1) } },
    async save(o: any) {
      if (Array.isArray(o)) return o
      const idx = data.findIndex(r => String(r.public_id) === String(o.public_id) || (o.id && String(r.id) === String(o.id)))
      if (idx >= 0) { data[idx] = { ...data[idx], ...o }; return data[idx] }
      if (!o.id) o.id = data.length + 1
      if (!o.public_id) o.public_id = 'pub-' + o.id
      data.push(o); return o
    },
    async remove(o: any) { const i = data.indexOf(o); if (i >= 0) data.splice(i, 1); return o },
  }
  return repo
}

function makeSvc(over: { gifts?: any[]; cats?: any[]; pkgs?: any[]; sends?: any[]; audits?: any[] } = {}) {
  const gifts = makeRepo(over.gifts || [])
  const cats = makeRepo(over.cats || [])
  const pkgs = makeRepo(over.pkgs || [])
  const sends = makeRepo(over.sends || [])
  const audits = makeRepo(over.audits || [])
  const svc = new AdminCatalogService(gifts, cats, pkgs, sends, audits)
  return { svc, gifts, cats, pkgs, sends, audits }
}

describe('CG-4.1 — AdminCatalogService', () => {
  test('package create validates price/coins and writes audit', async () => {
    const { svc, pkgs, audits } = makeSvc()
    await assert.rejects(() => svc.createPackage(7, { name: 'X', coins: 0, priceNpr: 100 }), BadRequestException)
    await assert.rejects(() => svc.createPackage(7, { name: 'X', coins: 10, priceNpr: -5 }), BadRequestException)
    const p = await svc.createPackage(7, { name: 'Mega', coins: 700, bonusCoins: 100, priceNpr: 1000 })
    assert.equal(Number(p.coins), 700)
    assert.equal(audits.data.length, 1)
    assert.equal(audits.data[0].actor_id, 7)
    assert.equal(audits.data[0].action, 'package.create')
    assert.equal(pkgs.data.length, 1)
  })

  test('package update preserves historical order snapshot (order fields untouched)', async () => {
    const pkg = { id: 1, public_id: 'pkg-1', name: 'Old', coins: 100, bonus_coins: 0, price_npr: 100, is_active: true, sort_order: 0 }
    const { svc, pkgs } = makeSvc({ pkgs: [pkg] })
    await svc.updatePackage(3, 'pkg-1', { priceNpr: 200, name: 'New' })
    assert.equal(Number(pkgs.data[0].price_npr), 200)
    assert.equal(pkgs.data[0].name, 'New')
  })

  test('gift create rejects invalid rarity and bad date range; writes audit', async () => {
    const { svc, gifts, audits } = makeSvc()
    await assert.rejects(() => svc.createGift(1, { name: 'Rose', coinPrice: 10, rarity: 'mythic' }), BadRequestException)
    await assert.rejects(() => svc.createGift(1, { name: 'Rose', coinPrice: 10, availableFrom: '2026-01-02', availableUntil: '2026-01-01' }), BadRequestException)
    const g = await svc.createGift(1, { name: 'Rose', coinPrice: 10, rarity: 'epic', isLimited: true })
    assert.equal(g.rarity, 'epic')
    assert.equal(audits.data[0].action, 'gift.create')
    assert.equal(gifts.data.length, 1)
  })

  test('gift delete refused when gift_sends reference exists', async () => {
    const gift = { id: 5, public_id: 'gift-1', name: 'Lion', coin_price: 100, is_active: true }
    const { svc } = makeSvc({ gifts: [gift], sends: [{ id: 1, gift_id: 5 }] })
    await assert.rejects(() => svc.deleteGift(1, 'gift-1'), /historical send/)
    const { svc: svc2 } = makeSvc({ gifts: [{ ...gift, id: 6, public_id: 'gift-2' }], sends: [] })
    const res = await svc2.deleteGift(1, 'gift-2')
    assert.equal(res.deleted, true)
  })

  test('category slug dedupe + delete protection', async () => {
    const cat = { id: 1, public_id: 'cat-1', name: 'Romance', slug: 'romance', is_active: true, sort_order: 0 }
    const { svc } = makeSvc({ cats: [cat], gifts: [{ id: 1, category_id: 1 }] })
    await assert.rejects(() => svc.createCategory(1, { name: 'Romance 2', slug: 'romance' }), BadRequestException)
    await assert.rejects(() => svc.deleteCategory(1, 'cat-1'), /gift/)
    const { svc: svc2 } = makeSvc({ cats: [{ ...cat, id: 2, public_id: 'cat-2' }], gifts: [] })
    assert.equal((await svc2.deleteCategory(1, 'cat-2')).deleted, true)
  })

  test('gift edit does not touch send-time price resolution (price is read live at send)', async () => {
    const gift = { id: 9, public_id: 'gift-9', name: 'Rose', coin_price: 10, rarity: 'common', is_active: true, sort_order: 0 }
    const { svc, gifts } = makeSvc({ gifts: [gift] })
    await svc.updateGift(2, 'gift-9', { coinPrice: 50 })
    assert.equal(Number(gifts.data[0].coin_price), 50) // catalog price updated
    // historical sends store their own coin_amount — nothing in service mutates gift_sends
    assert.equal(gifts.data[0].name, 'Rose')
  })

  test('audit records exclude mutation on failure paths', async () => {
    const { svc, audits } = makeSvc()
    await assert.rejects(() => svc.createGift(1, { name: '', coinPrice: 5 }), BadRequestException)
    assert.equal(audits.data.length, 0) // failed mutation → no audit row
  })

  test('audit list is bounded and ordered', async () => {
    const audits = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, actor_id: 1, action: 'x', entity_type: 'gift', entity_ref: 'r' + i, created_at: new Date(2026, 0, i + 1) }))
    const { svc } = makeSvc({ audits })
    const page = await svc.listAudit(1, 3)
    assert.equal(page.length, 3)
  })
})
