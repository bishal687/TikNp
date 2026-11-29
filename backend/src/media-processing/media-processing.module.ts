import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { PostMedia } from '../posts/entities/post-media.entity'
import { MediaProcessingService } from './media-processing.service'

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([PostMedia])],
  providers: [MediaProcessingService],
  exports: [MediaProcessingService],
})
export class MediaProcessingModule {}
