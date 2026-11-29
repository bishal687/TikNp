# Phase 1 — Recommendation Architecture Design (REVISED)

Design only — no implementation. PostgreSQL + Redis. No Kafka/ES/ML.

Schema evidence verified against entities/migrations:
- `post_views`: `post_id`, `user_id` (separate single-column indexes only — **no composite (user_id,post_id) index, no event_id column**), `viewed_at timestamptz`, `watch_duration_seconds numeric`, `completion_percentage numeric`. Migration: `1700000000002-add-comments-saves-shares-views-reports.ts`.
- `post_media.processing_status varchar default 'pending'` — eligibility filter available.
- `post_views.viewed_at` **is** a timestamped source → 24h trending is feasible via `COUNT(*) WHERE viewed_at > now()-24h` (needs index on viewed_at — currently absent).

---

## 1. Event idempotency — durable, not Redis-only

- New column `post_events.event_id uuid UNIQUE` (or reuse `post_views` dedupe key). DB unique constraint is the durable guarantee; Redis `SETNX` is a fast-path optimization only.
- Batch insert uses `INSERT ... ON CONFLICT (event_id) DO NOTHING` → duplicates silently dropped, safe under retries.

## 2. Watch-event semantics

- **Playback session** = one continuous mount of a post (`sessionId` uuid per mount, client-generated).
- `post_views` row keyed by `(viewer_key, post_id, session_id)` where `viewer_key = user_id ?? 'anon:'||sessionId`. Anon users get per-session rows, never merged across sessions.
- **Monotonic progress:** server stores `watch_seconds = GREATEST(existing, reported)` and `completion_pct = GREATEST(existing, reported)` — late/out-of-order progress events cannot regress state.
- **Plausibility:** `watch_seconds ≤ media.duration + 5s`; `completion ∈ [0,100]`; `watch_seconds ≤ session_elapsed + slack`. Reject violations (count as abuse signal, not silent accept).
- **Session vs aggregate:** `post_views` row = per-session max; user-level totals computed at read time (`SUM`/`MAX` aggregation) — never trust client-sent aggregates.

## 3. Watched-post handling — penalties, not exclusion

Replace blanket exclusion with time-aware demotion:
- Watched <24h ago: score × 0.3
- Watched 1–7d: × 0.6
- Watched >7d: no penalty (eligible for re-recommendation)
- High completion (≥90%) watched posts: eligible again after 72h at reduced weight — rewatch is a positive signal, not permanent suppression.

## 4. Scoring model — normalized, smoothed, bounded

All subscores normalized to [0,1] before weighting:

```
interestMatch  = min(1, Σ matched_dim_scores / 10)        // user_interest_scores normalized
engagementRate = (likes + 2·comments + 2·saves + 3·shares) / max(views_30d, 20)  // smoothed, capped at 1
freshness      = exp(-ageHours / 72)
quality        = log1p(views_30d) / log1p(100000)          // bounded popularity prior
```

```
score = 0.40·interestMatch + 0.25·engagementRate + 0.15·freshness + 0.10·quality + 0.10·diversityBonus
      − watchedPenalty (above) − skipPenalty(0.2 if creator skipped <7d) − notInterestedPenalty(1.0, 30d)
```

Score range ≈ [−1.3, 1.0]. **Deterministic tie-break:** `ORDER BY score DESC, published_at DESC, id DESC` — stable, reproducible.

## 5. Trending — feasible now

`post_views.viewed_at` provides 24h view velocity: `trendingScore = COUNT(post_views WHERE viewed_at > now()-24h) / ageHours`. Requires new index `post_views(viewed_at)` — flagged as required migration. Until index exists, trending degrades to `views_count` ordering.

## 6. Candidate cache + cursor contract

- **One TTL: 120s** for the ranked candidate snapshot in Redis (`feed:candidates:{userHash}:{cursorSeed}`). No second TTL.
- Cursor is **opaque**: base64 of `{snapshotId, position, expiresAt}` — position indexes into the cached ranked list, not a DB offset.
- **Expiration:** expired/evicted snapshot → client gets `410 feed_snapshot_expired`, refetches page 1. Never silently re-rank mid-scroll (prevents duplicate/skipped posts).
- Snapshot rebuilt at most once per TTL per user; anonymous users get a shared non-personalized snapshot (viewerId=null → no interest lookup).

## 7. Event batch contract

