import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { UserInterestScore } from './entities/user-interest-score.entity'
import { InterestJob } from './entities/interest-job.entity'
import { InterestService } from './interest.service'

@Module({
  imports: [TypeOrmModule.forFeature([UserInterestScore, InterestJob])],
  providers: [InterestService],
  exports: [InterestService],
})
export class InterestModule {}
