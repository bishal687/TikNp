import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { User } from '../users/entities/user.entity'
import { Block } from '../users/entities/block.entity'
import { Follow } from '../follows/entities/follow.entity'
import { PostEvent } from '../posts/entities/post-event.entity'
import { PostView } from '../posts/entities/post-view.entity'
import { InterestModule } from './interest.module'
import { FeedService } from './feed.service'
import { ForYouRankingService } from './for-you-ranking.service'
import { ForYouSnapshotService } from './for-you-snapshot.service'
import { FeedController } from './feed.controller'
import { AuthModule } from '../auth/auth.module'
import { StorageModule } from '../storage/storage.module'
import { PostsModule } from '../posts/posts.module'

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([Post, PostMedia, User, Block, Follow, PostEvent, PostView]), AuthModule, StorageModule, PostsModule, InterestModule],
  providers: [FeedService, ForYouRankingService, ForYouSnapshotService],
  controllers: [FeedController],
  exports: [FeedService],
})
export class FeedModule {}
