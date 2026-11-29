# Phase 3.5.1 — Recovery Audit & Verification Report

## 1. Incident recovery

- `feed.service.ts` was truncated to 0 bytes; **no git history exists** (entire `backend/src/feed/` is untracked — repo has no commits for it). No backup copies found in IDE/terminal artifacts.
- Reconstructed file backed up to `/tmp/feed.service.backup.ts` before corrections.
- Reconstruction is a faithful rewrite of all known behavior; `recordFeedEvents` internals were rebuilt to spec — **one real regression was found and fixed** (below), suggesting other subtle divergences may remain. Full parity cannot be proven without the original.

## 2. Verified defects & corrections

| Defect | Evidence | Fix |
|---|---|---|
| **`post_views` upsert always failed** | Unique indexes are *partial*: `UQ_post_views_auth_session (post_id,user_id,session_id) WHERE user_id IS NOT NULL`, `UQ_post_views_anon_session (post_id,session_id) WHERE user_id IS NULL`. Plain `ON CONFLICT (cols)` doesn't match → silent `.catch()` swallow → **views never recorded** | Branch on viewerId; `ON CONFLICT ... WHERE <matching predicate>` for both auth and anon paths |
| **Anonymous snapshot isolation unsafe** | `a:none` fallback shared one namespace across all anonymous viewers | Strict sid validation (`/^[A-Za-z0-9_-]{8,64}$/`); invalid/missing sid → per-request `a:req:{uuid}` key (isolated, cursor can't leak across requests) |
| **60s rendered-item cache bypassed revalidation** | Cached rendered items for ≤60s regardless of visibility/block/deletion changes | **Removed** — snapshot revalidation on every page is now authoritative |

## 3. Runtime evidence

- Duplicate event submission: `accepted:1` then `accepted:0, rejected:1` — **idempotency verified** ✅
- `post_views` anon row persisted: `watch=5.000, completion=20.00` — **upsert fix verified** ✅
- `post_events` ledger: 1 row for the event_id — **no duplicate** ✅
- `GET /feed/for-you` → 200 ✅

## 4. Not verified

- Multi-page snapshot pagination (only 2 eligible posts in dev DB)
- Wrong-viewer/wrong-session cursor isolation at runtime
- Interest-job creation path (events were anon — no scoring, correct)
- Concurrent submissions, transaction rollback edge cases
- Whether other reconstructed methods diverge from original

## 5. Approval gate

**APPROVED WITH LIMITATIONS** — critical `post_views` regression found & fixed with live proof; anon isolation hardened; stale cache removed. Remaining risk: unprovable parity of reconstructed `recordFeedEvents`/`applyEventScores` call path and untested pagination depth.
