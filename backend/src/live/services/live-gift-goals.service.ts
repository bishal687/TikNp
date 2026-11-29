import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, Repository } from 'typeorm'
import { LiveGiftGoal, LiveGiftGoalContribution, LiveGoalOutbox } from '../entities/live-gift-goal.entity'
import { LiveSession } from '../entities/live-session.entity'
import { GiftSend } from '../../gifts/entities/gift-send.entity'
import { LiveGateway } from '../live.gateway'

const MAX_TARGET = 10_000_000

@Injectable()
export class LiveGiftGoalsService implements OnModuleInit, OnModuleDestroy {
  private timer: NodeJS.Timeout | null = null
  private readonly logger = new Logger(LiveGiftGoalsService.name)
  constructor(
    @InjectRepository(LiveGiftGoal) private readonly goals: Repository<LiveGiftGoal>,
    @InjectRepository(LiveGiftGoalContribution) private readonly contribs: Repository<LiveGiftGoalContribution>,
    @InjectRepository(LiveGoalOutbox) private readonly outbox: Repository<LiveGoalOutbox>,
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    private readonly dataSource: DataSource,
    private readonly gateway: LiveGateway,
  ) {}

  private toPublic(g: LiveGiftGoal) {
    return {
      goalId: g.public_id, sessionId: g.session?.public_id ?? null, goalType: g.goal_type,
      target: Number(g.target), progress: Number(g.progress), status: g.status,
      progressPercent: Number(g.target) > 0 ? Math.min(100, Math.round((Number(g.progress) / Number(g.target)) * 100)) : 0,
      remaining: Math.max(0, Number(g.target) - Number(g.progress)),
      expiresAt: g.expires_at, completedAt: g.completed_at, createdAt: g.created_at, updatedAt: g.updated_at,
    }
  }

