import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Query, UseGuards , NotFoundException } from '@nestjs/common'
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard'
import { AdminGuard } from '../../auth/guards/admin.guard'
import { RequireStaffPermission } from '../../auth/decorators/staff-permission.decorator'
import { CurrentUser } from '../../auth/decorators/current-user.decorator'
import { SimpleRateLimitGuard } from '../../common/guards/simple-rate-limit.guard'
import { LiveSessionsService } from '../services/live-sessions.service'
import { LiveEngagementService } from '../services/live-engagement.service'
import { LiveModerationService } from '../services/live-moderation.service'
import { LiveParticipantService } from '../services/live-participant.service'
import { StreamingNodesService } from '../services/streaming-nodes.service'
import { CreateLiveSessionDto, UpdateLiveSessionDto } from '../dto/create-live-session.dto'
import { ListLiveSessionsDto } from '../dto/list-live-sessions.dto'
import { EndLiveSessionDto, HeartbeatDto, PrepareLiveSessionDto, ReportConnectionDto, StartLiveSessionDto, StopLiveSessionDto } from '../dto/session-actions.dto'
import { JoinLiveSessionDto, LeaveLiveSessionDto, SendLiveChatDto } from '../dto/live-requests.dto'
import { AddParticipantDto, UpdateParticipantDto, UpdateCapacityDto, RespondParticipationDto, ReviewParticipationDto } from '../dto/participant.dto'
import { CreateLiveReportDto, RestrictLiveViewerBodyDto, UpdateLiveChatSettingsDto } from '../dto/live-moderation.dto'
import { SendGiftDto } from '../dto/send-gift.dto'
import { CreateBattleDto, CreateCrossRoomBattleDto } from '../dto/battle.dto'
import { LiveGiftsService } from '../services/live-gifts.service'
import { LiveGiftGoalsService } from '../services/live-gift-goals.service'
import { LiveLeaderboardService } from '../services/live-leaderboard.service'
import { LiveBattlesService } from '../services/live-battles.service'
import { LiveGateway } from '../live.gateway'

@Controller('live')
export class LiveController {
  constructor(
    private readonly live: LiveSessionsService,
    private readonly engagement: LiveEngagementService,
    private readonly moderation: LiveModerationService,
    private readonly participants: LiveParticipantService,
    private readonly nodes: StreamingNodesService,
    private readonly gifts: LiveGiftsService,
    private readonly battles: LiveBattlesService,
    private readonly gateway: LiveGateway,
    private readonly giftGoals: LiveGiftGoalsService,
    private readonly leaderboard: LiveLeaderboardService,
  ) {}

  @Get('sessions')
  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  async list(
    @Query() dto: ListLiveSessionsDto,
    @CurrentUser() user?: any,
  ) {
    const data = await this.live.listSessions({
      ...dto,
      requesterId: user ? String(user?.id || user?.sub) : undefined,
    })
    return { success: true, message: 'Live sessions retrieved', data }
  }

