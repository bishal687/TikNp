import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable, catchError, tap, throwError } from 'rxjs'
import { MetricsService } from '../metrics/metrics.service'

@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp()
    const req = http.getRequest<any>()
    const res = http.getResponse<any>()
    if (!req || !res) return next.handle()
    const start = process.hrtime.bigint()
    const method = (req.method || 'GET').toUpperCase()
    const route = this.routeLabel(req)

    return next.handle().pipe(
      tap(() => this.observe(method, route, res.statusCode || 200, start)),
      catchError((err) => {
        const status = err?.status || err?.statusCode || err?.response?.statusCode || 500
        this.observe(method, route, status, start, err)
        return throwError(() => err)
      }),
    )
  }

  private observe(method: string, route: string, status: number, start: bigint, err?: any) {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9
    const labels = { method, route, status: String(status) }
    this.metrics.httpRequestsTotal.inc(labels)
    this.metrics.httpRequestDuration.observe(labels, durationSec)
    if (status >= 400) this.metrics.httpErrorsTotal.inc(labels)
    if (status === 401 || status === 403) this.metrics.authFailuresTotal.inc({ type: status === 401 ? 'unauthorized' : 'forbidden' })
    if (status === 429) this.metrics.rateLimitEventsTotal.inc({ scope: route.startsWith('/api') ? 'api' : 'http' })
    if (err?.code === 'ECONNREFUSED' || err?.message?.includes('Redis')) this.metrics.redisErrorsTotal.inc({ operation: 'runtime' })
  }

  private routeLabel(req: any): string {
    const raw = req.route?.path || req.baseUrl || req.url || 'unknown'
    const base = req.baseUrl ? `${req.baseUrl}${req.route?.path || ''}` : raw
    return String(base).split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27,}/gi, ':id').replace(/\/\d+(?=\/|$)/g, '/:id') || 'unknown'
  }
}
