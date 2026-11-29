import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { Post } from './entities/post.entity'
import { PostMedia } from './entities/post-media.entity'
import { Like } from './entities/like.entity'
import { Hashtag } from './entities/hashtag.entity'
import { PostHashtag } from './entities/post-hashtag.entity'
import { Mention } from './entities/mention.entity'
import { Save } from './entities/save.entity'
import { Share } from './entities/share.entity'
import { PostView } from './entities/post-view.entity'
import { Report } from './entities/report.entity'
import { Comment } from './entities/comment.entity'
import { User } from '../users/entities/user.entity'
import { Follow } from '../follows/entities/follow.entity'
import { Block } from '../users/entities/block.entity'
import { PostsService } from './services/posts.service'
import { CommentService } from './services/comment.service'
import { PostsController } from './controllers/posts.controller'
import { CommentsController } from './controllers/comments.controller'
import { DraftsController } from './controllers/drafts.controller'
import { HashtagModule } from '../hashtags/hashtags.module'
import { MediaProcessingModule } from '../media-processing/media-processing.module'
import { StorageModule } from '../storage/storage.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { InterestModule } from '../feed/interest.module'
import { GiftsModule } from '../gifts/gifts.module'
import { Gift } from '../gifts/entities/gift.entity'
import { GiftSend } from '../gifts/entities/gift-send.entity'
import { Wallet } from '../wallet/entities/wallet.entity'
import { WalletLedger } from '../wallet/entities/wallet-ledger.entity'
import { EarningsModule } from '../earnings/earnings.module'
import { PostGiftsService } from './services/post-gifts.service'

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Post,
      PostMedia,
      Like,
      Hashtag,
      PostHashtag,
      Mention,
      Save,
      Share,
      PostView,
      Report,
      Comment,
      User,
      Follow,
      Block,
      Gift,
      GiftSend,
      Wallet,
      WalletLedger,
    ]),
    HashtagModule,
    MediaProcessingModule,
    StorageModule,
    NotificationsModule,
    InterestModule,
    GiftsModule,
    EarningsModule,
  ],
  controllers: [PostsController, CommentsController, DraftsController],
  providers: [PostsService, CommentService, PostGiftsService],
  exports: [PostsService, CommentService],
})
export class PostsModule {}
