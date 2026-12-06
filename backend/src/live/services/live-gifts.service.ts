import { BadRequestException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import Redis from 'ioredis'
import { LIVE_REDIS } from '../live-redis.module'
import { LiveSession } from '../entities/live-session.entity'
import { Gift } from '../../gifts/entities/gift.entity'
import { GiftSend } from '../../gifts/entities/gift-send.entity'
import { Wallet } from '../../wallet/entities/wallet.entity'
import { WalletLedger } from '../../wallet/entities/wallet-ledger.entity'
import { User } from '../../users/entities/user.entity'
import { EarningsService } from '../../earnings/earnings.service'
import { LiveGateway } from '../live.gateway'
import { LiveBattlesService } from './live-battles.service'
import { LiveGiftGoalsService } from './live-gift-goals.service'
import { LiveGoalOutbox } from '../entities/live-gift-goal.entity'
import { LiveSessionStatus } from '../enums/live.enums'

const GIFTABLE_STATUSES = [LiveSessionStatus.LIVE, LiveSessionStatus.PUBLISHING]

@Injectable()
export class LiveGiftsService {
  private readonly logger = new Logger(LiveGiftsService.name)
  constructor(
    @InjectRepository(LiveSession) private readonly sessionRepo: Repository<LiveSession>,
    @InjectRepository(Gift) private readonly giftRepo: Repository<Gift>,
    @InjectRepository(GiftSend) private readonly giftSendRepo: Repository<GiftSend>,
    @InjectRepository(Wallet) private readonly walletRepo: Repository<Wallet>,
    @InjectRepository(WalletLedger) private readonly ledgerRepo: Repository<WalletLedger>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @Optional() @Inject(LIVE_REDIS) private readonly redis: Redis | null,
    private readonly dataSource: DataSource,
    private readonly earnings: EarningsService,
    private readonly gateway: LiveGateway,
    private readonly battles: LiveBattlesService,
    @Optional() private readonly giftGoals?: LiveGiftGoalsService,
  ) {}

  async sendGift(sessionPublicId: string, senderUserId: number, giftPublicId: string, idempotencyKey?: string, battle?: { battleId?: string; battleSide?: 'a' | 'b' | 'host' | 'opponent' }) {
    const session = await this.sessionRepo.findOne({ where: { public_id: sessionPublicId } })
    if (!session) throw new NotFoundException('Live session not found')
    if (!GIFTABLE_STATUSES.includes(session.status as LiveSessionStatus)) {
      throw new BadRequestException(`Cannot send gifts while session is ${session.status}`)
    }
    const creatorId = Number(session.creator_id)
    if (senderUserId === creatorId) throw new BadRequestException('Creators cannot send gifts to their own live')

    const gift = await this.giftRepo.findOne({ where: { public_id: giftPublicId, is_active: true } })
    if (!gift) throw new NotFoundException('Gift not found or inactive')
    // Catalog availability window: scheduled/expired/limited-window gifts reject new sends.
    const now = Date.now()
    if (gift.available_from && new Date(gift.available_from).getTime() > now) {
      throw new BadRequestException('Gift is not yet available')
    }
    if (gift.available_until && new Date(gift.available_until).getTime() <= now) {
      throw new BadRequestException('Gift is no longer available')
    }
    const coinAmount = Number(gift.coin_price)
    if (!Number.isFinite(coinAmount) || coinAmount <= 0) throw new BadRequestException('Invalid gift price')

    const key = typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim().slice(0, 64) : null
    if (key) {
      const existing = await this.giftSendRepo.findOne({ where: { idempotency_key: key } })
      if (existing) return this.toResult(existing, true)
    }

    const sender = await this.userRepo.findOne({ where: { id: senderUserId } })
    if (!sender) throw new NotFoundException('Sender not found')

    let scoredBattleId: string | null = null
    const giftSend = await this.dataSource.transaction(async (manager) => {
      const giftSendRepo = manager.getRepository(GiftSend)
      const walletRepo = manager.getRepository(Wallet)
      const ledgerRepo = manager.getRepository(WalletLedger)

      let wallet = await walletRepo.findOne({ where: { user_id: senderUserId }, lock: { mode: 'pessimistic_write' } })
      if (!wallet) {
        wallet = await walletRepo.save(walletRepo.create({ user_id: senderUserId }))
      }
      if (Number(wallet.balance) < coinAmount) {
        throw new BadRequestException(`Insufficient coins. Need ${coinAmount}, have ${Number(wallet.balance)}`)
      }

      const row = giftSendRepo.create({
        session_id: Number(session.id),
        sender_id: senderUserId,
        creator_id: creatorId,
        gift_id: Number(gift.id),
        coin_amount: coinAmount,
        idempotency_key: key,
        transaction_reference: null,
      })
      const saved = await giftSendRepo.save(row)

      wallet.balance = Number(wallet.balance) - coinAmount
      await walletRepo.save(wallet)

      await ledgerRepo.save(ledgerRepo.create({
        wallet_id: wallet.id,
        transaction_type: 'gift_send',
        direction: 'debit',
        coin_amount: coinAmount,
        idempotency_key: `gift_send:${saved.id}`,
        status: 'completed',
        description: `Gift "${gift.name}" sent in live session`,
      }))

      if (battle?.battleId) {
        // Side is derived server-side from the session↔battle pairing (cross-room);
        // giftSend.public_id makes scoring idempotent via live_battle_gift_credits.
        const scoreResult = await this.battles.recordScore(manager, battle.battleId, Number(session.id), battle.battleSide ?? 'a', coinAmount, saved.public_id)
        if (scoreResult.scored && !scoreResult.duplicate) scoredBattleId = battle.battleId
      }

      // Durable goal outbox — committed atomically with the gift send.
      try {
        const outboxRepo = manager.getRepository(LiveGoalOutbox)
        await outboxRepo.save(outboxRepo.create({ live_session_id: Number(session.id), gift_send_id: Number(saved.id), status: 'pending' }))
      } catch (e: any) {
        if (e?.code !== '23505') throw e // unique gift_send_id — already queued
      }

      return saved
    })

    // Creator revenue ingest is idempotent on source_reference; failures must not undo the debit.
    // Failures are logged (observable) — ingestSource is safe to retry/replay since it dedupes on source_reference.
    try {
      await this.earnings.ingestSource({
        creatorId,
        sourceType: 'live_gift',
        sourceReference: giftSend.public_id,
        liveSessionId: Number(session.id),
        giftId: Number(gift.id),
        giftCoins: coinAmount,
        sourceTimestamp: giftSend.created_at ?? new Date(),
        metadata: { senderId: senderUserId, sessionPublicId: session.public_id, giftPublicId: gift.public_id },
      })
    } catch (e) {
      this.logger.warn(`earnings ingest failed for gift_send ${giftSend.public_id}: ${e instanceof Error ? e.message : e}`)
    }

    // Post-commit battle broadcast — only after the scoring transaction resolved.
    if (scoredBattleId) {
      try { await this.battles.emitCommittedBattle(scoredBattleId) } catch {}
    }

    // Leaderboard invalidation signal (lightweight — clients refetch).
    try { this.gateway.emitGoalEvent?.(session.public_id, 'live.leaderboard.updated', { sessionId: session.public_id, updatedAt: new Date().toISOString() }) } catch {}

    // Post-commit goal contribution (idempotent via unique gift_send_id; failures logged, never undo gift).
    if (this.giftGoals) {
      try { await this.giftGoals.processContribution(session, giftSend, coinAmount) } catch (e) { this.logger.warn(`goal hook failed: ${e instanceof Error ? e.message : e}`) }
    }

    // Post-commit combo tracking (ephemeral, Redis or in-memory fallback).
    // Financial records are unaffected — combos are presentation-layer only.
    const combo = await this.trackCombo(session, senderUserId, Number(gift.id), giftSend.public_id, giftSend.created_at ?? new Date())

    const payload = {
      sessionId: session.public_id,
      giftSendId: giftSend.public_id,
      comboId: combo.comboId,
      comboCount: combo.count,
      isNewCombo: combo.isNew,
      comboExpiresAt: combo.expiresAt,
      gift: { id: gift.public_id, name: gift.name, imageUrl: gift.image_url, animationUrl: gift.animation_url, coinPrice: coinAmount, category: gift.category, rarity: gift.rarity ?? 'common', isLimited: !!gift.is_limited },
      sender: { id: String(sender.id), username: sender.username, displayName: (sender as any).display_name ?? sender.username, avatarUrl: (sender as any).avatar_url ?? null },
      coinAmount,
      createdAt: giftSend.created_at ?? new Date().toISOString(),
    }
    this.gateway.emitGift(session.public_id, payload)

    return { ...this.toResult(giftSend, false), payload }
  }

  /* ------------------------------------------------------------------ */
  /* CG-9 ephemeral gift combos (presentation only — never financial)   */
  /* ------------------------------------------------------------------ */

  private static readonly COMBO_WINDOW_MS = Number(process.env.LIVE_GIFT_COMBO_WINDOW_MS ?? 5000)
  private readonly memoryCombos = new Map<string, { count: number; comboId: string; startedAt: number; expiresAt: number }>()

  /** Atomic combo increment+metadata in one Lua call — no interleaving possible. */
  private static readonly COMBO_LUA = `
    local key = KEYS[1]
    local window = tonumber(ARGV[1])
    local now = tonumber(ARGV[2])
    local newComboId = ARGV[3]
    local count = redis.call('HINCRBY', key, 'count', 1)
    if count == 1 then
      redis.call('HSET', key, 'comboId', newComboId, 'startedAt', now, 'lastGiftAt', now, 'expiresAt', now + window)
    else
      redis.call('HSET', key, 'lastGiftAt', now, 'expiresAt', now + window, 'count', count)
    end
    redis.call('PEXPIRE', key, window)
    local comboId = redis.call('HGET', key, 'comboId')
    local expiresAt = tonumber(redis.call('HGET', key, 'expiresAt'))
    return {count, comboId, expiresAt}
  `

  /**
   * Track a gift combo keyed by session+sender+gift. Returns stable comboId/count.
   * Redis when available (multi-instance safe, atomic via Lua); in-memory Map otherwise.
   * Loss of ephemeral state only starts a new combo — financial records untouched.
   */
  private async trackCombo(session: LiveSession, senderUserId: number, giftInternalId: number, giftSendPublicId: string, at: Date) {
    const windowMs = LiveGiftsService.COMBO_WINDOW_MS
    const redisKey = `live:combo:${Number(session.id)}:${senderUserId}:${giftInternalId}`
    const now = at.getTime()
    const newComboId = `${session.public_id}:${giftSendPublicId.slice(0, 8)}:${now}`

    if (this.redis) {
      try {
        const res = await this.redis.eval(LiveGiftsService.COMBO_LUA, 1, redisKey, windowMs, now, newComboId) as [number, string, number]
        return { comboId: String(res[1]), count: Number(res[0]), isNew: Number(res[0]) === 1, expiresAt: Number(res[2]) }
      } catch (e) {
        this.logger.warn(`combo redis failed, using memory fallback: ${e instanceof Error ? e.message : e}`)
      }
    }

    // In-memory fallback (single instance / redis down)
    const existing = this.memoryCombos.get(redisKey)
    if (existing && existing.expiresAt > now) {
      existing.count += 1
      existing.expiresAt = now + windowMs
      return { comboId: existing.comboId, count: existing.count, isNew: false, expiresAt: existing.expiresAt }
    }
    const comboId = `${session.public_id}:${giftSendPublicId.slice(0, 8)}:${now}`
    this.memoryCombos.set(redisKey, { count: 1, comboId, startedAt: now, expiresAt: now + windowMs })
    // opportunistic cleanup
    if (this.memoryCombos.size > 5000) {
      for (const [k, v] of this.memoryCombos) if (v.expiresAt <= now) this.memoryCombos.delete(k)
    }
    return { comboId, count: 1, isNew: true, expiresAt: now + windowMs }
  }

  private toResult(giftSend: GiftSend, alreadyExisted: boolean) {
    return { giftSendId: giftSend.public_id, coinAmount: Number(giftSend.coin_amount), alreadyExisted }
  }
}
