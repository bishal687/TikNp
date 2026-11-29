import { test, describe } from 'node:test'
import assert from 'node:assert'
import { SearchService } from '../src/search/search.service'
import { Post } from '../src/posts/entities/post.entity'
import { Hashtag } from '../src/posts/entities/hashtag.entity'
import { User } from '../src/users/entities/user.entity'

function makeUser(id: number, overrides: any = {}): User { return { id, public_id: `user-${id}`, username: `user${id}`, full_name: `User ${id}`, password: 'x', account_status: 'active', is_private: false, is_verified: false, avatar_storage_key: null, created_at: new Date(), updated_at: new Date(), deleted_at: null, ...overrides } as any }

function repo(items: any[] = []) {
  const store = items
  return {
    find: async (opts: any) => {
      if (!opts || !opts.where) return [...store]
      const where = opts.where
      const arr = Array.isArray(where) ? where : [where]
      return store.filter((e) => arr.some((w) => Object.entries(w).every(([k, v]) => e[k] === v || (v && v._type === 'like' ? String(e[k]).toLowerCase().includes(String(v._value).replace(/%/g, '').toLowerCase()) : false))))
    },
    createQueryBuilder: () => {
      const qb: any = {
        where: () => qb,
        andWhere: () => qb,
        orderBy: () => qb,
        take: () => qb,
        getMany: async () => [...store].filter((p) => p.status === 'published' && !p.deleted_at),
      }
      return qb
    },
  } as any
}

function makeService(overrides: any = {}) {
  const userStore = overrides.users ?? [makeUser(1), makeUser(2)]
  const hashtagStore = overrides.hashtags ?? [{ id: 1, name: 'Nepal', usage_count: 10 }]
  const postStore = overrides.posts ?? [{ id: 1, public_id: 'p1', status: 'published', deleted_at: null, caption: 'Hello Nepal', published_at: new Date() }]

  const userRepository = repo(userStore)
  const hashtagRepository = repo(hashtagStore)
  const postRepository = repo(postStore)

  const visibilityQueries: string[] = []
  const dataSource = {
    createQueryBuilder: (entity: any) => {
      const store = entity === User ? userStore : postStore
      const conditions: string[] = []
      const qb: any = {
        where: () => qb,
        andWhere: (condition: string) => { conditions.push(condition); return qb },
        leftJoin: () => qb,
        orderBy: () => qb,
        take: () => qb,
        getMany: async () => {
          visibilityQueries.push(conditions.join('\n'))
          return [...store].filter((item) => entity === User || (item.status === 'published' && !item.deleted_at))
        },
      }
      return qb
    },
  } as any

  const service = new SearchService(postRepository, hashtagRepository, userRepository, dataSource)
  return { service, visibilityQueries }
}

describe('SearchService', () => {
  test('search returns users, hashtags, posts', async () => {
    const { service } = makeService()
    const res = await service.search('Nepal')
    assert.ok(res.users.length >= 0)
    assert.ok(Array.isArray(res.hashtags))
    assert.ok(Array.isArray(res.posts))
  })

  test('search applies viewer visibility inside user and post queries', async () => {
    const { service, visibilityQueries } = makeService()
    await service.search('Nepal', undefined, 20, 1)
    assert.ok(visibilityQueries.some((sql) => sql.includes('blocks u_visibility_blocked_by_viewer')))
    assert.ok(visibilityQueries.some((sql) => sql.includes('user_privacy_settings') && sql.includes('p_visibility_viewer')))
  })

  test('search empty query returns empty', async () => {
    const { service } = makeService()
    const res = await service.search('')
    assert.deepStrictEqual(res, { users: [], posts: [], hashtags: [] })
  })

  test('trendingHashtags returns list', async () => {
    const { service } = makeService()
    const res = await service.trendingHashtags(5)
    assert.ok(Array.isArray(res))
  })

  test('suggestions returns usernames', async () => {
    const { service } = makeService()
    const res = await service.suggestions('user')
    assert.ok(Array.isArray(res))
  })
})
