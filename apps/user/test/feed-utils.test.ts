import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { normalizePost, dedupeById, appendPage } from '../src/lib/feed-utils.ts'

const raw = {
  id: 'post-1',
  title: 'Post title',
  caption: 'Hello #nepal',
  viewsCount: 12345,
  likesCount: 500,
  commentsCount: 20,
  savesCount: 30,
  sharesCount: 40,
  isLiked: true,
  isSaved: false,
  isFollowing: true,
  publishedAt: '2026-11-10T10:00:00Z',
  creator: {
    id: 'user-2',
    username: 'creator',
    displayName: 'Creator Name',
    avatarUrl: '/api/v1/media/avatar-key',
    isVerified: true,
  },
  media: [
    { id: 'm1', type: 'video', url: '/api/v1/media/video-key', thumbnailUrl: '/api/v1/media/thumb-key', width: 1080, height: 1920, duration: '15', position: 0 },
    { id: 'm2', type: 'image', url: null, thumbnailUrl: null, width: null, height: null, duration: null, position: 1 },
  ],
}

describe('feed-utils', () => {
  it('normalizePost maps creator and media correctly', () => {
    const p = normalizePost(raw)
    assert.strictEqual(p.id, 'post-1')
    assert.strictEqual(p.user.name, 'Creator Name')
    assert.strictEqual(p.user.username, 'creator')
    assert.strictEqual(p.user.avatar, '/api/v1/media/avatar-key')
    assert.strictEqual(p.user.verified, true)
    assert.strictEqual(p.title, 'Post title')
    assert.strictEqual(p.caption, 'Hello #nepal')
    assert.strictEqual(p.views, 12345)
    assert.strictEqual(p.likes, 500)
    assert.strictEqual(p.shares, 40)
    assert.strictEqual(p.saves, 30)
    assert.strictEqual(p.isLiked, true)
    assert.strictEqual(p.isSaved, false)
    assert.strictEqual(p.isFollowing, true)
    assert.strictEqual(p.creatorId, 'user-2')
    assert.strictEqual(p.videoUrl, '/api/v1/media/video-key')
    assert.strictEqual(p.thumbnail, '/api/v1/media/thumb-key')
    assert.strictEqual(p.media.length, 2)
    assert.strictEqual(p.media[0].url, '/api/v1/media/video-key')
    assert.strictEqual(p.media[1].url, null)
    assert.strictEqual(p.hashtags.length, 0)
  })

  it('keeps image URLs out of videoUrl for image posts', () => {
    const p = normalizePost({
      id: 'image-post',
      media: [
        { id: 'image-1', mediaType: 'IMAGE', url: '/media/image-1.jpg', displayOrder: 0 },
        { id: 'image-2', type: 'image', url: '/media/image-2.jpg', displayOrder: 1 },
      ],
    })
    assert.strictEqual(p.videoUrl, null)
    assert.deepStrictEqual(p.media.map(item => item.type), ['image', 'image'])
    assert.deepStrictEqual(p.media.map(item => item.position), [0, 1])
  })

  it('finds video media after image media', () => {
    const p = normalizePost({
      id: 'mixed-post',
      media: [
        { id: 'image-1', type: 'image', url: '/media/image-1.jpg' },
        { id: 'video-1', type: 'video', url: '/media/video-1.mp4' },
      ],
    })
    assert.strictEqual(p.videoUrl, '/media/video-1.mp4')
  })

  it('normalizePost handles missing creator/media gracefully', () => {
    const p = normalizePost({ id: 'x', likesCount: null, viewsCount: null })
    assert.strictEqual(p.id, 'x')
    assert.strictEqual(p.user.name, 'Creator')
    assert.strictEqual(p.user.username, '')
    assert.strictEqual(p.user.avatar, null)
    assert.strictEqual(p.user.verified, false)
    assert.strictEqual(p.likes, 0)
    assert.strictEqual(p.views, 0)
    assert.strictEqual(p.videoUrl, null)
    assert.strictEqual(p.media.length, 0)
    assert.strictEqual(p.isLiked, false)
    assert.strictEqual(p.isSaved, false)
  })

  it('dedupeById removes duplicates by id', () => {
    const existing = [{ id: 'a' }, { id: 'b' }]
    const incoming = [{ id: 'b' }, { id: 'c' }]
    const result = dedupeById(existing, incoming)
    assert.strictEqual(result.length, 1)
    assert.strictEqual(result[0].id, 'c')
  })

  it('appendPage appends fresh items and tracks cursor/hasMore', () => {
    const existing = [{ id: 'a' }]
    const incoming = [{ id: 'b' }, { id: 'c' }]
    const res = appendPage(existing, incoming, 'cursor-2', true)
    assert.deepStrictEqual(res.posts.map((p) => p.id), ['a', 'b', 'c'])
    assert.strictEqual(res.nextCursor, 'cursor-2')
    assert.strictEqual(res.hasMore, true)
  })

  it('appendPage sets hasMore false when page is empty', () => {
    const existing = [{ id: 'a' }]
    const res = appendPage(existing, [], 'cursor-2', true)
    assert.deepStrictEqual(res.posts.map((p) => p.id), ['a'])
    assert.strictEqual(res.hasMore, false)
  })
})
