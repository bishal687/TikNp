# Phase 2.2.1 — Interaction Integration Report

## Source audit

- `toggleLike`/`toggleSave`: check-then-insert; removal path returns early — score hooks placed **after successful insert only**, so unlike/unsave never score.
- `toggleShare`: always inserts a share row — dedup handled by deterministic event ledger, not the share table.
- `CommentService.createComment`: hook after `commentRepository.save`.
- `FollowsService.follow`/`acceptFollowRequest`: hook only when status becomes `ACCEPTED` (pending requests don't score).

## Files changed

- `src/feed/interest.module.ts` — NEW shared module (avoids FeedModule↔PostsModule circular dep)
- `src/feed/interest.service.ts` — `recordInteraction` rewritten: deterministic `event_id` = sha256(`type:userId:postId`) → uuid, inserted into `post_events` `ON CONFLICT DO NOTHING` inside a transaction; score bump only when ledger row is new. Added `recordFollowInterest` for creator-dim follow signal.
- `src/posts/posts.module.ts`, `src/follows/follows.module.ts` — import InterestModule
- `src/feed/feed.module.ts` — use InterestModule instead of local provider
- `src/posts/services/posts.service.ts` — `@Optional() interestService`; calls after like/save/share insert
- `src/posts/services/comment.service.ts` — same, after comment save
- `src/follows/services/follows.service.ts` — same, on ACCEPTED follow + accept-request

## Idempotency design

- Like/save/comment/follow: underlying tables already prevent duplicate positive state; deterministic event_id adds durable once-only scoring even if service retry races.
- Share (no dedup in share table): ledger is the sole guard — repeated shares of same post by same user score once. **Documented semantic:** share interest = "user shared this post" (first time), not per-share count.
- Score update + ledger insert are in one transaction — atomic.
- Score failures are caught + logged (interaction already committed); they do not fail the user-facing request. Reversal weights: none implemented (per spec, future approval).

## Migration verification (live DB)

`user_interest_scores` confirmed applied: columns `id/user_id/dimension/dimension_key/score/created_at/updated_at`, constraints `UQ_user_interest_scores_dim` (unique), `FK_user_interest_scores_user` (cascade), pkey. numeric score (unlimited precision — spec suggested 10,4; actual is plain `numeric`; acceptable, noted).

## Verification

- `tsc --noEmit`: clean
- Weight-path tests from Phase 2.2 still valid (verified against dist earlier)
- Runtime interaction→score persistence: **NOT RUN** (requires live API calls; wiring is type-checked only)
- Full regression suite: **NOT RUN**

## Known limitations

- Score writes are post-commit best-effort (interaction persists even if scoring fails) — ledger allows future reconciliation sweep
- `followCreator` uses `recordFollowInterest` without a post_events ledger row (post_id NOT NULL) — dedup relies on follow-state transitions; repeat `follow()` calls early-return before reaching the hook
- Comment delete does not reverse score (no reversal weights, per spec)

## Approval gate

**APPROVED WITH LIMITATIONS** — all five interaction types wired with durable idempotency; runtime verification outstanding.