`POST /feed/events` body:
```json
{ "sessionId": "uuid", "events": [
  { "eventId": "uuid", "postId": "uuid", "type": "progress|complete|replay|skip|impression|not_interested",
    "watchSeconds": 12.3, "completionPct": 45.0 }
]}
```
- `postId` **required per event** — batches may span posts (one session can swipe through several).
- Max 50 events/batch; per-type rate limits server-side.

## 8. Not-interested vs block vs report — three distinct paths

| Action | Mechanism | Effect |
|---|---|---|
| Not interested | `feed:hidden:{user}` Redis set (7d TTL) + interest penalty −5.0 on that post's dims | Soft suppression, reversible |
| Block | existing `blocks` table → `applyPostVisibility`/candidate filter | Hard exclusion, safety |
| Report | existing `reports` flow → moderation queue | No feed-ranking effect until moderator action |

## 9. Cold start vs exploration — reconciled

- **Cold start (<10 lifetime events):** 50% freshness+trending, 30% followed-creator, 20% random-eligible. No interest dims yet.
- **Warm user:** 85% interest-ranked, **15% exploration** (random eligible, mild global-engagement weight).
- The 15% exploration is *inside* the warm allocation — cold start's 20% random is its own bootstrap, not additive.

## 10. Interest dimensions — canonical keys

`dimension ∈ {'category','hashtag','creator','language'}`; `dimension_key` canonicalized: lowercase, trimmed, hashtag without `#`, creator = numeric user_id, language = ISO-639-1 code from post metadata (nullable → dim skipped).

- **Update:** inside the event transaction — `INSERT ... ON CONFLICT (user_id,dimension,dimension_key) DO UPDATE SET score = score*decay + weight` — atomic, no lost updates.
- **Decay:** `score *= 0.98^(days_since_update)` applied lazily on read; nightly sweep optional.
- **Contention:** row-level lock via upsert; high-frequency users fine at this scale.

## 11. Anonymous sessions

- `sessionId` = client-generated uuid v4, validated for format only.
- Stored in `post_views.user_id = NULL` + session key column (new nullable `session_id` column needed — currently absent, flagged).
- Expiry: anon rows purged after 30d by existing cleanup or new sweep.
- Abuse controls: per-IP rate limit on `/feed/events` stricter than authed (existing RedisRateLimitGuard); plausibility checks reject garbage durations.

## 12. Safety revalidation

`applyPostVisibility` + `processing_status='ready'` + block filter applied **at candidate generation AND again when serving from cache** — cached snapshots are per-user so visibility drift is bounded by 120s TTL; revalidation on cache hit prevents serving posts blocked/unpublished within the TTL.

---

## Correction checklist

| # | Finding | Status |
|---|---|---|
| Durable event idempotency | PASS — `event_id UNIQUE` + ON CONFLICT designed |
| Watch semantics/plausibility | PASS — monotonic, session-scoped, validated |
| Behavior-based watched penalty | PASS — time-aware ×0.3/×0.6/none |
| Normalized scoring + tie-break | PASS — bounded subscores, deterministic ORDER BY |
| 24h trending source | PASS — `post_views.viewed_at` identified; index needed |
| Single cache TTL + opaque cursor | PASS — 120s snapshot, snapshotId cursor, 410 on expiry |
| Batch contract with postId | PASS — postId per event, multi-post batches allowed |
| Not-interested/block/report split | PASS — three distinct mechanisms defined |
| Cold-start vs exploration | PASS — reconciled, non-additive |
| Canonical dims + transaction | PASS — defined, upsert-atomic |
| Anon session semantics | PARTIAL — needs `session_id` column (doesn't exist yet) |
| Schema evidence | PASS — verified entities/migrations; no inferred columns |
| Cache revalidation | PASS — dual-check designed |

## Remaining assumptions/dependencies

- `post_views` needs `session_id` + `event_id` columns (migration required in implementation phase).
- `post_views(viewed_at)` index needed for trending.
- `post_hashtags`/`hashtags` usable for dimension extraction — assumed populated on publish.
- Post language metadata may not exist → language dimension may be sparsely populated.

## Updated stage dependencies

2.1 events (needs session_id/event_id migration first) → 2.2 interest (needs events flowing) → 2.3 following (independent, can parallel) → 2.4 for-you ranking (needs 2.1+2.2) → 2.5 measurement.

## Approval gate

**REVISED DESIGN READY FOR REVIEW** — awaiting approval before implementation.
