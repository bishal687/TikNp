import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, In, Repository } from 'typeorm'
import { createHash, randomBytes } from 'crypto'
import { LiveParticipant } from '../entities/live-participant.entity'
import { LiveSession } from '../entities/live-session.entity'
import { LiveParticipantRole, LIVE_PARTICIPANT_STATES, LiveSessionStatus } from '../enums/live.enums'
import { MediaMtxService } from '../../mediamtx/mediamtx.service'
import { AddParticipantDto, MediaTokenResponse, ParticipantListResponse, ParticipantResponse, ParticipantSnapshotResponse, UpdateParticipantDto } from '../dto/participant.dto'

const MEDIA_TOKEN_TTL_MS = 60 * 60 * 1000

@Injectable()
export class LiveParticipantService {
  private readonly logger = new Logger(LiveParticipantService.name)

  constructor(
    @InjectRepository(LiveParticipant) private readonly participants: Repository<LiveParticipant>,
    @InjectRepository(LiveSession) private readonly sessions: Repository<LiveSession>,
    private readonly dataSource: DataSource,
    private readonly mediaMtx: MediaMtxService,
  ) {}

  async addParticipant(sessionId: string, actorId: string, dto: AddParticipantDto): Promise<ParticipantResponse> {
    const session = await this.requireSession(sessionId)
    if (session.status !== LiveSessionStatus.LIVE) {
      throw new ConflictException('Participants can only be added to a LIVE session')
    }
    const actor = await this.requireUser(dto.userId)

    // Only host/co-host/moderator may add participants; guest may not add others
    const actorRole = await this.actorRole(session, actorId)
    if (!this.canManageParticipants(actorRole)) {
      throw new ForbiddenException('Only the host, co-host, or moderator can add participants')
    }

    const role = dto.role || 'guest'

    return this.dataSource.transaction(async (manager) => {
      // Pessimistic write lock on the session row to serialize concurrent admissions
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')

      // Duplicate join prevention: same user already pending/active in this session
      const existing = await manager.findOne(LiveParticipant, {
        where: { live_session_id: locked.id, user_id: actor.id, state: In(['active', 'invited', 'requested'] as any) } as any,
        relations: { user: true },
      })
      if (existing) {
        return this.toResponse(existing, { newlyCreated: false })
      }

      // Invited guests reserve a slot; pending join requests do not.
      const activeCount = await manager.count(LiveParticipant, {
        where: { live_session_id: locked.id, state: In(['active', 'invited'] as any) } as any,
      })

      if (activeCount >= locked.max_video_participants) {
        throw new ConflictException({
          error: 'capacity_exceeded',
          capacity: locked.max_video_participants,
          message: `Room at capacity (${locked.max_video_participants} video participants).`,
        })
      }

      // Guests must accept the invite before going on stage; co-host/moderator
      // roles granted by a manager are active immediately.
      const requiresAcceptance = role === 'guest'
      const participant = manager.create(LiveParticipant, {
        live_session_id: locked.id,
        user_id: actor.id,
        role,
        media_state: requiresAcceptance ? { video: false, audio: false } : { video: true, audio: true },
        state: requiresAcceptance ? 'invited' : 'active',
        joined_at: requiresAcceptance ? null : new Date(),
        version: 1,
      } as any)
      const saved = await manager.save(participant)
      const ent = Array.isArray(saved) ? saved[0] : saved
      ent.user = actor
      return this.toResponse(ent, { newlyCreated: true })
    })
  }

  async getParticipants(sessionId: string): Promise<ParticipantListResponse> {
    const session = await this.requireSession(sessionId)
    const rows = await this.participants.find({
      where: { live_session_id: session.id, state: In(['active', 'invited', 'requested'] as any) } as any,
      order: { joined_at: 'ASC' },
      relations: { user: true },
    })
    const participants = rows.map((r) => this.toResponse(r))
    return {
      participants,
      count: participants.length,
      capacity: session.max_video_participants,
    }
  }

