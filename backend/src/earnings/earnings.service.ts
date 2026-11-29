import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource } from 'typeorm'
import { CreatorEarningsSource } from './entities/creator-earnings-source.entity'
import { CreatorEarning } from './entities/creator-earning.entity'
import { User } from '../users/entities/user.entity'
import { decodeCursor, encodeCursor } from '../common/pagination/cursor.util'

@Injectable()
export class EarningsService {
  private readonly logger = new Logger(EarningsService.name)

  constructor(
    @InjectRepository(CreatorEarningsSource)
    private readonly sourceRepository: Repository<CreatorEarningsSource>,
    @InjectRepository(CreatorEarning)
    private readonly earningRepository: Repository<CreatorEarning>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  /* ------------------------------------------------------------------ */
  /* Ingest a source gift transaction (idempotent)                      */
  /* ------------------------------------------------------------------ */

  async ingestSource(params: {
    creatorId: number
    sourceType: string
    sourceReference: string
    liveSessionId?: number | null
    giftId?: number | null
    giftCoins: number
    sourceTimestamp: Date
    metadata?: Record<string, any> | null
  }): Promise<{ sourceId: string; alreadyExisted: boolean; earningId: string | null }> {
    const existing = await this.sourceRepository.findOne({ where: { source_reference: params.sourceReference } })
    if (existing) {
      const earning = await this.earningRepository.findOne({ where: { source_id: existing.id } })
      return { sourceId: existing.public_id, alreadyExisted: true, earningId: earning?.public_id ?? null }
    }

    const creator = await this.userRepository.findOne({ where: { id: params.creatorId } })
    if (!creator) throw new NotFoundException('Creator not found')

    const source = this.sourceRepository.create({
      creator_id: params.creatorId,
      source_type: params.sourceType,
      source_reference: params.sourceReference,
      live_session_id: params.liveSessionId ?? null,
      gift_id: params.giftId ?? null,
      gift_coins: params.giftCoins,
      source_timestamp: params.sourceTimestamp,
      processed: false,
      metadata: params.metadata ?? null,
    })
    const savedSource = await this.sourceRepository.save(source)

    const earning = this.earningRepository.create({
      creator_id: params.creatorId,
      source_id: savedSource.id,
      allocation_type: 'gift_revenue',
      status: 'pending_policy',
      allocated_coins: 0,
      allocated_npr_minor: null,
      policy_version: null,
      notes: 'Creator revenue percentage not approved; allocation pending.',
    })
    const savedEarning = await this.earningRepository.save(earning)

    savedSource.processed = true
    await this.sourceRepository.save(savedSource)

    return { sourceId: savedSource.public_id, alreadyExisted: false, earningId: savedEarning.public_id }
  }

  /* ------------------------------------------------------------------ */
  /* Summary                                                            */
  /* ------------------------------------------------------------------ */

  async getSummary(creatorId: number) {
    const sources = await this.sourceRepository.find({ where: { creator_id: creatorId } })
    const totalGiftCoins = sources.reduce((a, s) => a + Number(s.gift_coins), 0)
    const totalGifts = sources.length

    const earnings = await this.earningRepository.find({ where: { creator_id: creatorId } })
    const allocatedCoins = earnings.reduce((a, e) => a + Number(e.allocated_coins), 0)
    const pendingCount = earnings.filter((e) => e.status === 'pending_policy').length

    return {
      totalGiftCoinsReceived: totalGiftCoins,
      totalGiftsReceived: totalGifts,
      allocatedEarningsCoins: allocatedCoins,
      allocatedEarningsNprMinor: null,
      availableForWithdrawalCoins: 0,
      availableForWithdrawalNprMinor: null,
      pendingAllocationCount: pendingCount,
      revenuePolicyStatus: 'pending_approval',
      note: 'Creator revenue percentage is not approved. Gift coins are recorded but not converted to payable earnings.',
    }
  }

  async getTransactions(creatorId: number, cursor?: string, limit = 20, status?: string) {
    const take = Math.min(Math.max(limit, 1), 100)
    const qb = this.dataSource.createQueryBuilder(CreatorEarning, 'e')
      .leftJoinAndSelect('e.source', 'source')
      .where('e.creator_id = :creatorId', { creatorId })

    if (status) {
      qb.andWhere('e.status = :status', { status })
    }
    if (cursor) {
      const [createdAt, id] = decodeCursor(cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(e.created_at < :ca OR (e.created_at = :ca AND e.id < :id))', { ca: createdAt, id })
      }
    }
    qb.orderBy('e.created_at', 'DESC')
    qb.addOrderBy('e.id', 'DESC')
    qb.take(take + 1)

    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const items = hasMore ? raw.slice(0, take) : raw

    const nextCursor = hasMore && items.length > 0
      ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id)
      : null

    return {
      items: items.map((e) => ({
        id: e.public_id,
        sourceId: e.source?.public_id ?? null,
        sourceReference: e.source?.source_reference ?? null,
        liveSessionId: e.source?.live_session_id ?? null,
        allocationType: e.allocation_type,
        status: e.status,
        allocatedCoins: Number(e.allocated_coins),
        allocatedNprMinor: e.allocated_npr_minor !== null ? Number(e.allocated_npr_minor) : null,
        policyVersion: e.policy_version,
        notes: e.notes,
        createdAt: e.created_at,
        giftCoins: e.source ? Number(e.source.gift_coins) : 0,
        sourceTimestamp: e.source?.source_timestamp ?? null,
      })),
      pagination: { nextCursor, hasMore },
    }
  }

