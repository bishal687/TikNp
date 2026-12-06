import { Module, Global } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { StorageService } from './storage.service'
import { MediaController } from './media.controller'

@Global()
@Module({
  imports: [ConfigModule],
  controllers: [MediaController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
