import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Recording } from './entities/recording.entity'
import { User } from '../users/entities/user.entity'
import { RecordingsService } from './recordings.service'
import { RecordingsController } from './recordings.controller'

@Module({
  imports: [TypeOrmModule.forFeature([Recording, User])],
  controllers: [RecordingsController],
  providers: [RecordingsService],
})
export class RecordingsModule {}
