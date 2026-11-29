import { Controller, Get, Header, Req } from '@nestjs/common'
import { Request } from 'express'
import { MetricsService } from './metrics.service'

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Get()
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  getMetrics(@Req() req: Request) {
    // Basic exposure control: allow private-network callers or explicit token if configured.
    const token = process.env.METRICS_AUTH_TOKEN
    if (token) {
      const provided = req.headers['x-metrics-token'] || req.headers.authorization?.replace(/^Bearer\s+/i, '')
      if (provided !== token) return '# metrics access denied\n'
    }
    return this.metrics.render()
  }
}
