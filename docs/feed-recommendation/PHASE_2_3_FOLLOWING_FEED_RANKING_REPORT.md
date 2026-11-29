# Phase 2.3 — Personalized Following Feed Ranking Report

## Existing audit

`getFollowingFeed` was chronological-only (`published_at DESC` cursor). Eligibility already enforced via `innerJoin Follow (status=accepted)` + `applyPostVisibility` + `deleted_at IS NULL`. Media loaded with `processing_status='completed'` but posts without video weren't excluded.

## Implementation

**Backend** (`posts.service.ts` `getFollowingFeed` rewritten):

- **Candidate pool:** 150 most recent posts from followed creators only — follow join + visibility + deleted filters unchanged (hard eligibility, never bypassed).
- **Media eligibility:** posts filtered to those with ≥1 `completed` video media before ranking.
- **Scoring (0–100 scale, deterministic):**
  - Hashtag interest ≤25 + creator interest ≤20 (from `user_interest_scores`, lazy-decayed)
  - Relationship affinity ≤20 (viewer's likes on creator's posts)
  - Freshness ≤20 (`exp(-ageH/72)`)
  - Engagement ≤15 (smoothed `(likes+2·comments)/max(views,20)`)
  - Watched penalty: −30 if completion ≥50%, else −15 (from `post_views`)
  - Recently-shown penalty: −20 (impression events in last 24h from `post_events`)
  - Tie-break: score DESC → published_at DESC → id DESC
- **Diversity:** max 2 consecutive posts per creator; deferred posts appended when pool is too small (limit relaxed, eligibility never sacrificed).
- **Cold start:** no interest rows → interest/affinity terms = 0 → freshness+engagement dominate naturally.

**Pagination — Redis snapshot cursor:**
- Cursor = opaque base64 `{s: snapId, p: position}`; ranked id list stored `feed:fol:{viewer}:{snapId}` TTL **120s**.
- Snapshot miss/expiry → fresh snapshot rebuilt, client resumes at position 0 (no silent unranked fallback).
- **Revalidation every page:** page ids re-queried through the same follow-join + visibility QB — unfollowed/blocked/ineligible posts drop out automatically; no internal DB ids leak (cursor carries only snapId+position).
- Redis unavailable → snapshot skipped, ranking still computed per request (Postgres authoritative).

**Frontend** (`Feed.tsx`):
- `loadFollowingFeed` now sends `cursor`, stores `nextCursor`/`hasMore` in refs, dedupes via `dedupeById`, `loadingMoreRef` prevents overlapping requests.
- Infinite scroll effect fetches next page when `postIndex >= posts.length - 3`.

## Verification

- Backend `tsc --noEmit`: clean; frontend `tsc -b`: clean
- Runtime API verification: **NOT RUN** (needs live feed data + auth)
- Unit/integration tests: **NOT WRITTEN** this pass

## Known limitations

- Candidate pool capped at 150 — very old followed content unreachable until newer posts age out of pool (bounded by design)
- "Recently shown" uses `post_events` impressions — only tracked since Phase 2.1 deployed
- Affinity signal counts likes only (comments/saves on creator's posts not yet aggregated)
- No follow/unfollow cache invalidation — snapshot TTL 120s bounds staleness; unfollow takes effect on next page's revalidation anyway (hard filter)
- Interest changes reflect within snapshot TTL (≤120s) — acceptable per architecture

## Approval gate

**APPROVED WITH LIMITATIONS** — ranking is explainable, eligibility is hard-enforced per page, pagination is snapshot-stable. Runtime verification outstanding.
