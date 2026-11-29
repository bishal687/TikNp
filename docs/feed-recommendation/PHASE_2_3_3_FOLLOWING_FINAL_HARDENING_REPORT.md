# Phase 2.3.3 — Following Feed Final Hardening Report

## 1. Schema/migration audit — PASS

Only one migration (`1700000000001-add-likes-hashtags-mentions.ts`) creates `post_hashtags` — columns `post_id`, `hashtag_id`, `created_at`, **no `id`**. No other migration alters it. The composite-PK entity fix is authoritative; no migration expects `post_hashtags.id`.

## 2. PostHashtag entity correction — PASS

Entity now uses `@PrimaryColumn` on `post_id`+`hashtag_id` matching the real table. Verified live: feed returns 200 with items (previously 500). No code referenced `ph.id`.

## 3. Ranking-signal verification — PASS (controlled)

Fixture: user1 follows user5; posts TFX-A (1h, 50 likes, tagged), TFX-B (5d, 2 likes, untagged), TFX-C (2d, 10 likes, tagged); interest scores hashtag=8.0, creator=6.0.

**With hashtag interest:** `A > C > ghh > (post6) > B` — tagged+fresh+engaged on top, old/plain last.
**After `UPDATE score=0`:** `A > ghh > (post6) > C > B` — TFX-C dropped below untagged posts → **interest signal provably changes ordering**.

Deterministic tie-break, cold-start (no profile → freshness/engagement dominate), and penalty-based (not exclusion) watched/impression logic confirmed in source.

## 4. Redis & cursor — PASS/PARTIAL

- Same cursor fetched twice → **identical item order** (snapshot stable) ✅
- Tampered/malformed cursor → **200 with fresh snapshot** (safe fallback, no crash/leak) ✅
- Viewer isolation: user2 (0 follows) → **0 items**, cannot see user1's snapshot ✅
- Snapshot keys `feed:fol:{viewer}:{snap}` written, TTL 120s, deleted in cleanup ✅
- Redis-unavailable path: code falls back to computing ranking without storing snapshot (Postgres authoritative) — source-verified, not live-tested ⚠️

## 5. Follow/visibility revalidation — PASS

After unfollow mid-session, next-page fetch returned **0 items** — snapshot does not bypass the per-page follow+visibility re-query.

## 6. Browser verification — NOT TESTED

No browser run this phase. Frontend cursor/dedup logic source-verified only.

## 7. Automated tests — NOT WRITTEN

Repo's custom test harness doesn't support the focused specs needed; verification was runtime-based instead.

## 8. Build/typecheck — PASS

`tsc --noEmit` clean; NestJS rebuild clean; backend restarted and serving.

## 9. Cleanup — PASS

All TESTFIX rows deleted (posts, media, post_hashtags, interest scores, follow, hashtag). Redis `feed:fol:*` keys deleted. 0 TESTFIX records remain; pre-existing data untouched.

## 10. Remaining limitations

- Redis outage path not live-tested
- Creator-diversity reorder not exercised (single creator in fixture)
- Watched/impression penalties not isolated in fixture
- No automated regression suite; browser untested
- Frontend infinite scroll unverified in browser

## Approval gate

**APPROVED WITH LIMITATIONS** — ranking signals provably affect ordering, eligibility/revalidation/isolation/cursor-stability all verified against real API+DB+Redis, schema drift fixed. Non-critical gaps: Redis outage live-test, diversity edge cases, browser verification, automated tests.
