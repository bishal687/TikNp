import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { Gift } from './entities/gift.entity'
import { GiftCategory } from './entities/gift-category.entity'
import { GiftSend } from './entities/gift-send.entity'
import { User } from '../users/entities/user.entity'
import { Wallet } from '../wallet/entities/wallet.entity'
import { WalletLedger } from '../wallet/entities/wallet-ledger.entity'
import { EarningsService } from '../earnings/earnings.service'

export const GIFT_RARITIES = ['common', 'rare', 'epic', 'legendary', 'exclusive'] as const

export interface GiftCatalogQuery {
  category?: string
  rarity?: string
  limited?: boolean
  available?: boolean
  search?: string
  page?: number
  limit?: number
  includeInactive?: boolean
}

@Injectable()
export class GiftService {
  constructor(
    @InjectRepository(Gift) private readonly giftRepo: Repository<Gift>,
    @InjectRepository(GiftCategory) private readonly categoryRepo: Repository<GiftCategory>,
    @InjectRepository(GiftSend) private readonly sendRepo: Repository<GiftSend>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly earnings: EarningsService,
  ) {}

  private toDto(g: Gift, catSlug?: string | null) {
    return {
      id: g.public_id,
      code: g.code ?? null,
      name: g.name,
      description: g.description,
      coinPrice: Number(g.coin_price),
      imageUrl: g.image_url,
      animationUrl: g.animation_url,
      category: catSlug ?? g.category,
      rarity: g.rarity ?? 'common',
      isLimited: !!g.is_limited,
      collection: g.collection ?? null,
      availableFrom: g.available_from ?? null,
      availableUntil: g.available_until ?? null,
      sortOrder: g.sort_order,
    }
  }

  /** Public catalog: only active + currently available gifts. */
  async listGifts() {
    const gifts = await this.giftRepo.find({ where: { is_active: true }, order: { sort_order: 'ASC', coin_price: 'ASC' } })
    const now = new Date()
    const available = gifts.filter(g => this.isAvailableNow(g, now))
    return available.map(g => this.toDto(g))
  }

  async listCategories() {
    const cats = await this.categoryRepo.find({ where: { is_active: true }, order: { sort_order: 'ASC', name: 'ASC' } })
    return cats.map(c => ({ id: c.public_id, name: c.name, slug: c.slug, description: c.description, iconUrl: c.icon_url, sortOrder: c.sort_order }))
  }

  /** Filtered/paginated catalog. `includeInactive` is for admin use only (never exposed publicly). */
  async catalog(q: GiftCatalogQuery) {
    const page = Math.max(1, Math.floor(q.page ?? 1))
    const limit = Math.min(Math.max(1, Math.floor(q.limit ?? 24)), 100)
    const now = new Date()

    const qb = this.giftRepo.createQueryBuilder('g')
      .leftJoin(GiftCategory, 'c', 'c.id = g.category_id')
      .addSelect(['c.slug'])

    if (!q.includeInactive) {
      qb.andWhere('g.is_active = true')
        .andWhere('(g.available_from IS NULL OR g.available_from <= :now)', { now })
        .andWhere('(g.available_until IS NULL OR g.available_until > :now)', { now })
    } else {
      qb.andWhere('(g.available_from IS NULL OR g.available_from <= :now OR :showAll = true)', { now, showAll: true })
    }

    if (q.category) {
      qb.andWhere('(c.slug = :cat OR g.category = :cat)', { cat: q.category })
    }
    if (q.rarity) {
      if (!GIFT_RARITIES.includes(q.rarity as any)) throw new BadRequestException(`Invalid rarity: ${q.rarity}`)
      qb.andWhere('g.rarity = :rarity', { rarity: q.rarity })
    }
    if (q.limited === true) qb.andWhere('g.is_limited = true')
    else if (q.limited === false) qb.andWhere('g.is_limited = false')
    if (q.search) {
      qb.andWhere('g.name ILIKE :s', { s: `%${q.search.trim().slice(0, 80)}%` })
    }

    qb.orderBy('g.sort_order', 'ASC').addOrderBy('g.coin_price', 'ASC').addOrderBy('g.id', 'ASC')
      .skip((page - 1) * limit).take(limit)

    const [rows, total] = await qb.getManyAndCount()
    const slugByCatId = await this.categorySlugMap(rows)
    return {
      items: rows.map(g => this.toDto(g, g.category_id != null ? slugByCatId.get(Number(g.category_id)) ?? null : null)),
      pagination: { page, limit, total, hasMore: page * limit < total },
    }
  }

