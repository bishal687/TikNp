import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from './entities/user.entity'
import { UserPrivacySettings } from './entities/user-privacy-settings.entity'
import { Follow } from '../follows/entities/follow.entity'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { UsersController } from './controllers/users.controller'
import { UserService } from './services/users.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([User, UserPrivacySettings, Follow, Post, PostMedia]),
  ],
  controllers: [UsersController],
  providers: [UserService],
  exports: [UserService],
})
export class UsersModule {}
