import { Injectable, Optional } from '@nestjs/common'
import { DataSource } from 'typeorm'
import { Inject } from '@nestjs/common'
import Redis from 'ioredis'
import { MediaMtxService } from '../../mediamtx/mediamtx.service'
import { LIVE_REDIS } from '../../live/live-redis.module'
import { MetricsService } from '../../observability/metrics/metrics.service'

@Injectable()
export class HealthService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly mediaMtxService: MediaMtxService,
    @Optional() @Inject(LIVE_REDIS) private readonly redis: Redis | null,
    @Optional() private readonly metrics?: MetricsService,
  ) {}

  liveness() {
    return {
      status: 'ok',
      process: 'up',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    }
  }

  async check(): Promise<{ status: string; database: string; redis: string; timestamp: string }> {
    const db = await this.checkDb()
    const redis = await this.checkRedis()
    return {
      status: db.ok && redis.ok ? 'ok' : 'degraded',
      database: db.ok ? 'connected' : 'disconnected',
      redis: redis.ok ? 'connected' : redis.configured ? 'disconnected' : 'not_configured',
      timestamp: new Date().toISOString(),
    }
  }

  async readiness(internal = false) {
    const db = await this.checkDb()
    const redis = await this.checkRedis()
    const media = await this.safeMedia()
    const ready = db.ok && redis.ok
    this.metrics?.mediamtxReachable.set({}, media.reachable ? 1 : 0)
    this.metrics?.mediamtxHealthChecksTotal.inc({ status: media.status, issue: media.issue })
    return {
      ready,
      status: ready ? 'ready' : 'not_ready',
      checks: internal
        ? { database: db, redis, mediamtx: media }
        : {
            database: { ok: db.ok },
            redis: { ok: redis.ok, configured: redis.configured },
            mediamtx: { status: media.status, issue: media.issue, reachable: media.reachable },
          },
      timestamp: new Date().toISOString(),
    }
  }

  async checkStreaming(internal = false) {
    const streaming = await this.mediaMtxService.checkHealth()
    this.metrics?.mediamtxReachable.set({}, streaming.reachable ? 1 : 0)
    this.metrics?.mediamtxHealthChecksTotal.inc({ status: streaming.status, issue: streaming.issue })
    const endpoints = this.mediaMtxService.getEndpointConfiguration()
    const safeEndpoints = {
      metricsConfigured: endpoints.metricsConfigured,
      externalAuthEnabled: endpoints.externalAuthEnabled,
      hasPublicWebrtc: !!endpoints.publicWebrtcBaseUrl,
      hasPublicHls: !!endpoints.publicHlsBaseUrl,
    }
    return internal
      ? { ...streaming, endpoints }
      : { status: streaming.status, issue: streaming.issue, reachable: streaming.reachable, checkedAt: streaming.checkedAt, latencyMs: streaming.latencyMs, endpoints: safeEndpoints }
  }

  private async checkDb() {
    try {
      await this.dataSource.query('SELECT 1')
      return { ok: true }
    } catch {
      return { ok: false }
    }
  }

  private async checkRedis() {
    if (!this.redis) return { ok: true, configured: false }
    try {
      const pong = await Promise.race([
        this.redis.ping(),
        new Promise<string>((_, rej) => setTimeout(() => rej(new Error('timeout')), 1000)),
      ])
      return { ok: String(pong).toUpperCase().includes('PONG'), configured: true }
    } catch {
      return { ok: false, configured: true }
    }
  }

  private async safeMedia() {
    try { return await this.mediaMtxService.checkHealth() } catch {
      return { status: 'unhealthy', issue: 'unavailable', reachable: false, message: 'MediaMTX check failed', checkedAt: new Date().toISOString() } as any
    }
  }
}
