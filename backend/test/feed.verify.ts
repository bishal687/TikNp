import { test, describe } from 'node:test'
import assert from 'node:assert'
import { FeedService } from '../src/feed/feed.service'
import { Post } from '../src/posts/entities/post.entity'
import { PostMedia } from '../src/posts/entities/post-media.entity'
import { User } from '../src/users/entities/user.entity'
import { Block } from '../src/users/entities/block.entity'
import { Follow } from '../src/follows/entities/follow.entity'

function makeUser(id: number, overrides: any = {}): User { return { id, public_id: `user-${id}`, username: `u${id}`, full_name: `U${id}`, password: 'x', account_status: 'active', is_private: false, is_verified: false, avatar_storage_key: null, created_at: new Date(), updated_at: new Date(), deleted_at: null, ...overrides } as any }

function repo(items: any[] = []) {
  const store = items
  return {
    find: async (opts: any) => {
      if (!opts || !opts.where) return [...store]
      const where = opts.where
      const arr = Array.isArray(where) ? where : [where]
      return store.filter((e) => arr.some((w) => Object.entries(w).every(([k, v]) => e[k] === v)))
    },
    [Symbol.for('store')]: store,
  } as any
}

function makeService(overrides: any = {}) {
  const postStore = overrides.posts ?? [
    { id: 1, public_id: 'p1', user_id: 2, status: 'published', deleted_at: null, caption: 'hi', published_at: new Date(), created_at: new Date(), likes_count: 5, comments_count: 2, views_count: 10, user: makeUser(2) },
  ]
  const mediaStore = overrides.media ?? [{ id: 1, post_id: 1, public_id: 'm1', media_type: 'video', storage_key: 'k', mime_type: 'video/mp4', display_order: 0, processing_status: 'completed', width: 100, height: 100, duration_seconds: null, thumbnail_key: null }]
  const userStore = overrides.users ?? [makeUser(1), makeUser(2)]
  const blockStore = overrides.blocks ?? []
  const followStore = overrides.follows ?? []

  const postRepository = repo(postStore)
  const mediaRepository = repo(mediaStore)
  const userRepository = repo(userStore)
  const blockRepository = repo(blockStore)
  const followRepository = repo(followStore)

  const visibilityQueries: string[] = []
  const dataSource = {
    createQueryBuilder: (entity: any) => {
      const state = { viewer: 0, cursor: null as any, take: 100 }
      const conditions: string[] = []
      const qb: any = {
        leftJoinAndSelect: () => qb,
        where: () => qb,
        andWhere: (cond: string, params: any) => {
          conditions.push(cond)
          if (params?.p_visibility_viewer !== undefined) state.viewer = params.p_visibility_viewer
          if (params?.ca) state.cursor = params
          return qb
        },
        orderBy: () => qb,
        addOrderBy: () => qb,
        take: (n: number) => { state.take = n; return qb },
        getMany: async () => {
          visibilityQueries.push(conditions.join('\n'))
          let out = [...postStore].filter((p) => p.status === 'published' && !p.deleted_at && p.user?.account_status === 'active')
          if (state.viewer > 0) {
            out = out.filter((p) => !blockStore.some((block) =>
              (block.blocker_id === state.viewer && block.blocked_id === p.user_id)
              || (block.blocker_id === p.user_id && block.blocked_id === state.viewer)))
          }
          if (state.cursor && state.cursor.ca) {
            const ca = new Date(state.cursor.ca).getTime()
            const id = state.cursor.id
            out = out.filter((p) => {
              const t = new Date(p.published_at).getTime()
              if (t < ca) return true
              if (t === ca && p.id < id) return true
              return false
            })
          }
          out.sort((a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime())
          return out.slice(0, state.take)
        },
      }
      return qb
    },
    getRepository: (name: string) => {
      if (name === 'likes') return { find: async () => [] }
      if (name === 'saves') return { find: async () => [] }
      return repo([])
    },
  } as any

  const configService = { get: (key: string) => {
    if (key === 'redis') return { host: 'localhost', port: 6379 }
    return undefined
  } } as any

  const storageService = { presignGet: async (k: string) => ({ url: `http://signed/${k}`, expiresIn: 3600 }) } as any

  const redisMock = { get: async () => null, set: async () => 'OK', del: async () => 1 }

  const service = new FeedService(postRepository, mediaRepository, userRepository, blockRepository, followRepository, dataSource, configService, storageService, redisMock)
  return { service, visibilityQueries }
}

describe('FeedService', () => {
  test('getForYouFeed returns items', async () => {
    const { service } = makeService()
    const res = await service.getForYouFeed(1)
    assert.ok(Array.isArray(res.items))
    assert.strictEqual(res.items.length, 1)
    assert.strictEqual(res.items[0].id, 'p1')
  })

  test('getForYouFeed guest (null viewer)', async () => {
    const { service } = makeService()
    const res = await service.getForYouFeed(null)
    assert.ok(Array.isArray(res.items))
    assert.strictEqual(res.items.length, 1)
  })

  test('getForYouFeed excludes blocked users', async () => {
    const { service } = makeService({ blocks: [{ blocker_id: 1, blocked_id: 2 }] })
    const res = await service.getForYouFeed(1)
    assert.strictEqual(res.items.length, 0)
  })

  test('getForYouFeed applies authoritative privacy settings in SQL', async () => {
    const { service, visibilityQueries } = makeService()
    await service.getForYouFeed(1)
    assert.ok(visibilityQueries.some((sql) => sql.includes('user_privacy_settings') && sql.includes('COALESCE')))
  })

  test('getForYouFeed respects limit', async () => {
    const posts = [1, 2, 3].map((i) => ({ id: i, public_id: `p${i}`, user_id: 2, status: 'published', deleted_at: null, caption: 'hi', published_at: new Date(Date.now() - i * 1000), created_at: new Date(), likes_count: 0, comments_count: 0, views_count: 0, user: makeUser(2) }))
    const { service } = makeService({ posts })
    const res = await service.getForYouFeed(1, undefined, 2)
    assert.strictEqual(res.items.length, 2)
    assert.strictEqual(res.hasMore, true)
  })

  test('getForYouFeed cursor pagination', async () => {
    const posts = [1, 2, 3].map((i) => ({ id: i, public_id: `p${i}`, user_id: 2, status: 'published', deleted_at: null, caption: 'hi', published_at: new Date(Date.now() - i * 1000), created_at: new Date(), likes_count: 0, comments_count: 0, views_count: 0, user: makeUser(2) }))
    const { service } = makeService({ posts })
    const page1 = await service.getForYouFeed(1, undefined, 2)
    assert.ok(page1.nextCursor)
    const page2 = await service.getForYouFeed(1, page1.nextCursor, 2)
    assert.strictEqual(page2.items.length, 1)
  })
})