  async getSnapshot(sessionId: string): Promise<ParticipantSnapshotResponse> {
    const session = await this.requireSession(sessionId)
    const rows = await this.participants.find({
      where: { live_session_id: session.id, state: 'active' } as any,
      order: { joined_at: 'ASC' },
      relations: { user: true },
    })
    const participants = rows.map((r) => this.toSnapshotEntry(r))
    return {
      sessionId,
      participants,
      activeParticipantCount: participants.length,
      maxVideoParticipants: session.max_video_participants,
      serverTime: new Date().toISOString(),
    }
  }

  async removeParticipant(sessionId: string, participantId: string, actorId: string): Promise<{ ok: boolean; participantId: string; userId: string }> {
    const session = await this.requireSession(sessionId)
    const actorRole = await this.actorRole(session, actorId)

    return this.dataSource.transaction(async (manager) => {
      // Pessimistic write lock on the session row to serialize concurrent mutations
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')

      const participant = await manager.findOne(LiveParticipant, {
        where: { public_id: participantId, live_session_id: locked.id } as any,
        relations: { user: true },
      })
      if (!participant) throw new NotFoundException('Participant not found')
      if (!['active', 'invited', 'requested'].includes(participant.state)) throw new ConflictException('Participant is not active')

      // Managers may remove anyone; participants may remove themself (leave stage).
      const isSelf = String(participant.user_id) === String(actorId)
      if (!this.canManageParticipants(actorRole) && !isSelf) {
        throw new ForbiddenException('Only the host, co-host, moderator, or the participant themself can be removed')
      }

      // Prevent removing the host unless the actor is the host and it is a self-leave
      const actorIsHost = actorRole === 'host'
      if (participant.role === 'host' && !actorIsHost) {
        throw new ForbiddenException('Only the host can remove the host participant')
      }

      participant.state = 'left'
      participant.left_at = new Date()
      await manager.save(participant)
      return { ok: true, participantId: participant.public_id, userId: String(participant.user_id) }
    })
  }

  /** Current user's own pending/active participation row for a session (any state). */
  async myParticipation(sessionId: string, userId: string): Promise<ParticipantResponse | null> {
    const session = await this.requireSession(sessionId)
    const user = await this.requireUser(userId)
    const row = await this.participants.findOne({
      where: { live_session_id: session.id, user_id: user.id, state: In(['active', 'invited', 'requested'] as any) } as any,
      order: { created_at: 'DESC' },
      relations: { user: true },
    })
    return row ? this.toResponse(row) : null
  }

  /** Invitee accepts or declines a stage invite. Accept flips invited → active. */
  async respondInvite(sessionId: string, userId: string, accept: boolean): Promise<ParticipantResponse> {
    const session = await this.requireSession(sessionId)
    const user = await this.requireUser(userId)
    const participant = await this.participants.findOne({
      where: { live_session_id: session.id, user_id: user.id, state: In(['invited', 'requested'] as any) } as any,
      relations: { user: true },
    })
    if (!participant) throw new NotFoundException('No pending participation for this user')
    participant.state = accept ? 'active' : 'left'
    if (accept) {
      participant.joined_at = new Date()
      participant.media_state = { video: true, audio: true }
    } else {
      participant.left_at = new Date()
    }
    await this.participants.save(participant)
    return { ...this.toResponse(participant), activated: accept }
  }

