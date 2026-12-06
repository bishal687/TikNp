import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { randomUUID } from 'node:crypto'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { User } from '../../users/entities/user.entity'
import { LiveSessionsService } from '../services/live-sessions.service'
import { LiveBattlesService } from '../services/live-battles.service'
import { MediaMtxService } from '../../mediamtx/mediamtx.service'

/**
 * Compatibility surface consumed by the web client's platformClient
 * (live rooms, battles, platform config). Session-backed endpoints reuse the
 * existing live services so there is a single source of truth.
 */
@Controller()
export class PlatformCompatController {
  constructor(
    private readonly live: LiveSessionsService,
    private readonly battles: LiveBattlesService,
    private readonly mediaMtx: MediaMtxService,
    private readonly configService: ConfigService,
  ) {}

  @Get('platform/config')
  async getConfig() {
    const endpoints = this.mediaMtx.getEndpointConfiguration()
    const mediaServer = await this.mediaMtx.probeMediaServer().catch(() => null)
    const feePercent = this.configService.get('wallet')?.feePercent ?? 10
    return {
      version: '1.0.0',
      aiConfigured: Boolean(process.env.OPENAI_API_KEY),
      flags: {},
      featureList: [],
      mediaServer: mediaServer ?? {
        reachable: false,
        provider: 'mediamtx',
        apiUrl: endpoints.internalApiUrl ?? '',
        activePathsCount: 0,
        activePathNames: [],
        latencyMs: null,
        checkedAt: new Date().toISOString(),
        detail: endpoints.internalApiUrl
          ? 'MediaMTX endpoint configured (reachability is probed separately)'
          : 'MediaMTX is not configured',
      },
      battleModes: [
        { id: '1v1_standard', label: '1v1 Standard', defaultDurationSec: 300, scorePerCoin: 1, surgeLastSec: 30, surgeMultiplier: 2 },
        { id: 'gaming_blitz', label: 'Gaming Blitz', defaultDurationSec: 180, scorePerCoin: 2, surgeLastSec: 20, surgeMultiplier: 3 },
        { id: 'team_relay', label: 'Team Relay', defaultDurationSec: 420, scorePerCoin: 1, surgeLastSec: 45, surgeMultiplier: 2 },
      ],
      financialPolicy: {
        coinPurchaseFeeRate: Number(feePercent) / 100,
        twentyPercentRuleStatus: 'not_applicable',
        unapprovedDeductionsActive: false,
      },
      giftManifestVersion: '1',
    }
  }

  @Post('live/mediamtx/probe')
  @UseGuards(JwtAuthGuard)
  async probeMediaMtx() {
    return this.mediaMtx.probeMediaServer()
  }


  @Get('live/rooms')
  @UseGuards(OptionalJwtAuthGuard)
  async listRooms(
    @CurrentUser() user: User | null,
    @Query('category') category?: string,
  ) {
    const result = await this.live.listSessions({
      limit: 50,
      category,
      requesterId: user ? String(user.id) : undefined,
    } as any)
    const rooms = (result?.items ?? []).map((session: any) => this.toRoomDto(session))
    return { rooms }
  }

  @Post('live/rooms')
  @UseGuards(JwtAuthGuard)
  async createRoom(
    @CurrentUser() user: User,
    @Body()
    body: {
      title?: string
      category?: string
      gameTag?: string
      captureProvider?: string
      maxParticipants?: number
      giftGoalTarget?: number
    },
  ) {
    const title = String(body?.title ?? '').trim()
    if (!title) throw new BadRequestException('A room title is required')
    const session = await this.live.createSession(String(user.id), {
      title,
      category: body?.category,
      visibility: 'public',
    } as any)
    const prepared = await this.live.prepareSession(String(session.id), String(user.id), {
      idempotencyKey: randomUUID(),
    } as any)
    const publish: any = prepared?.publish ?? {}
    const token: string | null = publish.token ?? null
    const withToken = (url: string | null | undefined) =>
      url ? `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token ?? '')}` : ''
    const endpoints = this.mediaMtx.getEndpointConfiguration()
    return {
      ok: true,
      room: this.toRoomDto({ ...(prepared?.session ?? session), viewerCount: 0 }),
      ingestCredentials: {
        whipPublishUrl: withToken(publish.whipUrl),
        whepPlaybackUrl: publish.whepUrl ?? '',
        hlsPlaybackUrl: publish.hlsUrl ?? '',
        rtmpIngestServerUrl: endpoints.publishBaseUrl ?? '',
        streamKeyMasked: token ? `${token.slice(0, 4)}••••${token.slice(-4)}` : '',
        rawStreamKeyToken: token ?? '',
      },
    }
  }

