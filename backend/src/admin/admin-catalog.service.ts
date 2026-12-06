import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { Gift } from '../gifts/entities/gift.entity'
import { GiftCategory } from '../gifts/entities/gift-category.entity'
import { CoinPackage } from '../wallet/entities/coin-package.entity'
import { GiftSend } from '../gifts/entities/gift-send.entity'
import { AdminAuditLog } from './entities/admin-audit-log.entity'
import { GIFT_RARITIES } from '../gifts/gift.service'

const RARITY_SET = new Set<string>(GIFT_RARITIES)

@Injectable()
export class AdminCatalogService {
  constructor(
    @InjectRepository(Gift) private readonly gifts: Repository<Gift>,
    @InjectRepository(GiftCategory) private readonly categories: Repository<GiftCategory>,
    @InjectRepository(CoinPackage) private readonly packages: Repository<CoinPackage>,
    @InjectRepository(GiftSend) private readonly giftSends: Repository<GiftSend>,
    @InjectRepository(AdminAuditLog) private readonly audit: Repository<AdminAuditLog>,
  ) {}

  private async log(actorId: number, action: string, entityType: string, entityRef: string, before: any, after: any, reason?: string) {
    await this.audit.save(this.audit.create({ actor_id: actorId, action, entity_type: entityType, entity_ref: entityRef, before: before ?? null, after: after ?? null, reason: reason ?? null }))
  }

  /* ---------------- Packages ---------------- */
  listPackages() { return this.packages.find({ order: { sort_order: 'ASC', price_npr: 'ASC' } }) }

  async createPackage(actorId: number, dto: any) {
    this.assertPackage(dto)
    const pkg = await this.packages.save(this.packages.create({
      name: String(dto.name).trim(), coins: Number(dto.coins), bonus_coins: Number(dto.bonusCoins ?? 0),
      price_npr: Number(dto.priceNpr), description: dto.description ?? null,
      is_active: dto.isActive !== false, sort_order: Number(dto.sortOrder ?? 0),
    }))
    await this.log(actorId, 'package.create', 'coin_package', pkg.public_id, null, dto)
    return pkg
  }

  async updatePackage(actorId: number, publicId: string, dto: any) {
    const pkg = await this.packages.findOne({ where: { public_id: publicId } })
    if (!pkg) throw new NotFoundException('Package not found')
    const before = { name: pkg.name, coins: String(pkg.coins), priceNpr: String(pkg.price_npr), isActive: pkg.is_active, sortOrder: pkg.sort_order }
    if (dto.name !== undefined) pkg.name = String(dto.name).trim()
    if (dto.coins !== undefined || dto.bonusCoins !== undefined || dto.priceNpr !== undefined) this.assertPackage({ ...dto, coins: dto.coins ?? Number(pkg.coins), priceNpr: dto.priceNpr ?? Number(pkg.price_npr) })
    if (dto.coins !== undefined) pkg.coins = Number(dto.coins)
    if (dto.bonusCoins !== undefined) pkg.bonus_coins = Number(dto.bonusCoins)
    if (dto.priceNpr !== undefined) pkg.price_npr = Number(dto.priceNpr)
    if (dto.description !== undefined) pkg.description = dto.description
    if (dto.isActive !== undefined) pkg.is_active = !!dto.isActive
    if (dto.sortOrder !== undefined) pkg.sort_order = Number(dto.sortOrder)
    const saved = await this.packages.save(pkg)
    await this.log(actorId, 'package.update', 'coin_package', publicId, before, dto)
    return saved
  }

  private assertPackage(d: any) {
    if (!d.name || String(d.name).trim().length < 2) throw new BadRequestException('Package name required')
    if (!Number.isFinite(Number(d.coins)) || Number(d.coins) <= 0) throw new BadRequestException('coins must be positive')
    if (!Number.isFinite(Number(d.priceNpr)) || Number(d.priceNpr) <= 0) throw new BadRequestException('priceNpr must be positive')
  }

  /* ---------------- Gifts ---------------- */
  listGifts(includeInactive = true) {
    return this.gifts.find({ order: { sort_order: 'ASC', coin_price: 'ASC' }, ...(includeInactive ? {} : { where: { is_active: true } }) })
  }

  private async assertCategoryExists(categoryId: number | null | undefined) {
    if (categoryId == null) return
    const cat = await this.categories.findOne({ where: { id: Number(categoryId) } })
    if (!cat) throw new BadRequestException('categoryId does not reference an existing category')
  }

  async createGift(actorId: number, dto: any) {
    const data = this.normalizeGift(dto)
    await this.assertCategoryExists(data.category_id)
    const g = await this.gifts.save(this.gifts.create(data) as unknown as Gift)
    await this.log(actorId, 'gift.create', 'gift', g.public_id, null, dto)
    return g
  }

  async updateGift(actorId: number, publicId: string, dto: any) {
    const g = await this.gifts.findOne({ where: { public_id: publicId } })
    if (!g) throw new NotFoundException('Gift not found')
    const before = { name: g.name, coinPrice: String(g.coin_price), rarity: g.rarity, isActive: g.is_active, isLimited: g.is_limited, categoryId: g.category_id, availableFrom: g.available_from, availableUntil: g.available_until }
    const data = this.normalizeGift({ ...g, ...dto }, true)
    await this.assertCategoryExists(data.category_id)
    Object.assign(g, data)
    const saved = await this.gifts.save(g)
    await this.log(actorId, 'gift.update', 'gift', publicId, before, dto)
    return saved
  }