  private async findSession(publicId: string) {
    const s = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!s) throw new NotFoundException('LIVE session not found')
    return s
  }

  async create(sessionPublicId: string, actorId: number, dto: { goalType?: string; target?: number; expiresInMinutes?: number }) {
    const session = await this.findSession(sessionPublicId)
    const ownerId = Number(session.creator_id)
    if (ownerId !== Number(actorId)) throw new ForbiddenException('Only the session owner can manage gift goals')
    const goalType = dto.goalType === 'count' ? 'count' : dto.goalType === 'coins' ? 'coins' : null
    if (!goalType) throw new BadRequestException('goalType must be coins or count')
    const target = Math.floor(Number(dto.target))
    if (!Number.isFinite(target) || target <= 0 || target > MAX_TARGET) throw new BadRequestException('Invalid target')
    const expiresAt = dto.expiresInMinutes && dto.expiresInMinutes > 0 ? new Date(Date.now() + Math.min(dto.expiresInMinutes, 24 * 60) * 60_000) : null
    try {
      const g = await this.goals.save(this.goals.create({
        live_session_id: Number(session.id), creator_id: actorId, goal_type: goalType, target,
        progress: 0, status: 'active', expires_at: expiresAt,
      }))
      g.session = session
      this.emit(session.public_id, 'live.gift_goal.created', this.toPublic(g))
      return this.toPublic(g)
    } catch (e: any) {
      if (e?.code === '23505') throw new BadRequestException('An active goal already exists for this session')
      throw e
    }
  }

  async getCurrent(sessionPublicId: string) {
    const session = await this.findSession(sessionPublicId)
    const g = await this.goals.findOne({ where: { live_session_id: Number(session.id), status: 'active' } as any, order: { id: 'DESC' } })
    if (!g) return { goal: null }
    g.session = session
    return { goal: this.toPublic(g) }
  }

  async cancel(sessionPublicId: string, goalPublicId: string, actorId: number) {
    const session = await this.findSession(sessionPublicId)
    const g = await this.goals.findOne({ where: { public_id: goalPublicId, live_session_id: Number(session.id) } as any })
    if (!g) throw new NotFoundException('Goal not found')
    const ownerId = Number(session.creator_id)
    if (ownerId !== Number(actorId)) throw new ForbiddenException('Only the session owner can manage gift goals')
    if (g.status !== 'active') throw new BadRequestException(`Goal is ${g.status}`)
    g.status = 'cancelled'; g.version += 1
    await this.goals.save(g)
    this.emit(session.public_id, 'live.gift_goal.cancelled', this.toPublic(g))
    return this.toPublic(g)
  }

  /** Called post-commit from sendGift. Idempotent via unique gift_send_id. */
  async processContribution(session: LiveSession, giftSend: GiftSend, coinAmount: number) {
    try {
      const goal = await this.goals.findOne({ where: { live_session_id: Number(session.id), status: 'active' } as any, order: { id: 'DESC' } })
      if (!goal) return
      let completed = false
      await this.dataSource.transaction(async (m) => {
        const goals = m.getRepository(LiveGiftGoal)
        const contribs = m.getRepository(LiveGiftGoalContribution)
        const locked = await goals.findOne({ where: { id: Number(goal.id) }, lock: { mode: 'pessimistic_write' } })
        if (!locked || locked.status !== 'active') return
        if (locked.expires_at && new Date(locked.expires_at).getTime() <= Date.now()) {
          locked.status = 'expired'; locked.version += 1; await goals.save(locked)
          this.emit(session.public_id, 'live.gift_goal.expired', this.toPublic(locked))
          return
        }
        try {
          await contribs.save(contribs.create({ goal_id: Number(locked.id), gift_send_id: Number(giftSend.id), amount: coinAmount }))
        } catch (e: any) {
          if (e?.code === '23505') return // duplicate contribution — already counted
          throw e
        }
        const amount = locked.goal_type === 'coins' ? coinAmount : 1
        locked.progress = Math.min(Number(locked.target), Number(locked.progress) + amount)
        locked.version += 1
        if (Number(locked.progress) >= Number(locked.target)) {
          locked.status = 'completed'; locked.completed_at = new Date(); completed = true
        }
        await goals.save(locked)
        locked.session = session
        this.emit(session.public_id, completed ? 'live.gift_goal.completed' : 'live.gift_goal.progress', this.toPublic(locked))
      })
    } catch (e) {
      // Post-commit side effect: log, never undo the committed gift.
      this.logger.warn(`gift goal contribution failed for send ${giftSend.public_id}: ${e instanceof Error ? e.message : e}`)
    }
  }

  /** Close active goal when its session ends. Idempotent; completed goals untouched. */
  async closeForSession(sessionInternalId: number, reason: 'session_ended' | 'cancelled' | 'expired' = 'session_ended') {
    const g = await this.goals.findOne({ where: { live_session_id: sessionInternalId, status: 'active' } as any })
    if (!g) return
    g.status = reason === 'session_ended' ? 'expired' : 'cancelled'
    g.version += 1
    await this.goals.save(g)
    const session = await this.sessions.findOne({ where: { id: sessionInternalId } as any })
    if (session?.public_id) this.emit(session.public_id, reason === 'session_ended' ? 'live.gift_goal.expired' : 'live.gift_goal.cancelled', this.toPublic(g))
  }

  /** Drain pending outbox rows — durable retry for post-commit contribution processing. */
  async processOutbox(batchSize = 50) {
    const pending = await this.outbox.find({ where: { status: 'pending' } as any, order: { id: 'ASC' }, take: batchSize })
    for (const row of pending) {
      try {
        const send = await this.dataSource.getRepository(GiftSend).findOne({ where: { id: Number(row.gift_send_id) } as any })
        const session = await this.sessions.findOne({ where: { id: Number(row.live_session_id) } as any })
        if (send && session) {
          await this.processContribution(session as LiveSession, send, Number(send.coin_amount))
        }
        row.status = 'processed'; row.processed_at = new Date()
        await this.outbox.save(row)
      } catch (e) {
        row.attempts = Number(row.attempts ?? 0) + 1
        row.last_error = e instanceof Error ? e.message.slice(0, 500) : String(e).slice(0, 500)
        if (row.attempts >= 10) row.status = 'failed'
        await this.outbox.save(row).catch(() => {})
        this.logger.warn(`goal outbox ${row.public_id} attempt ${row.attempts} failed`)
      }
    }
    return pending.length
  }

  onModuleInit() {
    this.timer = setInterval(() => { void this.processOutbox().catch((e) => this.logger.warn(`outbox sweep failed: ${e?.message ?? e}`)) }, 15_000)
    this.timer.unref?.()
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer) }

  private emit(sessionPublicId: string, event: string, payload: any) {
    try { this.gateway.emitGoalEvent?.(sessionPublicId, event, payload) } catch {}
  }
}
