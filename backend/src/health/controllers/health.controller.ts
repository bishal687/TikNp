import { Controller, Get, Req, ServiceUnavailableException } from '@nestjs/common'
import { Request } from 'express'
import { HealthService } from '../services/health.service'
import { isPrivateIp } from '../../observability/logging/request-context'

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async check() {
    const result = await this.healthService.check()
    return { success: true, message: 'Health check completed', data: result }
  }

  @Get('live')
  liveness() {
    return { success: true, message: 'Liveness check completed', data: this.healthService.liveness() }
  }

  @Get('ready')
  async readiness(@Req() req: Request) {
    const internal = isPrivateIp(req.ip) || req.headers['x-health-internal'] === process.env.HEALTH_INTERNAL_TOKEN
    const result = await this.healthService.readiness(internal)
    if (!result.ready) throw new ServiceUnavailableException({ success: false, message: 'Readiness check failed', data: result })
    return { success: true, message: 'Readiness check completed', data: result }
  }

  @Get('streaming')
  async streaming(@Req() req: Request) {
    const internal = isPrivateIp(req.ip) || req.headers['x-health-internal'] === process.env.HEALTH_INTERNAL_TOKEN
    const data = await this.healthService.checkStreaming(internal)
    if (internal) return { success: true, message: 'Streaming health check completed', data }
    return { success: true, message: 'Streaming health check completed', data: { status: data.status, issue: data.issue, reachable: data.reachable, checkedAt: data.checkedAt } }
  }
}