  @Get('sessions/:id')
  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  async get(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.live.getSession(id, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Live session retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(6, 60_000, 'live-create'))
  @Post('sessions')
  async create(@CurrentUser() user: any, @Body() dto: CreateLiveSessionDto) {
    const data = await this.live.createSession(String(user?.id || user?.sub), dto)
    return { success: true, message: 'Live session created', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Patch('sessions/:id')
  async update(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: UpdateLiveSessionDto) {
    const data = await this.live.updateSession(id, String(user?.id || user?.sub), dto)
    return { success: true, message: 'Live session updated', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/prepare')
  async prepare(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: PrepareLiveSessionDto) {
    const data = await this.live.prepareSession(id, String(user?.id || user?.sub), dto)
    if (data?.session?.status) this.gateway.emitSessionState(id, data.session.status)
    return { success: true, message: 'Live session prepared', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/start')
  async start(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: StartLiveSessionDto) {
    const data = await this.live.startSession(id, String(user?.id || user?.sub), dto)
    if (data?.session?.status) this.gateway.emitSessionState(id, data.session.status)
    return { success: true, message: data?.verified ? 'Live session started' : 'Live session start checked', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/stop')
  async stop(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: StopLiveSessionDto) {
    const data = await this.live.stopSession(id, String(user?.id || user?.sub), dto)
    if ((data as any)?.status) this.gateway.emitSessionState(id, (data as any).status)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    for (const p of (data as any)?.participants || []) {
      this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
    }
    return { success: true, message: 'Live session stopped', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/end')
  async end(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: EndLiveSessionDto) {
    const data = await this.live.endSession(id, String(user?.id || user?.sub), dto)
    if ((data as any)?.status) this.gateway.emitSessionState(id, (data as any).status)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    for (const p of (data as any)?.participants || []) {
      this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
    }
    return { success: true, message: 'Live session ended', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/cancel')
  async cancel(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: EndLiveSessionDto) {
    const data = await this.live.cancelSession(id, String(user?.id || user?.sub), dto?.reason)
    if ((data as any)?.status) this.gateway.emitSessionState(id, (data as any).status)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    for (const p of (data as any)?.participants || []) {
      this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
    }
    return { success: true, message: 'Live session cancelled/destroyed', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/gifts')
  async sendGift(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: SendGiftDto) {
    const data = await this.gifts.sendGift(id, Number(user?.id || user?.sub), dto.giftId, dto.idempotencyKey, { battleId: dto.battleId, battleSide: dto.battleSide })
    return { success: true, message: 'Gift sent', data }
  }

  @UseGuards(JwtAuthGuard)
  @Post('sessions/:id/gift-goals')
  async createGiftGoal(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: any) {
    const data = await this.giftGoals.create(id, Number(user?.id || user?.sub), dto)
    return { success: true, message: 'Gift goal created', data }
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions/:id/gift-goals/current')
  async getGiftGoal(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const data = await this.giftGoals.getCurrent(id)
    return { success: true, message: 'Gift goal retrieved', data }
  }

  @UseGuards(JwtAuthGuard)
  @Post('sessions/:id/gift-goals/:goalId/cancel')
  async cancelGiftGoal(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('goalId', new ParseUUIDPipe({ version: '4' })) goalId: string, @CurrentUser() user: any) {
    const data = await this.giftGoals.cancel(id, goalId, Number(user?.id || user?.sub))
    return { success: true, message: 'Gift goal cancelled', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('sessions/:id/leaderboard')
  async sessionLeaderboard(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    const data = await this.leaderboard.sessionLeaderboard(id, Number(page) || 1, Number(limit) || 20)
    return { success: true, message: 'Leaderboard retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-read'))
  @Get('creators/:creatorId/supporters')
  async creatorSupporters(@Param('creatorId', new ParseUUIDPipe({ version: '4' })) creatorId: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    const data = await this.leaderboard.creatorSupporters(creatorId, Number(page) || 1, Number(limit) || 20)
    return { success: true, message: 'Supporters retrieved', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('sessions/:id/gift-summary')
  async giftSummary(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const data = await this.leaderboard.sessionSummary(id)
    return { success: true, message: 'Gift summary retrieved', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('battles/:battleId/team-stats')
  async battleTeamStats(@Param('battleId', new ParseUUIDPipe({ version: '4' })) battleId: string) {
    const data = await this.battles.teamStats(battleId)
    if (!data) throw new NotFoundException('Battle not found')
    return { success: true, message: 'Team stats retrieved', data }
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions/:id/battle')
  async getBattle(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string) {
    const data = await this.battles.getCurrent(id)
    return { success: true, message: 'Battle retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/battles')
  async createBattle(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: CreateBattleDto) {
    const data = await this.battles.create(id, String(user?.id || user?.sub), dto.opponentUserId, dto.durationSeconds ?? 300)
    return { success: true, message: 'Battle created', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('battles/:battleId/respond')
  async respondBattle(@Param('battleId', new ParseUUIDPipe({ version: '4' })) battleId: string, @CurrentUser() user: any, @Body() dto: { accept?: boolean }) {
    const data = await this.battles.respond(battleId, String(user?.id || user?.sub), dto?.accept !== false)
    return { success: true, message: 'Battle response recorded', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('battles/:battleId/end')
  async endBattle(@Param('battleId', new ParseUUIDPipe({ version: '4' })) battleId: string, @CurrentUser() user: any) {
    const data = await this.battles.end(battleId, String(user?.id || user?.sub))
    return { success: true, message: 'Battle ended', data }
  }

  // ─── Cross-room (PK) battles ────────────────────────────────────────────

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(10, 60_000, 'live-mutate'))
  @Post('battles/invite')
  async inviteBattle(@CurrentUser() user: any, @Body() dto: CreateCrossRoomBattleDto) {
    const data = await this.battles.inviteCrossRoom(dto.challengerSessionId, String(user?.id || user?.sub), dto.opponentSessionId, dto.durationSeconds ?? 300)
    return { success: true, message: 'Battle invitation sent', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-read'))
  @Get('battles/invites')
  async listBattleInvites(@CurrentUser() user: any) {
    const data = await this.battles.listInvitesForUser(String(user?.id || user?.sub))
    return { success: true, message: 'Battle invitations retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-read'))
  @Get('battles/:battleId')
  async getBattleById(@Param('battleId', new ParseUUIDPipe({ version: '4' })) battleId: string, @CurrentUser() user: any) {
    const data = await this.battles.getByPublicId(battleId, String(user?.id || user?.sub))
    return { success: true, message: 'Battle retrieved', data }
  }

  @RequireStaffPermission('live:force-terminate')
  @UseGuards(JwtAuthGuard, AdminGuard, new SimpleRateLimitGuard(10, 60_000, 'live-mutate'))
  @Post('sessions/:id/force-terminate')
  async forceTerminate(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() body?: { reason?: string }) {
    const data = await this.live.forceTerminateSession(id, body?.reason || 'force_terminated')
    if ((data as any)?.status) this.gateway.emitSessionState(id, (data as any).status)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    for (const p of (data as any)?.participants || []) {
      this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
    }
    return { success: true, message: 'Live session force terminated', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/publisher/verify')
  async verifyPublisher(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.live.verifyPublisher(id, String(user?.id || user?.sub))
    if ((data as any)?.session?.status) this.gateway.emitSessionState(id, (data as any).session.status)
    return { success: true, message: 'Publisher verification checked', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-status'))
  @Get('sessions/:id/connection-status')
  async connectionStatus(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.live.connectionStatus(id, String(user?.id || user?.sub))
    return { success: true, message: 'Connection status retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/report-connection')
  async reportConnection(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: ReportConnectionDto) {
    const data = await this.live.reportConnection(id, String(user?.id || user?.sub), dto)
    return { success: true, message: 'Connection report recorded', data }
  }

  @Get('sessions/:id/playback')
  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  async playback(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Query('mode') mode?: 'webrtc' | 'hls') {
    const data = await this.live.playback(id, mode, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Playback endpoints retrieved', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('sessions/:id/reactions/heart')
  async heartState(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user?: any) {
    const data = await this.engagement.getHeartState(id, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Heart state retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-react'))
  @Put('sessions/:id/reactions/heart')
  async addHeart(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.engagement.setHeart(id, String(user?.id || user?.sub), true)
    this.gateway.emitReactionUpdated(data)
    return { success: true, message: 'Heart reaction added', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-react'))
  @Delete('sessions/:id/reactions/heart')
  async removeHeart(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.engagement.setHeart(id, String(user?.id || user?.sub), false)
    this.gateway.emitReactionUpdated(data)
    return { success: true, message: 'Heart reaction removed', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(10, 60_000, 'live-report'))
  @Post('sessions/:id/reports')
  async report(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: CreateLiveReportDto) {
    const data = await this.moderation.report(id, String(user?.id || user?.sub), dto)
    return { success: true, message: 'Live report submitted', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('sessions/:id/chat/settings')
  async chatSettings(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user?: any) {
    const data = await this.moderation.getSettings(id, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Live chat settings retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Patch('sessions/:id/chat/settings')
  async updateChatSettings(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: UpdateLiveChatSettingsDto) {
    const data = await this.moderation.updateSettings(id, String(user?.id || user?.sub), dto)
    this.gateway.emitChatSettingsUpdated(id, data)
    return { success: true, message: 'Live chat settings updated', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/chat/messages/:messageId/pin')
  async pinChat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('messageId', new ParseUUIDPipe({ version: '4' })) messageId: string, @CurrentUser() user: any) {
    const data = await this.moderation.setPinned(id, String(user?.id || user?.sub), messageId, true)
    this.gateway.emitChatPinned(id, data)
    return { success: true, message: 'Chat message pinned', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Delete('sessions/:id/chat/messages/:messageId/pin')
  async unpinChat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('messageId', new ParseUUIDPipe({ version: '4' })) messageId: string, @CurrentUser() user: any) {
    const data = await this.moderation.setPinned(id, String(user?.id || user?.sub), messageId, false)
    this.gateway.emitChatPinned(id, data)
    return { success: true, message: 'Chat message unpinned', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Delete('sessions/:id/chat/messages/:messageId')
  async hideChat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('messageId', new ParseUUIDPipe({ version: '4' })) messageId: string, @CurrentUser() user: any, @Body() body?: { reason?: string }) {
    const data = await this.moderation.hideMessage(id, String(user?.id || user?.sub), messageId, body?.reason)
    this.gateway.emitChatHidden(id, data.id)
    return { success: true, message: 'Chat message hidden', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/viewers/:userId/restrictions')
  async restrictViewer(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string, @CurrentUser() user: any, @Body() dto: RestrictLiveViewerBodyDto) {
    const data = await this.moderation.restrictViewer(id, String(user?.id || user?.sub), { ...dto, userId })
    this.gateway.emitViewerRestricted(id, data)
    return { success: true, message: 'Viewer restriction applied', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Delete('sessions/:id/viewers/:userId/restrictions')
  async removeViewerRestriction(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @Param('userId', new ParseUUIDPipe({ version: '4' })) userId: string, @CurrentUser() user: any, @Body() body: { type: 'muted' | 'banned' }) {
    const data = await this.moderation.removeRestriction(id, String(user?.id || user?.sub), userId, body.type)
    this.gateway.emitViewerRestrictionRemoved(id, data)
    return { success: true, message: 'Viewer restriction removed', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-join'))
  @Post('sessions/:id/join')
  async join(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: JoinLiveSessionDto) {
    const data = await this.live.join(id, String(user?.id || user?.sub), dto)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    return { success: true, message: 'Joined live session', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-leave'))
  @Post('sessions/:id/leave')
  async leave(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() body: LeaveLiveSessionDto) {
    const data = await this.live.leave(id, String(user?.id || user?.sub), body?.viewerSessionId)
    this.gateway.emitViewerCountUpdate(id).catch(() => {})
    return { success: true, message: 'Left live session', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-heartbeat'))
  @Post('sessions/:id/heartbeat')
  async heartbeat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: HeartbeatDto) {
    const data = await this.live.heartbeat(id, String(user?.id || user?.sub), dto?.viewerSessionId)
    return { success: true, message: 'Heartbeat recorded', data }
  }

  @Get('sessions/:id/viewers')
  async listViewers(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.live.listViewers(id, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Live viewers retrieved', data }
  }

  @Get('sessions/:id/viewers/count')
  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  async viewerCount(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    const data = await this.live.viewerCount(id, user ? String(user?.id || user?.sub) : undefined)
    return { success: true, message: 'Viewer count retrieved', data }
  }

  @Get('sessions/:id/chat/messages')
  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  async listChat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Query('limit') limit?: string) {
    try {
      const data = await this.live.listChat(id, limit ? parseInt(limit, 10) : 30, user ? String(user?.id || user?.sub) : undefined)
      return { success: true, message: 'Chat messages retrieved', data: Array.isArray(data) ? data : [] }
    } catch (err: any) {
      const status = err?.status || err?.statusCode
      if (status && status >= 400 && status < 500) throw err
      return { success: true, message: 'Chat messages retrieved', data: [] }
    }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-chat'))
  @Post('sessions/:id/chat/messages')
  async sendChat(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any, @Body() dto: SendLiveChatDto) {
    const data = await this.live.sendChat(id, String(user?.id || user?.sub), dto.content)
    await this.gateway.emitChatMessage(id, data)
    return { success: true, message: 'Chat message sent', data }
  }

  @UseGuards(JwtAuthGuard)
  @Get('creator/me')
  async creatorMe(@CurrentUser() user: any) {
    const data = await this.live.getCreatorMe(String(user?.id || user?.sub))
    return { success: true, message: 'Creator live status retrieved', data }
  }

  @UseGuards(JwtAuthGuard)
  @Get('creator/me/history')
  async creatorHistory(@CurrentUser() user: any, @Query('limit') limit?: string) {
    const data = await this.live.getCreatorHistory(String(user?.id || user?.sub), limit ? parseInt(limit, 10) : 20)
    return { success: true, message: 'Live creator history retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/participants')
  async addParticipant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: any,
    @Body() dto: AddParticipantDto,
  ) {
    const data = await this.participants.addParticipant(id, String(user?.id || user?.sub), dto)
    if (data.newlyCreated) {
      this.gateway.emitParticipantJoined(id, data)
      this.gateway.emitParticipantJoinedV2(id, data)
    }
    return { success: true, message: 'Participant added', data }
  }

  @UseGuards(OptionalJwtAuthGuard, new SimpleRateLimitGuard(120, 60_000, 'live-read'))
  @Get('sessions/:id/participants')
  async listParticipants(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string, @CurrentUser() user: any) {
    await this.live.getSession(id, user ? String(user?.id || user?.sub) : undefined)
    const data = await this.participants.getParticipants(id)
    return { success: true, message: 'Live participants retrieved', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(60, 60_000, 'live-read'))
  @Get('sessions/:id/participants/me')
  async myParticipation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: any,
  ) {
    const data = await this.participants.myParticipation(id, String(user?.id || user?.sub))
    return { success: true, message: 'Participation status', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/participants/me/respond')
  async respondParticipation(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: any,
    @Body() dto: RespondParticipationDto,
  ) {
    const data = await this.participants.respondInvite(id, String(user?.id || user?.sub), dto.accept)
    if (data.activated) {
      this.gateway.emitParticipantJoined(id, data)
      this.gateway.emitParticipantJoinedV2(id, data)
    } else {
      this.gateway.emitParticipantLeft(id, data.publicId, data.userId)
      this.gateway.emitParticipantLeftV2(id, data.publicId, data.userId)
    }
    return { success: true, message: data.activated ? 'Invite accepted' : 'Invite declined', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(20, 60_000, 'live-mutate'))
  @Post('sessions/:id/participants/me/request')
  async requestJoin(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: any,
  ) {
    const data = await this.participants.requestJoin(id, String(user?.id || user?.sub))
    return { success: true, message: 'Join request sent', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/participants/:participantId/review')
  async reviewParticipant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('participantId') participantId: string,
    @CurrentUser() user: any,
    @Body() dto: ReviewParticipationDto,
  ) {
    const data = await this.participants.reviewParticipant(id, participantId, String(user?.id || user?.sub), dto.approve)
    if (data.activated) {
      this.gateway.emitParticipantJoined(id, data)
      this.gateway.emitParticipantJoinedV2(id, data)
    } else {
      this.gateway.emitParticipantLeft(id, data.publicId, data.userId)
      this.gateway.emitParticipantLeftV2(id, data.publicId, data.userId)
    }
    return { success: true, message: data.activated ? 'Participant approved' : 'Participant declined', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Patch('sessions/:id/participants/:participantId')
  async updateParticipant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('participantId') participantId: string,
    @CurrentUser() user: any,
    @Body() dto: UpdateParticipantDto,
  ) {
    const data = await this.participants.updateMediaState(id, participantId, String(user?.id || user?.sub), dto)
    this.gateway.emitParticipantUpdated(id, participantId, { role: data.role, mediaState: data.mediaState })
    this.gateway.emitParticipantUpdatedV2(id, participantId, { role: data.role, mediaState: data.mediaState })
    if (data.previousMediaState) {
      this.gateway.emitParticipantMediaState(id, participantId, data.userId, data.mediaState as { video: boolean; audio: boolean })
    }
    if (data.previousRole !== null) {
      this.gateway.emitParticipantRoleChanged(id, participantId, data.userId, data.previousRole, data.role)
    }
    return { success: true, message: 'Participant updated', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Delete('sessions/:id/participants/:participantId')
  async removeParticipant(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('participantId') participantId: string,
    @CurrentUser() user: any,
  ) {
    const data = await this.participants.removeParticipant(id, participantId, String(user?.id || user?.sub))
    this.gateway.emitParticipantLeft(id, participantId, data.userId)
    this.gateway.emitParticipantLeftV2(id, participantId, data.userId)
    return { success: true, message: 'Participant removed', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/capacity')
  async updateCapacity(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: any,
    @Body() dto: UpdateCapacityDto,
  ) {
    const session = await this.live.getSession(id, String(user?.id || user?.sub))
    const max = dto.maxVideoParticipants
    if (!Number.isInteger(max) || max < 1 || max > 16) {
      throw new BadRequestException('maxVideoParticipants must be an integer between 1 and 16')
    }
    const data = await this.participants.setCapacity(id, max, String(user?.id || user?.sub))
    if (data.previousMaxVideoParticipants !== undefined && data.activeCount >= data.maxVideoParticipants && data.activeCount < data.previousMaxVideoParticipants) {
      this.gateway.emitCapacityReached(id, data.activeCount, data.maxVideoParticipants)
      this.gateway.emitCapacityReachedV2(id, data.activeCount, data.maxVideoParticipants)
    }
    return { success: true, message: 'Room capacity updated', data }
  }

  @UseGuards(JwtAuthGuard, new SimpleRateLimitGuard(30, 60_000, 'live-mutate'))
  @Post('sessions/:id/participants/:participantId/media-token')
  async issueMediaToken(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Param('participantId') participantId: string,
    @CurrentUser() user: any,
  ) {
    const data = await this.participants.issueMediaToken(id, participantId, String(user?.id || user?.sub))
    return { success: true, message: 'Participant media token issued', data }
  }
}
