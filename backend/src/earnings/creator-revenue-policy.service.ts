import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { CreatorRevenuePolicy } from './entities/creator-revenue-policy.entity'

@Injectable()
export class CreatorRevenuePolicyService {
  constructor(@InjectRepository(CreatorRevenuePolicy) private readonly repo: Repository<CreatorRevenuePolicy>) {}

  async getActivePolicy(): Promise<CreatorRevenuePolicy | null> {
    const now = new Date()
    return this.repo.createQueryBuilder('p')
      .where('p.status = :status', { status: 'approved' })
      .andWhere('p.effective_from <= :now', { now })
      .orderBy('p.version', 'DESC')
      .getOne()
  }
}
