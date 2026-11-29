import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { User } from '../users/entities/user.entity'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { Block } from '../users/entities/block.entity'
import { Follow } from '../follows/entities/follow.entity'
import { ExploreService } from './explore.service'
import { ExploreController } from './explore.controller'
import { AuthModule } from '../auth/auth.module'
import { StorageModule } from '../storage/storage.module'

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([Post, PostMedia, User, Hashtag, Block, Follow]), AuthModule, StorageModule],
  providers: [ExploreService],
  controllers: [ExploreController],
  exports: [ExploreService],
})
export class ExploreModule {}