  /** Viewer requests to join the stage; a manager must approve. */
  async requestJoin(sessionId: string, userId: string): Promise<ParticipantResponse> {
    const session = await this.requireSession(sessionId)
    if (session.status !== LiveSessionStatus.LIVE) {
      throw new ConflictException('Join requests are only allowed while the session is LIVE')
    }
    const user = await this.requireUser(userId)
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')
      const existing = await manager.findOne(LiveParticipant, {
        where: { live_session_id: locked.id, user_id: user.id, state: In(['active', 'invited', 'requested'] as any) } as any,
      })
      if (existing) throw new ConflictException('You already have a pending or active participation in this live')
      const participant = manager.create(LiveParticipant, {
        live_session_id: locked.id,
        user_id: user.id,
        role: 'guest',
        media_state: { video: false, audio: false },
        state: 'requested',
        joined_at: null,
        version: 1,
      } as any)
      const saved = await manager.save(participant)
      const ent = Array.isArray(saved) ? saved[0] : saved
      ent.user = user
      return this.toResponse(ent)
    })
  }

  /** Manager approves or declines a pending (invited/requested) participant. */
  async reviewParticipant(sessionId: string, participantId: string, actorId: string, approve: boolean): Promise<ParticipantResponse> {
    const session = await this.requireSession(sessionId)
    const actorRole = await this.actorRole(session, actorId)
    if (!this.canManageParticipants(actorRole)) {
      throw new ForbiddenException('Only the host, co-host, or moderator can review participants')
    }
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')
      const participant = await manager.findOne(LiveParticipant, {
        where: { public_id: participantId, live_session_id: locked.id, state: In(['invited', 'requested'] as any) } as any,
        relations: { user: true },
      })
      if (!participant) throw new NotFoundException('Pending participant not found')
      if (approve) {
        const reserved = await manager.count(LiveParticipant, {
          where: { live_session_id: locked.id, state: In(['active', 'invited'] as any) } as any,
        })
        // 'invited' rows already reserve a slot; only 'requested' needs a fresh check.
        const needsSlot = participant.state === 'requested'
        if (needsSlot && reserved >= locked.max_video_participants) {
          throw new ConflictException({ error: 'capacity_exceeded', capacity: locked.max_video_participants, message: `Room at capacity (${locked.max_video_participants} video participants).` })
        }
        participant.state = 'active'
        participant.joined_at = new Date()
        if (!participant.media_state || (participant.media_state as any).video === false) {
          participant.media_state = { video: true, audio: true }
        }
      } else {
        participant.state = 'left'
        participant.left_at = new Date()
      }
      await manager.save(participant)
      return { ...this.toResponse(participant), activated: approve }
    })
  }

  async updateMediaState(sessionId: string, participantId: string, actorId: string, dto: UpdateParticipantDto): Promise<ParticipantResponse> {
    const session = await this.requireSession(sessionId)
    const actorRole = await this.actorRole(session, actorId)

    return this.dataSource.transaction(async (manager) => {
      // Pessimistic write lock on the session row to serialize concurrent mutations
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')

      const participant = await manager.findOne(LiveParticipant, {
        where: { public_id: participantId, live_session_id: locked.id } as any,
        relations: { user: true },
      })
      if (!participant) throw new NotFoundException('Participant not found')
      if (participant.state !== 'active') throw new ConflictException('Participant is not active')

      // Users may update their own media state; hosts/co-hosts/moderators may update any
      const isSelf = String(participant.user_id) === String(actorId)
      const canManageOthers = this.canManageParticipants(actorRole)
      if (!isSelf && !canManageOthers) {
        throw new ForbiddenException('You can only update your own media state')
      }

      const previousMediaState = { ...((participant.media_state as any) || { video: true, audio: true }) }
      const previousRole = participant.role
      const mediaStateChanged = dto.mediaState && (
        previousMediaState.video !== dto.mediaState.video ||
        previousMediaState.audio !== dto.mediaState.audio
      )
      const roleChanged = dto.role !== undefined && previousRole !== dto.role

      const mediaState = { ...previousMediaState, ...(dto.mediaState || {}) }
      participant.media_state = mediaState
      if (dto.role !== undefined) {
        if (!canManageOthers) throw new ForbiddenException('Only the host, co-host, or moderator can change roles')
        participant.role = dto.role
      }
      await manager.save(participant)
      return {
        ...this.toResponse(participant, { newlyCreated: false }),
        previousMediaState: mediaStateChanged ? previousMediaState : null,
        previousRole: roleChanged ? previousRole : null,
      }
    })
  }

  async issueMediaToken(sessionId: string, participantId: string, actorId: string): Promise<MediaTokenResponse> {
    const session = await this.requireSession(sessionId)
    const actorRole = await this.actorRole(session, actorId)

    const participant = await this.participants.findOne({
      where: { public_id: participantId, live_session_id: session.id } as any,
    })
    if (!participant) throw new NotFoundException('Participant not found')
    if (participant.state !== 'active') throw new ConflictException('Participant is not active')

    const actorIsParticipant = String(participant.user_id) === String(actorId)
    if (!this.canManageParticipants(actorRole) && !actorIsParticipant) {
      throw new ForbiddenException('Only the host, co-host, moderator, or the participant themself can issue media tokens')
    }

    const token = randomBytes(24).toString('hex')
    const hash = createHash('sha256').update(token).digest('hex')
    const now = new Date()
    const expiresAt = new Date(now.getTime() + MEDIA_TOKEN_TTL_MS)

    // Store hash + expiry so the SFU (Phase 3) can validate. Raw token is returned once.
    participant.media_token_hash = hash
    participant.media_token_expires_at = expiresAt
    participant.media_token_revoked_at = null
    await this.participants.save(participant)

    const streamPath = session.stream_path ? `${session.stream_path}/p/${participant.public_id}` : null
    const base = this.mediaMtx.getEndpointConfiguration()?.publicWebrtcBaseUrl
    const whipUrl = streamPath && base ? `${base}/${streamPath}/whip` : null

    return {
      participantId: participant.public_id,
      token,
      expiresAt,
      streamPath,
      whipUrl,
    }
  }

  async authorizeParticipantPublish(basePath: string, participantPublicId: string, token?: string): Promise<{ allowed: boolean; reason?: string; sessionId?: string; participantId?: string }> {
    const session = await this.sessions.findOne({ where: { stream_path: basePath } as any })
    if (!session) return { allowed: false, reason: 'unknown_path' }
    if (![LiveSessionStatus.LIVE, LiveSessionStatus.PUBLISHING, LiveSessionStatus.INTERRUPTED].includes(session.status as any)) {
      return { allowed: false, reason: 'session_not_active' }
    }
    const participant = await this.participants.findOne({
      where: { public_id: participantPublicId, live_session_id: session.id, state: 'active' } as any,
    })
    if (!participant) return { allowed: false, reason: 'unknown_participant' }
    if (participant.media_token_revoked_at) return { allowed: false, reason: 'token_revoked' }
    if (participant.media_token_expires_at && participant.media_token_expires_at.getTime() < Date.now()) return { allowed: false, reason: 'token_expired' }
    if (!participant.media_token_hash || !token) return { allowed: false, reason: 'token_required' }
    const hash = createHash('sha256').update(token).digest('hex')
    if (hash !== participant.media_token_hash) return { allowed: false, reason: 'invalid_token' }
    return { allowed: true, sessionId: session.public_id, participantId: participant.public_id }
  }

  async assertCapacity(sessionId: string): Promise<{ remaining: number; atCapacity: boolean }> {
    const session = await this.requireSession(sessionId)
    const activeCount = await this.participants.count({
      where: { live_session_id: session.id, state: 'active' } as any,
    })
    const remaining = Math.max(0, session.max_video_participants - activeCount)
    return { remaining, atCapacity: remaining === 0 }
  }

  async setCapacity(sessionId: string, max: number, actorId: string): Promise<{ maxVideoParticipants: number; activeCount: number; previousMaxVideoParticipants: number }> {
    const session = await this.requireSession(sessionId)
    const actorRole = await this.actorRole(session, actorId)
    if (!this.canManageParticipants(actorRole)) {
      throw new ForbiddenException('Only the host, co-host, or moderator can change room capacity')
    }

    if (!Number.isInteger(max) || max < 1 || max > 16) {
      throw new BadRequestException('maxVideoParticipants must be an integer between 1 and 16')
    }

    return this.dataSource.transaction(async (manager) => {
      // Pessimistic write lock on the session row to serialize concurrent capacity changes
      const locked = await manager.findOne(LiveSession, { where: { id: session.id }, lock: { mode: 'pessimistic_write' } })
      if (!locked) throw new NotFoundException('Live session not found')

      const activeCount = await manager.count(LiveParticipant, {
        where: { live_session_id: locked.id, state: 'active' } as any,
      })
      if (max < activeCount) {
        throw new ConflictException(`Cannot reduce capacity below current active participants (${activeCount})`)
      }

      const previousMaxVideoParticipants = locked.max_video_participants
      locked.max_video_participants = max
      await manager.save(locked)
      return { maxVideoParticipants: max, activeCount, previousMaxVideoParticipants }
    })
  }

  async cleanupParticipantsOnSessionEnd(sessionPublicId: string): Promise<{ count: number; participants: { publicId: string; userId: string }[] }> {
    const session = await this.requireSession(sessionPublicId)
    return this.dataSource.transaction(async (manager) => {
      const rows = await manager.find(LiveParticipant, {
        where: { live_session_id: session.id, state: 'active' } as any,
      })
      const participants = rows.map((r) => ({ publicId: r.public_id, userId: String(r.user_id) }))
      const result = await manager.update(LiveParticipant, {
        live_session_id: session.id,
        state: 'active',
      } as any, { state: 'left', left_at: new Date() } as any)
      return { count: result.affected ?? 0, participants }
    })
  }

  // ---- private helpers ----

  private async requireSession(sessionId: string): Promise<LiveSession> {
    const session = await this.sessions.findOne({ where: { public_id: sessionId } as any })
    if (!session) throw new NotFoundException('Live session not found')
    return session
  }

  private async requireUser(userId: string) {
    const { User } = await import('../../users/entities/user.entity')
    const repo = this.sessions.manager.getRepository(User)
    const numeric = Number(userId)
    let user = null
    if (Number.isSafeInteger(numeric) && numeric > 0) {
      user = await repo.findOne({ where: { id: numeric } as any })
    }
    if (!user) user = await repo.findOne({ where: { public_id: userId } as any })
    if (!user) user = await repo.findOne({ where: { username: userId } as any })
    if (!user || user.account_status !== 'active') throw new NotFoundException('User not found')
    return user
  }

  private async actorRole(session: LiveSession, actorId: string): Promise<string> {
    const isCreator = String(session.creator_id) === String(actorId)
    if (isCreator) return 'host'
    const participant = await this.participants.findOne({
      where: { live_session_id: session.id, user_id: actorId, state: 'active' } as any,
    })
    return participant ? participant.role : 'audience'
  }

  private canManageParticipants(role: string): boolean {
    return ['host', 'co-host', 'moderator'].includes(role)
  }

  private toResponse(p: LiveParticipant, opts?: { newlyCreated?: boolean; previousMediaState?: { video: boolean; audio: boolean } | null; previousRole?: string | null }): ParticipantResponse {
    return {
      id: String(p.id),
      publicId: p.public_id,
      userId: String(p.user_id),
      userPublicId: p.user?.public_id ?? null,
      user: p.user ? {
        id: p.user.public_id,
        username: p.user.username,
        displayName: p.user.full_name || p.user.username,
        avatarUrl: p.user.avatar_storage_key,
        isVerified: p.user.is_verified,
      } : null,
      role: p.role,
      mediaState: (p.media_state as any) || { video: true, audio: true },
      state: p.state,
      joinedAt: p.joined_at,
      leftAt: p.left_at,
      isHost: p.role === 'host',
      newlyCreated: opts?.newlyCreated ?? false,
      previousMediaState: opts?.previousMediaState ?? null,
      previousRole: opts?.previousRole ?? null,
    }
  }

  private toSnapshotEntry(p: LiveParticipant): { publicId: string; userId: string; userPublicId: string | null; user: { id: string; username: string; displayName: string; avatarUrl: string | null; isVerified: boolean } | null; role: string; mediaState: { video: boolean; audio: boolean } | null; state: string; joinedAt: Date | null; isHost: boolean } {
    return {
      publicId: p.public_id,
      userId: String(p.user_id),
      userPublicId: p.user?.public_id ?? null,
      user: p.user ? {
        id: p.user.public_id,
        username: p.user.username,
        displayName: p.user.full_name || p.user.username,
        avatarUrl: p.user.avatar_storage_key,
        isVerified: p.user.is_verified,
      } : null,
      role: p.role,
      mediaState: (p.media_state as any) || { video: true, audio: true },
      state: p.state,
      joinedAt: p.joined_at,
      isHost: p.role === 'host',
    }
  }
}
