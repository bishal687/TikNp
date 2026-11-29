import { Module, Global, Logger } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import Redis from 'ioredis'

export const LIVE_REDIS = 'LIVE_REDIS'

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: LIVE_REDIS,
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const redisConfig = configService.get('redis') as { host: string; port: number; password?: string } | undefined
        const logger = new Logger('LiveRedis')
        if (!redisConfig) {
          logger.warn('Redis not configured for LIVE module; realtime presence/count coordination degraded')
          return null
        }
        const client = new Redis({
          host: redisConfig.host,
          port: redisConfig.port,
          password: redisConfig.password,
          lazyConnect: true,
          maxRetriesPerRequest: 2,
          enableReadyCheck: false,
        })
        client.on('error', (err) => logger.warn(`LIVE Redis error: ${err?.message ?? err}`))
        void client.connect().catch((err) => logger.warn(`LIVE Redis connect failed: ${err?.message ?? err}`))
        return client
      },
    },
  ],
  exports: [LIVE_REDIS],
})
export class LiveRedisModule {}