  @Get('live/rooms/:roomId/chat')
  @UseGuards(OptionalJwtAuthGuard)
  async listChat(
    @CurrentUser() user: User | null,
    @Param('roomId') roomId: string,
    @Query('limit') limit?: string,
  ) {
    const messages = await this.live.listChat(
      this.stripRoomId(roomId),
      limit ? parseInt(limit, 10) : 50,
      user ? String(user.id) : undefined,
    )
    return {
      messages: (messages ?? []).map((m: any) => ({
        id: m.id,
        senderName: m.senderName ?? m.author?.displayName ?? '',
        senderUsername: m.username ?? m.author?.username ?? '',
        text: m.content ?? '',
        createdAt: m.createdAt,
      })),
    }
  }

  @Post('live/rooms/:roomId/chat')
  @UseGuards(JwtAuthGuard)
  async sendChat(
    @CurrentUser() user: User,
    @Param('roomId') roomId: string,
    @Body() body: { text?: string },
  ) {
    const message = await this.live.sendChat(this.stripRoomId(roomId), String(user.id), body?.text ?? '')
    return { message: { id: (message as any)?.id } }
  }

  @Post('live/rooms/:roomId/transition')
  @UseGuards(JwtAuthGuard)
  async transitionRoom(
    @CurrentUser() user: User,
    @Param('roomId') roomId: string,
    @Body() body: { nextState?: string; failureReason?: string },
  ) {
    const id = this.stripRoomId(roomId)
    const nextState = String(body?.nextState ?? '').toUpperCase()
    let session: any
    if (nextState === 'LIVE' || nextState === 'STARTED') {
      const result: any = await this.live.startSession(id, String(user.id), {} as any)
      session = result?.session ?? result
    } else if (['ENDED', 'END', 'STOPPED'].includes(nextState)) {
      const result: any = await this.live.endSession(id, String(user.id), { reason: body?.failureReason } as any)
      session = result?.session ?? result
    } else {
      throw new BadRequestException(`Unsupported transition: ${body?.nextState}`)
    }
    const fresh = await this.live.getSession(id, String(user.id)).catch(() => session)
    return { ok: true, room: this.toRoomDto(fresh) }
  }

  @Post('live/rooms/:roomId/rotate-key')
  @UseGuards(JwtAuthGuard)
  async rotateKey(@CurrentUser() user: User, @Param('roomId') roomId: string) {
    const prepared = await this.live.prepareSession(this.stripRoomId(roomId), String(user.id), {
      idempotencyKey: randomUUID(),
    } as any)
    const publish: any = prepared?.publish ?? {}
    const token: string | null = publish.token ?? null
    const endpoints = this.mediaMtx.getEndpointConfiguration()
    return {
      ok: true,
      ingestCredentials: {
        whipPublishUrl: publish.whipUrl
          ? `${publish.whipUrl}${publish.whipUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token ?? '')}`
          : '',
        rtmpIngestServerUrl: endpoints.publishBaseUrl ?? '',
        streamKeyMasked: token ? `${token.slice(0, 4)}••••${token.slice(-4)}` : '',
        rawStreamKeyToken: token ?? '',
      },
    }
  }

  @Get('battles')
  async listBattles() {
    const battles = await this.battles.listRecentPlatform(30)
    return { battles }
  }

