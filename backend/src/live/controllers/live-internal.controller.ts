import { Body, Controller, ForbiddenException, Get, Headers, HttpCode, Param, Post } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { timingSafeEqual } from 'crypto'
import { LiveSessionsService } from '../services/live-sessions.service'
import { StreamingNodesService } from '../services/streaming-nodes.service'
import { MediaMtxAuthHookDto, NodeHeartbeatDto, RegisterNodeDto } from '../dto/live-requests.dto'

@Controller('internal/live')
export class LiveInternalController {
  constructor(
    private readonly live: LiveSessionsService,
    private readonly nodes: StreamingNodesService,
    private readonly config: ConfigService,
  ) {}

  @Post('mediamtx/auth')
  @HttpCode(200)
  async mediamtxAuth(
    @Body() body: MediaMtxAuthHookDto,
    @Headers('x-mediamtx-hook-secret') secret?: string,
  ) {
    this.assertHookSecret(secret)
    const action = (body.action || '').toLowerCase()
    const path = (body.path || '').replace(/^\//, '')
    const token = body.token || body.password || this.extractToken(body.query)

    if (!path) throw new ForbiddenException('path_required')
    if (!['publish', 'read', 'playback', 'play'].includes(action)) throw new ForbiddenException('unsupported_action')

    if (action === 'publish') {
      const res = await this.live.authorizePublish(path, token)
      if (!res.allowed) throw new ForbiddenException(res.reason || 'publish_denied')
      // Respond immediately — MediaMTX is waiting on this auth call while it
      // processes the WHIP request, so any slow downstream work (DB writes,
      // MediaMTX API callbacks) must not block the auth response. State
      // transitions are also driven by the runOnOnline hook and publisher
      // verification polling.
      void this.live.markPublishingByPath(path).catch(() => {})
      void this.live.confirmPublishingState(path).catch(() => {})
      return { allowed: true }
    }
    const res = await this.live.authorizeRead(path, token)
    if (!res.allowed) throw new ForbiddenException(res.reason || 'read_denied')
    return { allowed: true }
  }

  @Post('mediamtx/publish')
  @HttpCode(200)
  async mediamtxPublishHook(
    @Body() body: MediaMtxAuthHookDto,
    @Headers('x-mediamtx-hook-secret') secret?: string,
  ) {
    this.assertHookSecret(secret)
    const path = (body.path || '').replace(/^\//, '')
    const action = (body.action || '').toLowerCase()
    if (!path) return { ok: false }
    if (['offline', 'notready', 'unavailable', 'disconnect', 'end'].includes(action)) {
      await this.live.interruptByPath(path, 'publisher_disconnected').catch(() => null)
      return { ok: true }
    }
    if (['online', 'ready', 'available', 'connect'].includes(action)) {
      await this.live.confirmPublishingState(path).catch(() => null)
      return { ok: true }
    }
    return { ok: false }
  }

  @Post('nodes/register')
  async registerNode(@Body() dto: RegisterNodeDto, @Headers('x-mediamtx-hook-secret') secret?: string) {
    this.assertHookSecret(secret)
    const data = await this.nodes.register(dto)
    return { success: true, data }
  }

  @Post('nodes/:nodeId/heartbeat')
  async nodeHeartbeat(@Param('nodeId') nodeId: string, @Body() dto: NodeHeartbeatDto, @Headers('x-mediamtx-hook-secret') secret?: string) {
    this.assertHookSecret(secret)
    const data = await this.nodes.heartbeat(nodeId, dto)
    if (!data) throw new ForbiddenException('unknown_node')
    return { success: true, data }
  }

  @Get('nodes')
  async listNodes(@Headers('x-mediamtx-hook-secret') secret?: string) {
    this.assertHookSecret(secret)
    const data = await this.nodes.list()
    return { success: true, data }
  }

  private assertHookSecret(secret?: string) {
    const expected = (this.config.get<string>('MEDIAMTX_HOOK_SECRET') || this.config.get<string>('mediamtx.hookSecret') || '').trim()
    const nodeEnv = (this.config.get<string>('app.nodeEnv') || process.env.NODE_ENV || 'development').toLowerCase()
    const isSecureEnv = nodeEnv === 'production' || nodeEnv === 'staging'
    const rawBypass = this.config.get('mediamtx.allowInsecureHookInDev')
    const localDevBypass = rawBypass === true || String(rawBypass ?? '').toLowerCase() === 'true'

    if (!expected) {
      if (isSecureEnv) throw new ForbiddenException('Hook secret not configured')
      if (localDevBypass && nodeEnv === 'development') return
      throw new ForbiddenException('Hook secret not configured')
    }
    if (!secret) throw new ForbiddenException('Missing hook secret')
    const a = Buffer.from(String(secret))
    const b = Buffer.from(expected)
    if (a.length !== b.length) throw new ForbiddenException('Invalid hook secret')
    if (!timingSafeEqual(a, b)) throw new ForbiddenException('Invalid hook secret')
  }

  private extractToken(query?: string): string | undefined {
    if (!query) return undefined
    try {
      const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query)
      return params.get('token') || params.get('jwt') || undefined
    } catch {
      return undefined
    }
  }
}