  /** Direct user-to-user gift (no post/live context). Debits sender wallet, credits creator earnings. */
  async sendDirectGift(recipientRef: string, senderUserId: number, giftPublicId: string, idempotencyKey?: string) {
    const ref = (recipientRef || '').trim()
    if (!ref) throw new BadRequestException('recipientId is required')
    const recipient = await this.userRepo
      .createQueryBuilder('u')
      .where('u.public_id::text = :ref OR u.username = :ref', { ref })
      .getOne()
    if (!recipient) throw new NotFoundException('Recipient not found')
    const creatorId = Number(recipient.id)
    if (senderUserId === creatorId) throw new BadRequestException('You cannot send gifts to yourself')

    const gift = await this.giftRepo.findOne({ where: { public_id: giftPublicId, is_active: true } as any })
    if (!gift) throw new NotFoundException('Gift not found or inactive')
    this.assertSendable(gift)
    const coinAmount = Number(gift.coin_price)
    if (!Number.isFinite(coinAmount) || coinAmount <= 0) throw new BadRequestException('Invalid gift price')

    const key = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim().slice(0, 64) : null
    if (key) {
      const existing = await this.sendRepo.findOne({ where: { idempotency_key: key } as any })
      if (existing) {
        return { giftSendId: existing.public_id, coinAmount: Number(existing.coin_amount), alreadyExisted: true }
      }
    }

    const sender = await this.userRepo.findOne({ where: { id: senderUserId } as any })
    if (!sender) throw new NotFoundException('Sender not found')

    let giftSend: any
    try {
      giftSend = await this.dataSource.transaction(async (manager) => {
        const giftSendRepo = manager.getRepository(GiftSend)
        const walletRepo = manager.getRepository(Wallet)
        const ledgerRepo = manager.getRepository(WalletLedger)

        let wallet: any = await walletRepo.findOne({ where: { user_id: senderUserId } as any, lock: { mode: 'pessimistic_write' } })
        if (!wallet) wallet = (await walletRepo.save(walletRepo.create({ user_id: senderUserId } as any))) as any
        if (wallet.status !== 'active') throw new ForbiddenException('Wallet is not active')
        if (Number(wallet.balance) < coinAmount) {
          throw new BadRequestException(`Insufficient coins. Need ${coinAmount}, have ${Number(wallet.balance)}`)
        }

        const saved: any = await giftSendRepo.save(giftSendRepo.create({
          session_id: null,
          post_id: null,
          sender_id: senderUserId,
          creator_id: creatorId,
          gift_id: Number(gift.id),
          coin_amount: coinAmount,
          idempotency_key: key,
          transaction_reference: null,
        } as any))

        wallet.balance = Number(wallet.balance) - coinAmount
        await walletRepo.save(wallet)

        await ledgerRepo.save(ledgerRepo.create({
          wallet_id: wallet.id,
          transaction_type: 'gift_send',
          direction: 'debit',
          coin_amount: coinAmount,
          idempotency_key: `gift_send:${saved.id}`,
          status: 'completed',
          description: `Gift "${gift.name}" sent to @${recipient.username}`,
        } as any))

        return saved
      })
    } catch (error) {
      if (key) {
        const concurrent = await this.sendRepo.findOne({ where: { idempotency_key: key } as any })
        if (concurrent) {
          return { giftSendId: concurrent.public_id, coinAmount: Number(concurrent.coin_amount), alreadyExisted: true }
        }
      }
      throw error
    }

    try {
      await this.earnings.ingestSource({
        creatorId,
        sourceType: 'direct_gift',
        sourceReference: giftSend.public_id,
        liveSessionId: null,
        giftId: Number(gift.id),
        giftCoins: coinAmount,
        sourceTimestamp: giftSend.created_at ?? new Date(),
        metadata: { senderId: senderUserId, recipientId: recipient.public_id, giftPublicId: gift.public_id },
      })
    } catch {}

    return {
      giftSendId: giftSend.public_id,
      coinAmount,
      alreadyExisted: false,
      gift: { id: gift.public_id, name: gift.name, imageUrl: gift.image_url, coinPrice: coinAmount, category: gift.category },
      recipient: { id: recipient.public_id, username: recipient.username },
      createdAt: giftSend.created_at ?? new Date().toISOString(),
    }
  }

  /** Paginated gift history. `direction`: 'sent' (I'm sender) | 'received' (I'm creator). */
  async history(userId: number, direction: 'sent' | 'received', page = 1, limit = 20) {
    const take = Math.min(Math.max(1, Math.floor(limit)), 50)
    const p = Math.max(1, Math.floor(page))
    const qb = this.sendRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.gift', 'g')
      .leftJoinAndSelect('s.creator', 'c')
      .leftJoinAndSelect('s.sender', 'u')
      .orderBy('s.created_at', 'DESC').addOrderBy('s.id', 'DESC')
      .skip((p - 1) * take).take(take)
    if (direction === 'sent') qb.where('s.sender_id = :uid', { uid: userId })
    else qb.where('s.creator_id = :uid', { uid: userId })
    const [rows, total] = await qb.getManyAndCount()
    return {
      items: rows.map(s => ({
        id: s.public_id,
        giftName: s.gift?.name ?? 'Unknown gift',
        giftImageUrl: s.gift?.image_url ?? null,
        coinAmount: Number(s.coin_amount), // snapshot at send time — never catalog price
        direction,
        counterparty: direction === 'sent'
          ? { id: s.creator?.public_id ?? null, username: s.creator?.username ?? null }
          : { id: s.sender?.public_id ?? null, username: s.sender?.username ?? null },
        sessionRef: s.session_id != null ? String(s.session_id) : null,
        createdAt: s.created_at,
      })),
      pagination: { page: p, limit: take, total, hasMore: p * take < total },
    }
  }

  /** Server-side availability check used by gift sending. */
  isAvailableNow(g: Gift, now = new Date()): boolean {
    if (!g.is_active) return false
    if (g.available_from && new Date(g.available_from).getTime() > now.getTime()) return false
    if (g.available_until && new Date(g.available_until).getTime() <= now.getTime()) return false
    return true
  }

  /** Throws if a gift cannot be sent right now. */
  assertSendable(g: Gift, now = new Date()) {
    if (!this.isAvailableNow(g, now)) {
      throw new BadRequestException('Gift is not currently available')
    }
  }

  private async categorySlugMap(gifts: Gift[]) {
    const ids = [...new Set(gifts.map(g => Number(g.category_id)).filter(Boolean))]
    const map = new Map<number, string>()
    if (!ids.length) return map
    const cats = await this.categoryRepo.find({ where: ids.map(id => ({ id })) as any })
    for (const c of cats) map.set(Number(c.id), c.slug)
    return map
  }
}