  async getTransaction(creatorId: number, earningPublicId: string) {
    const earning = await this.earningRepository.findOne({
      where: { public_id: earningPublicId },
      relations: { source: true },
    })
    if (!earning) throw new NotFoundException('Earning record not found')
    if (earning.creator_id !== creatorId) throw new ForbiddenException('You do not own this record')
    return {
      id: earning.public_id,
      sourceId: earning.source?.public_id ?? null,
      sourceReference: earning.source?.source_reference ?? null,
      liveSessionId: earning.source?.live_session_id ?? null,
      allocationType: earning.allocation_type,
      status: earning.status,
      allocatedCoins: Number(earning.allocated_coins),
      allocatedNprMinor: earning.allocated_npr_minor !== null ? Number(earning.allocated_npr_minor) : null,
      policyVersion: earning.policy_version,
      notes: earning.notes,
      createdAt: earning.created_at,
      giftCoins: earning.source ? Number(earning.source.gift_coins) : 0,
      sourceTimestamp: earning.source?.source_timestamp ?? null,
    }
  }

  async getPending(creatorId: number) {
    return this.getTransactions(creatorId, undefined, 50, 'pending_policy')
  }

  async exportCsv(creatorId: number): Promise<string> {
    const data = await this.getTransactions(creatorId, undefined, 1000)
    const header = 'id,sourceReference,status,allocatedCoins,giftCoins,createdAt'
    const rows = data.items.map((i) => `${i.id},${i.sourceReference},${i.status},${i.allocatedCoins},${i.giftCoins},${i.createdAt}`)
    return [header, ...rows].join('\n')
  }

  async reconcile(creatorId?: number) {
    const where: any = {}
    if (creatorId) where.creator_id = creatorId
    const sources = await this.sourceRepository.find({ where })
    const earnings = await this.earningRepository.find({ where })
    const sourceIds = new Set(sources.map((s) => s.id))
    const earningSourceIds = new Set(earnings.map((e) => e.source_id))
    const missingEarnings = sources.filter((s) => !earningSourceIds.has(s.id)).map((s) => s.public_id)
    const orphanEarnings = earnings.filter((e) => !sourceIds.has(e.source_id)).map((e) => e.public_id)
    const duplicateSources = sources.length - new Set(sources.map((s) => s.source_reference)).size
    return {
      totalSources: sources.length,
      totalEarnings: earnings.length,
      missingEarnings,
      orphanEarnings,
      duplicateSources,
      status: missingEarnings.length === 0 && orphanEarnings.length === 0 && duplicateSources === 0 ? 'ok' : 'discrepancy',
    }
  }

}
