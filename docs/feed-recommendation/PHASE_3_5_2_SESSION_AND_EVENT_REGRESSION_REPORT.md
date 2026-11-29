# Phase 3.5.2 — Anonymous Session Continuity & Event Regression Report

## 1. Anonymous session contract

- **Authenticated**: `u:{userId}` — unchanged.
- **Anonymous valid sid**: `a:{sid}` where sid matches `/^[A-Za-z0-9_-]{8,64}$/` — stable across requests, cursor-bound.
- **Anonymous missing/invalid sid**: `a:req:{uuid}` — per-request isolated namespace; cursor cannot leak across requests (snapshot lookup under a different viewerKey fails → fresh page). Safe but non-continuous.
- **Frontend**: `Feed.tsx` now persists `tiknp_feed_sid` in localStorage (UUID, no dashes, non-identifying) and sends `?sid=` on every `/feed/for-you` call. No sensitive data stored.

## 2. Event→interest audit

Traced `POST /feed/events → post_events (ON CONFLICT event_id) → only newly-inserted events → interestService.applyEventScores(manager, …)` inside the same transaction.

- **Direct score bumps, not outbox jobs** — this matches the Phase 2.1 design for *feed events* (complete/skip/impression weights). The `interest_jobs` outbox is used by `recordInteraction`/`recordFollowInterest` for like/save/share/comment/follow signals — a separate, already-verified path. Event scoring is atomic with the event insert, so duplicates can't double-score (only `insertedEvents` are scored).
- Anonymous events: `applyEventScores` skips `!ev.user_id` — no authenticated profile writes. ✅
- `getDimensionsForPosts` provides canonical hashtag/creator dims; weights via `weightFor`.

**Parity caveat**: original `recordFeedEvents` internals unrecoverable; reconstruction follows the documented Phase 2.1 contract. Behavioral spot-checks pass; full parity unprovable.

## 3. Runtime evidence

- Anon sid1/sid2 → both 200, independent responses ✅
- Invalid sid (`!!!`) → 200 via isolated per-request key (no shared namespace, no error leak) ✅
- Prior phase: duplicate event → `accepted:1`→`accepted:0`; anon `post_views` row persisted ✅
- Frontend `tsc --noEmit`: clean; backend `tsc --noEmit`: clean ✅

## 4. Not tested

- Three-page snapshot walk (2 eligible posts in dev DB)
- Wrong-session cursor rejection at runtime
- Authenticated interest-job creation from feed events (needs auth'd event with eligible post)
- Concurrent duplicate submissions

## 5. Limitations

- For You frontend still loads only first page (`loadForYouFeed` ignores cursor) — sid continuity is in place for when pagination is wired
- `a:req:{uuid}` fallback means anon users without persisted sid get fresh ranking per request (by design)
- localStorage sid is per-browser, not per-device-account — acceptable for anonymous tier

## Approval gate

**APPROVED WITH LIMITATIONS** — anon session contract implemented end-to-end (backend validation + frontend persistence), event idempotency and view-upsert regressions verified live. Multi-page and auth-event-job runtime paths remain unexercised.
