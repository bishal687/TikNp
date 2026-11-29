# Phase 2.3.1 — Following Feed Verification Report

## Critical bug found & fixed

**`GET /feed/following` was returning 500** — root cause: `applyPostVisibility` emits *unquoted* `user.id` inside subqueries, and `user` is a Postgres reserved word → `syntax error at or near "."`. The `User` table alias `'user'` was invalid; changed to `'u'` in `buildBaseQuery` (join, all `addSelect`s, `applyPostVisibility` arg, follow join condition).

This means the Following feed was **broken before Phase 2.3** — the 500 was not introduced by ranking code (verified by reproducing the exact generated SQL against Postgres).

Also fixed: bigint→string key mismatches — `post_id` (bigint) returns strings from pg while `post.id` (int) returns numbers; normalized `hasVideo`/`tagsByPost` keys with `Number()`.

## Files changed

- `src/posts/services/posts.service.ts` — alias `user`→`u`; `Number()` normalization in scoring maps
- `src/common/filters/all-exceptions.filter.ts` — 500s now log error message + stack (kept; aids future debugging)

## Runtime evidence

- Reproduced the SQL syntax error directly via TypeORM QB + `applyPostVisibility` against live Postgres ✅
- After fix + backend restart: `GET /feed/following?limit=5` → **200**, `{items:[], pagination:{hasMore:false}}` for user with 0 follows ✅ (correct empty state)
- Direct service invocation (`dist` PostsService + real DataSource): `getFollowingFeed(5)` → `OK items 0` ✅
- Dev DB has **0 accepted follows** and only 2 published posts → ranked non-empty feed could not be exercised end-to-end. Follow-creation API call failed on `userId must be a UUID` DTO validation (route expects UUID; public_id supplied — unresolved param mismatch, unrelated to feed).

## Verified

- Eligibility joins + visibility SQL now execute without error
- Empty-feed path returns well-formed response
- TypeScript clean; NestJS rebuild clean; backend restarted and serving

## Not verified (honest gaps)

- Non-empty ranked ordering, cursor pagination across pages, Redis snapshot hit/miss, diversity reordering — **no follow relationships exist in dev DB** to produce candidates
- Frontend infinite scroll not exercised in browser
- Unit/integration tests not written

## Approval gate

**APPROVED WITH LIMITATIONS** — the feed was silently broken (500); now fixed and returning valid responses. Ranking logic is implemented and type-verified but lacks live data to prove ordering. Recommend seeding test follow relationships before sign-off on ranking quality.
