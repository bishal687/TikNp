# TikNP Trending Algorithm

## Overview

The trending algorithm ranks content for the Explore Page using a time-decayed engagement score. The goal is to surface recent, engaging content while preventing any single creator from dominating results.

## Scoring Formula

```
score = (views × w_views + likes × w_likes + comments × w_comments) × decay_factor
```

### Weights (configurable)

| Signal | Weight | Rationale |
|--------|--------|-----------|
| Views | 1.0 | Base consumption metric |
| Likes | 5.0 | Explicit engagement, higher intent |
| Comments | 10.0 | Highest intent, conversation starter |

### Time Decay

```
decay_factor = 2^(-age_hours / half_life_hours)
```

Where `half_life_hours = 24` (configurable). This means:
- Content published 24 hours ago scores at 50% of its engagement value
- Content published 48 hours ago scores at 25%
- Content published 1 hour ago scores at ~97%

## Creator Diversity Cap

To prevent a single creator from dominating trending results, each creator is limited to `maxPostsPerCreator = 3` posts in the trending feed.

## Privacy and Authorization

The trending algorithm respects all authorization and privacy rules:

1. **Account status:** Only active accounts (`account_status = 'active'`) are included
2. **Post status:** Only published posts (`status = 'published'`) are included
3. **Soft deletion:** Posts with `deleted_at IS NULL` only
4. **Privacy visibility:** Public posts visible to all; followers-only posts visible only to followers
5. **Block relationships:** Users blocked by the viewer (and users who blocked the viewer) are excluded
6. **Private accounts:** Content from private accounts is visible only if the viewer follows the creator

## Time Period Filtering

The `period` query parameter filters content by publication time:

| Period | Description |
|--------|-------------|
| `1h` | Content from the last hour |
| `24h` | Content from the last 24 hours |
| `7d` | Content from the last 7 days |
| `30d` | Content from the last 30 days |
| `all` | No time filter |

## Hashtag Trending

Hashtags are ranked by engagement score aggregated across all posts using that hashtag within the time period:

```
hashtag_score = Σ(post.likes × 5 + post.comments × 10 + post.views × 1)
```

## Creator Trending

Creators are ranked by:

```
creator_score = followers × 2 + posts × 5 + likes × 0.5 + comments × 1 + views × 0.1
```

This uses multiple signals (not just follower count) to surface creators with engaged audiences.

## Configuration

All weights and limits are configurable via `TrendingConfig`:

```typescript
export const DEFAULT_TRENDING_CONFIG: TrendingConfig = {
  viewsWeight: 1.0,
  likesWeight: 5.0,
  commentsWeight: 10.0,
  halfLifeHours: 24,
  maxPostsPerCreator: 3,
  minViewsForTrending: 0,
}
```

## Assumptions

1. **View counts are tracked** via the `views_count` column on the `posts` table
2. **No duplicate view events** are counted (deduplication handled at the application level when views are recorded)
3. **Hashtag usage** is tracked via the `post_hashtags` junction table
4. **Categories** are predefined static data (not schema-driven) since no category table exists in the approved schema

## Limitations

- No dedicated views/shares/saves tables exist; engagement is inferred from post-level counters
- Trending is computed in-memory after fetching eligible posts (not purely SQL-based), which may limit performance at very large scale
- Redis caching is not yet implemented for trending results
