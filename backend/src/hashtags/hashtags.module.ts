import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { PostHashtag } from '../posts/entities/post-hashtag.entity'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { Like } from '../posts/entities/like.entity'
import { User } from '../users/entities/user.entity'
import { Follow } from '../follows/entities/follow.entity'
import { Block } from '../users/entities/block.entity'
import { HashtagController } from './controllers/hashtag.controller'
import { HashtagService } from './services/hashtag.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Hashtag,
      PostHashtag,
      Post,
      PostMedia,
      Like,
      User,
      Follow,
      Block,
    ]),
  ],
  controllers: [HashtagController],
  providers: [HashtagService],
  exports: [HashtagService],
})
export class HashtagModule {}
