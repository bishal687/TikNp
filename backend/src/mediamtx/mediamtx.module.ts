import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { MediaMtxClient } from './mediamtx.client'
import { MediaMtxConfigService } from './mediamtx.config'
import { MediaMtxService } from './mediamtx.service'

@Module({
  imports: [ConfigModule],
  providers: [MediaMtxConfigService, MediaMtxClient, MediaMtxService],
  exports: [MediaMtxService, MediaMtxConfigService],
})
export class MediaMtxModule {}