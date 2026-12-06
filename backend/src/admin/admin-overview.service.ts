import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { IsNull, Repository } from 'typeorm'
import { User } from '../users/entities/user.entity'
import { Post } from '../posts/entities/post.entity'
import { LiveSession } from '../live/entities/live-session.entity'
import { WithdrawalRequest } from '../withdrawals/entities/withdrawal-request.entity'
import { AccountStatus, PostStatus } from '../common/dto/enums.dto'
import { LiveSessionStatus } from '../live/enums/live.enums'

@Injectable()
export class AdminOverviewService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Post)
    private readonly posts: Repository<Post>,
    @InjectRepository(LiveSession)
    private readonly liveSessions: Repository<LiveSession>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawals: Repository<WithdrawalRequest>,
  ) {}

  async getOverview() {
    const [
      totalUsers,
      activeUsers,
      totalPosts,
      publishedPosts,
      totalLiveSessions,
      activeLiveSessions,
      pendingWithdrawals,
      approvedWithdrawals,
    ] = await Promise.all([
      this.users.count({ where: { deleted_at: IsNull() } }),
      this.users.count({ where: { deleted_at: IsNull(), account_status: AccountStatus.ACTIVE } }),
      this.posts.count({ where: { deleted_at: IsNull() } }),
      this.posts.count({ where: { deleted_at: IsNull(), status: PostStatus.PUBLISHED } }),
      this.liveSessions.count(),
      this.liveSessions.count({ where: { status: LiveSessionStatus.LIVE } }),
      this.withdrawals.count({ where: { status: 'REQUESTED' } }),
      this.withdrawals.count({ where: { status: 'APPROVED' } }),
    ])

    return {
      users: { total: totalUsers, active: activeUsers },
      posts: { total: totalPosts, published: publishedPosts },
      live: { total: totalLiveSessions, active: activeLiveSessions },
      withdrawals: { pending: pendingWithdrawals, approved: approvedWithdrawals },
      generatedAt: new Date().toISOString(),
    }
  }
}
