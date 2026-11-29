import { Module } from '@nestjs/common'
import { SidebarController } from './sidebar.controller'
import { SidebarService } from './sidebar.service'
import { NotificationsModule } from '../notifications/notifications.module'
import { MessagingModule } from '../messaging/messaging.module'
import { FollowsModule } from '../follows/follows.module'

@Module({
  imports: [NotificationsModule, MessagingModule, FollowsModule],
  controllers: [SidebarController],
  providers: [SidebarService],
})
export class SidebarModule {}
