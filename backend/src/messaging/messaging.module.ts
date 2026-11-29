import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { Conversation } from './entities/conversation.entity'
import { Message } from './entities/message.entity'
import { MessageAttachment } from './entities/message-attachment.entity'
import { ConversationRead } from './entities/conversation-read.entity'
import { ConversationUserSettings } from './entities/conversation-user-settings.entity'
import { MessageRequest } from './entities/message-request.entity'
import { MessageReaction } from './entities/message-reaction.entity'
import { User } from '../users/entities/user.entity'
import { Post } from '../posts/entities/post.entity'
import { Block } from '../users/entities/block.entity'
import { Follow } from '../follows/entities/follow.entity'
import { MessagingService } from './messaging.service'
import { MessagingController } from './messaging.controller'
import { MessagingGateway } from './messaging.gateway'
import { StorageModule } from '../storage/storage.module'
import { NotificationsModule } from '../notifications/notifications.module'
import { AuthModule } from '../auth/auth.module'

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([
      Conversation,
      Message,
      MessageAttachment,
      ConversationRead,
      ConversationUserSettings,
      MessageRequest,
      MessageReaction,
      User,
      Post,
      Block,
      Follow,
    ]),
    StorageModule,
    NotificationsModule,
    AuthModule,
  ],
  providers: [MessagingService, MessagingGateway],
  controllers: [MessagingController],
  exports: [MessagingService, MessagingGateway],
})
export class MessagingModule {}
