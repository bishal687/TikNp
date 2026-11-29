# Phase 3.7.1 — Explicit Snapshot Restart Detection

## Contract change

`GET /feed/for-you` response `data` now includes **`snapshotRestarted: boolean`**:

| Scenario | Value |
|---|---|
| No cursor (first page) | `false` |
| Valid continuation on live snapshot | `false` |
| Expired / missing snapshot | `true` |
| Malformed cursor | `true` |
| Wrong-session cursor (snapshot lookup fails under viewer key) | `true` |

Derived server-side from the actual cursor-validation path — set when a cursor was supplied but no usable snapshot was found, forcing a fresh ranked snapshot. No internal keys/IDs exposed.

## Files changed

- `backend/src/feed/feed.service.ts` — `snapshotRestarted` flag set in the rebuild path when `cursor` was provided; returned in response
- `apps/user/src/pages/Feed.tsx` — replaced all-duplicate heuristic with `d.snapshotRestarted`; on restart the post list is **replaced** (never appended), cursor/`hasMore` updated from response

## Verification

- Backend `tsc --noEmit`: clean; frontend `tsc --noEmit`: clean
- Runtime:
  - page1 → `snapshotRestarted:false`, 2 items ✅
  - malformed cursor → `true` ✅
  - nonexistent snapshot id → `true` ✅
- Partial-overlap restart now handled correctly: backend signal replaces list regardless of ID overlap — the Phase 3.7 gap is closed.

## Limitations

- Valid-continuation `false` path not exercised (only 2 eligible posts — no page 2)
- No automated tests added (harness limitation)
- Browser verification not performed
