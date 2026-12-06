import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { DataSource, In, MoreThan, Repository } from 'typeorm'
import { Challenge } from './entities/challenge.entity'
import { ChallengeEntry } from './entities/challenge-entry.entity'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

@Injectable()
export class ChallengesService {
  constructor(
    @InjectRepository(Challenge)
    private readonly challengeRepository: Repository<Challenge>,
    @InjectRepository(ChallengeEntry)
    private readonly entryRepository: Repository<ChallengeEntry>,
    private readonly dataSource: DataSource,
  ) {}

  async listChallenges(viewerId: number | null) {
    const challenges = await this.challengeRepository.find({
      where: { ends_at: MoreThan(new Date()) },
      order: { ends_at: 'ASC' },
      take: 50,
    })
    if (challenges.length === 0) return { challenges: [] }

    const ids = challenges.map((c) => c.id)
    const countRows = await this.entryRepository
      .createQueryBuilder('e')
      .select('e.challenge_id', 'challenge_id')
      .addSelect('COUNT(DISTINCT e.user_id)', 'participants')
      .addSelect('COUNT(*)', 'entries')
      .where('e.challenge_id IN (:...ids)', { ids })
      .groupBy('e.challenge_id')
      .getRawMany<{ challenge_id: string; participants: string; entries: string }>()
    const counts = new Map(countRows.map((r) => [Number(r.challenge_id), r]))

    const joinedIds = viewerId
      ? new Set(
          (
            await this.entryRepository.find({
              where: { challenge_id: In(ids), user_id: viewerId },
              select: { challenge_id: true },
            })
          ).map((e) => e.challenge_id),
        )
      : new Set<number>()

    const leaderboards = new Map<number, any[]>()
    for (const challenge of challenges) {
      leaderboards.set(challenge.id, await this.leaderboard(challenge.id))
    }

    return {
      challenges: challenges.map((c) =>
        this.toDto(c, counts.get(c.id), joinedIds.has(c.id), leaderboards.get(c.id) ?? []),
      ),
    }
  }

  async joinChallenge(userId: number, challengePublicId: string, postId?: string | null) {
    const challenge = await this.challengeRepository.findOne({ where: { public_id: challengePublicId } })
    if (!challenge) throw new NotFoundException('Challenge not found')
    if (challenge.ends_at.getTime() <= Date.now()) {
      throw new BadRequestException('This challenge has ended')
    }
    if (postId !== undefined && postId !== null && !UUID_RE.test(String(postId))) {
      throw new BadRequestException('postId must be a post public id')
    }

    const existing = await this.entryRepository.findOne({
      where: { challenge_id: challenge.id, user_id: userId },
    })
    if (existing) {
      if (postId && existing.post_public_id !== postId) {
        existing.post_public_id = postId
        await this.entryRepository.save(existing)
      }
    } else {
      await this.entryRepository
        .createQueryBuilder()
        .insert()
        .into(ChallengeEntry)
        .values({ challenge_id: challenge.id, user_id: userId, post_public_id: postId ?? null })
        .orIgnore()
        .execute()
    }

    const counts = await this.counts(challenge.id)
    return {
      ok: true,
      joined: true,
      challenge: this.toDto(challenge, counts, true, await this.leaderboard(challenge.id)),
    }
  }

  private async counts(challengeId: number) {
    const row = await this.entryRepository
      .createQueryBuilder('e')
      .select('COUNT(DISTINCT e.user_id)', 'participants')
      .addSelect('COUNT(*)', 'entries')
      .where('e.challenge_id = :challengeId', { challengeId })
      .getRawOne<{ participants: string; entries: string }>()
    return {
      challenge_id: String(challengeId),
      participants: row?.participants ?? '0',
      entries: row?.entries ?? '0',
    } as { challenge_id: string; participants: string; entries: string }
  }

  private async leaderboard(challengeId: number) {
    const rows = await this.dataSource.query(
      `SELECT p.public_id AS post_id, p.likes_count AS likes_count, u.username, u.full_name
         FROM challenge_entries e
         JOIN posts p ON p.public_id = e.post_public_id
         JOIN users u ON u.id = p.user_id
        WHERE e.challenge_id = $1 AND p.deleted_at IS NULL
        ORDER BY p.likes_count DESC
        LIMIT 5`,
      [challengeId],
    ).catch(() => [] as any[])
    return rows.map((r: any, i: number) => ({
      rank: i + 1,
      username: r.username ?? '',
      displayName: r.full_name ?? r.username ?? '',
      scoreLabel: `${Number(r.likes_count ?? 0)} likes`,
      postId: r.post_id ?? undefined,
    }))
  }

  private toDto(
    challenge: Challenge,
    counts: { participants: string; entries: string } | undefined,
    joined: boolean,
    leaderboard: any[],
  ) {
    return {
      id: challenge.public_id,
      hashtag: challenge.hashtag,
      title: challenge.title,
      subtitle: challenge.subtitle,
      sponsorLabel: challenge.sponsor_label,
      prizePoolLabel: challenge.prize_pool_label,
      participantsCount: Number(counts?.participants ?? 0),
      entriesCount: Number(counts?.entries ?? 0),
      endsInLabel: this.countdown(challenge.ends_at),
      provinceFocus: challenge.province_focus,
      genreKey: challenge.genre_key,
      rules: Array.isArray(challenge.rules) ? challenge.rules : [],
      eligibility: challenge.eligibility,
      leaderboard,
      joined,
      isPreviewOnly: false,
    }
  }

  private countdown(endsAt: Date): string {
    const ms = endsAt.getTime() - Date.now()
    if (ms <= 0) return 'Ended'
    const days = Math.floor(ms / 86_400_000)
    if (days >= 1) return `${days}d left`
    const hours = Math.floor(ms / 3_600_000)
    if (hours >= 1) return `${hours}h left`
    return `${Math.max(1, Math.floor(ms / 60_000))}m left`
  }
}
