import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { PostGiftsService } from '../../src/posts/services/post-gifts.service'
import { Post } from '../../src/posts/entities/post.entity'
import { User } from '../../src/users/entities/user.entity'
import { Follow } from '../../src/follows/entities/follow.entity'
import { Block } from '../../src/users/entities/block.entity'
import { UserPrivacySettings } from '../../src/users/entities/user-privacy-settings.entity'
import { Gift } from '../../src/gifts/entities/gift.entity'
import { GiftSend } from '../../src/gifts/entities/gift-send.entity'
import { Wallet } from '../../src/wallet/entities/wallet.entity'
import { WalletLedger } from '../../src/wallet/entities/wallet-ledger.entity'

type HarnessOptions = {
  post?: Partial<Post>
  author?: Partial<User>
  sender?: Partial<User>
  gift?: Partial<Gift>
  wallet?: Partial<Wallet> | null
  privacy?: Partial<UserPrivacySettings> | null
  blocked?: boolean
  following?: boolean
  existing?: Partial<GiftSend> | null
  giftUnavailable?: boolean
  ledgerFailure?: boolean
  uniqueRace?: boolean
}

function makeHarness(options: HarnessOptions = {}) {
  const post: any = {
    id: 20,
    public_id: 'post-public',
    user_id: 2,
    status: 'published',
    visibility: 'public',
    deleted_at: null,
    ...options.post,
  }
  const author: any = {
    id: 2,
    public_id: 'creator-public',
    username: 'creator',
    account_status: 'active',
    is_private: false,
    deleted_at: null,
    ...options.author,
  }
  const sender: any = {
    id: 1,
    public_id: 'sender-public',
    username: 'sender',
    display_name: 'Sender',
    account_status: 'active',
    deleted_at: null,
    ...options.sender,
  }
  const gift: any = {
    id: 30,
    public_id: 'gift-public',
    name: 'Rose',
    coin_price: 10,
    category: 'general',
    image_url: null,
    is_active: true,
    ...options.gift,
  }
  const state: any = {
    wallet: options.wallet === null ? null : { id: 40, user_id: 1, balance: 100, status: 'active', ...options.wallet },
    sends: new Map<string, any>(),
    ledger: [] as any[],
    ingested: [] as any[],
    transactions: 0,
  }
  if (options.existing) {
    state.sends.set(options.existing.idempotency_key!, {
      id: 99,
      public_id: 'existing-send',
      sender_id: 1,
      post_id: 20,
      gift_id: 30,
      coin_amount: 10,
      ...options.existing,
    })
  }

  const postRepo: any = { findOne: async () => post }
  const userRepo: any = {
    findOne: async ({ where }: any) => where.id === sender.id ? sender : where.id === author.id ? author : null,
  }
  const followRepo: any = { findOne: async () => options.following ? { status: 'accepted' } : null }
  const blockRepo: any = { findOne: async () => options.blocked ? { id: 1 } : null }
  const privacyRepo: any = { findOne: async () => options.privacy ?? null }
  const giftRepo: any = { findOne: async () => gift }
  const giftSendRepo: any = {
    findOne: async ({ where }: any) => state.sends.get(where.idempotency_key) ?? null,
    create: (dto: any) => ({ ...dto }),
    save: async (row: any) => {
      if (options.uniqueRace && !state.uniqueRaceInserted) {
        state.uniqueRaceInserted = true
        throw Object.assign(new Error('duplicate idempotency key'), { code: '23505' })
      }
      row.id = 100 + state.sends.size
      row.public_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
      row.created_at = new Date('2026-11-29T00:00:00.000Z')
      state.sends.set(row.idempotency_key, row)
      return row
    },
  }
  const walletRepo: any = {
    findOne: async () => state.wallet,
    create: (dto: any) => ({ balance: 0, status: 'active', ...dto }),
    save: async (wallet: any) => {
      if (!wallet.id) wallet.id = 41
      state.wallet = wallet
      return wallet
    },
  }
  const ledgerRepo: any = {
    create: (dto: any) => ({ ...dto }),
    save: async (entry: any) => {
      if (options.ledgerFailure) throw new Error('ledger write failed')
      state.ledger.push(entry)
      return entry
    },
  }
  const repositories = new Map<any, any>([
    [Post, postRepo],
    [User, userRepo],
    [Follow, followRepo],
    [Block, blockRepo],
    [UserPrivacySettings, privacyRepo],
    [Gift, giftRepo],
    [GiftSend, giftSendRepo],
    [Wallet, walletRepo],
    [WalletLedger, ledgerRepo],
  ])
  const dataSource: any = {
    getRepository: (entity: any) => repositories.get(entity),
    transaction: async (work: any) => {
      state.transactions++
      const walletBefore = state.wallet ? { ...state.wallet } : null
      const sendsBefore = new Map(state.sends)
      const ledgerBefore = [...state.ledger]
      try {
        return await work({ getRepository: (entity: any) => repositories.get(entity) })
      } catch (error) {
        state.wallet = walletBefore
        state.sends = sendsBefore
        state.ledger = ledgerBefore
        if (options.uniqueRace) {
          state.sends.set('retry-key', {
            id: 101,
            public_id: 'concurrent-send',
            sender_id: 1,
            post_id: 20,
            gift_id: 30,
            coin_amount: 10,
            idempotency_key: 'retry-key',
          })
        }
        throw error
      }
    },
  }
  const earnings: any = { ingestSource: async (entry: any) => { state.ingested.push(entry) } }
  const gifts: any = {
    assertSendable: () => {
      if (options.giftUnavailable) throw new BadRequestException('Gift is not currently available')
    },
  }
  const service = new PostGiftsService(postRepo, userRepo, giftRepo, giftSendRepo, dataSource, earnings, gifts)
  return { service, state, post, author, sender, gift }
}

