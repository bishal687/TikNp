import { Injectable } from '@nestjs/common'
import { NotificationsService } from '../notifications/notifications.service'
import { MessagingService } from '../messaging/messaging.service'
import { FollowsService } from '../follows/services/follows.service'

export interface SidebarSummary {
  notificationsUnreadCount: number
  messagesUnreadCount: number
}

export interface FollowingAccount {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  is_verified: boolean
}

export interface SidebarData {
  summary: SidebarSummary
  following: FollowingAccount[]
}

@Injectable()
export class SidebarService {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly messagingService: MessagingService,
    private readonly followsService: FollowsService,
  ) {}

  async getSummary(userId: number): Promise<SidebarSummary> {
    const [notifications, messages] = await Promise.all([
      this.notificationsService.getUnreadCount(userId),
      this.messagingService.getUnreadCount(userId),
    ])
    return {
      notificationsUnreadCount: notifications.unreadCount ?? 0,
      messagesUnreadCount: messages.unreadCount ?? 0,
    }
  }

  async getFollowingAccounts(userId: number): Promise<FollowingAccount[]> {
    return this.followsService.getFollowingAccounts(userId)
  }
}
