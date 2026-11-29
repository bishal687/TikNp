import { Injectable } from '@nestjs/common'
import { DataSource } from 'typeorm'

/**
 * Phase 3.3 — deterministic For You ranking.
 * Bounded components (max 100) + penalties; clamp [-100, 100].
 * All weights are initial hypotheses, not empirically optimized.
 */
export interface RankablePost {
  id: number
  user_id: number
  published_at: Date | null
  likes_count: number
  comments_count: number
  views_count: number
  saves_count?: number
}

export interface ScoreBreakdown {
  total: number
  hashtagInterest: number
  creatorInterest: number
  affinity: number
  freshness: number
  engagement: number
  topicWatch: number
  penalties: number
}

const WEIGHTS = {
  hashtagInterest: 25, creatorInterest: 20, affinity: 15,
  freshness: 15, engagement: 15, topicWatch: 10,
} as const

@Injectable()
export class ForYouRankingService {
  constructor(private readonly dataSource: DataSource) {}

  /** Batch-load all signal data for a candidate set, then score. */
  async rank(viewerId: number | null, posts: RankablePost[]): Promise<Map<number, ScoreBreakdown>> {
    const result = new Map<number, ScoreBreakdown>()
    if (!posts.length) return result
    const ids = posts.map(p => Number(p.id))
    const creatorIds = [...new Set(posts.map(p => Number(p.user_id)))]

    const [interestRows, tagRows, affinityRows, viewRows, eventRows, topicWatchRows] = await Promise.all([
      viewerId ? this.dataSource.query(
        `SELECT dimension, dimension_key, score::float AS s FROM user_interest_scores WHERE user_id = $1 AND score > 0`, [viewerId]).catch(() => []) : [],
      this.dataSource.query(
        `SELECT ph.post_id, h.name FROM post_hashtags ph JOIN hashtags h ON h.id = ph.hashtag_id WHERE ph.post_id = ANY($1)`, [ids]).catch(() => []),
      viewerId ? this.dataSource.query(
        `SELECT p.user_id AS creator, count(*)::int AS c FROM likes l JOIN posts p ON p.id = l.post_id WHERE l.user_id = $1 AND p.user_id = ANY($2) GROUP BY p.user_id`, [viewerId, creatorIds]).catch(() => []) : [],
      viewerId ? this.dataSource.query(
        `SELECT post_id, completion_percentage::float AS pct, viewed_at FROM post_views WHERE user_id = $1 AND post_id = ANY($2)`, [viewerId, ids]).catch(() => []) : [],
      viewerId ? this.dataSource.query(
        `SELECT post_id, type, completion_pct::float AS pct, watch_seconds::float AS ws, media_duration::float AS md, created_at FROM post_events WHERE user_id = $1 AND post_id = ANY($2) AND created_at > now() - interval '7 days'`, [viewerId, ids]).catch(() => []) : [],
      viewerId ? this.dataSource.query(
        `SELECT DISTINCT pe.post_id FROM post_events pe WHERE pe.user_id = $1 AND pe.type IN ('complete','progress') AND pe.completion_pct >= 50 AND pe.created_at > now() - interval '14 days'`, [viewerId]).catch(() => []) : [],
    ])

    // interest lookup
    const interest = new Map<string, number>()
    for (const r of interestRows as any[]) interest.set(`${r.dimension}:${String(r.dimension_key).toLowerCase()}`, Number(r.s))
    const tagsByPost = new Map<number, string[]>()
    for (const r of tagRows as any[]) {
      const pid = Number(r.post_id); const k = String(r.name).trim().toLowerCase().replace(/^#/, '')
      if (!k) continue
      if (!tagsByPost.has(pid)) tagsByPost.set(pid, [])
      tagsByPost.get(pid)!.push(k)
    }
    const affinityByCreator = new Map<number, number>((affinityRows as any[]).map((r: any) => [Number(r.creator), Number(r.c)]))
    const viewByPost = new Map<number, { pct: number | null; at: Date }>()
    for (const r of viewRows as any[]) viewByPost.set(Number(r.post_id), { pct: r.pct, at: new Date(r.viewed_at) })
    const eventsByPost = new Map<number, any[]>()
    for (const r of eventRows as any[]) {
      const pid = Number(r.post_id)
      if (!eventsByPost.has(pid)) eventsByPost.set(pid, [])
      eventsByPost.get(pid)!.push(r)
    }
    const topicWatchedIds = new Set<number>((topicWatchRows as any[]).map((r: any) => Number(r.post_id)))

    const now = Date.now()
    for (const p of posts) {
      const pid = Number(p.id); const uid = Number(p.user_id)
      // positive components
      let hSum = 0
      for (const t of tagsByPost.get(pid) ?? []) hSum += Math.max(0, interest.get(`hashtag:${t}`) ?? 0)
      // Negative interest is neutralized for positive components and applied as a bounded penalty (max −10 per dim pair, total −20)
      let negPenalty = 0
      for (const t of tagsByPost.get(pid) ?? []) {
        const s = interest.get(`hashtag:${t}`)
        if (s != null && s < 0) negPenalty -= Math.min(10, -s)
      }
      {
        const s = interest.get(`creator:${uid}`)
        if (s != null && s < 0) negPenalty -= Math.min(10, -s)
      }
      negPenalty = Math.max(-20, negPenalty)

      const hashtagInterest = Math.min(WEIGHTS.hashtagInterest, (Math.min(10, Math.max(0, hSum)) / 10) * WEIGHTS.hashtagInterest)
      const creatorScore = Math.max(0, interest.get(`creator:${uid}`) ?? 0)
      const creatorInterest = Math.min(WEIGHTS.creatorInterest, (Math.min(10, creatorScore) / 10) * WEIGHTS.creatorInterest)
      const affPts = Math.min(WEIGHTS.affinity, (Math.min(10, affinityByCreator.get(uid) ?? 0) / 10) * WEIGHTS.affinity)
      const ageH = p.published_at ? (now - new Date(p.published_at).getTime()) / 3600000 : 9999
      const freshness = Math.exp(-ageH / 72) * WEIGHTS.freshness
      const views = Math.max(50, Number(p.views_count ?? 0))
      const eng = (Number(p.likes_count ?? 0) + 2 * Number(p.comments_count ?? 0)) / views
      const engagement = Math.min(WEIGHTS.engagement, eng * 150)
      // Topic affinity: watch completions on OTHER posts sharing a hashtag with this candidate (14d window, exclude self)
      let topicWatch = 0
      const candTags = tagsByPost.get(pid) ?? []
      if (candTags.length && viewerId) {
        let watchedSiblings = 0
        for (const [otherPid, otherTags] of tagsByPost) {
          if (otherPid === pid) continue
          if (otherTags.some(t => candTags.includes(t)) && topicWatchedIds.has(otherPid)) watchedSiblings++
        }
        topicWatch = Math.min(WEIGHTS.topicWatch, watchedSiblings * 2.5)
      }

      // penalties
      let penalties = 0
      const v = viewByPost.get(pid)
      if (v) {
        const pct = v.pct != null ? Number(v.pct) : null
        if (pct != null && pct >= 90) penalties -= 35
        else if (pct != null && pct >= 50) penalties -= 25
      }
      const evs = eventsByPost.get(pid) ?? []
      const hasRecentImpression = evs.some(e => e.type === 'impression' && (now - new Date(e.created_at).getTime()) < 86400000)
      if (hasRecentImpression) penalties -= 15
      const notInterested = evs.some(e => e.type === 'not_interested')
      if (notInterested) penalties -= 40
      const skips = evs.filter(e => e.type === 'skip')
      const fastSkips = skips.filter(e => {
        const pct = e.pct != null ? Number(e.pct) : (e.md && e.ws != null ? (Number(e.ws) / Number(e.md)) * 100 : null)
        return pct != null && pct < 10
      }).length
      if (fastSkips >= 2) penalties -= 10

      const total = Math.max(-100, Math.min(100, hashtagInterest + creatorInterest + affPts + freshness + engagement + topicWatch + penalties + negPenalty))
      result.set(pid, { total, hashtagInterest, creatorInterest, affinity: affPts, freshness, engagement, topicWatch, penalties })
    }
    return result
  }

  /**
   * Phase 3.4 — diversity + exploration re-ranking.
   * Buckets by source label priority (interest>followed>quality>fresh>explore),
   * viewer-classified quotas, then creator≤2 / topic≤3 consecutive interleave.
   */
  async rerank(
    viewerId: number | null,
    posts: Array<RankablePost & { sources?: string[] }>,
    scores: Map<number, ScoreBreakdown>,
  ): Promise<number[]> {
    if (!posts.length) return []
    const sorted = this.sortCandidates(posts, scores)

    // viewer classification: meaningful events = non-impression post_events in 30d
    let bucketQuotas: Record<string, number>
    if (!viewerId) {
      bucketQuotas = { fresh: 45, quality: 35, explore: 20 } // anonymous-safe
    } else {
      const meaningful = await this.dataSource.query(
        `SELECT count(*)::int AS c FROM post_events WHERE user_id = $1 AND type != 'impression' AND created_at > now() - interval '30 days'`, [viewerId]).catch(() => [{ c: 0 }])
      const isCold = Number((meaningful as any[])[0]?.c ?? 0) < 10
      bucketQuotas = isCold ? { fresh: 50, quality: 30, explore: 20 } : { interest: 70, explore: 15, fresh: 15 }
    }

    // hashtag ids per post (canonical, deterministic order)
    const ids = posts.map(p => Number(p.id))
    const tagRows = await this.dataSource.query(
      `SELECT post_id, hashtag_id FROM post_hashtags WHERE post_id = ANY($1) ORDER BY post_id, hashtag_id`, [ids]).catch(() => [])
    const tagsByPost = new Map<number, number[]>()
    for (const r of tagRows as any[]) {
      const pid = Number(r.post_id)
      if (!tagsByPost.has(pid)) tagsByPost.set(pid, [])
      tagsByPost.get(pid)!.push(Number(r.hashtag_id))
    }

    // bucket assignment: first matching quota bucket in priority order
    const priority = ['interest', 'followed', 'quality', 'fresh', 'explore']
    const buckets = new Map<string, typeof sorted>()
    for (const src of priority) buckets.set(src, [])
    const overflow: typeof sorted = []
    const assigned = new Set<number>()
    for (const p of sorted) {
      const labels = (p as any).sources ?? []
      const bucket = priority.find(s => labels.includes(s) && (bucketQuotas[s] ?? 0) > 0) ?? 'overflow'
      if (bucket === 'overflow' || assigned.has(Number(p.id))) { if (!assigned.has(Number(p.id))) overflow.push(p); continue }
      buckets.get(bucket)!.push(p); assigned.add(Number(p.id))
    }

    // proportional interleave honoring quotas (integer rounding), redistribute shortfalls
    const total = sorted.length
    const take = new Map<string, number>()
    let allocated = 0
    for (const [b, q] of Object.entries(bucketQuotas)) {
      const want = Math.floor((q / 100) * total)
      take.set(b, want); allocated += want
    }
    // distribute remainder deterministically by bucket priority
    let rem = total - allocated
    for (const b of priority) { if (rem <= 0) break; if (bucketQuotas[b]) { take.set(b, (take.get(b) ?? 0) + 1); rem-- } }

    // fill each bucket up to its take (shortfall rolls to overflow in score order)
    const finalOrder: typeof sorted = []
    const used = new Set<number>()
    for (const [b] of take) {
      const pool = [...(buckets.get(b) ?? []), ...overflow].filter(p => !used.has(Number(p.id)))
      for (const p of pool.slice(0, take.get(b) ?? 0)) { finalOrder.push(p); used.add(Number(p.id)) }
    }
    // append any leftovers in score order
    for (const p of sorted) if (!used.has(Number(p.id))) finalOrder.push(p)

    // creator ≤2 consecutive + topic ≤3 consecutive (canonical hashtag_id = first tag)
    const MAX_CREATOR = 2, MAX_TOPIC = 3
    const out: typeof sorted = []
    const deferred: typeof sorted = []
    let consecC = 0, consecT = 0, lastC = -1, lastT = -1
    for (const p of finalOrder) {
      const uid = Number(p.user_id)
      const tid = tagsByPost.get(Number(p.id))?.[0] ?? -1
      if ((uid === lastC && consecC >= MAX_CREATOR) || (tid === lastT && tid !== -1 && consecT >= MAX_TOPIC)) {
        deferred.push(p); continue
      }
      out.push(p)
      consecC = uid === lastC ? consecC + 1 : 1; lastC = uid
      consecT = tid === lastT ? consecT + 1 : 1; lastT = tid
    }
    out.push(...deferred) // relax: never drop eligible content
    return out.map(p => Number(p.id))
  }

  /** Deterministic ordering: score DESC, published_at DESC, id DESC. */
  sortCandidates<T extends { id: number; published_at?: Date | null }>(posts: T[], scores: Map<number, ScoreBreakdown>): T[] {
    return [...posts].sort((a, b) => {
      const sa = scores.get(Number(a.id))?.total ?? 0
      const sb = scores.get(Number(b.id))?.total ?? 0
      if (sb !== sa) return sb - sa
      const da = a.published_at ? new Date(a.published_at).getTime() : 0
      const db = b.published_at ? new Date(b.published_at).getTime() : 0
      if (db !== da) return db - da
      return Number(b.id) - Number(a.id)
    })
  }
}
