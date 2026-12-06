import { BadRequestException, Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common'
import { GiftService } from './gift.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller('gifts')
export class GiftController {
  constructor(private readonly giftService: GiftService) {}

  @Get('history/sent')
  @UseGuards(JwtAuthGuard)
  async sentHistory(@CurrentUser() user: User, @Query('page') page?: string, @Query('limit') limit?: string) {
    const data = await this.giftService.history(user.id, 'sent', Number(page ?? 1), Number(limit ?? 20))
    return { success: true, message: 'Gift history retrieved', data }
  }

  @Get('history/received')
  @UseGuards(JwtAuthGuard)
  async receivedHistory(@CurrentUser() user: User, @Query('page') page?: string, @Query('limit') limit?: string) {
    const data = await this.giftService.history(user.id, 'received', Number(page ?? 1), Number(limit ?? 20))
    return { success: true, message: 'Gift history retrieved', data }
  }

  @Get()
  async listGifts() {
    const data = await this.giftService.listGifts()
    return { success: true, message: 'Gifts retrieved', data }
  }

  @Get('categories')
  async listCategories() {
    const data = await this.giftService.listCategories()
    return { success: true, message: 'Categories retrieved', data }
  }

  /** Filtered catalog: ?category=&rarity=&limited=&search=&page=&limit= */
  @Get('catalog')
  async catalog(
    @Query('category') category?: string,
    @Query('rarity') rarity?: string,
    @Query('limited') limited?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const data = await this.giftService.catalog({
      category: category?.trim() || undefined,
      rarity: rarity?.trim() || undefined,
      limited: limited === 'true' ? true : limited === 'false' ? false : undefined,
      search: search?.trim() || undefined,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    })
    return { success: true, message: 'Catalog retrieved', data }
  }

  /** Direct user-to-user gift (profile/feed gift without post or LIVE context). */
  @Post('send')
  @UseGuards(JwtAuthGuard)
  async sendDirect(
    @CurrentUser() user: User,
    @Body() dto: { recipientId?: string; giftId?: string; idempotencyKey?: string },
  ) {
    if (!dto?.recipientId || !dto?.giftId) {
      throw new BadRequestException('recipientId and giftId are required')
    }
    const data = await this.giftService.sendDirectGift(
      dto.recipientId,
      Number(user.id),
      dto.giftId,
      dto.idempotencyKey,
    )
    return { success: true, message: 'Gift sent', data }
  }
}
