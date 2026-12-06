import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import { AdminCatalogService } from './admin-catalog.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../auth/guards/admin.guard'
import { RequireStaffPermission } from '../auth/decorators/staff-permission.decorator'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

@Controller('admin/catalog')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminCatalogController {
  constructor(private readonly svc: AdminCatalogService) {}
  private actor(user: User) { return Number(user.id) }

  // Packages
  @Get('packages') @RequireStaffPermission('catalog:read') listPackages() { return this.svc.listPackages() }
  @Post('packages') @RequireStaffPermission('catalog:manage') createPackage(@CurrentUser() u: User, @Body() d: any) { return this.svc.createPackage(this.actor(u), d) }
  @Patch('packages/:id') @RequireStaffPermission('catalog:manage') updatePackage(@CurrentUser() u: User, @Param('id') id: string, @Body() d: any) { return this.svc.updatePackage(this.actor(u), id, d) }

  // Gifts
  @Get('gifts') @RequireStaffPermission('catalog:read') listGifts() { return this.svc.listGifts(true) }
  @Post('gifts') @RequireStaffPermission('catalog:manage') createGift(@CurrentUser() u: User, @Body() d: any) { return this.svc.createGift(this.actor(u), d) }
  @Patch('gifts/:id') @RequireStaffPermission('catalog:manage') updateGift(@CurrentUser() u: User, @Param('id') id: string, @Body() d: any) { return this.svc.updateGift(this.actor(u), id, d) }
  @Post('gifts/:id/activate') @RequireStaffPermission('catalog:manage') activateGift(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.setGiftActive(this.actor(u), id, true) }
  @Post('gifts/:id/deactivate') @RequireStaffPermission('catalog:manage') deactivateGift(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.setGiftActive(this.actor(u), id, false) }
  @Delete('gifts/:id') @RequireStaffPermission('catalog:manage') deleteGift(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.deleteGift(this.actor(u), id) }

  // Categories
  @Get('categories') @RequireStaffPermission('catalog:read') listCategories() { return this.svc.listCategories() }
  @Post('categories') @RequireStaffPermission('catalog:manage') createCategory(@CurrentUser() u: User, @Body() d: any) { return this.svc.createCategory(this.actor(u), d) }
  @Patch('categories/:id') @RequireStaffPermission('catalog:manage') updateCategory(@CurrentUser() u: User, @Param('id') id: string, @Body() d: any) { return this.svc.updateCategory(this.actor(u), id, d) }
  @Delete('categories/:id') @RequireStaffPermission('catalog:manage') deleteCategory(@CurrentUser() u: User, @Param('id') id: string) { return this.svc.deleteCategory(this.actor(u), id) }

  // Audit
  @Get('audit') @RequireStaffPermission('catalog:read') listAudit(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.svc.listAudit(Number(page ?? 1), Number(limit ?? 50))
  }
}
