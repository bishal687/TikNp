# Phase 3.1 — For You Implementation Roadmap

Each stage independently verifiable; stop at any FAILED gate.

## Stage 3.2.1 — Eligibility & hydration fixes (no ranking yet)
- Add `processing_status='completed' AND media_type='video'` filter to For You candidate query.
- Fix `post_id` bigint/string normalization in media/like/save maps (same bug class as Following).
- Replace 60s rendered-item cache with ID-snapshot cache (avoid stale signed URLs).
- **Gate:** For You returns only playable published videos; runtime smoke test.

## Stage 3.2.2 — Candidate generation + scoring (warm path)
- Implement union candidate pools (interest/fresh/quality/followed/explore) capped ~300.
- Deterministic scorer per architecture doc (hypothesis weights, bounded).
- Diversity re-rank (creator≤2, topic≤3 consecutive).
- **Gate:** unit-test scorer; runtime verify ordering changes with controlled interest scores (repeat Phase 2.3.3 method).

## Stage 3.2.3 — Snapshot pagination
- `feed:foryou:{viewerKey}:{snap}` Redis snapshot, opaque `{s,p}` cursor, 180s TTL.
- Per-page eligibility revalidation; anon session key support.
- Malformed/expired cursor → fresh snapshot; Redis-down → per-request ranking.
- **Gate:** multi-page no-dup test; viewer-isolation test; unfollow/visibility revalidation test.

## Stage 3.2.4 — Cold start & exploration quotas
- Event-count-based cold-start detection (<10 meaningful events).
- 50/30/20 cold mix; 15% exploration for warm users.
- Anonymous session handling (no persistent profile).
- **Gate:** cold-start user gets non-empty diverse feed; anon gets unpersonalized feed.

## Stage 3.2.5 — Frontend integration
- Wire For You tab to cursor pagination + infinite scroll (reuse Following pattern).
- Ensure `useFeedTracking` events flow (already emitted); verify no duplicate impressions on append.
- Tab-switch isolation (no cursor/post leakage For You↔Following).
- **Gate:** browser test scroll/dedup/tab-switch/retry.

## Stage 3.2.6 — Hardening & measurement hooks
- `post_views.viewed_at` index migration (if trending needed later).
- Optional `post_events.source` for exploration measurement.
- Performance pass: query count, pool sizes, Redis hit rate.
- **Gate:** report with measurements; approval before any weight tuning.

## Explicitly deferred
- Trending candidate source (needs viewed_at index + velocity window).
- Collaborative filtering / ML.
- Category/language dims (no post metadata).
- Following-feed changes (frozen).
