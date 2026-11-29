# Phase 3.4.1 — Diversity & Exploration Verification Report

## Source audit findings

- `rerank()` buckets by **first quota-bearing source label** in priority `interest>followed>quality>fresh>explore`; labels are non-exclusive.
- **`followed` has no quota in any viewer profile** → followed-only posts fall to overflow unless they also carry interest/fresh/quality/explore labels (most do, since sources overlap). Documented behavior, not a defect.
- Quota denominator = **full ranked pool size** (`Math.floor(q% × total)`), remainder distributed by bucket priority. Overflow posts appended in score order — none discarded.
- Meaningful-event classification = non-impression `post_events` in 30d; impressions excluded ✅
- Diversity: creator≤2 / topic≤3 consecutive enforced via deferral-then-append; deferred posts never dropped.

## Live behavioral test (compiled `dist` service, mocked DataSource)

6 posts / 2 creators / 2 topics, warm viewer:
- Input score order: `1,2,3,4,5,6`
- **Output: `1,3,6,2,4,5`** → creators `10,10,20,10,20,20` — **no >2 consecutive same creator** ✅
- Topics `h1,h1,h2,h1,h2,h2` — **no >3 consecutive same topic** ✅
- All 6 candidates retained (0 dropped), deterministic

## Defects / limitations found

1. **Deferred-append clustering** — posts deferred by diversity are appended at the tail without re-checking alternatives; in small pools this can cluster same-creator content at the end. Constraint relaxes rather than drops (per spec) but is blunt.
2. **Quota vs score-order tension** — bucket interleave can promote low-score explore/fresh posts above high-score interest posts within a page; intended by design but worth noting for tuning.
3. **Topic classification** = lowest `hashtag_id` only; multi-tag posts ignore secondary topics.
4. No automated test suite (repo's custom harness); verification via direct service invocation + API smoke test (200, 2 items).

## Runtime evidence

- `GET /feed/for-you?limit=10` → 200 ✅
- Multi-creator/multi-topic TESTFIX fixtures: **NOT RUN** — dev DB has only 1 eligible creator / 2 posts; behavioral test used compiled service with controlled inputs instead.

## Cleanup

No DB fixtures created this phase (service-level test only). Nothing to clean.

## Approval gate

**APPROVED WITH LIMITATIONS** — re-rank verified deterministic, diversity-enforcing, eligibility-preserving on controlled inputs; deferred-append bluntness and missing automated suite documented.
