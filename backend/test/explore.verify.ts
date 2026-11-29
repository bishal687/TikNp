import { test, describe } from 'node:test'
import assert from 'node:assert'
import { ExploreService } from '../src/explore/explore.service'
import { Post } from '../src/posts/entities/post.entity'
import { PostMedia } from '../src/posts/entities/post-media.entity'
import { User } from '../src/users/entities/user.entity'
import { Hashtag } from '../src/posts/entities/hashtag.entity'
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
  const postStore = overrides.posts ?? [{ id: 1, public_id: 'p1', user_id: 2, status: 'published', deleted_at: null, caption: 'hi', published_at: new Date(), created_at: new Date(), likes_count: 5, comments_count: 2, views_count: 10, user: makeUser(2) }]
  const mediaStore = overrides.media ?? []
  const userStore = overrides.users ?? [makeUser(1), makeUser(2)]
  const hashtagStore = overrides.hashtags ?? [{ id: 1, name: 'Nepal', usage_count: 10 }]
  const blockStore = overrides.blocks ?? []
  const followStore = overrides.follows ?? []

  const postRepository = repo(postStore)
  const mediaRepository = repo(mediaStore)
  const userRepository = repo(userStore)
  const hashtagRepository = repo(hashtagStore)
  const blockRepository = repo(blockStore)
  const followRepository = repo(followStore)

  const dataSource = {
    createQueryBuilder: (entity: any) => {
      const qb: any = {
        leftJoinAndSelect: () => qb,
        where: () => qb,
        andWhere: (cond: string, params: any) => {
          if (params?.blockedIds) qb._blocked = params.blockedIds
          return qb
        },
        orderBy: () => qb,
        addOrderBy: () => qb,
        addSelect: () => qb,
        take: () => qb,
        getMany: async () => {
          let out = [...postStore].filter((p) => p.status === 'published' && !p.deleted_at)
          if (qb._blocked) out = out.filter((p) => !qb._blocked.includes(p.user_id))
          return out
        },
      }
      return qb
    },
    getRepository: (name: string) => ({ find: async () => [] }),
  } as any

  const configService = { get: () => undefined } as any
  const storageService = { presignGet: async (k: string) => ({ url: `http://signed/${k}`, expiresIn: 3600 }) } as any

  const service = new ExploreService(postRepository, mediaRepository, userRepository, hashtagRepository, blockRepository, followRepository, dataSource, configService, storageService)
  return { service }
}

describe('ExploreService', () => {
  test('getOverview returns sections', async () => {
    const { service } = makeService()
    const res = await service.getOverview(1)
    assert.ok(Array.isArray(res.trendingPosts))
    assert.ok(Array.isArray(res.trendingHashtags))
    assert.ok(Array.isArray(res.popularCreators))
  })

  test('getTrendingPosts returns posts', async () => {
    const { service } = makeService()
    const res = await service.getTrendingPosts(1)
    assert.strictEqual(res.items.length, 1)
    assert.strictEqual(res.items[0].id, 'p1')
  })

  test('getTrendingPosts excludes blocked', async () => {
    const { service } = makeService({ blocks: [{ blocker_id: 1, blocked_id: 2 }] })
    const res = await service.getTrendingPosts(1)
    assert.strictEqual(res.items.length, 0)
  })

  test('getTrendingHashtags returns list', async () => {
    const { service } = makeService()
    const res = await service.getTrendingHashtags(5)
    assert.ok(Array.isArray(res))
    assert.strictEqual(res[0].name, 'Nepal')
  })

  test('getPopularCreators returns creators', async () => {
    const { service } = makeService()
    const res = await service.getPopularCreators(1)
    assert.ok(Array.isArray(res.items))
  })
})
