import {
  Controller,
  Get,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common'
import { NotificationsService } from './notifications.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { GetNotificationsDto } from './dto/notification.dto'

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async getNotifications(
    @CurrentUser() user: User,
    @Query() dto: GetNotificationsDto,
  ) {
    const result = await this.notificationsService.getNotifications(user.id, dto)
    return {
      success: true,
      message: 'Notifications retrieved',
      data: result,
    }
  }

  @Get('unread-count')
  @UseGuards(JwtAuthGuard)
  async getUnreadCount(@CurrentUser() user: User) {
    const result = await this.notificationsService.getUnreadCount(user.id)
    return {
      success: true,
      message: 'Unread count retrieved',
      data: result,
    }
  }

  @Patch(':notificationId/read')
  @UseGuards(JwtAuthGuard)
  async markAsRead(
    @CurrentUser() user: User,
    @Param('notificationId') notificationId: string,
  ) {
    const result = await this.notificationsService.markAsRead(
      user.id,
      notificationId,
    )
    return {
      success: true,
      message: 'Notification marked as read',
      data: result,
    }
  }

  @Patch('read-all')
  @UseGuards(JwtAuthGuard)
  async markAllAsRead(@CurrentUser() user: User) {
    const result = await this.notificationsService.markAllAsRead(user.id)
    return {
      success: true,
      message: 'All notifications marked as read',
      data: result,
    }
  }

  @Delete(':notificationId')
  @UseGuards(JwtAuthGuard)
  async deleteNotification(
    @CurrentUser() user: User,
    @Param('notificationId') notificationId: string,
  ) {
    const result = await this.notificationsService.deleteNotification(
      user.id,
      notificationId,
    )
    return {
      success: true,
      message: 'Notification deleted',
      data: result,
    }
  }

  @Delete()
  @UseGuards(JwtAuthGuard)
  async clearNotifications(@CurrentUser() user: User) {
    const result = await this.notificationsService.clearNotifications(user.id)
    return {
      success: true,
      message: 'Notification history cleared',
      data: result,
    }
  }
}