describe('PostGiftsService', () => {
  test('debits the wallet, records a feed gift, and writes a ledger-safe key', async () => {
    const { service, state } = makeHarness()
    const result = await service.sendGift('post-public', 1, 'gift-public', 'retry-key')
    assert.equal(result.alreadyExisted, false)
    assert.equal(state.wallet.balance, 90)
    assert.equal(state.sends.size, 1)
    const send = [...state.sends.values()][0]
    assert.equal(send.session_id, null)
    assert.equal(send.post_id, 20)
    assert.equal(state.ledger.length, 1)
    assert.ok(state.ledger[0].idempotency_key.length <= 40)
    assert.equal(state.ledger[0].idempotency_key, 'gift_send:100')
    assert.equal(state.ingested.length, 1)
  })

  test('rejects an insufficient balance without recording a gift or debit', async () => {
    const { service, state } = makeHarness({ wallet: { balance: 5 } })
    await assert.rejects(() => service.sendGift('post-public', 1, 'gift-public', 'retry-key'), /Insufficient coins/)
    assert.equal(state.wallet.balance, 5)
    assert.equal(state.sends.size, 0)
    assert.equal(state.ledger.length, 0)
  })

  test('rejects a non-active wallet', async () => {
    const { service, state } = makeHarness({ wallet: { status: 'frozen' } })
    await assert.rejects(() => service.sendGift('post-public', 1, 'gift-public', 'retry-key'), ForbiddenException)
    assert.equal(state.wallet.balance, 100)
    assert.equal(state.sends.size, 0)
  })

  test('rejects self-gifts', async () => {
    const { service, state } = makeHarness({ sender: { id: 2 } })
    await assert.rejects(() => service.sendGift('post-public', 2, 'gift-public', 'retry-key'), /own post/)
    assert.equal(state.transactions, 0)
  })

  test('returns the original result for a matching idempotent retry', async () => {
    const { service, state } = makeHarness({ existing: { idempotency_key: 'retry-key', public_id: 'first-send', coin_amount: 10 } })
    const result = await service.sendGift('post-public', 1, 'gift-public', 'retry-key')
    assert.deepEqual(result, { giftSendId: 'first-send', coinAmount: 10, alreadyExisted: true })
    assert.equal(state.transactions, 0)
  })

  test('rejects reuse of an idempotency key for another post, sender, or gift', async () => {
    const existing = { idempotency_key: 'retry-key', public_id: 'first-send', coin_amount: 10 }
    await assert.rejects(
      () => makeHarness({ existing, post: { id: 21 } }).service.sendGift('post-public', 1, 'gift-public', 'retry-key'),
      ConflictException,
    )
    await assert.rejects(
      () => makeHarness({ existing, sender: { id: 3 } }).service.sendGift('post-public', 3, 'gift-public', 'retry-key'),
      ConflictException,
    )
    await assert.rejects(
      () => makeHarness({ existing, gift: { id: 31 } }).service.sendGift('post-public', 1, 'gift-public', 'retry-key'),
      ConflictException,
    )
  })

  test('returns a concurrently committed matching retry after a unique-key conflict', async () => {
    const { service, state } = makeHarness({ uniqueRace: true })
    const result = await service.sendGift('post-public', 1, 'gift-public', 'retry-key')
    assert.deepEqual(result, { giftSendId: 'concurrent-send', coinAmount: 10, alreadyExisted: true })
    assert.equal(state.wallet.balance, 100)
  })

  test('rolls back the gift and wallet debit when the ledger write fails', async () => {
    const { service, state } = makeHarness({ ledgerFailure: true })
    await assert.rejects(() => service.sendGift('post-public', 1, 'gift-public', 'retry-key'), /ledger write failed/)
    assert.equal(state.wallet.balance, 100)
    assert.equal(state.sends.size, 0)
    assert.equal(state.ledger.length, 0)
    assert.equal(state.ingested.length, 0)
  })

  test('rejects private, followers-only, blocked, and unpublished posts', async () => {
    const cases: HarnessOptions[] = [
      { author: { is_private: true } },
      { post: { visibility: 'followers_only' } },
      { blocked: true },
      { post: { status: 'draft' } },
      { post: { deleted_at: new Date() } },
    ]
    for (const options of cases) {
      const { service, state } = makeHarness(options)
      await assert.rejects(() => service.sendGift('post-public', 1, 'gift-public', 'retry-key'), NotFoundException)
      assert.equal(state.transactions, 0)
    }
  })

  test('allows a followers-only post for an accepted follower', async () => {
    const { service, state } = makeHarness({ post: { visibility: 'followers_only' }, following: true })
    await service.sendGift('post-public', 1, 'gift-public', 'retry-key')
    assert.equal(state.wallet.balance, 90)
  })

  test('rejects a gift outside its availability window', async () => {
    const { service, state } = makeHarness({ giftUnavailable: true })
    await assert.rejects(() => service.sendGift('post-public', 1, 'gift-public', 'retry-key'), /not currently available/)
    assert.equal(state.transactions, 0)
  })
})
