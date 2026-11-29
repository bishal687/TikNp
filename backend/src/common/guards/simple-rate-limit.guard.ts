import { CanActivate, ExecutionContext, Injectable, HttpException, HttpStatus } from '@nestjs/common'
import { Request } from 'express'

type Bucket = { count: number; resetAt: number }
const buckets = new Map<string, Bucket>()

@Injectable()
export class SimpleRateLimitGuard implements CanActivate {
  constructor(private readonly limit = 120, private readonly windowMs = 60_000, private readonly scope = 'api') {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>()
    if (!req) return true
    const key = `${this.scope}:${req.ip || req.socket.remoteAddress || 'unknown'}`
    const now = Date.now()
    const b = buckets.get(key)
    if (!b || b.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + this.windowMs })
      return true
    }
    b.count += 1
    if (b.count > this.limit) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS)
    }
    return true
  }
}
