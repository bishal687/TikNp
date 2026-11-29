import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { Post } from '../posts/entities/post.entity'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { User } from '../users/entities/user.entity'
import { SearchService } from './search.service'
import { SearchController } from './search.controller'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([Post, Hashtag, User]), AuthModule],
  providers: [SearchService],
  controllers: [SearchController],
  exports: [SearchService],
})
export class SearchModule {}
