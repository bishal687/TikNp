import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit, forwardRef } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, EntityManager, IsNull, LessThan, Repository } from 'typeorm'
import { LiveBattle } from '../entities/live-battle.entity'
import { LiveBattleClaim } from '../entities/live-battle-claim.entity'
import { LiveBattleGiftCredit } from '../entities/live-battle-gift-credit.entity'
import { LiveSession } from '../entities/live-session.entity'
import { LiveParticipant } from '../entities/live-participant.entity'
import { LiveSessionStatus, LiveParticipantRole } from '../enums/live.enums'
import { LiveGateway } from '../live.gateway'
import { Follow } from '../../follows/entities/follow.entity'

@Injectable()
export class LiveBattlesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LiveBattlesService.name)
  private static readonly UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  private sweepTimer: NodeJS.Timeout | null = null
  constructor(
    @InjectRepository(LiveBattle) private readonly battles: Repository<LiveBattle>,
    @InjectRepository(LiveBattleClaim) private readonly claims: Repository<LiveBattleClaim>,
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    @InjectRepository(LiveParticipant) private readonly participants: Repository<LiveParticipant>,
    private readonly dataSource: DataSource,
    @Inject(forwardRef(() => LiveGateway)) private readonly gateway: LiveGateway,
  ) {}

  onModuleInit() {
    // Idempotent lifecycle sweeper — catches expired invites and overdue battles
    // even after backend downtime. DB row locks make it safe across instances.
    this.sweepTimer = setInterval(() => { void this.sweep().catch((e) => this.logger.warn(`battle sweep failed: ${e?.message ?? e}`)) }, 30_000)
    this.sweepTimer.unref?.()
    setTimeout(() => { void this.sweep().catch(() => {}) }, 10_000).unref?.()
  }

  onModuleDestroy() {
    if (this.sweepTimer) clearInterval(this.sweepTimer)
  }

  /**
   * Sweep overdue lifecycle work. Each battle is processed in its own
   * transaction with a pessimistic row lock — duplicate sweeps across
   * backend instances are no-ops.
   */
  async sweep() {
    const now = new Date()
    const candidates = await this.battles.find({
      where: [
        { status: 'pending' as any, invite_expires_at: LessThan(now) },
        { status: 'active' as any, ends_at: LessThan(now) },
      ] as any,
      take: 100,
    })
    for (const c of candidates) {
      await this.dataSource.transaction(async (manager) => {
        const repo = manager.getRepository(LiveBattle)
        const b = await repo.findOne({ where: { id: Number(c.id) } as any, lock: { mode: 'pessimistic_write' } })
        if (!b) return
        const expired = now.getTime()
        if (b.status === 'pending' && b.invite_expires_at && new Date(b.invite_expires_at).getTime() <= expired) {
          b.status = 'cancelled'
          b.ended_reason = 'invite_expired'
          b.ended_at = new Date()
          this.bumpVersion(b)
          await repo.save(b)
          await this.releaseClaims(Number(b.id), manager)
          this.emitUpdate('', b)
          return
        }
        if (b.status === 'active' && b.ends_at && new Date(b.ends_at).getTime() <= expired) {
          b.status = 'ended'
          b.ended_at = new Date()
          b.ended_reason = 'time_expired'
          b.winner_side = Number(b.side_a_score) === Number(b.side_b_score) ? null : (Number(b.side_a_score) > Number(b.side_b_score) ? 'a' : 'b')
          this.bumpVersion(b)
          await repo.save(b)
          await this.releaseClaims(Number(b.id), manager)
          this.emitUpdate('', b)
        }
      }).catch((e) => this.logger.warn(`sweep battle ${c.id} failed: ${e?.message ?? e}`))
    }

    // Reconcile stale claims: unreleased claims on terminal battles (e.g. a crash
    // between terminal commit and claim release) are released here.
    const staleClaims = await this.claims.find({ where: { released_at: IsNull() } as any, take: 200 }).catch(() => [] as LiveBattleClaim[])
    for (const claim of staleClaims) {
      const owner = await this.battles.findOne({ where: { id: Number(claim.battle_id) } as any, select: ['id', 'status'] as any }).catch(() => null)
      if (owner && ['ended', 'cancelled'].includes(String(owner.status))) {
        await this.releaseClaims(Number(claim.battle_id)).catch(() => {})
      }
    }
    return candidates.length
  }

  private async requireSession(publicId: string) {
    const s = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!s) throw new NotFoundException('Live session not found')
    return s
  }

  private async requireSessionById(internalId: number) {
    const s = await this.sessions.findOne({ where: { id: internalId } as any })
    if (!s) throw new NotFoundException('Live session not found')
    return s
  }

  private async actorRole(session: LiveSession, userId: string): Promise<string> {
    if (String(session.creator_id) === String(userId)) return 'host'
    const p = await this.participants.findOne({ where: { live_session_id: session.id, user_id: Number(userId), state: 'active' } as any })
    return p?.role || 'viewer'
  }

  private canManage(role: string) {
    return role === 'host' || role === 'co-host' || role === 'moderator'
  }

  /** PK battles are friends-only: both users must follow each other (accepted). */
  private async assertFriends(userIdA: string | number, userIdB: string | number) {
    const a = Number(userIdA)
    const b = Number(userIdB)
    const repo = this.dataSource.getRepository(Follow)
    const [ab, ba] = await Promise.all([
      repo.count({ where: { follower_id: a, following_id: b, status: 'accepted' } as any }),
      repo.count({ where: { follower_id: b, following_id: a, status: 'accepted' } as any }),
    ])
    if (ab + ba < 2) {
      throw new ForbiddenException('PK battles are only allowed between friends — both creators must follow each other')
    }
  }

  private toPublic(b: LiveBattle, session?: LiveSession) {
    return {
      id: b.public_id,
      sessionId: session?.public_id,
      sideAUserId: String(b.side_a_user_id),
      sideBUserId: String(b.side_b_user_id),
      sideAScore: Number(b.side_a_score),
      sideBScore: Number(b.side_b_score),
      status: b.status,
      durationSeconds: b.duration_seconds,
      endsAt: b.ends_at,
      winnerSide: b.winner_side,
      createdAt: b.created_at,
    }
  }

  private async settleIfExpired(b: LiveBattle) {
    // Expire pending cross-room invitations past their TTL.
    if (b.status === 'pending' && b.invite_expires_at && b.invite_expires_at.getTime() <= Date.now()) {
      b.status = 'cancelled'
      b.ended_reason = 'expired'
      b.ended_at = new Date()
      this.bumpVersion(b); await this.battles.save(b)
      await this.releaseClaims(Number(b.id))
      return true
    }
    if (b.status === 'active' && b.ends_at && b.ends_at.getTime() <= Date.now()) {
      b.status = 'ended'
      b.ended_at = new Date()
      b.ended_reason = 'time_expired'
      b.winner_side = Number(b.side_a_score) === Number(b.side_b_score) ? null : (Number(b.side_a_score) > Number(b.side_b_score) ? 'a' : 'b')
      this.bumpVersion(b); await this.battles.save(b)
      await this.releaseClaims(Number(b.id))
      return true
    }
    return false
  }

  async getCurrent(sessionPublicId: string) {
    const session = await this.requireSession(sessionPublicId)
    // Match battles where this session is primary, challenger, or opponent.
    const b = await this.battles.findOne({
      where: [
        { live_session_id: session.id } as any,
        { challenger_session_id: session.id } as any,
        { opponent_session_id: session.id } as any,
      ],
      order: { created_at: 'DESC' },
    })
    if (!b) return null
    if (await this.settleIfExpired(b)) this.emitUpdate(session.public_id, b)
    return this.withSessionPublicIds(this.toPublicV2(b))
  }

  async create(sessionPublicId: string, actorId: string, opponentUserId: string, durationSeconds = 300) {
    const session = await this.requireSession(sessionPublicId)
    if (session.status !== LiveSessionStatus.LIVE) throw new ConflictException('Battles require a LIVE session')
    const role = await this.actorRole(session, actorId)
    if (!this.canManage(role)) throw new ForbiddenException('Only host/co-host/moderator can start a battle')
    if (String(actorId) === String(opponentUserId)) throw new BadRequestException('Cannot battle yourself')

    const opponent = await this.participants.findOne({
      where: { live_session_id: session.id, user_id: Number(opponentUserId), state: 'active' } as any,
    })
    if (!opponent) throw new BadRequestException('Opponent must be an active participant')
    if (opponent.role === 'host') throw new BadRequestException('Cannot battle the host')
    await this.assertFriends(actorId, opponent.user_id)

    const existing = await this.battles.findOne({ where: { live_session_id: session.id } as any, order: { created_at: 'DESC' } })
    if (existing && ['pending', 'active'].includes(existing.status)) {
      throw new ConflictException('A battle is already in progress')
    }

    const isHostSide = String(session.creator_id) === String(actorId)
    const b = this.battles.create({
      live_session_id: Number(session.id),
      side_a_user_id: isHostSide ? Number(session.creator_id) : Number(opponentUserId),
      side_b_user_id: isHostSide ? Number(opponentUserId) : Number(actorId),
      status: 'pending',
      duration_seconds: durationSeconds,
    })
    this.bumpVersion(b); const saved = await this.battles.save(b)
    this.emitUpdate(session.public_id, saved, session)
    return this.toPublic(saved, session)
  }

  async respond(battlePublicId: string, actorId: string, accept: boolean) {
    this.assertPublicId(battlePublicId, 'battleId')
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (!b) throw new NotFoundException('Battle not found')
    const session = await this.requireSessionById(Number(b.live_session_id))

    // Cross-room invitation: only the intended opponent creator may respond.
    if (this.isCrossRoom(b)) {
      if (b.status === 'pending' && b.invite_expires_at && b.invite_expires_at.getTime() <= Date.now()) {
        b.status = 'cancelled'
        b.ended_reason = 'expired'
        b.ended_at = new Date()
        this.bumpVersion(b); await this.battles.save(b)
        await this.releaseClaims(Number(b.id))
        this.emitUpdate(session.public_id, b, session)
        throw new ConflictException('Battle invitation has expired')
      }
      if (String(b.side_b_user_id) !== String(actorId)) {
        throw new ForbiddenException('Only the invited opponent can respond')
      }
      if (!accept) {
        if (b.status !== 'pending') throw new ConflictException(`Battle is ${b.status}`)
        b.status = 'cancelled'
        b.ended_reason = 'declined'
        b.ended_at = new Date()
        this.bumpVersion(b); await this.battles.save(b)
        await this.releaseClaims(Number(b.id))
        this.emitUpdate(session.public_id, b, session)
        return this.toPublicV2(b)
      }
      if (b.status !== 'pending') throw new ConflictException(`Battle is ${b.status}`)
      // Re-verify both sessions are still LIVE at acceptance time.
      const [sessA, sessB] = await Promise.all([
        this.requireSessionById(Number(b.challenger_session_id)),
        this.requireSessionById(Number(b.opponent_session_id)),
      ])
      if (sessA.status !== LiveSessionStatus.LIVE || sessB.status !== LiveSessionStatus.LIVE) {
        throw new ConflictException('Both creators must still be LIVE to start the battle')
      }
      b.status = 'active'
      b.started_at = new Date()
      b.ends_at = new Date(Date.now() + b.duration_seconds * 1000)
      this.bumpVersion(b); await this.battles.save(b)
      this.emitUpdate(session.public_id, b, session)
      return this.toPublicV2(b)
    }

    const isOpponent = String(b.side_b_user_id) === String(actorId) || String(b.side_a_user_id) === String(actorId)
    if (!isOpponent) throw new ForbiddenException('Only battle participants can respond')
    if (b.status !== 'pending') throw new ConflictException(`Battle is ${b.status}`)

    if (!accept) {
      b.status = 'cancelled'
      b.ended_reason = 'declined'
      b.ended_at = new Date()
      this.bumpVersion(b); await this.battles.save(b)
      await this.releaseClaims(Number(b.id))
      this.emitUpdate(session.public_id, b, session)
      return this.toPublic(b, session)
    }
    b.status = 'active'
    b.started_at = new Date()
    b.ends_at = new Date(Date.now() + b.duration_seconds * 1000)
    this.bumpVersion(b); await this.battles.save(b)
    this.emitUpdate(session.public_id, b, session)
    return this.toPublic(b, session)
  }

  async end(battlePublicId: string, actorId: string) {
    this.assertPublicId(battlePublicId, 'battleId')
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (!b) throw new NotFoundException('Battle not found')
    const session = await this.requireSessionById(Number(b.live_session_id))
    const role = await this.actorRole(session, actorId)
    const isSide = String(b.side_a_user_id) === String(actorId) || String(b.side_b_user_id) === String(actorId)
    if (!this.canManage(role) && !isSide) throw new ForbiddenException('Only battle participants or managers can end a battle')
    if (['ended', 'cancelled'].includes(b.status)) return this.toPublic(b, session)
    b.status = 'ended'
    b.ended_at = new Date()
    b.ended_reason = 'ended_by_participant'
    b.winner_side = Number(b.side_a_score) === Number(b.side_b_score) ? null : (Number(b.side_a_score) > Number(b.side_b_score) ? 'a' : 'b')
    this.bumpVersion(b); await this.battles.save(b)
    await this.releaseClaims(Number(b.id))
    this.emitUpdate(session.public_id, b, session)
    return this.toPublic(b, session)
  }

  /**
   * Called inside the gift transaction. Side is derived from the authoritative
   * session↔battle pairing for cross-room battles; legacy same-room battles keep
   * the client-selected team side. `giftSendPublicId` enforces once-only scoring
   * via the unique live_battle_gift_credits row — duplicate inserts return true
   * without double-counting.
   */
  async recordScore(manager: EntityManager, battlePublicId: string, sessionInternalId: number, side: 'a' | 'b' | 'host' | 'opponent', coins: number, giftSendPublicId?: string): Promise<{ scored: boolean; duplicate?: boolean }> {
    const battleRepo = manager.getRepository(LiveBattle)
    const creditRepo = manager.getRepository(LiveBattleGiftCredit)
    const b = await battleRepo.findOne({
      where: { public_id: battlePublicId, status: 'active' } as any,
      lock: { mode: 'pessimistic_write' },
    })
    if (!b) return { scored: false }

    const isChallenger = Number(b.challenger_session_id) === Number(sessionInternalId)
    const isOpponent = Number(b.opponent_session_id) === Number(sessionInternalId)
    const isLegacy = Number(b.live_session_id) === Number(sessionInternalId)
    if (!isChallenger && !isOpponent && !isLegacy) return { scored: false }

    // Side derivation: cross-room → session decides the side; same-room → client team choice.
    let effectiveSide: 'a' | 'b'
    if (this.isCrossRoom(b)) {
      if (isChallenger) effectiveSide = 'a'
      else if (isOpponent) effectiveSide = 'b'
      else return { scored: false }
    } else {
      if (side === 'a' || side === 'b') {
        effectiveSide = side
      } else {
        // Frontend sends 'host'/'opponent' — resolve against the session creator's side.
        const sess = await manager.getRepository(LiveSession).findOne({ where: { id: sessionInternalId } as any })
        const creatorId = Number(sess?.creator_id)
        const aIsHost = Number(b.side_a_user_id) === creatorId
        const bIsHost = Number(b.side_b_user_id) === creatorId
        if (side === 'host') effectiveSide = bIsHost ? 'b' : 'a'
        else effectiveSide = aIsHost ? 'b' : 'a'
        if (!aIsHost && !bIsHost) effectiveSide = side === 'host' ? 'a' : 'b'
      }
    }

    if (b.ends_at && b.ends_at.getTime() <= Date.now()) {
      b.status = 'ended'
      b.ended_at = new Date()
      b.ended_reason = 'time_expired'
      b.winner_side = Number(b.side_a_score) === Number(b.side_b_score) ? null : (Number(b.side_a_score) > Number(b.side_b_score) ? 'a' : 'b')
      this.bumpVersion(b); await battleRepo.save(b)
      await this.releaseClaims(Number(b.id), manager)
      return { scored: false }
    }

    // Durable, DB-enforced once-only attribution.
    if (giftSendPublicId) {
      try {
        await creditRepo.save(creditRepo.create({
          battle_id: Number(b.id),
          gift_send_public_id: giftSendPublicId,
          session_id: Number(sessionInternalId),
          side: effectiveSide,
          coins,
        }))
      } catch (e: any) {
        if (e?.code === '23505' || /duplicate key/i.test(String(e?.message || e?.detail || ''))) {
          return { scored: true, duplicate: true } // already scored — idempotent no-op
        }
        throw e
      }
    }

    if (effectiveSide === 'a') b.side_a_score = Number(b.side_a_score) + coins
    else b.side_b_score = Number(b.side_b_score) + coins
    this.bumpVersion(b); await battleRepo.save(b)
    return { scored: true }
  }

  private emitUpdate(sessionPublicId: string, b: LiveBattle, session?: LiveSession) {
    // Dual-room fan-out for cross-room battles; single room for same-room.
    void this.emitToBattleRooms(b).catch(() => {})
    try { this.gateway.emitBattle(sessionPublicId, this.toPublic(b, session)) } catch {}
  }

  // ─── Cross-room (PK) battles ────────────────────────────────────────────

  /** Invitation TTL — conservative default pending product decision. */
  private static readonly INVITE_TTL_MS = 2 * 60 * 1000

  private isCrossRoom(b: LiveBattle) {
    return Number(b.challenger_session_id) !== Number(b.opponent_session_id)
  }

  private bumpVersion(b: LiveBattle) {
    b.version = Number(b.version ?? 0) + 1
  }

  private toPublicV2(b: LiveBattle) {
    return {
      ...this.toPublic(b),
      version: Number(b.version ?? 0),
      challengerSessionId: b.challenger_session_id ? String(b.challenger_session_id) : undefined,
      opponentSessionId: b.opponent_session_id ? String(b.opponent_session_id) : undefined,
      invitedByUserId: b.invited_by_user_id ? String(b.invited_by_user_id) : undefined,
      inviteExpiresAt: b.invite_expires_at ?? undefined,
      startedAt: b.started_at ?? undefined,
      endedAt: b.ended_at ?? undefined,
      endedReason: b.ended_reason ?? undefined,
      crossRoom: this.isCrossRoom(b),
    }
  }

  /** Resolve public session ids for both sides and emit to both LIVE rooms. */
  private async emitToBattleRooms(b: LiveBattle) {
    const ids = [Number(b.challenger_session_id), Number(b.opponent_session_id)].filter((v, i, a) => a.indexOf(v) === i)
    const rows = await this.sessions.find({ where: ids.map(id => ({ id: id as any })) as any }).catch(() => [] as LiveSession[])
    const byId = new Map(rows.map(r => [Number(r.id), r]))
    const pubA = byId.get(Number(b.challenger_session_id))?.public_id
    const pubB = byId.get(Number(b.opponent_session_id))?.public_id
    const payload = {
      ...this.toPublicV2(b),
      challengerSessionPublicId: pubA ? String(pubA) : undefined,
      opponentSessionPublicId: pubB ? String(pubB) : undefined,
    }
    const publicIds = new Set<string>()
    for (const r of rows) if (r?.public_id) publicIds.add(String(r.public_id))
    const primary = await this.sessions.findOne({ where: { id: Number(b.live_session_id) } as any }).catch(() => null)
    if (primary?.public_id) publicIds.add(String(primary.public_id))
    for (const pid of publicIds) this.gateway.emitBattle(pid, payload)
  }

  /** Attach public session UUIDs needed by clients for dual-stream playback. */
  private async withSessionPublicIds<T extends Record<string, any>>(payload: T): Promise<T> {
    const b = payload as any
    const ids = [Number(b.challengerSessionId), Number(b.opponentSessionId)].filter(Boolean)
    if (!ids.length) return payload
    const rows = await this.sessions.find({ where: ids.map(id => ({ id: id as any })) as any }).catch(() => [] as LiveSession[])
    const byId = new Map(rows.map(r => [Number(r.id), r]))
    const pub = (sid?: string) => {
      const r = sid ? byId.get(Number(sid)) : undefined
      return r?.public_id ? String(r.public_id) : undefined
    }
    return {
      ...payload,
      challengerSessionPublicId: pub(b.challengerSessionId),
      opponentSessionPublicId: pub(b.opponentSessionId),
    }
  }

  /** Post-commit broadcast — call only after the scoring transaction resolves. */
  async emitCommittedBattle(battlePublicId: string) {
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (b) await this.emitToBattleRooms(b)
  }

  private async findSessionByPublicId(publicId: string) {
    return this.sessions.findOne({ where: { public_id: publicId } as any })
  }

  private assertPublicId(value: string | undefined, label: string) {
    if (!LiveBattlesService.UUID_RE.test(String(value ?? ''))) {
      throw new BadRequestException(`${label} must be a valid id`)
    }
  }

  private async releaseClaims(battleId: number, manager?: EntityManager) {
    const repo = manager ? manager.getRepository(LiveBattleClaim) : this.claims
    await repo.update({ battle_id: battleId, released_at: IsNull() }, { released_at: new Date() })
  }

  /**
   * Create a cross-room battle invitation.
   * Challenger must own `challengerSessionPublicId`; opponent is the creator of `opponentSessionPublicId`.
   */
  async inviteCrossRoom(challengerSessionPublicId: string, actorId: string, opponentSessionPublicId: string, durationSeconds = 300) {
    this.assertPublicId(challengerSessionPublicId, 'challengerRoomId')
    this.assertPublicId(opponentSessionPublicId, 'defenderRoomId')
    if (challengerSessionPublicId === opponentSessionPublicId) throw new BadRequestException('Cannot battle the same session')
    const [challenger, opponent] = await Promise.all([
      this.findSessionByPublicId(challengerSessionPublicId),
      this.findSessionByPublicId(opponentSessionPublicId),
    ])
    if (!challenger || !opponent) throw new NotFoundException('Live session not found')
    if (String(challenger.creator_id) !== String(actorId)) throw new ForbiddenException('You must own the challenger LIVE session')
    if (String(challenger.creator_id) === String(opponent.creator_id)) throw new BadRequestException('Cannot battle yourself')
    if (challenger.status !== LiveSessionStatus.LIVE || opponent.status !== LiveSessionStatus.LIVE) {
      throw new ConflictException('Both creators must be LIVE to battle')
    }
    await this.assertFriends(challenger.creator_id, opponent.creator_id)

    const actorNum = Number(actorId)
    const opponentNum = Number(opponent.creator_id)
    // DB claims provide the authoritative exclusivity check; pre-check for a clean error.
    const occupied = await this.claims.findOne({
      where: [
        { released_at: IsNull(), user_id: actorNum },
        { released_at: IsNull(), user_id: opponentNum },
        { released_at: IsNull(), session_id: Number(challenger.id) },
        { released_at: IsNull(), session_id: Number(opponent.id) },
      ] as any,
    })
    if (occupied) throw new ConflictException('A creator or session is already in a pending/active battle')

    const qr = this.dataSource.createQueryRunner()
    await qr.connect()
    await qr.startTransaction()
    try {
      const battleRepo = qr.manager.getRepository(LiveBattle)
      const claimRepo = qr.manager.getRepository(LiveBattleClaim)
      // Consistent lock order: lower session id first — prevents deadlocks between concurrent invites.
      const [first, second] = Number(challenger.id) < Number(opponent.id) ? [challenger, opponent] : [opponent, challenger]
      await qr.manager.query(`SELECT id FROM live_sessions WHERE id IN ($1,$2) ORDER BY id FOR UPDATE`, [first.id, second.id])

      const b = battleRepo.create({
        live_session_id: Number(challenger.id),
        challenger_session_id: Number(challenger.id),
        opponent_session_id: Number(opponent.id),
        side_a_user_id: Number(challenger.creator_id),
        side_b_user_id: Number(opponent.creator_id),
        invited_by_user_id: actorNum,
        invite_expires_at: new Date(Date.now() + LiveBattlesService.INVITE_TTL_MS),
        status: 'pending',
        duration_seconds: durationSeconds,
      })
      this.bumpVersion(b); const saved = await battleRepo.save(b)
      await claimRepo.save([
        claimRepo.create({ battle_id: Number(saved.id), user_id: Number(challenger.creator_id), session_id: Number(challenger.id), side: 'a' }),
        claimRepo.create({ battle_id: Number(saved.id), user_id: Number(opponent.creator_id), session_id: Number(opponent.id), side: 'b' }),
      ])
      await qr.commitTransaction()
      return this.toPublicV2(saved)
    } catch (e: any) {
      await qr.rollbackTransaction()
      // Unique-violation on claims → friendly conflict
      if (e?.code === '23505' || /duplicate key/i.test(String(e?.message))) {
        throw new ConflictException('A creator or session is already in a pending/active battle')
      }
      throw e
    } finally {
      await qr.release()
    }
  }

  /** Pending invitations addressed to the given creator (as opponent). */
  async listInvitesForUser(actorId: string) {
    const battles = await this.battles.find({
      where: { side_b_user_id: Number(actorId), status: 'pending' } as any,
      order: { created_at: 'DESC' },
      take: 20,
    })
    const now = Date.now()
    return battles
      .filter(b => this.isCrossRoom(b) && (!b.invite_expires_at || b.invite_expires_at.getTime() > now))
      .map(b => this.toPublicV2(b))
  }

  /** Read a battle by public id (participants only for pending; public snapshot once active/ended). */
  async getByPublicId(battlePublicId: string, actorId?: string) {
    this.assertPublicId(battlePublicId, 'battleId')
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (!b) throw new NotFoundException('Battle not found')
    if (actorId) {
      const involved = String(b.side_a_user_id) === String(actorId) || String(b.side_b_user_id) === String(actorId)
      const managesA = await this.actorRole(await this.requireSessionById(Number(b.challenger_session_id)), actorId).then(r => this.canManage(r))
      const managesB = await this.actorRole(await this.requireSessionById(Number(b.opponent_session_id)), actorId).then(r => this.canManage(r))
      if (!involved && !managesA && !managesB) throw new ForbiddenException('Not a battle participant')
    }
    return this.withSessionPublicIds(this.toPublicV2(b))
  }

  /** Cross-room battle list shaped for the platform compat endpoints. */
  async listRecentPlatform(limit = 20) {
    const rows = await this.battles.find({
      order: { created_at: 'DESC' },
      take: Math.min(Math.max(limit, 1), 50),
    })
    const sessionIds = [...new Set(
      rows
        .flatMap((b) => [Number(b.challenger_session_id), Number(b.opponent_session_id)])
        .filter((id) => Number.isFinite(id) && id > 0),
    )]
    const sessions = sessionIds.length
      ? await this.sessions.find({
          where: sessionIds.map((id) => ({ id } as any)),
          relations: { creator: true } as any,
        })
      : []
    const byId = new Map(sessions.map((s) => [Number(s.id), s]))
    return rows
      .filter((b) => Number(b.challenger_session_id) && Number(b.opponent_session_id)
        && Number(b.challenger_session_id) !== Number(b.opponent_session_id)
        && ['pending', 'active', 'ended'].includes(b.status))
      .map((b) => this.mapPlatformBattle(b, byId.get(Number(b.challenger_session_id)), byId.get(Number(b.opponent_session_id))))
  }

  /** Single battle in the platform compat shape, used for create/respond/complete/score responses. */
  async getPlatformBattle(battlePublicId: string) {
    this.assertPublicId(battlePublicId, 'battleId')
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (!b) throw new NotFoundException('Battle not found')
    const sessions = await this.sessions.find({
      where: [
        { id: Number(b.challenger_session_id) } as any,
        { id: Number(b.opponent_session_id) } as any,
      ],
      relations: { creator: true } as any,
    })
    const byId = new Map(sessions.map((s) => [Number(s.id), s]))
    return this.mapPlatformBattle(b, byId.get(Number(b.challenger_session_id)), byId.get(Number(b.opponent_session_id)))
  }

  private mapPlatformBattle(b: LiveBattle, a?: LiveSession, d?: LiveSession) {
    const state = b.status === 'active' ? 'ACTIVE' : b.status === 'ended' ? 'COMPLETED' : 'INVITATION_PENDING'
    return {
      id: b.public_id,
      mode: '1v1_standard' as const,
      state,
      challenger: {
        roomId: a?.public_id ? `room_${a.public_id}` : '',
        hostUsername: a?.creator?.username ?? '',
        hostDisplayName: a?.creator?.full_name ?? a?.creator?.username ?? '',
        side: 'A' as const,
        score: Number(b.side_a_score),
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      defender: {
        roomId: d?.public_id ? `room_${d.public_id}` : '',
        hostUsername: d?.creator?.username ?? '',
        hostDisplayName: d?.creator?.full_name ?? d?.creator?.username ?? '',
        side: 'B' as const,
        score: Number(b.side_b_score),
        giftEventsCount: 0,
        topContributorUsername: null,
      },
      durationSec: b.duration_seconds,
      startedAtMs: b.started_at ? b.started_at.getTime() : null,
      endsAtMs: b.ends_at ? b.ends_at.getTime() : null,
      completedAtMs: b.ended_at ? b.ended_at.getTime() : null,
      winnerSide: b.winner_side === 'a' ? 'A' : b.winner_side === 'b' ? 'B' : (b.status === 'ended' ? 'DRAW' : null),
      roundNumber: 1,
    }
  }

  /** Score a gift event against a cross-room battle from the gifting room. */
  async recordPlatformScore(battlePublicId: string, roomPublicId: string, coins: number, giftEventId?: string) {
    this.assertPublicId(battlePublicId, 'battleId')
    this.assertPublicId(roomPublicId, 'roomId')
    const session = await this.sessions.findOne({ where: { public_id: roomPublicId } as any })
    if (!session) throw new NotFoundException('Room not found')
    const amount = Math.max(0, Math.floor(Number(coins) || 0))
    if (!amount) return { scored: false as const, duplicate: false, battle: null }
    const res = await this.dataSource.transaction((manager) =>
      this.recordScore(manager, battlePublicId, Number(session.id), 'host', amount, giftEventId),
    )
    const battle = await this.getByPublicId(battlePublicId).catch(() => null)
    return { ...res, battle }
  }

  private async settleClaimsIfTerminal(b: LiveBattle) {
    if (['ended', 'cancelled'].includes(b.status)) await this.releaseClaims(Number(b.id))
  }

  /** Active/pending battles involving a session — used by session lifecycle hooks (CB-3 termination). */
  async findOpenBattlesForSession(sessionInternalId: number) {
    return this.battles.find({
      where: [
        { challenger_session_id: sessionInternalId as any, status: 'pending' as any },
        { challenger_session_id: sessionInternalId as any, status: 'active' as any },
        { opponent_session_id: sessionInternalId as any, status: 'pending' as any },
        { opponent_session_id: sessionInternalId as any, status: 'active' as any },
      ] as any,
    })
  }

  /** Release claims for every open battle involving a session (call on session end/termination). */
  async releaseClaimsForSession(sessionInternalId: number) {
    const open = await this.findOpenBattlesForSession(sessionInternalId)
    for (const b of open) {
      if (b.status === 'pending') {
        b.status = 'cancelled'
        b.ended_reason = 'session_ended'
        b.ended_at = new Date()
        this.bumpVersion(b); await this.battles.save(b)
      } else {
        b.status = 'ended'
        b.ended_reason = 'session_ended'
        b.ended_at = new Date()
        b.winner_side = Number(b.side_a_score) === Number(b.side_b_score) ? null : (Number(b.side_a_score) > Number(b.side_b_score) ? 'a' : 'b')
        this.bumpVersion(b); await this.battles.save(b)
      }
      await this.releaseClaims(Number(b.id))
    }
    return open.length
  }

  /** CG-12: authoritative per-side team gift stats for an active battle. */
  async teamStats(battlePublicId: string) {
    const b = await this.battles.findOne({ where: { public_id: battlePublicId } as any })
    if (!b) return null
    const rows = await this.dataSource.query(
      `SELECT side, COUNT(*)::int AS gift_count, COALESCE(SUM(coins),0)::bigint AS total_coins
       FROM live_battle_gift_credits WHERE battle_id = $1 GROUP BY side`, [Number(b.id)])
    const bySide: Record<string, { giftCount: number; totalCoins: number }> = {}
    for (const r of rows) bySide[r.side] = { giftCount: Number(r.gift_count), totalCoins: Number(r.total_coins) }
    return {
      battleId: b.public_id, status: b.status,
      sideA: { score: Number(b.side_a_score), ...(bySide.a ?? { giftCount: 0, totalCoins: 0 }) },
      sideB: { score: Number(b.side_b_score), ...(bySide.b ?? { giftCount: 0, totalCoins: 0 }) },
    }
  }
}
