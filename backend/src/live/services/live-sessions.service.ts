import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException, OnModuleInit, Optional, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, In, LessThan, Repository } from 'typeorm'
import { createHash, createHmac, randomBytes } from 'crypto'
import Redis from 'ioredis'
import { LiveSession } from '../entities/live-session.entity'
import { LiveStreamEndpoint } from '../entities/live-stream-endpoint.entity'
import { LiveViewerSession } from '../entities/live-viewer-session.entity'
import { LiveChatMessage } from '../entities/live-chat-message.entity'
import { LiveViewerRestriction } from '../entities/live-viewer-restriction.entity'
import { CreateLiveSessionDto, UpdateLiveSessionDto } from '../dto/create-live-session.dto'
import { ListLiveSessionsDto } from '../dto/list-live-sessions.dto'
import { EndLiveSessionDto, PrepareLiveSessionDto, StartLiveSessionDto, StopLiveSessionDto } from '../dto/session-actions.dto'
import { JoinLiveSessionDto } from '../dto/live-requests.dto'
import { canTransition, LiveEndpointType, LiveSessionStatus, LiveViewerState, LIVE_ACTIVE_STATUSES, LIVE_JOINABLE_STATUSES } from '../enums/live.enums'
import { MediaMtxService } from '../../mediamtx/mediamtx.service'
import { StreamAssignmentService } from './stream-assignment.service'
import { LiveParticipantService } from './live-participant.service'
import { LiveNotificationService } from './live-notification.service'
import { LiveBattlesService } from './live-battles.service'
import { LiveGiftGoalsService } from './live-gift-goals.service'
import { LIVE_REDIS } from '../live-redis.module'
import { User } from '../../users/entities/user.entity'
import { Follow } from '../../follows/entities/follow.entity'
import { Block } from '../../users/entities/block.entity'
import { UserPrivacySettings } from '../../users/entities/user-privacy-settings.entity'
import { getAuthSecrets } from '../../auth/auth-secrets'

function getMediaReadSecret(config: ConfigService): string {
  return createHmac('sha256', getAuthSecrets(config).access)
    .update('AVYRA:live-read:v1')
    .digest('hex')
}

const VIEWER_PRESENCE_TTL_SEC = 90
const VIEWER_PRESENCE_STALE_MS = 90_000
const VIEWER_SET_TTL_SEC = 300

// In-memory deduplication for concurrent termination requests
// Key: `${publicId}:${operation}` (e.g., "uuid:end", "uuid:force-terminate")
// Value: Promise that resolves when the operation completes, or a special marker for "in progress"
const terminationInProgress = new Map<string, Promise<any> | symbol>()

const IN_PROGRESS = Symbol('in_progress')

function getTerminationKey(publicId: string, operation: string): string {
  return `${publicId}:${operation}`
}

// Atomically get or create a termination promise to prevent race conditions
function getOrCreateTerminationPromise(publicId: string, operation: string, factory: () => Promise<any>): Promise<any> {
  const key = getTerminationKey(publicId, operation)
  const existing = terminationInProgress.get(key)
  if (existing) {
    // If it's a promise, return it; if it's the IN_PROGRESS marker, wait for the promise to be set
    if (existing instanceof Promise) return existing
    // If it's the IN_PROGRESS marker, we need to wait for the actual promise
    // This shouldn't happen in normal single-threaded JS, but handle it
    return new Promise((resolve, reject) => {
      const check = () => {
        const current = terminationInProgress.get(key)
        if (current instanceof Promise) {
          current.then(resolve, reject)
        } else if (current === IN_PROGRESS) {
          setTimeout(check, 1)
        } else {
          reject(new Error('Termination promise disappeared'))
        }
      }
      check()
    })
  }
  // Mark as in progress synchronously to block other concurrent requests
  terminationInProgress.set(key, IN_PROGRESS)
  const promise = factory()
  terminationInProgress.set(key, promise)
  promise.finally(() => {
    if (terminationInProgress.get(key) === promise) {
      terminationInProgress.delete(key)
    }
  }).catch(() => {})
  return promise
}

@Injectable()
export class LiveSessionsService implements OnModuleInit {
  // Recovery lock to prevent overlapping executions
  private readonly logger = new Logger(LiveSessionsService.name)
  private recoveryInProgress = false
  private watchdogRunning = false
  private watchdogTimer?: NodeJS.Timeout

  private startWatchdog() {
    const intervalSec = Math.max(15, Number(process.env.LIVE_WATCHDOG_INTERVAL_SECONDS || 60) || 60)
    const ttlMin = Math.max(1, Number(process.env.LIVE_INTERRUPTED_RECOVERY_MINUTES || 10) || 10)
    this.watchdogTimer = setInterval(() => {
      void this.sweepStaleSessions(ttlMin * 60 * 1000).catch((err) => this.logger.warn(`LIVE watchdog sweep failed: ${err?.message ?? err}`))
    }, intervalSec * 1000)
    this.watchdogTimer.unref?.()
  }

  /**
   * Periodic sweep: terminate sessions stuck in non-terminal states past the
   * recovery deadline. Uses a Redis lock so only one instance sweeps.
   */
  async sweepStaleSessions(maxAgeMs: number) {
    if (this.watchdogRunning) return { skipped: 'local_lock' }
    const lockKey = 'live:watchdog:sweep'
    let gotLock = true
    if (this.redis) {
      gotLock = (await this.redis.set(lockKey, String(process.pid), 'PX', 55000, 'NX').catch(() => null)) === 'OK'
    }
    if (!gotLock) return { skipped: 'distributed_lock' }
    this.watchdogRunning = true
    try {
      const cutoff = new Date(Date.now() - maxAgeMs)
      const stale = await this.sessions.find({
        where: [
          { status: LiveSessionStatus.INTERRUPTED, last_activity_at: LessThan(cutoff) },
          { status: LiveSessionStatus.PREPARING, last_activity_at: LessThan(cutoff) },
          { status: LiveSessionStatus.CREATED, created_at: LessThan(cutoff) },
        ] as any,
      })
      let terminated = 0
      const errors: string[] = []
      for (const s of stale) {
        try {
          await this.forceTerminateSession(s.public_id, 'stale_session_timeout')
          terminated++
        } catch (err: any) {
          errors.push(`${s.public_id}: ${err?.message ?? err}`)
          this.logger.warn(`Watchdog terminate ${s.public_id} failed: ${err?.message ?? err}`)
        }
      }
      if (terminated || errors.length) this.logger.log(`LIVE watchdog: terminated=${terminated} errors=${errors.length}`)
      return { scanned: stale.length, terminated, errors }
    } finally {
      this.watchdogRunning = false
      if (this.redis) await this.redis.del(lockKey).catch(() => {})
    }
  }
  private readonly chatSlowMode = new Map<string, number>()

