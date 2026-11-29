import { test, describe } from 'node:test'
import assert from 'node:assert'
import { GiftService } from '../src/gifts/gift.service'

function gift(overrides: any = {}) {
  return {
    id: 1,
    public_id: 'gift-1',
    name: 'Rose',
    description: 'a rose',
    coin_price: '12.50',
    image_url: null,
    animation_url: null,
    category: 'Basic',
    is_active: true,
    sort_order: 1,
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  }
}

describe('GiftService', () => {
  test('listGifts queries active gifts in display order and maps catalog fields', async () => {
    let query: any
    const service = new GiftService({
      find: async (options: any) => {
        query = options
        return [gift()]
      },
    } as any)

    const gifts = await service.listGifts()

    assert.deepStrictEqual(query, {
      where: { is_active: true },
      order: { sort_order: 'ASC', coin_price: 'ASC' },
    })
    assert.deepStrictEqual(gifts, [{
      id: 'gift-1',
      name: 'Rose',
      description: 'a rose',
      coinPrice: 12.5,
      imageUrl: null,
      animationUrl: null,
      category: 'Basic',
      rarity: 'common',
      isLimited: false,
      collection: null,
      availableFrom: null,
      availableUntil: null,
      sortOrder: 1,
    }])
  })

  test('listGifts returns an empty catalog when no active gifts exist', async () => {
    const service = new GiftService({ find: async () => [] } as any)
    assert.deepStrictEqual(await service.listGifts(), [])
  })

  test('the current service exposes catalog listing but no gift-sending operation', () => {
    const service = new GiftService({} as any)
    assert.strictEqual(typeof service.listGifts, 'function')
    assert.strictEqual('sendGift' in service, false)
  })
})
