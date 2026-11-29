# Phase 3.7 — Preflight Audit

## Current state (verified source)

- `Feed.tsx` For You loader: cursor ref + hasMore ref + loading guard + near-end trigger (`postIndex >= posts.length - 3`), `dedupeById` append, stable `tiknp_feed_sid` in localStorage.
- Backend: `feed:foryou:{u:id|a:sid}:{snap}` snapshot, opaque `{s,p}` cursor, 180s TTL, expired/malformed/missing → fresh ranked snapshot (never unranked).
- Response contract: `data.items`, `data.nextCursor`, `data.hasMore` (flat).
- Test infra: `node --test test/*.test.ts` exists; `src/lib/feed-utils.ts` exports `normalizePost`/`dedupeById`/`appendPage` with existing tests.

## Risks identified

1. **No stale-response guard** — a slow page-1 response could append after tab switch/refresh.
2. **Expired-cursor mixing** — backend returns fresh page-1 on expiry; appending it would duplicate/mix snapshots. Needed detection.
3. **No end-of-feed indicator** — `hasMore` was ref-only, invisible to UI.
4. **Cursor not reset on identity change** — init effect lacked `isAuthenticated` dep (fixed in 3.6).

## Proposed minimal changes

- `forYouGenerationRef` — increment on reset; responses check generation before mutating state.
- All-duplicate detection on append → treat as snapshot restart, replace list.
- `forYouEnded` state → "You're all caught up" pill when `hasMore=false`, not loading, no error, posts exist.
- TESTFIX posts for 3-page runtime verification.

## Verification strategy

API-level multi-page walk + session-isolation probes; frontend typecheck; browser walk NOT TESTED (no harness run).
