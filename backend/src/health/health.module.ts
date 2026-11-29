import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { MediaMtxModule } from '../mediamtx/mediamtx.module'
import { LiveRedisModule } from '../live/live-redis.module'
import { HealthController } from './controllers/health.controller'
import { HealthService } from './services/health.service'

@Module({
  imports: [TypeOrmModule, MediaMtxModule, LiveRedisModule],
  controllers: [HealthController],
  providers: [HealthService],
})
export class HealthModule {}
