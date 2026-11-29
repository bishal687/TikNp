# TikNP Hashtag Ranking Algorithm

## Overview

The hashtag ranking algorithm ranks hashtags and posts for the Hashtag Detail Page using time-decayed engagement scores. The goal is to surface recent, engaging content while preventing any single creator from dominating results.

## Trending Score Calculation

### Post Trending Score

```
score = (views × w_views + likes × w_likes + comments × w_comments) × decay_factor
```

Where:
- `w_views = 1.0` (base consumption metric)
- `w_likes = 5.0` (explicit engagement, higher intent)
- `w_comments = 10.0` (highest intent, conversation starter)
- `decay_factor = 2^(-age_hours / half_life_hours)`
- `half_life_hours = 24` (content published 24h ago scores at 50%)

### Hashtag Trending Score

```
hashtag_score = usage_count × decay_factor
```

Where `decay_factor` is based on the hashtag's creation time.

## Creator Diversity Cap

To prevent a single creator from dominating trending results, each creator is limited to `maxPostsPerCreator = 3` posts in the popular posts feed.

## Hashtag Normalization

1. Strip leading `#` symbols
2. Convert to lowercase
3. Allow only letters, numbers, underscores (`[a-zA-Z0-9_]`)
4. Minimum length: 2 characters
5. Maximum length: 100 characters

## Related Hashtags

Related hashtags are determined by co-occurrence: hashtags that appear in the same posts as the target hashtag. Results are sorted by:
1. Co-occurrence count (descending)
2. Usage count (descending)

## Time Period Filtering

The `period` query parameter filters content by publication time:

| Period | Description |
|--------|-------------|
| `1h` | Content from the last hour |
| `24h` | Content from the last 24 hours |
| `7d` | Content from the last 7 days |
| `30d` | Content from the last 30 days |
| `all` | No time filter |

## Privacy and Authorization

The ranking algorithm respects all authorization and privacy rules:

1. **Account status:** Only active accounts (`account_status = 'active'`) are included
2. **Post status:** Only published posts (`status = 'published'`) are included
3. **Soft deletion:** Posts with `deleted_at IS NULL` only
4. **Privacy visibility:** Public posts visible to all; followers-only posts visible only to followers
5. **Block relationships:** Users blocked by the viewer (and users who blocked the viewer) are excluded
6. **Private accounts:** Content from private accounts is visible only if the viewer follows the creator

## Configuration

All weights and limits are configurable via `HashtagConfig`:

```typescript
export const DEFAULT_HASHTAG_CONFIG: HashtagConfig = {
  viewsWeight: 1.0,
  likesWeight: 5.0,
  commentsWeight: 10.0,
  halfLifeHours: 24,
  maxPostsPerCreator: 3,
  minViewsForTrending: 0,
  maxRelatedHashtags: 10,
  coOccurrenceWindowHours: 168, // 7 days
}
```

## Assumptions

1. **View counts are tracked** via the `views_count` column on the `posts` table
2. **Hashtag usage is tracked** via the `post_hashtags` junction table and `usage_count` on the `hashtags` table
3. **No duplicate view events** are counted (deduplication handled at the application level)
4. **Categories are predefined static data** in the frontend (not schema-driven)

## Limitations

- No dedicated views/shares/saves tables exist; engagement is inferred from post-level counters
- Trending is computed in-memory after fetching eligible posts, which may limit performance at very large scale
- Redis caching is configured but not yet implemented for hashtag results