  constructor(
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    @InjectRepository(LiveStreamEndpoint) private readonly endpoints: Repository<LiveStreamEndpoint>,
    @InjectRepository(LiveViewerSession) private readonly viewerSessions: Repository<LiveViewerSession>,
    @InjectRepository(LiveChatMessage) private readonly chatMessages: Repository<LiveChatMessage>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Follow) private readonly follows: Repository<Follow>,
    @InjectRepository(Block) private readonly blocks: Repository<Block>,
    private readonly mediaMtx: MediaMtxService,
    private readonly assignment: StreamAssignmentService,
    private readonly participants: LiveParticipantService,
    private readonly dataSource: DataSource,
    @Optional() @Inject(LIVE_REDIS) private readonly redis: Redis | null,
    @Optional() private readonly config?: ConfigService,
    @Optional() private readonly jwt?: JwtService,
    @Optional() private readonly liveNotifications?: LiveNotificationService,
    @Optional() private readonly battles?: LiveBattlesService,
    @Optional() private readonly giftGoals?: LiveGiftGoalsService,
    @Optional() @InjectRepository(LiveViewerRestriction) private readonly viewerRestrictions?: Repository<LiveViewerRestriction>,
  ) {}

  async onModuleInit() {
    // Best-effort startup recovery/reconciliation (idempotent). Do not crash app on recovery issues.
    this.recoverRuntimeState().then((r) => {
      if (r.reconciled || r.ended || r.failed || r.expiredViewers) {
        this.logger.log(`LIVE recovery: ${JSON.stringify(r)}`)
      }
    }).catch((err) => this.logger.warn(`LIVE recovery skipped: ${err?.message ?? err}`))
    this.startWatchdog()
  }

  async createSession(creatorId: string, dto: CreateLiveSessionDto) {
    const userId = String(creatorId)
    const existing = await this.sessions.findOne({ where: { creator_id: userId, status: In(LIVE_ACTIVE_STATUSES as any) } as any })
    if (existing) throw new ConflictException('Creator already has an active live session')

    const title = (dto.title || '').trim()
    if (!title) throw new BadRequestException('Title is required')
    const session = this.sessions.create({
      creator_id: userId,
      title,
      description: dto.description?.trim() || null,
      status: LiveSessionStatus.CREATED,
      visibility: dto.visibility || 'public',
      scheduled_at: this.parseScheduledAt(dto.scheduledAt),
      config: dto.category ? { category: dto.category.trim().toLowerCase() } : null,
      stream_path: null,
      last_activity_at: new Date(),
    } as any)
    const saved = await this.sessions.save(session as any)
    const entity = Array.isArray(saved) ? saved[0] : saved
    // deterministic stream path tied to public session id
    entity.stream_path = `live/${entity.public_id}`
    await this.sessions.save(entity)
    await this.redisSetState(entity.public_id, entity.status).catch(() => {})
    return this.toPublic(entity)
  }

  async updateSession(publicId: string, userId: string, dto: UpdateLiveSessionDto) {
    const session = await this.requireOwned(publicId, userId)
    this.assertMutableForMetadata(session)
    if (dto.title !== undefined) {
      const t = dto.title.trim()
      if (!t) throw new BadRequestException('Title cannot be empty')
      session.title = t
    }
    if (dto.description !== undefined) session.description = dto.description?.trim() || null
    if (dto.visibility !== undefined) session.visibility = dto.visibility
    if (dto.scheduledAt !== undefined) session.scheduled_at = this.parseScheduledAt(dto.scheduledAt)
    if (dto.category !== undefined) {
      const cfg = { ...((session as any).config || {}) }
      const c = (dto.category || '').trim().toLowerCase()
      if (c) cfg.category = c; else delete cfg.category
      ;(session as any).config = Object.keys(cfg).length ? cfg : null
    }
    session.last_activity_at = new Date()
    await this.sessions.save(session)
    return this.toPublic(session)
  }

  async prepareSession(publicId: string, userId: string, dto?: PrepareLiveSessionDto) {
    const session = await this.requireOwned(publicId, userId)
    if (![LiveSessionStatus.CREATED, LiveSessionStatus.INTERRUPTED, LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING].includes(session.status as any)) {
      throw new ConflictException(`Cannot prepare session from status ${session.status}`)
    }

    const endpoints = this.mediaMtx.getEndpointConfiguration()
    const idempotencyKey = dto?.idempotencyKey?.trim()
    const keyHash = idempotencyKey ? createHash('sha256').update(idempotencyKey).digest('hex') : null
    const previousPrepare = (session as any).config?.publishPrepare
    const previousUsedKeyHashes: string[] = Array.isArray(previousPrepare?.usedKeyHashes)
      ? previousPrepare.usedKeyHashes.filter((value: unknown): value is string => typeof value === 'string')
      : previousPrepare?.keyHash ? [String(previousPrepare.keyHash)] : []
    if (keyHash && previousPrepare?.keyHash !== keyHash && previousUsedKeyHashes.includes(keyHash)) {
      throw new ConflictException('Prepare idempotency key was already used for a superseded token. Use a new key to issue another token.')
    }
    if (keyHash && previousPrepare?.keyHash === keyHash) {
      if (
        session.publish_token_hash === previousPrepare.tokenHash &&
        session.publish_token_expires_at &&
        session.publish_token_expires_at.getTime() > Date.now() &&
        !session.publish_token_revoked_at
      ) {
        return { session: this.toPublic(session), publish: this.publishDescriptor(session, null, endpoints, true, previousPrepare.assignedNodeId ?? null) }
      }
      throw new ConflictException('Prepare idempotency key was already used for an expired or superseded token. Use a new key to issue another token.')
    }

    if (session.status === LiveSessionStatus.CREATED || session.status === LiveSessionStatus.INTERRUPTED) {
      this.requireTransition(session, LiveSessionStatus.PREPARING)
    }

    const { node } = await this.assignment.assignIngestNode(session).catch((err) => {
      this.logger.warn(`assignIngestNode failed for ${session.public_id}: ${err?.message ?? err}`)
      return { node: null, assignment: null }
    })

    const token = randomBytes(24).toString('hex')
    const hash = createHash('sha256').update(token).digest('hex')
    const now = new Date()
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000)

    if (session.status !== LiveSessionStatus.PUBLISHING) session.status = LiveSessionStatus.PREPARING
    session.stream_path = session.stream_path || `live/${session.public_id}`
    session.stream_key = null
    session.publish_token_hash = hash
    session.publish_token_created_at = now
    session.publish_token_expires_at = expiresAt
    session.publish_token_revoked_at = null
    session.failure_reason = null
    session.last_activity_at = now
    const cfg = { ...((session as any).config || {}) }
    if (keyHash) {
      cfg.publishPrepare = {
        keyHash,
        tokenHash: hash,
        expiresAt: expiresAt.toISOString(),
        assignedNodeId: node?.public_id ? String(node.public_id) : null,
        usedKeyHashes: Array.from(new Set([...previousUsedKeyHashes, keyHash])),
      }
    } else {
      delete cfg.publishPrepare
    }
    ;(session as any).config = Object.keys(cfg).length ? cfg : null
    await this.sessions.save(session)
    await this.ensureDefaultEndpoints(session, node?.public_id ? String(node.public_id) : null).catch(() => {})
    await this.redisSetState(session.public_id, session.status).catch(() => {})

    return { session: this.toPublic(session), publish: this.publishDescriptor(session, token, endpoints, false, node?.public_id ?? null) }
  }

  async startSession(publicId: string, userId: string, _dto?: StartLiveSessionDto) {
    const session = await this.requireOwned(publicId, userId)
    this.assertScheduledTimeReached(session)

    if (session.status === LiveSessionStatus.LIVE) {
      const verified = await this.verifyPublisherPublishing(session).catch(() => ({ publishing: false, known: false, detail: 'unavailable' }))
      if (verified.publishing) {
        return { session: this.toPublic(session), publish: this.publishDescriptor(session, null, this.mediaMtx.getEndpointConfiguration(), true, null), verified: true, verification: verified }
      }
      throw new ConflictException('Session marked LIVE but publisher is not verified. Recover or end the session.')
    }

    if (!session.publish_token_hash || !session.publish_token_expires_at || session.publish_token_expires_at.getTime() <= Date.now() || session.publish_token_revoked_at) {
      throw new ConflictException('A valid publish token is required. Call prepare before start; raw publish tokens are never re-disclosed.')
    }
    if (![LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING, LiveSessionStatus.INTERRUPTED].includes(session.status as any)) {
      throw new ConflictException(`Cannot start session from status ${session.status}`)
    }

    const verification = await this.verifyPublisherPublishing(session)
    if (!verification.publishing) {
      throw new ConflictException(verification.known === false
        ? 'Publisher connection not verified: MediaMTX state unavailable or stream not observed. Ensure the broadcaster is publishing with the issued token, then retry start/verify.'
        : 'Publisher is not connected. Session cannot be marked LIVE until actual ingest is verified.')
    }

    await this.transitionToLiveIfVerified(session)
    const final = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any }) as LiveSession
    const endpoints = this.mediaMtx.getEndpointConfiguration()
    return { session: this.toPublic(final), publish: this.publishDescriptor(final, null, endpoints, true, null), verified: true, verification }
  }

  async endSession(publicId: string, userId: string, dto?: EndLiveSessionDto) {
    return this.stopOrEnd(publicId, userId, dto?.reason)
  }

  async stopSession(publicId: string, userId: string, dto?: StopLiveSessionDto) {
    return this.stopOrEnd(publicId, userId, dto?.reason)
  }

  async forceTerminateSession(publicId: string, reason = 'force_terminated') {
    return getOrCreateTerminationPromise(publicId, 'force-terminate', async () => {
      const session = await this.sessions.findOne({ 
        where: { public_id: publicId } as any, 
        relations: { creator: true } as any
      })
      if (!session) throw new NotFoundException('Live session not found')
      
      const terminal = [LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED]
      if (terminal.includes(session.status as any)) return this.toPublic(session)

      // Force terminate: revoke token, kick publisher WebRTC session, cleanup MediaMTX path, expire viewers, release assignments
      let cleanupWarning: string | null = null
      try {
        session.publish_token_revoked_at = new Date()
        await this.sessions.save(session)
        
        if (session.stream_path) {
          const kickResult = await this.kickPublisherWebRTCSession(session.stream_path)
          if (!kickResult.kicked && kickResult.errors.length > 0) {
            cleanupWarning = `Publisher kick incomplete: ${kickResult.errors.join('; ')}`
          }
          await this.mediaMtx.deletePath(session.stream_path).catch(() => {})
        }
      } catch (err: any) {
        cleanupWarning = `MediaMTX force cleanup failed: ${err?.message ?? err}`
        this.logger.warn(`Force terminate ${session.public_id}: ${cleanupWarning}`)
      }

      await this.expireAllViewerPresence(session).catch(() => {})
      await this.endpoints.update({ session_id: session.id, is_active: true } as any, { is_active: false } as any).catch(() => {})
      await this.assignment.releaseSessionAssignments(session.id).catch(() => {})

      session.status = LiveSessionStatus.ENDED
      session.ended_at = new Date()
      session.last_activity_at = new Date()
      session.failure_reason = cleanupWarning || reason
      await this.sessions.save(session)
      await this.battles?.releaseClaimsForSession(Number(session.id)).catch(() => {})
      await this.giftGoals?.closeForSession(Number(session.id)).catch(() => {})
      // Transition all active video participants to left on force terminate
      const cleanupResult = await this.participants.cleanupParticipantsOnSessionEnd?.(session.public_id) ?? { count: 0, participants: [] }
      
      await this.redisSetState(session.public_id, session.status).catch(() => {})
      await this.redisDeleteViewerCount(session.public_id).catch(() => {})
      
      return { ...this.toPublic(session), cleanupWarning: cleanupWarning || undefined, participants: cleanupResult.participants }
    })
  }

  async cancelSession(publicId: string, userId: string, reason?: string) {
    return getOrCreateTerminationPromise(publicId, 'cancel', async () => {
      const session = await this.sessions.findOne({ 
        where: { public_id: publicId } as any, 
        relations: { creator: true } as any
      })
      if (!session) throw new NotFoundException('Live session not found')
      if (String(session.creator_id) !== String(userId)) throw new ForbiddenException('Not session owner')

      const terminal = [LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED]
      if (terminal.includes(session.status as any)) return this.toPublic(session)

      let cleanupWarning: string | null = null
      try {
        session.publish_token_revoked_at = new Date()
        await this.sessions.save(session)
        
        if (session.stream_path) {
          const kickResult = await this.kickPublisherWebRTCSession(session.stream_path)
          if (!kickResult.kicked && kickResult.errors.length > 0) {
            cleanupWarning = `Publisher kick incomplete: ${kickResult.errors.join('; ')}`
          } else {
            const pub = await this.mediaMtx.isPathPublishing(session.stream_path).catch(() => ({ known: false, publishing: false, detail: 'unavailable' as const }))
            if (pub.publishing) cleanupWarning = 'Publisher may still be active in MediaMTX after kick attempt.'
          }
          await this.mediaMtx.deletePath(session.stream_path).catch(() => {})
        }
      } catch (err: any) {
        cleanupWarning = `MediaMTX cleanup check failed: ${err?.message ?? err}`
      }

      await this.expireAllViewerPresence(session).catch(() => {})
      await this.endpoints.update({ session_id: session.id, is_active: true } as any, { is_active: false } as any).catch(() => {})
      await this.assignment.releaseSessionAssignments(session.id).catch(() => {})

      session.status = LiveSessionStatus.CANCELLED
      session.ended_at = new Date()
      session.last_activity_at = new Date()
      session.failure_reason = cleanupWarning || reason || 'cancelled_by_creator'
      await this.sessions.save(session)
      await this.battles?.releaseClaimsForSession(Number(session.id)).catch(() => {})
      await this.giftGoals?.closeForSession(Number(session.id)).catch(() => {})
      // Transition all active video participants to left on session cancel
      const cleanupResult = await this.participants.cleanupParticipantsOnSessionEnd?.(session.public_id) ?? { count: 0, participants: [] }
      
      await this.redisSetState(session.public_id, session.status).catch(() => {})
      await this.redisDeleteViewerCount(session.public_id).catch(() => {})
      
      return { ...this.toPublic(session), cleanupWarning: cleanupWarning || undefined, participants: cleanupResult.participants }
    })
  }

  private async stopOrEnd(publicId: string, userId: string, reason?: string) {
    return getOrCreateTerminationPromise(publicId, 'end', async () => {
      const session = await this.sessions.findOne({ 
        where: { public_id: publicId } as any, 
        relations: { creator: true } as any
      })
      if (!session) throw new NotFoundException('Live session not found')
      if (String(session.creator_id) !== String(userId)) throw new ForbiddenException('Not session owner')

      const terminal = [LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED]
      if (terminal.includes(session.status as any)) return this.toPublic(session)

      if (session.status !== LiveSessionStatus.ENDING) {
        if (!canTransition(session.status, LiveSessionStatus.ENDING)) {
          throw new ConflictException(`Cannot end session from status ${session.status}`)
        }
        session.status = LiveSessionStatus.ENDING
        session.last_activity_at = new Date()
        if (reason) session.failure_reason = reason
        await this.sessions.save(session)
        await this.redisSetState(session.public_id, session.status).catch(() => {})
      }

      let cleanupWarning: string | null = null
      try {
        session.publish_token_revoked_at = new Date()
        await this.sessions.save(session)
        
        if (session.stream_path) {
          const kickResult = await this.kickPublisherWebRTCSession(session.stream_path)
          if (!kickResult.kicked && kickResult.errors.length > 0) {
            cleanupWarning = `Publisher kick incomplete: ${kickResult.errors.join('; ')}`
          } else {
            const pub = await this.mediaMtx.isPathPublishing(session.stream_path).catch(() => ({ known: false, publishing: false, detail: 'unavailable' as const }))
            if (pub.publishing) {
              cleanupWarning = 'Publisher may still be active in MediaMTX after kick attempt.'
              this.logger.warn(`End session ${session.public_id}: ${cleanupWarning}`)
            }
          }
          await this.mediaMtx.deletePath(session.stream_path).catch(() => {})
        }
      } catch (err: any) {
        cleanupWarning = `MediaMTX cleanup verification failed: ${err?.message ?? err}`
        this.logger.warn(`End session ${session.public_id}: ${cleanupWarning}`)
      }

      await this.expireAllViewerPresence(session).catch((e) => this.logger.warn(`expire viewer presence failed: ${e?.message ?? e}`))
      await this.endpoints.update({ session_id: session.id, is_active: true } as any, { is_active: false } as any).catch(() => {})
      await this.assignment.releaseSessionAssignments(session.id).catch(() => {})

      session.status = LiveSessionStatus.ENDED
      session.ended_at = new Date()
      session.last_activity_at = new Date()
      if (cleanupWarning) session.failure_reason = cleanupWarning
      else if (reason && !session.failure_reason) session.failure_reason = reason
      await this.sessions.save(session)
      await this.battles?.releaseClaimsForSession(Number(session.id)).catch(() => {})
      await this.giftGoals?.closeForSession(Number(session.id)).catch(() => {})
      // Transition all active video participants to left on session end
      const cleanupResult = await this.participants.cleanupParticipantsOnSessionEnd?.(session.public_id) ?? { count: 0, participants: [] }
      await this.redisSetState(session.public_id, session.status).catch(() => {})
      await this.redisDeleteViewerCount(session.public_id).catch(() => {})
      return { ...this.toPublic(session), cleanupWarning: cleanupWarning || undefined, participants: cleanupResult.participants }
    })
  }

  /**
   * Find and kick the publisher WebRTC session for a given stream path.
   * Only kicks sessions with state "publish" to avoid disconnecting viewers.
   * Returns result indicating success/failure and whether publisher was actually kicked.
   */
  private async kickPublisherWebRTCSession(streamPath: string): Promise<{ kicked: boolean; errors: string[] }> {
    if (!streamPath) return { kicked: false, errors: [] }
    const sessions = await this.mediaMtx.getWebRTCSessions()
    if (!sessions || sessions.length === 0) return { kicked: false, errors: [] }

    // Find publisher session(s) for this path
    const publisherSessions = sessions.filter(s => s.path === streamPath && s.state === 'publish')
    if (publisherSessions.length === 0) return { kicked: false, errors: [] }

    const errors: string[] = []
    let anyKicked = false

    for (const pubSession of publisherSessions) {
      this.logger.log(`Kicking publisher WebRTC session ${pubSession.id} for path ${streamPath}`)
      const result = await this.mediaMtx.kickWebRTCSession(pubSession.id)
      if (result.success) {
        this.logger.log(`Successfully kicked publisher WebRTC session ${pubSession.id}`)
        anyKicked = true
      } else {
        const errMsg = `Failed to kick publisher WebRTC session ${pubSession.id}: ${result.detail}`
        this.logger.warn(errMsg)
        errors.push(errMsg)
      }
    }

    // Verify publisher sessions are gone
    const remaining = await this.mediaMtx.getWebRTCSessions()
    const stillActive = remaining.filter(s => s.path === streamPath && s.state === 'publish')
    if (stillActive.length > 0) {
      const warnMsg = `Publisher WebRTC sessions still active for ${streamPath}: ${stillActive.map(s => s.id).join(', ')}`
      this.logger.warn(warnMsg)
      errors.push(warnMsg)
    }

    return { kicked: anyKicked && stillActive.length === 0, errors }
  }

  async verifyPublisher(publicId: string, userId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any })
    if (!session) throw new NotFoundException('Live session not found')
    if (userId && String(session.creator_id) !== String(userId)) throw new ForbiddenException('Not session owner')
    if (!session.stream_path) return { session: this.toPublic(session), verified: false, reason: 'no_stream_path' }
    const res = await this.verifyPublisherPublishing(session)
    if (res.publishing) {
      await this.transitionToLiveIfVerified(session)
      const refreshed = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any }) as LiveSession
      return { session: this.toPublic(refreshed), verified: true, verification: res }
    }
    return { session: this.toPublic(session), verified: false, verification: res }
  }

  async connectionStatus(publicId: string, userId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, userId)
    const isOwner = !!userId && String(session.creator_id) === String(userId)
    let publisher: any = { state: this.publisherStateLabel(session.status), verified: session.status === LiveSessionStatus.LIVE }
    let viewerSession: any = null
    if (isOwner && session.stream_path) {
      const res = await this.verifyPublisherPublishing(session)
      publisher = { ...publisher, verified: !!res.publishing, verification: res }
    }
    if (userId && !isOwner) {
      const vs = await this.viewerSessions.findOne({ where: { live_session_id: session.id, user_id: String(userId), state: LiveViewerState.ACTIVE } as any, order: { last_seen_at: 'DESC' } as any })
      if (vs) viewerSession = { viewerSessionId: vs.public_id, state: vs.state, lastSeenAt: vs.last_seen_at }
    }
    const viewerCount = await this.activeViewerCountEntity(session)
    return { session: this.toPublic(session), publisher, viewerSession, viewerCount, serverTime: new Date().toISOString() }
  }

  async reportConnection(publicId: string, userId: string, dto: any) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    const role = String(dto?.role || '').toLowerCase()
    const state = String(dto?.state || '').toLowerCase()

    if (role === 'publisher') {
      if (String(session.creator_id) !== String(userId)) throw new ForbiddenException('Not session owner')
      session.last_activity_at = new Date()
      if ((state.includes('interrupt') || state.includes('disconnect') || state.includes('fail')) && [LiveSessionStatus.LIVE, LiveSessionStatus.PUBLISHING].includes(session.status as any)) {
        if (canTransition(session.status, LiveSessionStatus.INTERRUPTED)) {
          session.status = LiveSessionStatus.INTERRUPTED
          session.failure_reason = dto?.detail || 'publisher_interrupted'
        }
      } else if ((state.includes('recover') || state.includes('reconnect') || state.includes('publish')) && session.status === LiveSessionStatus.INTERRUPTED) {
        if (canTransition(session.status, LiveSessionStatus.PUBLISHING)) session.status = LiveSessionStatus.PUBLISHING
      }
      await this.sessions.save(session)
      await this.redisSetState(session.public_id, session.status).catch(() => {})
      return { ok: true, status: session.status }
    }

    // viewer report may only refresh own viewer session
    if (dto?.viewerSessionId) {
      const vs = await this.viewerSessions.findOne({ where: { public_id: dto.viewerSessionId, live_session_id: session.id } as any })
      if (vs && String(vs.user_id) === String(userId)) {
        vs.last_seen_at = new Date()
        await this.viewerSessions.save(vs)
        await this.touchViewerPresence(session.public_id, vs.public_id).catch(() => {})
      }
    }
    return { ok: true, status: session.status }
  }

  async playback(publicId: string, mode?: 'webrtc' | 'hls', requesterId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, requesterId)
    if ([LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED].includes(session.status as any)) {
      throw new ConflictException('Session is not available for playback')
    }
    const cfg = this.mediaMtx.getEndpointConfiguration()
    const iceServers = this.mediaMtx.getIceServers ? this.mediaMtx.getIceServers() : []
    const streamPath = session.stream_path || `live/${session.public_id}`
    const readToken = this.issueMediaReadToken(session, streamPath, requesterId)
    const options: any[] = []
    if (!mode || mode === 'webrtc') options.push({ type: LiveEndpointType.PLAY_WEBRTC, url: cfg.publicWebrtcBaseUrl ? this.withReadToken(`${cfg.publicWebrtcBaseUrl}/${streamPath}/whep`, readToken) : null, protocol: 'webrtc', transport: { method: 'whep', tokenTransport: 'query', tokenParam: 'token' }, iceServers })
    if (!mode || mode === 'hls') options.push({ type: LiveEndpointType.PLAY_HLS, url: cfg.publicHlsBaseUrl ? this.withReadToken(`${cfg.publicHlsBaseUrl}/${streamPath}/index.m3u8`, readToken) : null, protocol: 'hls', transport: { tokenTransport: 'query', tokenParam: 'token' } })
    const recommended = (mode === 'hls') ? 'hls' : (cfg.publicWebrtcBaseUrl ? 'webrtc' : 'hls')
    return { sessionId: session.public_id, status: session.status, recommended, options }
  }

  private issueMediaReadToken(session: LiveSession, mediaPath: string, requesterId?: string): string {
    if (!this.config || !this.jwt) throw new ServiceUnavailableException('LIVE read authorization is not configured')
    const viewerId = requesterId ? Number(requesterId) : 0
    if (!Number.isSafeInteger(viewerId) || viewerId < 0) throw new ForbiddenException('Invalid viewer identity')
    const configuredTtl = Number(this.config.get('mediamtx.readTokenTtlSeconds') ?? 120)
    const expiresIn = Number.isInteger(configuredTtl) ? Math.min(Math.max(configuredTtl, 30), 300) : 120
    return this.jwt.sign({
      sub: viewerId,
      purpose: 'live-read',
      sessionId: session.public_id,
      mediaPath,
    }, { secret: getMediaReadSecret(this.config), expiresIn })
  }

  private withReadToken(url: string, token: string): string {
    return `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
  }

  async assertCanViewSession(session: LiveSession, requesterId?: string) {
    const creatorId = Number(session.creator_id)
    const viewerId = requesterId ? Number(requesterId) : 0
    if (!Number.isSafeInteger(creatorId) || creatorId <= 0 || !Number.isSafeInteger(viewerId) || viewerId < 0) {
      throw new ForbiddenException('Session is not accessible')
    }

    const creator = await this.users.findOne({ where: { id: creatorId } as any })
    if (!creator || creator.deleted_at || creator.account_status !== 'active') {
      throw new ForbiddenException('Session is not accessible')
    }

    if (viewerId) {
      const user = await this.users.findOne({ where: { id: viewerId } as any })
      if (!user || user.deleted_at || user.account_status !== 'active') {
        throw new ForbiddenException('Account is not permitted to access live sessions')
      }
      const blocked = await this.blocks.findOne({
        where: [
          { blocker_id: creatorId, blocked_id: viewerId } as any,
          { blocker_id: viewerId, blocked_id: creatorId } as any,
        ],
      })
      if (blocked) throw new ForbiddenException('Session is not accessible')
    }

    if (viewerId === creatorId) return

    const isFutureSchedule = session.status === LiveSessionStatus.CREATED
      && !!session.scheduled_at
      && session.scheduled_at.getTime() > Date.now()
    if (session.status !== LiveSessionStatus.LIVE && !isFutureSchedule) {
      throw new ForbiddenException('Session is not currently available')
    }

    const following = viewerId
      ? !!(await this.follows.findOne({ where: { follower_id: viewerId, following_id: creatorId, status: 'accepted' } as any }))
      : false
    const privacy = await this.dataSource.getRepository(UserPrivacySettings).findOne({ where: { user_id: creatorId } })
    if ((privacy?.is_private ?? creator.is_private) && !following) throw new ForbiddenException('Session is not accessible')

    const visibility = String(session.visibility || 'public')
    if (visibility === 'private') throw new ForbiddenException('Session is not accessible')
    if (visibility === 'followers_only') {
      if (!viewerId || !following) throw new ForbiddenException('Followers-only live access is not available for this viewer')
    }
  }

  async join(publicId: string, userId?: string, dto?: JoinLiveSessionDto) {
    if (!userId) throw new ForbiddenException('Authentication required')
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any })
    if (!session) throw new NotFoundException('Live session not found')

    await this.assertCanViewSession(session, String(userId))
    if (!LIVE_JOINABLE_STATUSES.includes(session.status as any)) {
      throw new ConflictException('Session is not joinable')
    }
    await this.assertViewerRestriction(session, String(userId), false)

    await this.expireStaleViewers(session.id).catch(() => {})
    const mode = dto?.mode || 'webrtc'
    const viewerSessionId = await this.upsertViewerJoin(session, String(userId), mode)
    await this.registerViewerPresenceRedis(session.public_id, viewerSessionId, String(userId)).catch(() => {})
    const count = await this.activeViewerCountEntity(session)
    await this.updatePeakViewers(session, count).catch(() => {})
    const playback = await this.playback(publicId, dto?.mode, String(userId))
    return { session: this.toPublic(session), viewerSessionId, playback, viewerCount: count }
  }

  async heartbeat(publicId: string, userId: string, viewerSessionId?: string) {
    if (!viewerSessionId) throw new BadRequestException('viewerSessionId is required')
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    const vs = await this.viewerSessions.findOne({ where: { public_id: viewerSessionId, live_session_id: session.id } as any })
    if (!vs || String(vs.user_id) !== String(userId)) throw new ForbiddenException('Viewer session not found or not owned by user')
    if (vs.state !== LiveViewerState.ACTIVE) throw new ConflictException('Viewer session is not active')

    const presenceAlive = await this.isViewerPresenceAlive(session.public_id, viewerSessionId).catch(() => true)
    if (!presenceAlive) {
      await this.markViewerEnded(vs, LiveViewerState.EXPIRED).catch(() => {})
      throw new ConflictException('Viewer session expired')
    }

    vs.last_seen_at = new Date()
    await this.viewerSessions.save(vs)
    await this.touchViewerPresence(session.public_id, viewerSessionId).catch(() => {})
    await this.expireStaleViewers(session.id).catch(() => {})
    const count = await this.activeViewerCountEntity(session)
    return { ok: true, viewerCount: count, updatedAt: new Date().toISOString() }
  }

  async leave(publicId: string, userId?: string, viewerSessionId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    if (!userId && !viewerSessionId) return { ok: true, viewerCount: await this.activeViewerCountEntity(session) }

    let vs: LiveViewerSession | null = null
    if (viewerSessionId) {
      vs = await this.viewerSessions.findOne({ where: { public_id: viewerSessionId, live_session_id: session.id } as any })
      if (userId && vs && String(vs.user_id) !== String(userId)) throw new ForbiddenException('Viewer session not owned by user')
    } else if (userId) {
      vs = await this.viewerSessions.findOne({ where: { live_session_id: session.id, user_id: String(userId), state: LiveViewerState.ACTIVE } as any, order: { last_seen_at: 'DESC' } as any })
    }
    if (vs) {
      await this.markViewerEnded(vs, LiveViewerState.LEFT).catch(() => {})
      await this.removeViewerPresenceRedis(session.public_id, vs.public_id).catch(() => {})
    }
    const count = await this.activeViewerCountEntity(session)
    return { ok: true, viewerCount: count }
  }

  async viewerCount(publicId: string, requesterId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, requesterId)
    await this.expireStaleViewers(session.id).catch(() => {})
    const count = await this.activeViewerCountEntity(session)
    return { sessionId: session.public_id, count, updatedAt: new Date().toISOString() }
  }

  async listViewers(publicId: string, requesterId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, requesterId)
    await this.expireStaleViewers(session.id).catch(() => {})
    const rows = await this.viewerSessions.find({
      where: { live_session_id: session.id, state: LiveViewerState.ACTIVE } as any,
      relations: { user: true } as any,
      order: { joined_at: 'DESC' } as any,
      take: 100,
    })
    return {
      sessionId: session.public_id,
      viewers: rows.map(v => ({
        userId: v.user_id != null ? String(v.user_id) : null,
        username: (v.user as any)?.username ?? null,
        displayName: (v.user as any)?.display_name ?? (v.user as any)?.displayName ?? (v.user as any)?.username ?? null,
        avatarUrl: (v.user as any)?.avatar_url ?? (v.user as any)?.avatarUrl ?? null,
        joinedAt: (v as any).joined_at ?? null,
      })),
    }
  }

  async listChat(publicId: string, limit = 30, requesterId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, requesterId)
    try {
      const items = await this.chatMessages.find({
        where: { session_id: session.id, status: 'visible' } as any,
        order: { created_at: 'DESC', id: 'DESC' } as any,
        take: 100,
      })
      const blockedIds = requesterId ? await this.getChatBlockedUserIds(requesterId) : new Set<string>()
      const visible = items.filter(item => !blockedIds.has(String(item.user_id))).slice(0, Math.min(Math.max(limit, 1), 100)).reverse()
      const authors = await this.users.find({ where: { id: In(visible.map(item => Number(item.user_id))) } as any })
      const byId = new Map(authors.map(author => [String(author.id), author]))
      return visible.map(message => this.toChatDto(session, message, byId.get(String(message.user_id))))
    } catch (err: any) {
      this.logger.warn(`listChat query failed for ${publicId}: ${err?.message ?? err}`)
      return []
    }
  }

  async getChatBlockedUserIds(userId: string): Promise<Set<string>> {
    const id = Number(userId)
    if (!Number.isSafeInteger(id) || id <= 0) return new Set()
    const rows = await this.blocks.find({
      where: [{ blocker_id: id }, { blocked_id: id }] as any,
    })
    return new Set(rows.map(row => String(Number(row.blocker_id) === id ? row.blocked_id : row.blocker_id)))
  }

  async sendChat(publicId: string, userId: string, content: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, String(userId))
    if (!LIVE_JOINABLE_STATUSES.includes(session.status as any)) throw new ConflictException('Chat unavailable for this session state')
    await this.assertViewerRestriction(session, String(userId), true)
    const text = (content || '').trim()
    if (!text) throw new BadRequestException('Message content required')
    if (text.length > 1000) throw new BadRequestException('Message too long')

    const user = await this.users.findOne({ where: { id: Number(userId) } as any })
    if (!user || user.account_status === 'suspended' || user.account_status === 'deleted') throw new ForbiddenException('Account is not permitted to chat')
    const blocked = await this.blocks.findOne({
      where: [
        { blocker_id: Number(session.creator_id), blocked_id: Number(userId) } as any,
        { blocker_id: Number(userId), blocked_id: Number(session.creator_id) } as any,
      ],
    })
    if (blocked) throw new ForbiddenException('Chat is not available')

    await this.assertChatPolicy(session, userId, text)
    if (this.redis) {
      const key = `live:chat:rl:${session.id}:${userId}`
      const n = await this.redis.incr(key)
      if (n === 1) await this.redis.expire(key, 5)
      if (n > 8) throw new ConflictException('Rate limit exceeded')
    }
    const msg = this.chatMessages.create({ session_id: session.id, user_id: String(userId), content: text, type: 'text', status: 'visible' } as any)
    const saved: any = await this.chatMessages.save(msg as any)
    const ent = Array.isArray(saved) ? saved[0] : saved
    session.total_comments = (session.total_comments || 0) + 1
    await this.sessions.save(session).catch(() => {})
    return this.toChatDto(session, ent, user)
  }

  async listSessions(opts?: string | (ListLiveSessionsDto & { requesterId?: string }), legacyLimit = 20) {
    const params = typeof opts === 'string' || opts === undefined
      ? { status: typeof opts === 'string' ? opts : undefined, limit: legacyLimit, offset: 0, q: undefined as string | undefined, category: undefined as string | undefined, following: false, scheduled: false, requesterId: undefined as string | undefined }
      : { ...opts, limit: opts.limit ?? 20, offset: opts.offset ?? 0, following: opts.following === true, scheduled: opts.scheduled === true }
    const limit = Math.min(Math.max(Number(params.limit) || 20, 1), 100)
    const offset = Math.max(Number(params.offset) || 0, 0)
    const requesterId = params.requesterId ? String(params.requesterId) : undefined
    const q = (params.q || '').trim()
    const category = (params.category || '').trim().toLowerCase()
    if (params.following && !requesterId) {
      throw new ForbiddenException('Authentication is required for following-only discovery')
    }

    const qb = this.sessions.createQueryBuilder('s')
      .leftJoinAndSelect('s.creator', 'creator')

    if (!requesterId) qb.where('s.visibility = :visibility', { visibility: 'public' })
    if (params.scheduled) {
      qb.andWhere('s.status = :created', { created: LiveSessionStatus.CREATED })
        .andWhere('s.scheduled_at IS NOT NULL AND s.scheduled_at > :now', { now: new Date() })
    } else {
      qb.andWhere('s.status = :live', { live: LiveSessionStatus.LIVE })
    }
    if (params.following && requesterId) {
      qb.andWhere(`EXISTS (
        SELECT 1 FROM follows f
        WHERE f.follower_id = :requesterId
          AND f.following_id = s.creator_id
          AND f.status = 'accepted'
      )`, { requesterId })
    }

    if (q) {
      qb.andWhere('(s.title ILIKE :q OR s.description ILIKE :q OR creator.username ILIKE :q OR creator.full_name ILIKE :q) ESCAPE \'\\\'', { q: `%${q.replace(/[\\%_]/g, '\\$&')}%` })
    }
    if (category) qb.andWhere(`COALESCE(s.config->>'category', '') = :category`, { category })

    if (params.scheduled) {
      qb.orderBy('s.scheduled_at', 'ASC').addOrderBy('s.id', 'ASC')
    } else {
      qb.orderBy('s.started_at', 'DESC', 'NULLS LAST').addOrderBy('s.id', 'DESC')
    }

    const target = limit + 1
    const items: LiveSession[] = []
    const batchSize = 50
    let queryOffset = 0
    let visibleOffset = 0
    while (items.length < target) {
      const candidates = await qb.skip(queryOffset).take(batchSize).getMany()
      for (const session of candidates) {
        try {
          await this.assertCanViewSession(session, requesterId)
        } catch (err: any) {
          if (err instanceof ForbiddenException) continue
          throw err
        }
        if (visibleOffset < offset) {
          visibleOffset++
          continue
        }
        items.push(session)
        if (items.length === target) break
      }
      if (candidates.length < batchSize) break
      queryOffset += candidates.length
    }

    const hasMore = items.length > limit
    const page = hasMore ? items.slice(0, limit) : items
    return {
      items: await Promise.all(page.map(async s => ({ ...this.toPublic(s), viewerCount: await this.activeViewerCountEntity(s) }))),
      pagination: { limit, offset, nextOffset: hasMore ? offset + limit : null, hasMore },
    }
  }

  async getSession(publicId: string, requesterId?: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any })
    if (!session) throw new NotFoundException('Live session not found')
    await this.assertCanViewSession(session, requesterId)
    return { ...this.toPublic(session), viewerCount: await this.activeViewerCountEntity(session) }
  }

  async getCreatorMe(userId: string) {
    const active = await this.sessions.findOne({ where: { creator_id: String(userId), status: In(LIVE_ACTIVE_STATUSES as any) } as any, order: { updated_at: 'DESC' } as any, relations: { creator: true } as any })
    return active ? this.toPublic(active) : null
  }

  async getCreatorHistory(userId: string, limit = 20) {
    const items = await this.sessions.find({ where: { creator_id: String(userId) } as any, order: { created_at: 'DESC' } as any, take: Math.min(Math.max(limit, 1), 50), relations: { creator: true } as any })
    return items.map(s => this.toPublic(s))
  }

  async authorizePublish(path: string, token?: string) {
    if (!path) throw new BadRequestException('path is required')
    const participantMatch = path.match(/^(.*)\/p\/([0-9a-fA-F-]{36})$/)
    if (participantMatch) {
      return this.participants.authorizeParticipantPublish(participantMatch[1], participantMatch[2], token)
    }
    const session = await this.sessions.findOne({ where: { stream_path: path } as any })
    if (!session) return { allowed: false, reason: 'unknown_path' }
    if (session.publish_token_revoked_at) return { allowed: false, reason: 'token_revoked' }
    if (session.publish_token_expires_at && session.publish_token_expires_at.getTime() < Date.now()) return { allowed: false, reason: 'token_expired' }
    if (![LiveSessionStatus.CREATED, LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING, LiveSessionStatus.LIVE, LiveSessionStatus.INTERRUPTED, LiveSessionStatus.ENDING].includes(session.status as any)) {
      return { allowed: false, reason: 'invalid_state' }
    }
    if (!session.publish_token_hash || !token) return { allowed: false, reason: 'token_required' }
    const hash = createHash('sha256').update(token).digest('hex')
    if (hash !== session.publish_token_hash) return { allowed: false, reason: 'invalid_token' }
    return { allowed: true, sessionId: session.public_id }
  }

  async authorizeRead(path: string, token?: string) {
    if (!path) return { allowed: false, reason: 'path_required' }
    if (!token || !this.config || !this.jwt) return { allowed: false, reason: 'token_required' }

    let payload: any
    try {
      payload = this.jwt.verify(token, { secret: getMediaReadSecret(this.config) })
    } catch {
      return { allowed: false, reason: 'invalid_token' }
    }
    const viewerId = Number(payload.sub)
    if (
      payload.purpose !== 'live-read'
      || !Number.isSafeInteger(viewerId)
      || viewerId < 0
      || typeof payload.sessionId !== 'string'
      || typeof payload.mediaPath !== 'string'
      || (path !== payload.mediaPath && !path.startsWith(`${payload.mediaPath}/`))
    ) {
      return { allowed: false, reason: 'invalid_token' }
    }

    const mediaPath = String(payload.mediaPath).replace(/^\//, '')
    const session = await this.sessions.findOne({ where: { stream_path: mediaPath } as any })
    if (!session || session.public_id !== payload.sessionId) return { allowed: false, reason: 'unknown_path' }
    if (![LiveSessionStatus.LIVE, LiveSessionStatus.INTERRUPTED, LiveSessionStatus.ENDING].includes(session.status as any)) {
      return { allowed: false, reason: 'session_not_active' }
    }
    try {
      await this.assertCanViewSession(session, viewerId > 0 ? String(viewerId) : undefined)
    } catch {
      return { allowed: false, reason: 'access_denied' }
    }
    return { allowed: true, sessionId: session.public_id }
  }

  async markPublishingByPath(path: string) {
    const session = await this.sessions.findOne({ where: { stream_path: path } as any })
    if (!session) throw new NotFoundException('Session for path not found')
    if ([LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED].includes(session.status as any)) {
      throw new ConflictException('Session not in a publishable state')
    }
    if ([LiveSessionStatus.CREATED, LiveSessionStatus.PREPARING, LiveSessionStatus.INTERRUPTED].includes(session.status as any)) {
      if (canTransition(session.status, LiveSessionStatus.PUBLISHING)) {
        session.status = LiveSessionStatus.PUBLISHING
        session.last_activity_at = new Date()
        await this.sessions.save(session)
        await this.redisSetState(session.public_id, session.status).catch(() => {})
      }
    }
    return this.toPublic(session)
  }

  async confirmPublishingState(path: string) {
    const session = await this.sessions.findOne({ where: { stream_path: path } as any })
    if (!session) throw new NotFoundException('Session for path not found')
    const res = await this.mediaMtx.isPathPublishing(path).catch(() => ({ known: false, publishing: false, detail: 'unavailable' }))
    if (res.publishing) {
      await this.transitionToLiveIfVerified(session)
      const refreshed = await this.sessions.findOne({ where: { public_id: session.public_id } as any })
      return { ...(this.toPublic(refreshed as LiveSession) as any), verified: true, verification: res }
    }
    return { ...this.toPublic(session), verified: false, verification: res }
  }

  async interruptByPath(path: string, reason = 'publisher_disconnected') {
    const session = await this.sessions.findOne({ where: { stream_path: path } as any })
    if (!session) return null
    if ([LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED].includes(session.status as any)) return this.toPublic(session)
    if ([LiveSessionStatus.LIVE, LiveSessionStatus.PUBLISHING].includes(session.status as any) && canTransition(session.status, LiveSessionStatus.INTERRUPTED)) {
      session.status = LiveSessionStatus.INTERRUPTED
      session.failure_reason = reason
      session.last_activity_at = new Date()
      await this.sessions.save(session)
      await this.redisSetState(session.public_id, session.status).catch(() => {})
    }
    return this.toPublic(session)
  }

  async recoverRuntimeState(): Promise<{ reconciled: number; ended: number; failed: number; expiredViewers: number; deferred?: boolean; reason?: string }> {
    // Prevent overlapping recovery executions within this process
    if (this.recoveryInProgress) {
      this.logger.log('LIVE recovery: already in progress, skipping')
      return { reconciled: 0, ended: 0, failed: 0, expiredViewers: 0, deferred: true, reason: 'already_in_progress' }
    }
    this.recoveryInProgress = true
    const result = { reconciled: 0, ended: 0, failed: 0, expiredViewers: 0, deferred: false, reason: undefined as string | undefined }

    try {
      // Health check: if MediaMTX is unavailable, defer recovery
      const mediaMtxHealthy = await this.mediaMtx.checkHealth().then(h => h.reachable).catch(() => false)
      if (!mediaMtxHealthy) {
        this.logger.warn('LIVE recovery: MediaMTX unavailable, deferring reconciliation')
        result.deferred = true
        result.reason = 'mediamtx_unavailable'
        return result
      }

      // Health check: if Redis is configured but unavailable, defer Redis reconciliation but continue DB/MediaMTX
      const redisHealthy = this.redis ? await this.redis.ping().then(() => true).catch(() => false) : true
      if (!redisHealthy) {
        this.logger.warn('LIVE recovery: Redis unavailable, skipping Redis reconciliation')
      }

      // 1. Handle stuck ENDING sessions — complete their termination
      const endingSessions = await this.sessions.find({
        where: { status: LiveSessionStatus.ENDING } as any
      }).catch(() => [] as LiveSession[])

      for (const session of endingSessions) {
        result.reconciled++
        try {
          this.logger.log(`LIVE recovery: completing stuck ENDING session ${session.public_id}`)
          // Check if publisher is already gone
          let publisherGone = true
          if (session.stream_path) {
            const pub = await this.mediaMtx.isPathPublishing(session.stream_path).catch(() => ({ known: false, publishing: false }))
            publisherGone = !pub.publishing
            // Kick any remaining publisher
            if (pub.publishing) {
              await this.kickPublisherWebRTCSession(session.stream_path).catch(() => {})
              await this.mediaMtx.deletePath(session.stream_path).catch(() => {})
              publisherGone = true
            }
          }
          // Revoke token if not already revoked
          if (!session.publish_token_revoked_at) {
            session.publish_token_revoked_at = new Date()
            await this.sessions.save(session)
          }
          // Complete termination
          await this.expireAllViewerPresence(session).catch(() => {})
          await this.endpoints.update({ session_id: session.id, is_active: true } as any, { is_active: false } as any).catch(() => {})
          await this.assignment.releaseSessionAssignments(session.id).catch(() => {})
          session.status = LiveSessionStatus.ENDED
          session.ended_at = session.ended_at || new Date()
          session.last_activity_at = new Date()
          if (!session.failure_reason) session.failure_reason = 'recovery_completed_stuck_ending'
          await this.sessions.save(session)
          await this.battles?.releaseClaimsForSession(Number(session.id)).catch(() => {})
      await this.giftGoals?.closeForSession(Number(session.id)).catch(() => {})
          if (redisHealthy) {
            await this.redisSetState(session.public_id, session.status).catch(() => {})
            await this.redisDeleteViewerCount(session.public_id).catch(() => {})
          }
          result.ended++
          this.logger.log(`LIVE recovery: session ${session.public_id} ENDING→ENDED (publisherGone=${publisherGone})`)
        } catch (err: any) {
          result.failed++
          this.logger.warn(`LIVE recovery: failed to complete ENDING session ${session.public_id}: ${err?.message ?? err}`)
        }
      }

      // 2. Reconcile non-terminal sessions (existing logic, improved)
      const candidates = await this.sessions.find({
        where: { status: In([LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING, LiveSessionStatus.LIVE, LiveSessionStatus.INTERRUPTED] as any) } as any
      }).catch(() => [] as LiveSession[])

      for (const session of candidates) {
        result.reconciled++
        try {
          if (session.stream_path) {
            const pub = await this.mediaMtx.isPathPublishing(session.stream_path).catch(() => ({ known: false, publishing: false }))
            if (pub.publishing) {
              await this.transitionToLiveIfVerified(session).catch(() => {})
              this.logger.log(`LIVE recovery: session ${session.public_id} publisher active → LIVE`)
              continue
            }
            if (pub.known === true && session.status === LiveSessionStatus.LIVE && canTransition(session.status, LiveSessionStatus.INTERRUPTED)) {
              session.status = LiveSessionStatus.INTERRUPTED
              session.failure_reason = 'publisher_not_observed_during_recovery'
              await this.sessions.save(session)
              if (redisHealthy) await this.redisSetState(session.public_id, session.status).catch(() => {})
              this.logger.log(`LIVE recovery: session ${session.public_id} LIVE→INTERRUPTED (publisher not observed)`)
            } else if (pub.known === false) {
              // MediaMTX doesn't know about path — could be unavailable or path expired
              // Don't change state, just log
              this.logger.log(`LIVE recovery: session ${session.public_id} MediaMTX path unknown (deferring)`)
            }
          }
        } catch (err: any) {
          result.failed++
          this.logger.warn(`LIVE recovery: failed for session ${session.public_id}: ${err?.message ?? err}`)
        }
      }

      // 3. Clean up orphaned MediaMTX paths for terminal sessions
      try {
        const terminalSessions = await this.sessions.find({
          where: { status: In([LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED] as any) } as any
        }).catch(() => [] as LiveSession[])

        const terminalPaths = new Set(terminalSessions.map(s => s.stream_path).filter(Boolean))
        // Delete MediaMTX paths that correspond to terminal sessions
        for (const sp of terminalPaths) {
          if (sp) {
            await this.mediaMtx.deletePath(sp).catch(() => {})
            // Kick any remaining publishers
            await this.kickPublisherWebRTCSession(sp).catch(() => {})
          }
        }
        // Revoke tokens for terminal sessions that still have unrevoked tokens
        for (const session of terminalSessions) {
          if (!session.publish_token_revoked_at) {
            session.publish_token_revoked_at = new Date()
            await this.sessions.save(session).catch(() => {})
            this.logger.log(`LIVE recovery: revoked token for terminal session ${session.public_id}`)
          }
        }
      } catch (err: any) {
        this.logger.warn(`LIVE recovery: orphaned cleanup failed: ${err?.message ?? err}`)
      }

      // 4. Reconcile Redis viewer counts for non-terminal sessions
      if (redisHealthy) {
        try {
          for (const session of candidates) {
            // Reconcile viewer count from DB
            const dbCount = await this.viewerSessions.count({ where: { live_session_id: session.id, state: LiveViewerState.ACTIVE } as any })
            const redisCountKey = this.viewerCountKey(session.public_id)
            const redisCount = await this.redis?.get(redisCountKey).catch(() => null)
            if (redisCount !== null && redisCount !== undefined && parseInt(redisCount, 10) !== dbCount) {
              await this.redis?.set(redisCountKey, String(dbCount), 'EX', 300).catch(() => {})
              this.logger.log(`LIVE recovery: reconciled viewer count for ${session.public_id}: redis=${redisCount} → db=${dbCount}`)
            }
          }
        } catch (err: any) {
          this.logger.warn(`LIVE recovery: viewer count reconciliation failed: ${err?.message ?? err}`)
        }
      }

      // 5. Expire stale viewer presence (existing logic)
      const expired = await this.viewerSessions.createQueryBuilder()
        .update()
        .set({ state: LiveViewerState.EXPIRED, left_at: new Date() })
        .where('state = :state', { state: LiveViewerState.ACTIVE })
        .andWhere('last_seen_at IS NOT NULL AND last_seen_at < :staleBefore', { staleBefore: new Date(Date.now() - VIEWER_PRESENCE_STALE_MS) })
        .execute().catch(() => ({ affected: 0 } as any))
      result.expiredViewers = Number((expired as any)?.affected || 0)

      // 6. Clean up orphaned Redis state for terminal sessions
      if (redisHealthy) {
        try {
          const terminalSessions = await this.sessions.find({
            where: { status: In([LiveSessionStatus.ENDED, LiveSessionStatus.CANCELLED, LiveSessionStatus.FAILED] as any) } as any
          }).catch(() => [] as LiveSession[])
          for (const session of terminalSessions) {
            await this.redis?.del(`live:session:${session.public_id}:state`).catch(() => {})
            await this.redis?.del(this.viewerCountKey(session.public_id)).catch(() => {})
            await this.redis?.del(this.viewerSetKey(session.public_id)).catch(() => {})
          }
        } catch (err: any) {
          this.logger.warn(`LIVE recovery: Redis cleanup for terminal sessions failed: ${err?.message ?? err}`)
        }
      }

      return result
    } finally {
      this.recoveryInProgress = false
    }
  }

  private async requireOwned(publicId: string, userId: string) {
    const session = await this.sessions.findOne({ where: { public_id: publicId } as any, relations: { creator: true } as any })
    if (!session) throw new NotFoundException('Live session not found')
    if (String(session.creator_id) !== String(userId)) throw new ForbiddenException('Not session owner')
    return session
  }

  private async assertViewerRestriction(session: LiveSession, userId: string, forChat: boolean) {
    if (!this.viewerRestrictions) return
    const rows = await this.viewerRestrictions.find({
      where: { session_id: session.id, user_id: String(userId), is_active: true } as any,
    })
    const blocked = rows.some(row => {
      const active = !row.expires_at || row.expires_at.getTime() > Date.now()
      return active && (row.restriction_type === 'banned' || (forChat && row.restriction_type === 'muted'))
    })
    if (blocked) throw new ForbiddenException(forChat ? 'You are restricted from chatting in this session' : 'You are banned from this session')
  }

  private async assertChatPolicy(session: LiveSession, userId: string, content: string) {
    const chat = session.config?.chat || {}
    const keywordFilters: string[] = Array.isArray(chat.keywordFilters) ? chat.keywordFilters : []
    const normalized = content.toLowerCase()
    if (keywordFilters.some(keyword => typeof keyword === 'string' && keyword && normalized.includes(keyword.toLowerCase()))) {
      throw new BadRequestException({ statusCode: 400, error: 'Bad Request', message: 'Message was blocked by the creator filters', code: 'keyword_filtered' })
    }

    const seconds = Number.isInteger(chat.slowModeSeconds) ? Math.min(Math.max(chat.slowModeSeconds, 0), 300) : 0
    if (!seconds) return
    const key = `live:chat:slow:${session.id}:${userId}`
    if (this.redis) {
      try {
        const accepted = await this.redis.set(key, String(Date.now()), 'EX', seconds, 'NX')
        if (accepted) return
        const ttl = await this.redis.pttl(key)
        const retryAfterSeconds = ttl > 0 ? Math.max(1, Math.ceil(ttl / 1000)) : seconds
        throw new ConflictException({ statusCode: 409, error: 'Conflict', message: `Slow mode is active. Wait ${retryAfterSeconds}s before sending another message.`, code: 'slow_mode', retryAfterSeconds })
      } catch (err: any) {
        if (err?.getResponse?.()?.code === 'slow_mode') throw err
      }
    }
    const now = Date.now()
    const nextAllowed = this.chatSlowMode.get(key) || 0
    if (nextAllowed > now) {
      throw new ConflictException({ statusCode: 409, error: 'Conflict', message: `Slow mode is active. Wait ${Math.ceil((nextAllowed - now) / 1000)}s before sending another message.`, code: 'slow_mode', retryAfterSeconds: Math.ceil((nextAllowed - now) / 1000) })
    }
    this.chatSlowMode.set(key, now + seconds * 1000)
  }

  private toChatDto(session: LiveSession, message: LiveChatMessage, author?: User) {
    return {
      id: message.public_id,
      sessionId: session.public_id,
      userId: String(message.user_id),
      userPublicId: author?.public_id ?? null,
      author: author ? {
        id: author.public_id,
        username: author.username,
        displayName: author.full_name || author.username,
        avatarUrl: author.avatar_storage_key,
        isVerified: author.is_verified,
      } : null,
      content: message.content,
      type: message.type,
      status: message.status,
      pinnedAt: message.pinned_at,
      pinnedBy: message.pinned_by_user_id ? String(message.pinned_by_user_id) : null,
      createdAt: message.created_at,
      // Aliases consumed by the web client's chat mapper (sender/senderName/username).
      sender: author ? { id: author.public_id, username: author.username, displayName: author.full_name || author.username } : null,
      senderName: author?.username ?? null,
      username: author?.username ?? null,
    }
  }

  private parseScheduledAt(value: string | null | undefined): Date | null {
    if (value === undefined || value === null || value === '') return null
    const date = new Date(value)
    if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
      throw new BadRequestException('scheduledAt must be a valid future date')
    }
    return date
  }

  private assertScheduledTimeReached(session: LiveSession) {
    if (session.scheduled_at && session.scheduled_at.getTime() > Date.now()) {
      throw new ConflictException('Scheduled live session has not reached its start time')
    }
  }

  private assertMutableForMetadata(session: LiveSession) {
    if ([LiveSessionStatus.ENDING, LiveSessionStatus.ENDED, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED].includes(session.status as any)) {
      throw new ConflictException(`Cannot modify session in status ${session.status}`)
    }
  }

  private requireTransition(session: LiveSession, to: LiveSessionStatus) {
    if (!canTransition(session.status, to)) throw new ConflictException(`Invalid live session transition: ${session.status} -> ${to}`)
  }

  private async verifyPublisherPublishing(session: LiveSession): Promise<{ known: boolean; publishing: boolean; detail?: string }> {
    if (!session.stream_path) return { known: false, publishing: false, detail: 'no_stream_path' }
    return this.mediaMtx.isPathPublishing(session.stream_path).catch(() => ({ known: false, publishing: false, detail: 'unavailable' }))
  }

  private async transitionToLiveIfVerified(session: LiveSession) {
    const current = await this.sessions.findOne({ where: { public_id: session.public_id } as any })
    if (!current) throw new NotFoundException('Live session not found')
    this.assertScheduledTimeReached(current)
    if (current.status === LiveSessionStatus.LIVE) return current
    if (![LiveSessionStatus.PREPARING, LiveSessionStatus.PUBLISHING, LiveSessionStatus.INTERRUPTED].includes(current.status as any)) {
      throw new ConflictException(`Cannot mark LIVE from status ${current.status}`)
    }
    this.requireTransition(current, LiveSessionStatus.LIVE)
    current.status = LiveSessionStatus.LIVE
    current.started_at = current.started_at || new Date()
    current.last_activity_at = new Date()
    current.failure_reason = null
    await this.sessions.save(current)
    await this.redisSetState(current.public_id, current.status).catch(() => {})
    if (this.liveNotifications) {
      await this.liveNotifications.notifyLiveStarted(current).catch(() => {
        this.logger.warn('LIVE start notification fanout failed')
      })
    }
    return current
  }

  private async upsertViewerJoin(session: LiveSession, userId: string, mode: string): Promise<string> {
    const existing = await this.viewerSessions.findOne({ where: { live_session_id: session.id, user_id: userId, state: LiveViewerState.ACTIVE } as any })
    const now = new Date()
    if (existing) {
      existing.last_seen_at = now
      existing.left_at = null
      if (mode) existing.playback_mode = mode
      await this.viewerSessions.save(existing)
      if (!existing.public_id) {
        existing.public_id = `vs-${existing.id || randomBytes(6).toString('hex')}`
        await this.viewerSessions.save(existing)
      }
      return String(existing.public_id)
    }
    const vs = this.viewerSessions.create({ live_session_id: session.id, user_id: userId, joined_at: now, last_seen_at: now, playback_mode: mode || null, state: LiveViewerState.ACTIVE } as any)
    const saved: any = await this.viewerSessions.save(vs as any)
    const ent = Array.isArray(saved) ? saved[0] : saved
    if (!ent.public_id) {
      ent.public_id = `vs-${ent.id || randomBytes(6).toString('hex')}`
      await this.viewerSessions.save(ent)
    }
    return String(ent.public_id)
  }

  private async markViewerEnded(vs: LiveViewerSession, state: LiveViewerState) {
    if (vs.state !== LiveViewerState.ACTIVE && state !== LiveViewerState.EXPIRED) return
    vs.state = state
    vs.left_at = vs.left_at || new Date()
    vs.last_seen_at = new Date()
    await this.viewerSessions.save(vs)
  }

  private async expireStaleViewers(sessionId: string) {
    const staleBefore = new Date(Date.now() - VIEWER_PRESENCE_STALE_MS)
    await this.viewerSessions.createQueryBuilder()
      .update()
      .set({ state: LiveViewerState.EXPIRED, left_at: new Date() })
      .where('live_session_id = :sessionId', { sessionId })
      .andWhere('state = :state', { state: LiveViewerState.ACTIVE })
      .andWhere('last_seen_at IS NOT NULL AND last_seen_at < :staleBefore', { staleBefore })
      .execute().catch(() => {})
  }

  private async expireAllViewerPresence(session: LiveSession) {
    await this.viewerSessions.update({ live_session_id: session.id, state: LiveViewerState.ACTIVE } as any, { state: LiveViewerState.LEFT, left_at: new Date(), last_seen_at: new Date() } as any).catch(() => {})
    if (this.redis) {
      await this.redis.del(this.viewerSetKey(session.public_id)).catch(() => {})
      await this.redis.del(this.viewerCountKey(session.public_id)).catch(() => {})
    }
  }

  private viewerCountKey(sessionPublicId: string) { return `live:session:${sessionPublicId}:viewer_count` }
  private viewerSetKey(sessionPublicId: string) { return `live:session:${sessionPublicId}:viewers` }
  private viewerPresenceKey(sessionPublicId: string, viewerSessionId: string) { return `live:session:${sessionPublicId}:viewer:${viewerSessionId}:presence` }

  private async registerViewerPresenceRedis(sessionPublicId: string, viewerSessionId: string, userId: string) {
    if (!this.redis) return
    const pKey = this.viewerPresenceKey(sessionPublicId, viewerSessionId)
    const sKey = this.viewerSetKey(sessionPublicId)
    const cKey = this.viewerCountKey(sessionPublicId)
    const existed = await this.redis.exists(pKey)
    const multi = this.redis.multi()
    multi.set(pKey, JSON.stringify({ userId, at: Date.now() }), 'EX', VIEWER_PRESENCE_TTL_SEC)
    multi.sadd(sKey, viewerSessionId)
    multi.expire(sKey, VIEWER_SET_TTL_SEC)
    if (!existed) multi.incr(cKey)
    multi.expire(cKey, VIEWER_SET_TTL_SEC)
    await multi.exec()
  }

  private async touchViewerPresence(sessionPublicId: string, viewerSessionId: string) {
    if (!this.redis) return
    const pKey = this.viewerPresenceKey(sessionPublicId, viewerSessionId)
    const sKey = this.viewerSetKey(sessionPublicId)
    const cKey = this.viewerCountKey(sessionPublicId)
    const exists = await this.redis.exists(pKey)
    if (!exists) return
    const multi = this.redis.multi()
    multi.expire(pKey, VIEWER_PRESENCE_TTL_SEC)
    multi.sadd(sKey, viewerSessionId)
    multi.expire(sKey, VIEWER_SET_TTL_SEC)
    multi.expire(cKey, VIEWER_SET_TTL_SEC)
    await multi.exec()
  }

  private async removeViewerPresenceRedis(sessionPublicId: string, viewerSessionId: string) {
    if (!this.redis) return
    const pKey = this.viewerPresenceKey(sessionPublicId, viewerSessionId)
    const sKey = this.viewerSetKey(sessionPublicId)
    const cKey = this.viewerCountKey(sessionPublicId)
    const existed = await this.redis.exists(pKey)
    const multi = this.redis.multi()
    multi.del(pKey)
    multi.srem(sKey, viewerSessionId)
    if (existed) multi.decr(cKey)
    multi.expire(sKey, VIEWER_SET_TTL_SEC)
    multi.expire(cKey, VIEWER_SET_TTL_SEC)
    await multi.exec()
    const v = await this.redis.get(cKey)
    if (v && parseInt(v, 10) < 0) await this.redis.set(cKey, '0', 'EX', VIEWER_SET_TTL_SEC)
  }

  private async isViewerPresenceAlive(sessionPublicId: string, viewerSessionId: string): Promise<boolean> {
    if (!this.redis) return true
    const exists = await this.redis.exists(this.viewerPresenceKey(sessionPublicId, viewerSessionId))
    return !!exists
  }

  private async activeViewerCountEntity(session: LiveSession): Promise<number> {
    if (this.redis) {
      try {
        const cKey = this.viewerCountKey(session.public_id)
        const sKey = this.viewerSetKey(session.public_id)
        const ids: string[] = await this.redis.smembers(sKey)
        if (ids && ids.length) {
          let active = 0
          for (const id of ids) {
            const alive = await this.redis.exists(this.viewerPresenceKey(session.public_id, id))
            if (alive) active++
            else await this.redis.srem(sKey, id).catch(() => {})
          }
          await this.redis.set(cKey, String(active), 'EX', VIEWER_SET_TTL_SEC)
          return active
        }
        const v = await this.redis.get(cKey)
        if (v !== null && v !== undefined) return Math.max(0, parseInt(v, 10) || 0)
      } catch (err: any) {
        this.logger.warn(`Redis viewer count read failed: ${err?.message ?? err}`)
      }
    }
    return this.viewerSessions.count({ where: { live_session_id: session.id, state: LiveViewerState.ACTIVE } as any })
  }

  private async redisDeleteViewerCount(sessionPublicId: string) {
    if (!this.redis) return
    await this.redis.del(this.viewerCountKey(sessionPublicId)).catch(() => {})
  }

  private async updatePeakViewers(session: LiveSession, count: number) {
    if (count > (session.peak_viewers || 0)) {
      session.peak_viewers = count
      await this.sessions.update({ id: session.id } as any, { peak_viewers: count } as any).catch(() => {})
    }
  }

  private async redisSetState(sessionPublicId: string, status: string) {
    if (!this.redis) return
    await this.redis.set(`live:session:${sessionPublicId}:state`, status, 'EX', 3600)
  }

  private async ensureDefaultEndpoints(session: LiveSession, nodePublicId: string | null) {
    const cfg = this.mediaMtx.getEndpointConfiguration()
    const path = session.stream_path || `live/${session.public_id}`
    const defs = [
      { type: LiveEndpointType.PUBLISH_WEBRTC, url_ref: cfg.publicWebrtcBaseUrl ? `${cfg.publicWebrtcBaseUrl}/${path}/whip` : path },
      { type: LiveEndpointType.PLAY_WEBRTC, url_ref: cfg.publicWebrtcBaseUrl ? `${cfg.publicWebrtcBaseUrl}/${path}/whep` : null },
      { type: LiveEndpointType.PLAY_HLS, url_ref: cfg.publicHlsBaseUrl ? `${cfg.publicHlsBaseUrl}/${path}/index.m3u8` : null },
    ]
    for (const d of defs) {
      const existing = await this.endpoints.findOne({ where: { session_id: session.id, type: d.type } as any })
      if (existing) {
        existing.url_ref = d.url_ref as any
        existing.protocol_details = { ...(existing.protocol_details || {}), assignedNodeId: nodePublicId }
        existing.is_active = ![LiveSessionStatus.ENDED, LiveSessionStatus.FAILED, LiveSessionStatus.CANCELLED].includes(session.status as any)
        existing.expires_at = session.publish_token_expires_at
        await this.endpoints.save(existing)
      } else {
        await this.endpoints.save(this.endpoints.create({ session_id: session.id, type: d.type, url_ref: d.url_ref, protocol_details: { assignedNodeId: nodePublicId }, is_active: true, expires_at: session.publish_token_expires_at } as any))
      }
    }
  }

  private publishDescriptor(session: LiveSession, token: string | null, endpoints: any, reused: boolean, assignedNodeId: string | null) {
    const streamPath = session.stream_path || `live/${session.public_id}`
    const whipUrl = endpoints.publicWebrtcBaseUrl ? `${endpoints.publicWebrtcBaseUrl}/${streamPath}/whip` : null
    const whepUrl = endpoints.publicWebrtcBaseUrl ? `${endpoints.publicWebrtcBaseUrl}/${streamPath}/whep` : null
    const hlsUrl = endpoints.publicHlsBaseUrl ? `${endpoints.publicHlsBaseUrl}/${streamPath}/index.m3u8` : null
    const iceServers = this.mediaMtx.getIceServers ? this.mediaMtx.getIceServers() : []
    return {
      protocol: 'webrtc', streamPath, token: token ?? null, tokenReturned: !!token, reused,
      expiresAt: session.publish_token_expires_at, signalingBaseUrl: endpoints.publicWebrtcBaseUrl,
      publishBaseUrl: endpoints.publishBaseUrl, hlsBaseUrl: endpoints.publicHlsBaseUrl,
      whipUrl, whepUrl, hlsUrl, iceServers,
      transport: { protocol: 'webrtc', method: 'whip-whep', path: `/${streamPath}/whip|whep`, tokenTransport: 'query', tokenParam: 'token' },
      verifiedIngestRequired: true, assignedNodeId,
      note: token ? 'Publish token issued. Session becomes LIVE only after actual ingest is verified by backend/MediaMTX state.' : 'Active publish window reused; token not re-disclosed.',
    }
  }

  private publisherStateLabel(status: string) {
    switch (String(status || '').toUpperCase()) {
      case LiveSessionStatus.LIVE: return 'live'
      case LiveSessionStatus.PUBLISHING: return 'publishing'
      case LiveSessionStatus.PREPARING: return 'preparing'
      case LiveSessionStatus.ENDING: return 'ending'
      case LiveSessionStatus.ENDED: return 'ended'
      case LiveSessionStatus.FAILED: return 'failed'
      case LiveSessionStatus.INTERRUPTED: return 'interrupted'
      default: return 'idle'
    }
  }

  toPublic(session: LiveSession) {
    const c: any = (session as any).creator
    const creator = c ? {
      id: c.public_id ? String(c.public_id) : String(session.creator_id),
      username: c.username ?? null,
      displayName: c.full_name ?? c.username ?? null,
      avatarUrl: c.avatar_storage_key ?? null,
      isVerified: !!c.is_verified,
    } : { id: String(session.creator_id), username: null, displayName: null, avatarUrl: null, isVerified: false }
    const cfg: any = (session as any).config || {}
    return {
      // creatorId uses the public UUID so clients can compare it with their own public_id.
      id: session.public_id, creatorId: creator.id, title: session.title, description: session.description,
      status: session.status, visibility: session.visibility || 'public', streamPath: session.stream_path,
      startedAt: session.started_at, endedAt: session.ended_at, scheduledAt: session.scheduled_at ?? null,
      peakViewers: session.peak_viewers, totalHearts: session.total_hearts || 0,
      totalComments: session.total_comments, totalGifts: session.total_gifts, failureReason: session.failure_reason,
      createdAt: session.created_at, updatedAt: session.updated_at,
      category: typeof cfg.category === 'string' ? cfg.category : null,
      thumbnailUrl: typeof cfg.thumbnailUrl === 'string' ? cfg.thumbnailUrl : (typeof cfg.thumbnail_url === 'string' ? cfg.thumbnail_url : null),
      creator,
    }
  }
}

