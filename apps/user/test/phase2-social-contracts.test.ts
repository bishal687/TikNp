import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { parseFollowState } from '../src/lib/follow-state.ts'
import { resolveApiRelativeUrl } from '../src/lib/api-url.ts'
import {
  mergeUniqueVideos,
  normalizeDiscoveryCreator,
  normalizeDiscoveryPostPage,
  normalizeDiscoverVideo,
  normalizeHashtagDetail,
} from '../src/components/discover/discovery-data.ts'

describe('Phase 2 social contracts', () => {
  it('normalizes accepted, pending, and absent follow states', () => {
    assert.equal(parseFollowState({ status: 'accepted' }), 'following')
    assert.equal(parseFollowState({ isFollowing: true }), 'following')
    assert.equal(parseFollowState({ status: 'pending' }), 'requested')
    assert.equal(parseFollowState({ requested: true }), 'requested')
    assert.equal(parseFollowState({ isFollowing: false }), 'not-following')
    assert.equal(parseFollowState({ status: 'none' }), 'not-following')
    assert.equal(parseFollowState({}), 'unknown')
  })

  it('resolves API-relative media URLs without rewriting absolute or local URLs', () => {
    assert.equal(
      resolveApiRelativeUrl('/api/v1/media/avatar.webp'),
      'http://localhost:3001/api/v1/media/avatar.webp',
    )
    assert.equal(resolveApiRelativeUrl('https://cdn.example/avatar.webp'), 'https://cdn.example/avatar.webp')
    assert.equal(resolveApiRelativeUrl('blob:http://localhost/preview'), 'blob:http://localhost/preview')
    assert.equal(resolveApiRelativeUrl(''), '')
  })

  it('normalizes discovery media paths against the API origin', () => {
    const creator = normalizeDiscoveryCreator({
      public_id: 'creator-1',
      username: 'creator',
      display_name: 'Creator One',
      avatar_url: '/api/v1/media/avatar.webp',
    })
    assert.equal(creator?.avatarUrl, 'http://localhost:3001/api/v1/media/avatar.webp')

    const video = normalizeDiscoverVideo({
      id: 'post-1',
      creator: { id: 'creator-1', username: 'creator', displayName: 'Creator One' },
      media: [{ media_type: 'video', storage_key: 'posts/video.mp4', thumbnail_key: 'posts/cover.webp' }],
    })
    assert.equal(video?.media[0].url, 'http://localhost:3001/api/v1/media/posts/video.mp4')
    assert.equal(video?.media[0].thumbnailUrl, 'http://localhost:3001/api/v1/media/posts/cover.webp')
  })

  it('normalizes hashtag envelopes and preserves cursor pagination', () => {
    const detail = normalizeHashtagDetail({
      data: {
        hashtag: { id: '1', name: 'design', displayName: '#design', usageCount: 4 },
        recentPosts: {
          items: [{ id: 'post-1', creator: { id: 'creator-1', username: 'creator' } }],
          pagination: { nextCursor: 'next-page', hasMore: true },
        },
        popularPosts: { items: [], pagination: { nextCursor: null, hasMore: true } },
        relatedHashtags: [],
      },
    })
    assert.equal(detail?.hashtag.displayName, '#design')
    assert.equal(detail?.recentPosts.pagination.nextCursor, 'next-page')
    assert.equal(detail?.popularPosts.pagination.hasMore, true)

    const page = normalizeDiscoveryPostPage(detail?.recentPosts)
    const merged = mergeUniqueVideos(page.items, page.items)
    assert.equal(merged.length, 1)
  })
})
