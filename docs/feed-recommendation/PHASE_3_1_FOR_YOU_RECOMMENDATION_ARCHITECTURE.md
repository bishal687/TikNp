# Phase 3.1 — For You Recommendation Architecture

## Pipeline (5 stages, mirrors proven Following pattern)

```
Candidates → Eligibility gate → Score → Diversity/re-rank → Snapshot+paginate
```

### 1. Candidate generation (bounded pools, unioned)

| Source | Query | Limit | Notes |
|---|---|---|---|
| Interest-matched | posts JOIN post_hashtags→hashtags ∩ user hashtag scores + creator-score posts | 150 | primary for warm users |
| Fresh eligible | latest published posts w/ completed video | 100 | freshness floor |
| Engagement-quality | top posts by smoothed engagement in last 7d | 100 | quality floor |
| Followed creators | reuse follow join (subset, not restriction) | 50 | relationship boost, not requirement |
| Exploration | random-ish recent posts from unwatched creators | 50 | anti-filter-bubble |

Union → dedupe by post id → cap ~300 → eligibility gate.

**Eligibility gate (hard, per spec):** `applyPostVisibility` + `status='published'` + `deleted_at IS NULL` + creator `account_status='active'` + ≥1 `post_media` `processing_status='completed' AND media_type='video'` + not blocked (inside visibility) + report/mute exclusions. Revalidated on every page fetch.

### 2. Scoring (deterministic, 0–100, all subscores bounded)

Hypothesis weights (tunable, NOT proven):

- Interest match: hashtag score sum→≤25, creator score→≤20 (from `user_interest_scores`, lazy-decayed)
- Relationship affinity: viewer's prior likes/comments on creator→≤15
- Freshness: `exp(-ageH/72)`→≤15
- Engagement quality: smoothed `(likes+2·comments+saves)/max(views,50)`→≤15
- Watch-behavior: avg completion on similar hashtags→≤10 (cold-start: 0)
- Penalties: watched≥50% →−25, watched≥90% →−35; impression<24h →−15; skip<10% on similar topic →−10; not_interested →−40 (hard-suppress that post only)

Tie-break: `score DESC, published_at DESC, id DESC`.

### 3. Diversity & re-rank

- Max 2 consecutive same creator (relax if pool small — same as Following).
- Max 3 consecutive same hashtag-topic.
- Exploration quota: ≥15% of each page from unseen creators/topics for warm users; cold-start uses 50/30/20 mix (fresh/quality/explore).

### 4. Pagination — snapshot cursor (proven pattern)

- Ranked id list → Redis `feed:foryou:{viewerKey}:{snapId}` TTL **180s** (longer than Following's 120s — For You ranking is costlier to rebuild).
- Cursor = opaque base64 `{s: snapId, p: position}`; malformed/expired → fresh snapshot (never unranked fallback).
- **Viewer key** = `u:{userId}` for auth, `a:{sessionId}` for anonymous (session from tracking hook; no persistent profile for anons).
- Per-page: re-query page ids through full eligibility QB (follow-agnostic visibility + blocks + media) — snapshot never bypasses auth.
- Redis down → compute ranking per request, skip snapshot (Postgres authoritative); document degraded latency.

### 5. Cold start & exploration

- **Anonymous:** freshness+engagement only, no profile, session-scoped dedup.
- **New user (<10 meaningful events):** 50% fresh / 30% quality / 20% explore; no interest reads.
- **Warm:** interest-driven 70% + explore 15% + fresh 15%.
- **New posts/creators:** freshness term + exploration quota surfaces them; no special-casing needed.
- Exploration measured via `post_events` impression→completion funnel per candidate-source tag (add `source` column later if needed — Phase 3.2 decision).

## Explicit non-goals

No ML, no collaborative filtering, no Kafka/ES, no Following-feed changes, no LIVE.

## Approval gate

**Ready to implement:** stages 1–4 above using only existing tables + InterestService. **Needs first:** `post_views.viewed_at` index (trending), optional `post_events.source` for exploration measurement, media-completed filter fix in current For You hydration.
