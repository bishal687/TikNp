import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Challenge } from './entities/challenge.entity'
import { ChallengeEntry } from './entities/challenge-entry.entity'
import { ChallengesService } from './challenges.service'
import { ChallengesController } from './challenges.controller'

@Module({
  imports: [TypeOrmModule.forFeature([Challenge, ChallengeEntry])],
  controllers: [ChallengesController],
  providers: [ChallengesService],
})
export class ChallengesModule {}
