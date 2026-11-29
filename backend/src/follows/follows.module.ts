import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Follow } from './entities/follow.entity'
import { User } from '../users/entities/user.entity'
import { Block } from '../users/entities/block.entity'
import { FollowsService } from './services/follows.service'
import { FollowsController } from './controllers/follows.controller'
import { AuthModule } from '../auth/auth.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { InterestModule } from '../feed/interest.module'

@Module({
  imports: [
    TypeOrmModule.forFeature([Follow, User, Block]),
    AuthModule,
    NotificationsModule,
    InterestModule,
  ],
  providers: [FollowsService],
  controllers: [FollowsController],
  exports: [FollowsService],
})
export class FollowsModule {}
