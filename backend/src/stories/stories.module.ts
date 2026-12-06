import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Story } from './entities/story.entity'
import { StoryView } from './entities/story-view.entity'
import { StoryReply } from './entities/story-reply.entity'
import { User } from '../users/entities/user.entity'
import { Follow } from '../follows/entities/follow.entity'
import { StoriesController } from './stories.controller'
import { StoriesService } from './stories.service'

@Module({
  imports: [TypeOrmModule.forFeature([Story, StoryView, StoryReply, User, Follow])],
  controllers: [StoriesController],
  providers: [StoriesService],
  exports: [StoriesService],
})
export class StoriesModule {}
