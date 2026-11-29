import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { EntityManager, Repository } from 'typeorm'
import { createHash } from 'crypto'
import { UserInterestScore, InterestDimension } from './entities/user-interest-score.entity'
import { InterestJob } from './entities/interest-job.entity'
import { PostEvent } from '../posts/entities/post-event.entity'

/** Signal weights — architecture-approved initial values */
export const INTEREST_WEIGHTS = {
  completeHigh: 3.0,
  completeMidBase: 1.5,
  like: 2.0,
  share: 2.5,
  save: 2.0,
  comment: 1.5,
  followCreator: 4.0,
  replay: 1.0,
  skip: -1.5,
  notInterested: -5.0,
} as const

const DECAY_PER_DAY = 0.98
const SCORE_BOUND = 1000 // clamp |score| <= 1000
const SWEEP_INTERVAL_MS = 60_000

@Injectable()
export class InterestService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InterestService.name)
  private sweepTimer?: NodeJS.Timeout
  private sweeping = false

  constructor(
    @InjectRepository(UserInterestScore)
    private readonly scores: Repository<UserInterestScore>,
    @InjectRepository(InterestJob)
    private readonly jobs: Repository<InterestJob>,
  ) {}

  onModuleInit() {
    // Recover pending jobs on boot, then sweep periodically.
    void this.processPending().catch(() => {})
    this.sweepTimer = setInterval(() => {
      void this.processPending().catch((e) => this.logger.warn(`interest sweep failed: ${e?.message ?? e}`))
    }, SWEEP_INTERVAL_MS)
    this.sweepTimer.unref?.()
  }

  onModuleDestroy() {
    if (this.sweepTimer) clearInterval(this.sweepTimer)
  }

  /* ------------------------------------------------------------------ */
  /* Event-driven scores (feed playback events)                          */
  /* ------------------------------------------------------------------ */

  /**
   * Apply scores for freshly-inserted post_events inside the caller's
   * transaction — already idempotent via insertedEventIds contract.
   */
  async applyEventScores(manager: EntityManager, events: PostEvent[], dimsByPost: Map<number, Array<{ dimension: InterestDimension; key: string }>>) {
    for (const ev of events) {
      if (!ev.user_id) continue
      const weight = this.weightFor(ev)
      if (weight === 0) continue
      for (const d of dimsByPost.get(ev.post_id) ?? []) {
        await this.bump(manager, ev.user_id, d.dimension, d.key, weight)
      }
    }
  }

  private weightFor(ev: PostEvent): number {
    switch (ev.type) {
      case 'complete': {
        const pct = ev.completion_pct != null ? Number(ev.completion_pct) : 100
        if (pct >= 90) return INTEREST_WEIGHTS.completeHigh
        if (pct >= 50) {
          const dur = ev.media_duration != null ? Number(ev.media_duration) : null
          const watch = ev.watch_seconds != null ? Number(ev.watch_seconds) : null
          const ratio = dur && watch != null ? Math.min(1, watch / dur) : 0.5
          return INTEREST_WEIGHTS.completeMidBase * ratio
        }
        return 0
      }
      case 'replay': return INTEREST_WEIGHTS.replay
      case 'skip': {
        const pct = ev.completion_pct != null ? Number(ev.completion_pct) : null
        const watch = ev.watch_seconds != null ? Number(ev.watch_seconds) : null
        const dur = ev.media_duration != null ? Number(ev.media_duration) : null
        const ratio = pct != null ? pct / 100 : (dur && watch != null ? watch / dur : 1)
        return ratio < 0.10 ? INTEREST_WEIGHTS.skip : 0
      }
      case 'not_interested': return INTEREST_WEIGHTS.notInterested
      default: return 0
    }
  }

  /* ------------------------------------------------------------------ */
  /* Durable interaction outbox                                          */
  /* ------------------------------------------------------------------ */

  private static jobKey(parts: Array<string | number | null | undefined>): string {
    const hex = createHash('sha256').update(parts.map(String).join(':')).digest('hex')
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
  }

  /**
   * Enqueue a confirmed interaction for scoring. Durable: the job row is the
   * source of truth; processing is idempotent via job_key uniqueness.
   * Call after the interaction itself has succeeded.
   */
  async recordInteraction(userId: number, postId: number, signal: 'like' | 'share' | 'save' | 'comment') {
    const weight = INTEREST_WEIGHTS[signal]
    const key = InterestService.jobKey(['interaction', signal, userId, postId])
    await this.jobs.createQueryBuilder().insert().into(InterestJob).values({
      job_key: key, user_id: userId, signal, post_id: postId, weight: String(weight),
    } as any).orIgnore().execute()
    await this.processJobByKey(key).catch((e) => this.logger.warn(`interest job ${key} deferred: ${e?.message ?? e}`))
  }

  async recordFollowInterest(followerId: number, creatorId: number) {
    const key = InterestService.jobKey(['follow', followerId, creatorId])
    await this.jobs.createQueryBuilder().insert().into(InterestJob).values({
      job_key: key, user_id: followerId, signal: 'followCreator', creator_id: creatorId, weight: String(INTEREST_WEIGHTS.followCreator),
    } as any).orIgnore().execute()
    await this.processJobByKey(key).catch((e) => this.logger.warn(`interest follow job deferred: ${e?.message ?? e}`))
  }

  /** Process a single job: resolve dims, bump scores, mark processed — atomic. */
  private async processJobByKey(key: string) {
    await this.jobs.manager.transaction(async (m) => {
      const job = await m.findOne(InterestJob, { where: { job_key: key } as any, lock: { mode: 'pessimistic_write' } })
      if (!job || job.status === 'processed') return
      try {
        if (job.post_id) {
          const dims = await this.getDimensionsForPosts(m, [job.post_id])
          for (const d of dims.get(job.post_id) ?? []) {
            await this.bump(m, job.user_id, d.dimension, d.key, Number(job.weight ?? 0))
          }
        } else if (job.creator_id) {
          await this.bump(m, job.user_id, 'creator', String(job.creator_id), Number(job.weight ?? INTEREST_WEIGHTS.followCreator))
        }
        await m.update(InterestJob, { id: job.id }, { status: 'processed', processed_at: new Date(), attempts: job.attempts + 1 } as any)
      } catch (err: any) {
        await m.update(InterestJob, { id: job.id }, { status: 'failed', attempts: job.attempts + 1, last_error: String(err?.message ?? err).slice(0, 500) } as any)
        throw err
      }
    })
  }

  /** Sweep pending/failed jobs — restart-safe recovery. */
  async processPending(limit = 100): Promise<{ processed: number; failed: number }> {
    if (this.sweeping) return { processed: 0, failed: 0 }
    this.sweeping = true
    let processed = 0, failed = 0
    try {
      // Retry failed jobs too (attempts < 10) — transient DB errors recover
      const pending = await this.jobs.find({
        where: [{ status: 'pending' }, { status: 'failed' }] as any,
        order: { created_at: 'ASC' },
        take: limit,
      })
      for (const j of pending) {
        if (j.status === 'failed' && j.attempts >= 10) continue
        try {
          await this.processJobByKey(j.job_key)
          processed++
        } catch {
          failed++
        }
      }
      return { processed, failed }
    } finally {
      this.sweeping = false
    }
  }

  /* ------------------------------------------------------------------ */
  /* Scores                                                              */
  /* ------------------------------------------------------------------ */

  /** Atomic upsert with lazy decay + clamp to ±SCORE_BOUND, rounded to 4dp. */
  private async bump(manager: EntityManager, userId: number, dimension: InterestDimension, key: string, weight: number) {
    await manager.query(
      `INSERT INTO user_interest_scores (user_id, dimension, dimension_key, score, created_at, updated_at)
       VALUES ($1,$2,$3,$4,now(),now())
       ON CONFLICT (user_id, dimension, dimension_key) DO UPDATE SET
         score = ROUND(LEAST($6::numeric, GREATEST(-$6::numeric,
           ("user_interest_scores".score * power($5, EXTRACT(EPOCH FROM (now() - "user_interest_scores".updated_at)) / 86400.0)) + $4)), 4),
         updated_at = now()`,
      [userId, dimension, key, weight, DECAY_PER_DAY, SCORE_BOUND],
    )
  }

  async getUserInterests(userId: number): Promise<Array<{ dimension: string; key: string; score: number }>> {
    const rows = await this.scores.query(
      `SELECT dimension, dimension_key AS key,
              (score * power($2, EXTRACT(EPOCH FROM (now() - updated_at)) / 86400.0))::float AS score
       FROM user_interest_scores WHERE user_id = $1 ORDER BY score DESC`,
      [userId, DECAY_PER_DAY],
    )
    return rows as any
  }

  async getDimensionsForPosts(manager: EntityManager, postIds: number[]) {
    const map = new Map<number, Array<{ dimension: InterestDimension; key: string }>>()
    if (!postIds.length) return map
    const hashtagRows = await manager.query(
      `SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`,
      [postIds],
    )
    const postRows = await manager.query(`SELECT id, user_id FROM posts WHERE id = ANY($1)`, [postIds])
    const creatorByPost = new Map<number, number>((postRows as any[]).map(p => [p.id, p.user_id]))
    for (const r of hashtagRows as any[]) {
      const key = String(r.name || '').trim().toLowerCase().replace(/^#/, '')
      if (!key) continue
      if (!map.has(r.post_id)) map.set(r.post_id, [])
      map.get(r.post_id)!.push({ dimension: 'hashtag', key })
    }
    for (const [pid, uid] of creatorByPost) {
      if (!uid) continue
      if (!map.has(pid)) map.set(pid, [])
      map.get(pid)!.push({ dimension: 'creator', key: String(uid) })
    }
    return map
  }
}
