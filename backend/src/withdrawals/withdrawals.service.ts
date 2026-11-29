import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull } from 'typeorm'
import { ConfigService } from '@nestjs/config'
import { WithdrawalRequest, WithdrawalStatus } from './entities/withdrawal-request.entity'
import { PayoutMethod } from './entities/payout-method.entity'
import { WithdrawalStatusHistory } from './entities/withdrawal-status-history.entity'
import { User } from '../users/entities/user.entity'
import { EarningsService } from '../earnings/earnings.service'
import { decodeCursor, encodeCursor } from '../common/pagination/cursor.util'

const VALID_TRANSITIONS: Record<string, string[]> = {
  REQUESTED: ['UNDER_REVIEW', 'REJECTED', 'CANCELLED'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['PROCESSING', 'CANCELLED'],
  REJECTED: [],
  PROCESSING: ['PAID', 'FAILED'],
  PAID: [],
  FAILED: ['REQUESTED'],
  CANCELLED: [],
}

@Injectable()
export class WithdrawalsService {
  private readonly logger = new Logger(WithdrawalsService.name)

  constructor(
    @InjectRepository(WithdrawalRequest)
    private readonly requestRepository: Repository<WithdrawalRequest>,
    @InjectRepository(PayoutMethod)
    private readonly methodRepository: Repository<PayoutMethod>,
    @InjectRepository(WithdrawalStatusHistory)
    private readonly historyRepository: Repository<WithdrawalStatusHistory>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly earningsService: EarningsService,
  ) {}

  private get policy() {
    return this.configService.get('withdrawal') as { policyConfigured: boolean; payoutsEnabled: boolean; minWithdrawalMinor: number; maxWithdrawalMinor: number }
  }

  async getEligibility(creatorId: number) {
    const p = this.policy
    if (!p.policyConfigured) {
      return { eligible: false, reason: 'Withdrawal policy is not configured. Payouts are disabled.', policyConfigured: false, payoutsEnabled: p.payoutsEnabled }
    }
    const summary = await this.earningsService.getSummary(creatorId)
    const available = summary.availableForWithdrawalCoins
    return {
      eligible: available > 0,
      availableMinor: available,
      policyConfigured: true,
      payoutsEnabled: p.payoutsEnabled,
      minWithdrawalMinor: p.minWithdrawalMinor,
      maxWithdrawalMinor: p.maxWithdrawalMinor,
    }
  }

  async createRequest(creatorId: number, amountMinor: number, method: string, payoutMethodId?: string, idempotencyKey?: string) {
    const p = this.policy
    if (!p.policyConfigured) {
      throw new BadRequestException('Withdrawal policy is not configured. Requests are disabled.')
    }
    if (idempotencyKey) {
      const existing = await this.requestRepository.findOne({ where: { idempotency_key: idempotencyKey } })
      if (existing) {
        if (existing.creator_id !== creatorId) throw new ForbiddenException('Idempotency key belongs to another user')
        return this.toDto(existing)
      }
    }

    if (p.minWithdrawalMinor > 0 && amountMinor < p.minWithdrawalMinor) {
      throw new BadRequestException(`Amount below minimum withdrawal of ${p.minWithdrawalMinor}`)
    }
    if (p.maxWithdrawalMinor > 0 && amountMinor > p.maxWithdrawalMinor) {
      throw new BadRequestException(`Amount exceeds maximum withdrawal of ${p.maxWithdrawalMinor}`)
    }

    const eligibility = await this.getEligibility(creatorId)
    if (!eligibility.eligible) throw new BadRequestException('Creator is not eligible for withdrawal')
    if (amountMinor > (eligibility.availableMinor ?? 0)) {
      throw new BadRequestException('Insufficient available earnings')
    }

    const request = this.requestRepository.create({
      creator_id: creatorId,
      amount_minor: amountMinor,
      currency: 'NPR',
      method,
      payout_method_id: payoutMethodId ? (await this.methodRepository.findOne({ where: { public_id: payoutMethodId, creator_id: creatorId } }))?.id ?? null : null,
      status: 'REQUESTED',
      idempotency_key: idempotencyKey ?? null,
    })
    const saved = await this.requestRepository.save(request)

    await this.recordHistory(saved.id, null, 'REQUESTED', creatorId, 'Withdrawal requested')
    return this.toDto(saved)
  }

  async listRequests(creatorId: number, cursor?: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100)
    const qb = this.dataSource.createQueryBuilder(WithdrawalRequest, 'w')
      .where('w.creator_id = :creatorId', { creatorId })
    if (cursor) {
      const [createdAt, id] = decodeCursor(cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(w.created_at < :ca OR (w.created_at = :ca AND w.id < :id))', { ca: createdAt, id })
      }
    }
    qb.orderBy('w.created_at', 'DESC')
    qb.addOrderBy('w.id', 'DESC')
    qb.take(take + 1)
    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const items = hasMore ? raw.slice(0, take) : raw
    const nextCursor = hasMore && items.length > 0 ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id) : null
    return { items: items.map((r) => this.toDto(r)), pagination: { nextCursor, hasMore } }
  }

  async getRequest(creatorId: number, publicId: string) {
    const r = await this.requestRepository.findOne({ where: { public_id: publicId } })
    if (!r) throw new NotFoundException('Withdrawal request not found')
    if (r.creator_id !== creatorId) throw new ForbiddenException('You do not own this request')
    return this.toDto(r)
  }

  async cancelRequest(creatorId: number, publicId: string) {
    const r = await this.requestRepository.findOne({ where: { public_id: publicId } })
    if (!r) throw new NotFoundException('Withdrawal request not found')
    if (r.creator_id !== creatorId) throw new ForbiddenException('You do not own this request')
    if (!['REQUESTED', 'UNDER_REVIEW'].includes(r.status)) {
      throw new BadRequestException(`Cannot cancel request in status ${r.status}`)
    }
    const from = r.status
    r.status = 'CANCELLED'
    r.updated_at = new Date()
    await this.requestRepository.save(r)
    await this.recordHistory(r.id, from, 'CANCELLED', creatorId, 'Cancelled by creator')
    return this.toDto(r)
  }

  async transition(creatorId: number, publicId: string, newStatus: WithdrawalStatus, actorId: number, reason?: string) {
    const r = await this.requestRepository.findOne({ where: { public_id: publicId } })
    if (!r) throw new NotFoundException('Withdrawal request not found')
    if (!VALID_TRANSITIONS[r.status]?.includes(newStatus)) {
      throw new BadRequestException(`Invalid transition: ${r.status} -> ${newStatus}`)
    }
    // Admin-only transitions (approve/reject/process/paid/failed) require policy
    if (['APPROVED', 'PROCESSING', 'PAID'].includes(newStatus) && !this.policy.payoutsEnabled) {
      throw new BadRequestException('Payouts are not enabled. Cannot approve/process/pay.')
    }
    const from = r.status
    r.status = newStatus
    r.updated_at = new Date()
    if (reason) r.review_reason = reason
    if (['APPROVED', 'REJECTED'].includes(newStatus)) {
      r.reviewer_id = actorId
      r.reviewed_at = new Date()
    }
    await this.requestRepository.save(r)
    await this.recordHistory(r.id, from, newStatus, actorId, reason ?? null)
    return this.toDto(r)
  }

  async listAllForAdmin(status?: string, cursor?: string, limit = 20) {
    const take = Math.min(Math.max(limit, 1), 100)
    const qb = this.dataSource.createQueryBuilder(WithdrawalRequest, 'w')
    if (status) qb.where('w.status = :status', { status })
    else qb.where('1=1')
    if (cursor) {
      const [createdAt, id] = decodeCursor(cursor)
      if (createdAt && id !== null) {
        qb.andWhere('(w.created_at < :ca OR (w.created_at = :ca AND w.id < :id))', { ca: createdAt, id })
      }
    }
    qb.orderBy('w.created_at', 'DESC')
    qb.addOrderBy('w.id', 'DESC')
    qb.take(take + 1)
    const raw = await qb.getMany()
    const hasMore = raw.length > take
    const items = hasMore ? raw.slice(0, take) : raw
    const nextCursor = hasMore && items.length > 0 ? encodeCursor(items[items.length - 1].created_at, items[items.length - 1].id) : null
    return { items: items.map((r) => this.toDto(r)), pagination: { nextCursor, hasMore } }
  }

  async getAudit(publicId: string) {
    const r = await this.requestRepository.findOne({ where: { public_id: publicId } })
    if (!r) throw new NotFoundException('Withdrawal request not found')
    const history = await this.historyRepository.find({ where: { withdrawal_id: r.id }, order: { created_at: 'ASC' } })
    return { withdrawalId: r.public_id, history: history.map((h) => ({ from: h.from_status, to: h.to_status, actorId: h.actor_id, reason: h.reason, createdAt: h.created_at })) }
  }

  /* Payout methods */

  async listMethods(creatorId: number) {
    const methods = await this.methodRepository.find({ where: { creator_id: creatorId, is_active: true } })
    return methods.map((m) => ({ id: m.public_id, method: m.method, accountIdentifier: m.account_identifier, accountName: m.account_name, isVerified: m.is_verified, isActive: m.is_active, createdAt: m.created_at }))
  }

  async addMethod(creatorId: number, method: string, accountIdentifier: string, accountName?: string) {
    const m = this.methodRepository.create({ creator_id: creatorId, method, account_identifier: accountIdentifier, account_name: accountName ?? null, is_verified: false, is_active: true })
    const saved = await this.methodRepository.save(m)
    return { id: saved.public_id, method: saved.method, accountIdentifier: saved.account_identifier, accountName: saved.account_name, isVerified: saved.is_verified, isActive: saved.is_active, createdAt: saved.created_at }
  }

  async deleteMethod(creatorId: number, methodPublicId: string) {
    const m = await this.methodRepository.findOne({ where: { public_id: methodPublicId, creator_id: creatorId } })
    if (!m) throw new NotFoundException('Payout method not found')
    m.is_active = false
    await this.methodRepository.save(m)
    return { success: true }
  }

  private async recordHistory(withdrawalId: number, from: string | null, to: string, actorId: number | null, reason: string | null) {
    const h = this.historyRepository.create({ withdrawal_id: withdrawalId, from_status: from ?? to, to_status: to, actor_id: actorId, reason })
    await this.historyRepository.save(h)
  }

  private toDto(r: WithdrawalRequest) {
    return {
      id: r.public_id,
      amountMinor: Number(r.amount_minor),
      currency: r.currency,
      method: r.method,
      status: r.status,
      reviewReason: r.review_reason,
      providerReference: r.provider_reference,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      reviewedAt: r.reviewed_at,
    }
  }

}
