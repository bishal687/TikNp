import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import { Wallet } from './entities/wallet.entity'
import { WalletLedger } from './entities/wallet-ledger.entity'
import { CoinPackage } from './entities/coin-package.entity'
import { PaymentOrder } from './entities/payment-order.entity'
import { User } from '../users/entities/user.entity'
import { decodeCursor, encodeCursor } from '../common/pagination/cursor.util'

const VALID_TRANSITIONS: Record<string, string[]> = {
  CREATED: ['PENDING', 'INITIATED', 'FAILED', 'CANCELLED'],
  PENDING: ['INITIATED', 'SUCCESS', 'FAILED', 'CANCELLED'],
  INITIATED: ['SUCCESS', 'FAILED', 'CANCELLED'],
  SUCCESS: ['REFUNDED'],
  FAILED: [],
  CANCELLED: [],
  REFUNDED: [],
}

@Injectable()
export class WalletService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WalletService.name)
  private sweepTimer: NodeJS.Timeout | null = null

  constructor(
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectRepository(WalletLedger)
    private readonly ledgerRepository: Repository<WalletLedger>,
    @InjectRepository(CoinPackage)
    private readonly packageRepository: Repository<CoinPackage>,
    @InjectRepository(PaymentOrder)
    private readonly orderRepository: Repository<PaymentOrder>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit() {
    // Cancel stale unpaid orders so they can't be initiated/credited later.
    this.sweepTimer = setInterval(() => { void this.sweepExpiredOrders().catch((e) => this.logger.warn(`order sweep failed: ${e?.message ?? e}`)) }, 15 * 60 * 1000)
    this.sweepTimer.unref?.()
  }

  onModuleDestroy() {
    if (this.sweepTimer) clearInterval(this.sweepTimer)
  }

  /**
   * Cancel orders stuck in CREATED/PENDING/INITIATED beyond the TTL.
   * SUCCESS/FAILED/CANCELLED/REFUNDED are untouched; already-credited orders
   * can never be cancelled because SUCCESS has no CANCELLED transition.
   */
  async sweepExpiredOrders(maxAgeHours = 24): Promise<number> {
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000)
    const result = await this.orderRepository
      .createQueryBuilder()
      .update(PaymentOrder)
      .set({ status: 'CANCELLED', updated_at: new Date() })
      .where('status IN (:...stale)', { stale: ['CREATED', 'PENDING', 'INITIATED'] })
      .andWhere('created_at < :cutoff', { cutoff })
      .execute()
    const n = result.affected ?? 0
    if (n > 0) this.logger.log(`Cancelled ${n} stale payment order(s) older than ${maxAgeHours}h`)
    return n
  }

  async getOrCreateWallet(userId: number): Promise<Wallet> {
    let wallet = await this.walletRepository.findOne({ where: { user_id: userId } })
    if (!wallet) {
      const user = await this.userRepository.findOne({ where: { id: userId } })
      if (!user) throw new NotFoundException('User not found')
      wallet = this.walletRepository.create({ user_id: userId, balance: 0, status: 'active' })
      try {
        wallet = await this.walletRepository.save(wallet)
      } catch (err: any) {
        // Concurrent creation race: another request inserted the wallet first
        if (err?.code === '23505') {
          wallet = await this.walletRepository.findOne({ where: { user_id: userId } })
          if (!wallet) throw err
        } else {
          throw err
        }
      }
    }
    return wallet
  }

  async getWallet(userId: number) {
    const wallet = await this.getOrCreateWallet(userId)
    const sums = await this.dataSource.query(
      `SELECT
         COALESCE(SUM(CASE WHEN direction = 'credit' THEN coin_amount ELSE 0 END), 0)::bigint AS earned,
         COALESCE(SUM(CASE WHEN direction = 'debit' THEN coin_amount ELSE 0 END), 0)::bigint AS spent
       FROM wallet_ledger WHERE wallet_id = $1 AND status = 'completed'`,
      [wallet.id],
    ).catch(() => [] as any[])
    return {
      userId: String(userId),
      balance: Number(wallet.balance),
      coinBalance: Number(wallet.balance),
      lifetimeEarned: Number(sums[0]?.earned ?? 0),
      lifetimeSpent: Number(sums[0]?.spent ?? 0),
      currency: 'coins',
      status: wallet.status,
      walletId: wallet.public_id,
    }
  }

  async getPackages() {
    const packages = await this.packageRepository.find({
      where: { is_active: true },
      order: { sort_order: 'ASC', price_npr: 'ASC' },
    })
    return packages.map((p) => ({
      id: p.public_id,
      name: p.name,
      coins: Number(p.coins),
      bonusCoins: Number(p.bonus_coins),
      totalCoins: Number(p.coins) + Number(p.bonus_coins),
      priceNpr: Number(p.price_npr),
      description: p.description,
    }))
  }

  async createPurchaseOrder(userId: number, packagePublicId: string, provider: string, idempotencyKey: string) {
    if (!['khalti', 'esewa'].includes(provider)) {
      throw new BadRequestException('Unsupported payment provider')
    }
    if (typeof idempotencyKey !== 'string' || !idempotencyKey.trim() || idempotencyKey.length > 80) {
      throw new BadRequestException('A valid idempotency key is required')
    }
    idempotencyKey = idempotencyKey.trim()
    const pkg = await this.packageRepository.findOne({ where: { public_id: packagePublicId, is_active: true } })
    if (!pkg) throw new NotFoundException('Coin package not found or inactive')

    const wallet = await this.getOrCreateWallet(userId)

    // Idempotency: return the original order only for the same purchase intent.
    const existing = await this.orderRepository.findOne({ where: { idempotency_key: idempotencyKey } })
    if (existing) return this.toOrderDto(this.assertIdempotentOrder(existing, userId, pkg.id, provider))

    const feePercent = this.configService.get('wallet')?.feePercent ?? 10
    const gross = Number(pkg.price_npr)
    const fee = Math.floor((gross * feePercent) / 100)
    const net = gross - fee
    const coinsToGrant = Number(pkg.coins) + Number(pkg.bonus_coins)

    const order = this.orderRepository.create({
      user_id: userId,
      wallet_id: wallet.id,
      package_id: pkg.id,
      provider,
      status: 'CREATED',
      amount_npr: gross,
      fee_npr: fee,
      net_npr: net,
      coins_to_grant: coinsToGrant,
      idempotency_key: idempotencyKey,
    })
    try {
      const saved = await this.orderRepository.save(order)
      return this.toOrderDto(saved)
    } catch (error: any) {
      // A concurrent request may win the unique-key insert after our lookup.
      if (error?.code !== '23505') throw error
      const winner = await this.orderRepository.findOne({ where: { idempotency_key: idempotencyKey } })
      if (!winner) throw error
      return this.toOrderDto(this.assertIdempotentOrder(winner, userId, pkg.id, provider))
    }
  }

  private assertIdempotentOrder(order: PaymentOrder, userId: number, packageId: number, provider: string): PaymentOrder {
    if (Number(order.user_id) !== Number(userId)) throw new ForbiddenException('Idempotency key belongs to another user')
    if (Number(order.package_id) !== Number(packageId) || order.provider !== provider) {
      throw new BadRequestException('Idempotency key was already used for a different purchase')
    }
    return order
  }

  async claimOrderInitiation(userId: number, orderPublicId: string, provider: 'esewa' | 'khalti'): Promise<{ order: PaymentOrder; reused: boolean }> {
    return this.dataSource.transaction(async (manager) => {
      const orders = manager.getRepository(PaymentOrder)
      const order = await orders.findOne({
        where: { public_id: orderPublicId, user_id: userId },
        lock: { mode: 'pessimistic_write' },
      })
      if (!order) throw new NotFoundException('Order not found')
      if (order.provider !== provider) throw new BadRequestException(`Order provider is not ${provider}`)
      if (order.status === 'INITIATED') {
        if (!order.provider_reference || !order.redirect_url) {
          throw new ConflictException('Order initiation is incomplete')
        }
        return { order, reused: true }
      }
      if (order.status !== 'CREATED' && order.status !== 'PENDING') {
        throw new BadRequestException(`Order is ${order.status}, cannot initiate`)
      }
      if (order.status === 'PENDING' && order.metadata?.initiation) {
        throw new ConflictException('Order initiation is already in progress')
      }
      order.status = provider === 'esewa' ? 'INITIATED' : 'PENDING'
      order.updated_at = new Date()
      if (provider === 'esewa') {
        order.provider_reference = order.public_id
        order.redirect_url = String(this.configService.get('wallet.esewaFormUrl'))
      } else {
        order.metadata = { ...(order.metadata ?? {}), initiation: { startedAt: order.updated_at.toISOString(), provider } }
      }
      await orders.save(order)
      return { order, reused: false }
    })
  }

  async completeOrderInitiation(
    orderId: string,
    expectedUpdatedAt: Date,
    providerReference: string,
    redirectUrl: string,
  ): Promise<PaymentOrder> {
    return this.dataSource.transaction(async (manager) => {
      const orders = manager.getRepository(PaymentOrder)
      const order = await orders.findOne({ where: { public_id: orderId }, lock: { mode: 'pessimistic_write' } })
      if (!order) throw new NotFoundException('Order not found')
      if (order.status !== 'PENDING' || order.updated_at.getTime() !== expectedUpdatedAt.getTime()) {
        throw new ConflictException('Order changed while provider initiation was in progress')
      }
      order.status = 'INITIATED'
      order.provider_reference = providerReference
      order.redirect_url = redirectUrl
      order.updated_at = new Date()
      if (order.metadata?.initiation) {
        const { initiation, ...metadata } = order.metadata
        order.metadata = metadata
      }
      await orders.save(order)
      return order
    })
  }

  async abortOrderInitiation(orderId: string, expectedUpdatedAt: Date): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const orders = manager.getRepository(PaymentOrder)
      const order = await orders.findOne({ where: { public_id: orderId }, lock: { mode: 'pessimistic_write' } })
      if (!order || order.status !== 'PENDING' || order.updated_at.getTime() !== expectedUpdatedAt.getTime()) return
      const { initiation, ...metadata } = order.metadata ?? {}
      order.status = 'CREATED'
      order.metadata = metadata
      order.updated_at = new Date()
      await orders.save(order)
    })
  }

  async getOrderEntity(userId: number, orderPublicId: string): Promise<PaymentOrder> {
    const order = await this.getOrderEntityByPublicId(orderPublicId)
    if (Number(order.user_id) !== Number(userId)) throw new ForbiddenException('You do not own this order')
    return order
  }

  async getOrderEntityByPublicId(orderPublicId: string): Promise<PaymentOrder> {
    const order = await this.orderRepository.findOne({ where: { public_id: orderPublicId }, relations: { package: true } })
    if (!order) throw new NotFoundException('Order not found')
    return order
  }

  async getOrder(userId: number, orderPublicId: string) {
    const order = await this.getOrderEntity(userId, orderPublicId)
    return this.toOrderDto(order)
  }

  async transitionOrder(order: PaymentOrder, newStatus: string): Promise<PaymentOrder> {
    if (!VALID_TRANSITIONS[order.status]?.includes(newStatus)) {
      throw new BadRequestException(`Invalid state transition: ${order.status} -> ${newStatus}`)
    }
    // Lock on the current status only: comparing updated_at fails because
    // Postgres keeps microseconds while the JS Date round-trip keeps millis.
    const result = await this.orderRepository.update({
      id: order.id,
      status: order.status,
    }, {
      status: newStatus,
      updated_at: new Date(),
    })
    if (!result.affected) throw new ConflictException('Order changed during transition')
    const updated = await this.orderRepository.findOne({ where: { id: order.id } })
    if (!updated) throw new NotFoundException('Order not found')
    return updated
  }

  async creditWalletForOrder(
    orderPublicId: string,
    providerReference: string | null,
    providerTransactionId: string | null = null,
  ): Promise<{ credited: boolean; alreadyCredited: boolean }> {
    return this.dataSource.transaction(async (manager) => {
      const orderRepo = manager.getRepository(PaymentOrder)
      const walletRepo = manager.getRepository(Wallet)
      const ledgerRepo = manager.getRepository(WalletLedger)

      // This lock serializes duplicate callbacks before either financial effect.
      const order = await orderRepo.findOne({ where: { public_id: orderPublicId }, lock: { mode: 'pessimistic_write' } })
      if (!order) throw new NotFoundException('Order not found')
      if (providerReference && order.provider_reference && order.provider_reference !== providerReference) {
        throw new BadRequestException('Provider reference does not match this order')
      }
      if (providerTransactionId && order.provider_transaction_id && order.provider_transaction_id !== providerTransactionId) {
        throw new BadRequestException('Provider transaction does not match this order')
      }

      const existingLedger = await ledgerRepo.findOne({ where: { payment_order_id: order.id, transaction_type: 'purchase' } })
      if (existingLedger) {
        if (order.status !== 'SUCCESS') throw new BadRequestException(`Order is ${order.status}, cannot credit`)
        return { credited: false, alreadyCredited: true }
      }

      if (order.status !== 'SUCCESS') {
        if (!VALID_TRANSITIONS[order.status]?.includes('SUCCESS')) {
          throw new BadRequestException(`Order is ${order.status}, cannot credit`)
        }
        order.status = 'SUCCESS'
      }
      order.verified_at ??= new Date()
      order.updated_at = new Date()
      if (providerReference) order.provider_reference = providerReference
      if (providerTransactionId) order.provider_transaction_id = providerTransactionId
      await orderRepo.save(order)

      const wallet = await walletRepo.findOne({ where: { id: order.wallet_id }, lock: { mode: 'pessimistic_write' } })
      if (!wallet) throw new NotFoundException('Wallet not found')

      wallet.balance = Number(wallet.balance) + Number(order.coins_to_grant)
      await walletRepo.save(wallet)

      const ledger = ledgerRepo.create({
        wallet_id: wallet.id,
        transaction_type: 'purchase',
        direction: 'credit',
        coin_amount: Number(order.coins_to_grant),
        gross_amount_npr: Number(order.amount_npr),
        fee_amount_npr: Number(order.fee_npr),
        net_amount_npr: Number(order.net_npr),
        payment_order_id: order.id,
        provider_reference: order.provider_reference,
        // Stable, bounded, and covered by the existing ledger unique index.
        idempotency_key: `purchase:${order.id}`,
        status: 'completed',
        description: `Coin purchase via ${order.provider}: ${order.coins_to_grant} coins`,
      })
      await ledgerRepo.save(ledger)

      return { credited: true, alreadyCredited: false }
    })
  }

  async getTransactions(userId: number, cursor?: string, limit = 20, type?: string) {
    const wallet = await this.getOrCreateWallet(userId)
    const take = Math.min(Math.max(limit, 1), 100)
    const qb = this.dataSource.createQueryBuilder(WalletLedger, 'l')
      .where('l.wallet_id = :walletId', { walletId: wallet.id })

    if (type) {
      qb.andWhere('l.transaction_type = :type', { type })
    }
    if (cursor) {
      const [createdAt, id] = decodeCursor(cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(l.created_at < :ca OR (l.created_at = :ca AND l.id < :id))', { ca: createdAt, id })
      }
    }
    qb.orderBy('l.created_at', 'DESC')
    qb.addOrderBy('l.id', 'DESC')
    qb.take(take + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const items = hasMore ? raw.slice(0, take) : raw

    const nextCursor = hasMore && items.length > 0
      ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id)
      : null

    return {
      items: items.map((l) => ({
        id: l.public_id,
        type: l.transaction_type,
        direction: l.direction,
        coins: Number(l.coin_amount),
        grossNpr: l.gross_amount_npr !== null ? Number(l.gross_amount_npr) : null,
        feeNpr: l.fee_amount_npr !== null ? Number(l.fee_amount_npr) : null,
        netNpr: l.net_amount_npr !== null ? Number(l.net_amount_npr) : null,
        status: l.status,
        providerReference: l.provider_reference,
        createdAt: l.created_at,
        description: l.description,
      })),
      pagination: { nextCursor, hasMore },
    }
  }

  async getReceipt(userId: number, transactionPublicId: string) {
    const wallet = await this.getOrCreateWallet(userId)
    const ledger = await this.ledgerRepository.findOne({
      where: { public_id: transactionPublicId, wallet_id: wallet.id },
      relations: { payment_order: true },
    })
    if (!ledger) throw new NotFoundException('Transaction not found')
    const order = ledger.payment_order
    return {
      transactionId: ledger.public_id,
      type: ledger.transaction_type,
      direction: ledger.direction,
      coins: Number(ledger.coin_amount),
      grossNpr: ledger.gross_amount_npr !== null ? Number(ledger.gross_amount_npr) : null,
      feeNpr: ledger.fee_amount_npr !== null ? Number(ledger.fee_amount_npr) : null,
      netNpr: ledger.net_amount_npr !== null ? Number(ledger.net_amount_npr) : null,
      status: ledger.status,
      provider: order?.provider ?? null,
      providerReference: ledger.provider_reference ?? order?.provider_reference ?? null,
      createdAt: ledger.created_at,
      description: ledger.description,
    }
  }

  private toOrderDto(order: PaymentOrder) {
    return {
      orderId: order.public_id,
      status: order.status,
      provider: order.provider,
      amountNpr: Number(order.amount_npr),
      feeNpr: Number(order.fee_npr),
      netNpr: Number(order.net_npr),
      coinsToGrant: Number(order.coins_to_grant),
      providerReference: order.provider_reference,
      redirectUrl: order.redirect_url,
      createdAt: order.created_at,
      verifiedAt: order.verified_at,
    }
  }

}
