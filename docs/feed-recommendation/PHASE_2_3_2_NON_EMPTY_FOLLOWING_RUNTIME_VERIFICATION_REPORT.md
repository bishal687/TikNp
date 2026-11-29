# Phase 2.3.2 — Non-Empty Following Feed Runtime Verification

## Preflight & safety

Dev PostgreSQL (`tiknp` DB) confirmed as local development environment. Fixtures created were clearly marked `TESTFIX` and fully removed after verification. No credentials exposed.

## Follow API contract — RESOLVED

`POST /users/:userId/follow` requires **`userId` (public UUID) in the request body** via `FollowUserDto` (`@IsUUID()`). The path param alone is insufficient — empty body → `400 userId must be a UUID`. This is **not a bug**: frontend must send `{userId: <public_id>}`. Documented contract; no code change needed. Service resolves public_id → internal id correctly (`follow()` → `public_id` lookup → ACCEPTED for public accounts).

## Critical defects found & fixed (feed was completely broken)

1. **`user` reserved-word alias** (Phase 2.3.1) — `applyPostVisibility` emits unquoted `user.id` → SQL syntax error → 500 on every call.
2. **`PostHashtag.id` schema drift** — entity declared `@PrimaryGeneratedColumn id` but migration-created table has only `(post_id, hashtag_id, created_at)`. TypeORM always selects PK for hydration → `column PostHashtag.id does not exist` → 500 on any non-empty feed. **Fixed entity to composite PK** (`@PrimaryColumn` on both FKs) matching actual DB — no code referenced `ph.id`.
3. **bigint→string key mismatches** — `post_id` (bigint) returns strings, `post.id` (int) returns numbers; all feed item maps (`mediaByPost`, `hashtagsByPost`, `mentionsByPost`, like/save/share counts) silently failed → empty media/likes. Normalized with `Number()` on both set and get sides.

**Net effect: `GET /feed/following` never worked before — it 500'd on empty input (alias bug) and would have 500'd on any data (PostHashtag drift).**

## Fixture inventory (all removed after test)

- Viewer A: user 1 (`bbc`); Creator: user 5 (`bbcxeetry`, public_id `162c1ef7-…`)
- Follow: user1 → user5 (accepted, via real API)
- Posts: existing 6,7 (user5, published, completed video) + TESTFIX posts 8,9 (user5) + TESTFIX post 10 (user4, unfollowed creator — correctly absent)
- Media: completed video rows for all test posts

## Runtime results (real API + Postgres)

| Check | Result |
|---|---|
| Follow via API | **PASS** — 201 `{"status":"accepted"}` |
| Page 1 (limit=2) | **PASS** — 200, 2 items, `hasMore:true`, opaque cursor |
| Page 2 via cursor | **PASS** — 200, 2 items, `hasMore:false`, **0 cross-page duplicates** (4 unique total) |
| Media URLs | **PASS** — each item has `media[0].type='video'`, `/api/v1/media/…` URL |
| Unfollowed creator (user4/post10) | **PASS** — never appears |
| Unfollow → next page | **PASS** — after `DELETE follow`, page-2 fetch returned **0 items** (revalidation works — snapshot does NOT bypass follow check) |
| Ranking order | **PARTIAL** — freshness-dominated ordering observed (p8 1h-old ranked above p9 3d-old); interest/affinity signals present in code but fixture had no interest scores/impressions to differentiate |
| Redis snapshot | **PARTIAL** — keys `feed:fol:{viewer}:{snap}` written/read (2 keys observed, deleted in cleanup); expiry/restart behavior not explicitly tested |
| Viewer isolation | **NOT TESTED** — only one viewer had follows |
| Cold-start | **PASS (implicit)** — user1 had no interest profile; feed still ranked by freshness/engagement |
| Frontend infinite scroll | **NOT TESTED** — no browser run this phase |
| Automated tests | **NOT WRITTEN** |

## Performance

Not formally measured — single-digit post counts; API responses ~100-300ms locally (includes ranking + 6 batched queries + Redis snapshot write).

## Cleanup confirmation

- `DELETE` posts 8,9,10 + their `post_media` rows — **0 TESTFIX posts remain**
- `DELETE` follow user1→user5 — **0 rows remain** (the earlier `refollow` 400 was a no-op; final state clean)
- Redis `feed:fol:*` keys — **2 deleted**
- Pre-existing data untouched (posts 1-7, all users preserved)

## Remaining limitations

- Ranking differentiation unproven (no interest scores/watched/impressions in fixture)
- Snapshot TTL expiry, Redis-down fallback, viewer-B isolation untested
- Frontend scroll not browser-verified
- No automated regression tests added
- `post_hashtags` entity fix is a schema-contract correction — verify no migration expected the phantom `id` column

## Approval gate

**APPROVED WITH LIMITATIONS** — non-empty ranked feed, eligibility, media, cursor pagination, and follow-change revalidation all verified against real API+DB. Three latent defects (two fatal) were found and fixed. Ranking-signal nuance and frontend behavior remain unverified.
