# Post Publishing Workflow

## Endpoint

`POST /api/v1/posts/:postId/publish` (authenticated, owner only).

## Pre-publish validation (inside a single DB transaction)

1. **Ownership** — post must belong to the caller.
2. **Draft state** — only `status = 'draft'` posts can be published; anything else → 400.
3. **Media count** — minimum 1, maximum 10 media files.
4. **Upload completion** — for every media, a HEAD object confirms the file exists in storage.
5. **Processing completion** — every media `processing_status` must be `'completed'` (images always process; videos require ffprobe).
6. **Caption** — <= 4,000 characters.
7. **Mentions** — `<= 50` unique `@username` mentions; every mentioned user must exist (non-deleted).
8. **Hashtags** — normalized (`HashtagService.normalizeHashtag`), invalid hashtags rejected, `<= 30` unique hashtags per post.

## Atomic publish

- The post row is updated with `WHERE id = ? AND status = 'draft'` to `status = 'published'`, `published_at = now()`, plus the final caption/visibility.
- `affected === 0` means another request already published it → 400 "already published" (prevents duplicate publication from repeated requests).
- Mentions are inserted into `Mention`; hashtags are created/retrieved via `HashtagService.getOrCreateHashtag`, linked via `PostHashtag`, and `hashtag.usage_count` is incremented (only for new links).

## After publish

- Only successfully published posts appear in public feeds, search, hashtags, and profiles.
- Drafts (status `draft`, `deleted_at IS NULL`) are excluded from public queries.
- The frontend shows a published confirmation and offers "Create another" / "Back to feed".

## Deletion of published posts

`DELETE /api/v1/posts/:postId` soft-deletes (`status = 'deleted'`, `deleted_at = now()`) and removes S3 media objects. Owner only; only published posts qualify.

## Unsolved

- Editing published posts is intentionally NOT implemented (not yet approved).
- Cross-service feed/index updates after publish are out of scope for this page.