  async setGiftActive(actorId: number, publicId: string, active: boolean) {
    const g = await this.gifts.findOne({ where: { public_id: publicId } })
    if (!g) throw new NotFoundException('Gift not found')
    g.is_active = !!active
    const saved = await this.gifts.save(g)
    await this.log(actorId, active ? 'gift.activate' : 'gift.deactivate', 'gift', publicId, { isActive: !active }, { isActive: active })
    return saved
  }

  /** Deletion is refused when historical gift_sends reference the gift. */
  async deleteGift(actorId: number, publicId: string) {
    const g = await this.gifts.findOne({ where: { public_id: publicId } })
    if (!g) throw new NotFoundException('Gift not found')
    const refs = await this.giftSends.count({ where: { gift_id: Number(g.id) } })
    if (refs > 0) throw new BadRequestException(`Gift has ${refs} historical send(s); deactivate instead of deleting`)
    await this.gifts.remove(g)
    await this.log(actorId, 'gift.delete', 'gift', publicId, { name: g.name }, null)
    return { deleted: true }
  }

  private normalizeGift(d: any, partial = false) {
    const out: any = {}
    if (!partial || d.name !== undefined) {
      if (!d.name || String(d.name).trim().length < 1) throw new BadRequestException('Gift name required')
      out.name = String(d.name).trim()
    }
    if (!partial || d.coinPrice !== undefined || d.coin_price !== undefined) {
      const price = Number(d.coinPrice ?? d.coin_price)
      if (!Number.isFinite(price) || price <= 0) throw new BadRequestException('coinPrice must be positive')
      out.coin_price = price
    }
    if (d.rarity !== undefined) {
      const r = String(d.rarity).toLowerCase()
      if (!RARITY_SET.has(r)) throw new BadRequestException(`Invalid rarity: ${d.rarity}`)
      out.rarity = r
    }
    if (d.isLimited !== undefined) out.is_limited = !!d.isLimited
    if (d.availableFrom !== undefined) out.available_from = d.availableFrom ? new Date(d.availableFrom) : null
    if (d.availableUntil !== undefined) out.available_until = d.availableUntil ? new Date(d.availableUntil) : null
    if (out.available_from && out.available_until && new Date(out.available_until) <= new Date(out.available_from)) {
      throw new BadRequestException('availableUntil must be after availableFrom')
    }
    if (d.categoryId !== undefined) {
      out.category_id = d.categoryId ? Number(d.categoryId) : null
      if (out.category_id != null) {
        // validated async below in caller paths that have repo access; keep numeric here
      }
    }
    if (d.collection !== undefined) out.collection = d.collection ?? null
    if (d.imageUrl !== undefined) out.image_url = d.imageUrl
    if (d.animationUrl !== undefined) out.animation_url = d.animationUrl
    if (d.description !== undefined) out.description = d.description
    if (d.sortOrder !== undefined) out.sort_order = Number(d.sortOrder)
    if (d.isActive !== undefined) out.is_active = !!d.isActive
    return out
  }

  /* ---------------- Categories ---------------- */
  listCategories() { return this.categories.find({ order: { sort_order: 'ASC', name: 'ASC' } }) }

  private slugify(s: string) { return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }

  async createCategory(actorId: number, dto: any) {
    const name = String(dto.name ?? '').trim()
    if (name.length < 2) throw new BadRequestException('Category name required')
    const slug = this.slugify(String(dto.slug || name))
    if (!slug) throw new BadRequestException('Invalid slug')
    const exists = await this.categories.findOne({ where: { slug } })
    if (exists) throw new BadRequestException('Category slug already exists')
    const cat = await this.categories.save(this.categories.create({
      name, slug, description: dto.description ?? null, icon_url: dto.iconUrl ?? null,
      sort_order: Number(dto.sortOrder ?? 0), is_active: dto.isActive !== false,
    }))
    await this.log(actorId, 'category.create', 'gift_category', cat.public_id, null, dto)
    return cat
  }

  async updateCategory(actorId: number, publicId: string, dto: any) {
    const c = await this.categories.findOne({ where: { public_id: publicId } })
    if (!c) throw new NotFoundException('Category not found')
    const before = { name: c.name, slug: c.slug, isActive: c.is_active, sortOrder: c.sort_order }
    if (dto.name !== undefined) c.name = String(dto.name).trim()
    if (dto.slug !== undefined) {
      const slug = this.slugify(String(dto.slug))
      const dup = await this.categories.findOne({ where: { slug } })
      if (dup && Number(dup.id) !== Number(c.id)) throw new BadRequestException('Category slug already exists')
      c.slug = slug
    }
    if (dto.description !== undefined) c.description = dto.description
    if (dto.iconUrl !== undefined) c.icon_url = dto.iconUrl
    if (dto.sortOrder !== undefined) c.sort_order = Number(dto.sortOrder)
    if (dto.isActive !== undefined) c.is_active = !!dto.isActive
    const saved = await this.categories.save(c)
    await this.log(actorId, 'category.update', 'gift_category', publicId, before, dto)
    return saved
  }

  async deleteCategory(actorId: number, publicId: string) {
    const c = await this.categories.findOne({ where: { public_id: publicId } })
    if (!c) throw new NotFoundException('Category not found')
    const refs = await this.gifts.count({ where: { category_id: Number(c.id) } })
    if (refs > 0) throw new BadRequestException(`Category has ${refs} gift(s); deactivate instead of deleting`)
    await this.categories.remove(c)
    await this.log(actorId, 'category.delete', 'gift_category', publicId, { name: c.name }, null)
    return { deleted: true }
  }

  /* ---------------- Audit ---------------- */
  listAudit(page = 1, limit = 50) {
    const take = Math.min(Math.max(1, limit), 100)
    return this.audit.find({ order: { created_at: 'DESC', id: 'DESC' }, skip: (Math.max(1, page) - 1) * take, take })
  }
}