  @Post('battles')
  @UseGuards(JwtAuthGuard)
  async createBattle(
    @CurrentUser() user: User,
    @Body()
    body: {
      challengerRoomId?: string
      defenderRoomId?: string
      mode?: string
      durationSec?: number
    },
  ) {
    if (!body?.challengerRoomId || !body?.defenderRoomId) {
      throw new BadRequestException('challengerRoomId and defenderRoomId are required')
    }
    const created: any = await this.battles.inviteCrossRoom(
      this.stripRoomId(body.challengerRoomId),
      String(user.id),
      this.stripRoomId(body.defenderRoomId),
      Number(body?.durationSec) || 300,
    )
    const battle = await this.battles.getPlatformBattle(created.public_id)
    return { ok: true, battle }
  }

  @Post('battles/:battleId/respond')
  @UseGuards(JwtAuthGuard)
  async respondToBattle(
    @CurrentUser() user: User,
    @Param('battleId') battleId: string,
    @Body() body: { accept?: boolean },
  ) {
    const updated: any = await this.battles.respond(battleId, String(user.id), body?.accept === true)
    const battle = await this.battles.getPlatformBattle(updated.public_id)
    return { ok: true, battle }
  }

  @Post('battles/:battleId/complete')
  @UseGuards(JwtAuthGuard)
  async completeBattle(@CurrentUser() user: User, @Param('battleId') battleId: string) {
    const updated: any = await this.battles.end(battleId, String(user.id))
    const battle = await this.battles.getPlatformBattle(updated.public_id)
    return { ok: true, battle }
  }

  @Post('battles/:battleId/score')
  @UseGuards(JwtAuthGuard)
  async scoreBattle(
    @Param('battleId') battleId: string,
    @Body() body: { eventId?: string; roomId?: string; coins?: number },
  ) {
    if (!body?.roomId) throw new BadRequestException('roomId is required')
    const result = await this.battles.recordPlatformScore(
      battleId,
      this.stripRoomId(body.roomId),
      Number(body?.coins) || 0,
      body?.eventId,
    )
    const battle = result.battle ? await this.battles.getPlatformBattle(battleId).catch(() => null) : null
    return {
      ok: true,
      accepted: result.scored,
      duplicate: result.duplicate ?? false,
      pointsAwarded: Math.max(0, Math.floor(Number(body?.coins) || 0)),
      multiplier: 1,
      battle,
    }
  }

  private stripRoomId(roomId: string): string {
    return String(roomId ?? '').replace(/^room_/, '')
  }

  private toRoomDto(session: any) {
    const endpoints = this.mediaMtx.getEndpointConfiguration()
    const streamPath = session?.streamPath ?? (session?.id ? `live/${session.id}` : '')
    const whep = endpoints.publicWebrtcBaseUrl && streamPath
      ? `${endpoints.publicWebrtcBaseUrl}/${streamPath}/whep`
      : ''
    const hls = endpoints.publicHlsBaseUrl && streamPath
      ? `${endpoints.publicHlsBaseUrl}/${streamPath}/index.m3u8`
      : ''
    const creator = session?.creator ?? {}
    return {
      id: session?.id ? `room_${session.id}` : '',
      hostId: session?.creatorId ?? creator.id ?? '',
      hostUsername: creator.username ?? '',
      hostDisplayName: creator.displayName ?? creator.username ?? '',
      title: session?.title ?? '',
      category: session?.category ?? 'general',
      captureProvider: 'browser_camera',
      state: session?.status ?? 'CREATED',
      streamPath,
      maxParticipants: 16,
      giftGoalCurrent: 0,
      giftGoalTarget: 0,
      verifiedPublisherConnected: session?.status === 'LIVE',
      viewerCount: Number(session?.viewerCount ?? 0),
      activeBattleId: null,
      streamKeyMasked: '',
      whepPlaybackUrl: whep,
      hlsPlaybackUrl: hls,
      createdAt: session?.createdAt ? new Date(session.createdAt).toISOString() : new Date().toISOString(),
      startedAt: session?.startedAt ? new Date(session.startedAt).toISOString() : null,
    }
  }
}
