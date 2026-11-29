import { CanActivate, ExecutionContext, HttpException, Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Request, Response } from 'express'
import { createHash } from 'crypto'
import Redis from 'ioredis'

@Injectable()
export class RedisRateLimitGuard implements CanActivate, OnModuleDestroy {
  private readonly logger = new Logger(RedisRateLimitGuard.name)
  private readonly redis: Redis
  private readonly limit: number
  private readonly windowSeconds: number

  constructor(config: ConfigService) {
    const redisConfig = config.get('redis') as { host: string; port: number; password?: string }
    this.redis = new Redis({
      host: redisConfig.host,
      port: redisConfig.port,
      password: redisConfig.password,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
    })
    this.redis.on('error', (err) => this.logger.warn(`Rate-limit Redis error: ${err.message}`))
    const configuredLimit = Number(config.get('RATE_LIMIT_REQUESTS_PER_MINUTE') ?? 600)
    const configuredWindow = Number(config.get('RATE_LIMIT_WINDOW_SECONDS') ?? 60)
    this.limit = Number.isInteger(configuredLimit) ? Math.min(Math.max(configuredLimit, 60), 10_000) : 600
    this.windowSeconds = Number.isInteger(configuredWindow) ? Math.min(Math.max(configuredWindow, 10), 3600) : 60
  }

  onModuleDestroy(): void {
    this.redis.disconnect()
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>()
    const res = context.switchToHttp().getResponse<Response>()
    const path = (req.originalUrl || req.url || '').split('?')[0]
    if (path.endsWith('/health') || path.endsWith('/internal/live/mediamtx/auth')) return true

    // Exclude auth endpoints from global rate limiting (they have their own limits)
    if (path.includes('/auth/login') || path.includes('/auth/register') || path.includes('/auth/refresh') || path.includes('/auth/forgot-password') || path.includes('/auth/reset-password')) {
      return true
    }

    const identity = req.ip || req.socket?.remoteAddress || (req as any).handshake?.address || 'unknown'
    const bucket = Math.floor(Date.now() / (this.windowSeconds * 1000))
    const digest = createHash('sha256').update(identity).digest('hex')
    const key = `ratelimit:global:${digest}:${bucket}`

    try {
      const [count, ttl] = await this.redis.eval(
        'local n = redis.call("INCR", KEYS[1]); if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end; return {n, redis.call("TTL", KEYS[1])}',
        1,
        key,
        String(this.windowSeconds),
      ) as [number, number]
      if (Number(count) > this.limit) {
        res.setHeader('Retry-After', String(Math.max(Number(ttl) || this.windowSeconds, 1)))
        throw new HttpException({ statusCode: 429, message: 'Too many requests' }, 429)
      }
      return true
    } catch (err) {
      if (err instanceof HttpException) throw err
      this.logger.error('Global rate-limit check failed; rejecting request')
      throw new ServiceUnavailableException('Service is temporarily unavailable')
    }
  }
}
