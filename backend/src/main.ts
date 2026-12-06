import { NestFactory } from '@nestjs/core'
import { NestExpressApplication } from '@nestjs/platform-express'
import cookieParser from 'cookie-parser'
import { ValidationPipe, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { json, urlencoded } from 'express'
import { AppModule } from './app.module'
import { requestIdMiddleware, securityHeadersMiddleware } from './observability/logging/request-context'
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter'
import { HttpMetricsInterceptor } from './observability/logging/http-metrics.interceptor'
import { MetricsService } from './observability/metrics/metrics.service'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true })
  const configService = app.get(ConfigService)
  const logger = new Logger('Bootstrap')

  app.use(requestIdMiddleware)
  app.use(securityHeadersMiddleware)
  app.use(cookieParser())
  app.use(json({ limit: process.env.REQUEST_BODY_LIMIT || '160mb' }))
  app.use(urlencoded({ extended: true, limit: process.env.REQUEST_BODY_LIMIT || '160mb' }))

  app.setGlobalPrefix((configService.get('app.apiPrefix') as string) ?? 'api/v1')
  app.getHttpAdapter().getInstance().disable('x-powered-by')
  const trustProxyHops = configService.get<number>('app.trustProxyHops')
  if (Number.isSafeInteger(trustProxyHops) && (trustProxyHops ?? 0) > 0) {
    app.set('trust proxy', trustProxyHops)
  }

  const corsOrigins = configService.get('app.corsOrigins')
  app.enableCors({
    origin: corsOrigins && Array.isArray(corsOrigins) && corsOrigins.length ? corsOrigins : false,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-Correlation-Id', 'Idempotency-Key', 'x-mediamtx-hook-secret', 'x-metrics-token'],
    maxAge: 600,
  })

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: false,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  )
  app.useGlobalFilters(new AllExceptionsFilter())

  try {
    const metrics = app.get(MetricsService)
    app.useGlobalInterceptors(new HttpMetricsInterceptor(metrics))
  } catch {
    logger.warn('MetricsService unavailable; HTTP metrics interceptor not registered')
  }

  app.enableShutdownHooks()

  const port = (configService.get('app.port') as number) ?? 3001
  await app.listen(port)
  logger.log(`AVYRA Backend running on http://localhost:${port}/${(configService.get('app.apiPrefix') as string) ?? 'api/v1'}`)
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Bootstrap failed', err?.message || err)
  process.exit(1)
})

