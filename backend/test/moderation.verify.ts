import { test, describe } from 'node:test'
import assert from 'node:assert'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { NotFoundException, RequestMethod } from '@nestjs/common'
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'
import { PostsService } from '../src/posts/services/posts.service'
import { PostsController } from '../src/posts/controllers/posts.controller'
import { Post } from '../src/posts/entities/post.entity'
import { User } from '../src/users/entities/user.entity'
import { UserPrivacySettings } from '../src/users/entities/user-privacy-settings.entity'
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard'
import { AccountStatus, PostStatus, Visibility } from '../src/common/dto/enums.dto'

function makePost(overrides: any = {}): Post {
  return {
    id: 10,
    public_id: 'post-1',
    user_id: 1,
    status: PostStatus.PUBLISHED,
    visibility: Visibility.PUBLIC,
    deleted_at: null,
    ...overrides,
  } as Post
}

function makeAuthor(): User {
  return {
    id: 1,
    account_status: AccountStatus.ACTIVE,
    is_private: false,
    deleted_at: null,
  } as User
}

function matches(item: any, where: any) {
  const conditions = Array.isArray(where) ? where : [where]
  return conditions.some((condition) => Object.entries(condition).every(([key, value]) => item[key] === value))
}

function repo(items: any[] = []) {
  return {
    findOne: async (options: any) => {
      if (!options?.where) return items[0] ?? null
      return items.find((item) => matches(item, options.where)) ?? null
    },
    insert: async (value: any) => {
      const row = { id: items.length + 1, ...value }
      items.push(row)
      return { identifiers: [{ id: row.id }] }
    },
    [Symbol.for('store')]: items,
  } as any
}

function makeService(overrides: any = {}) {
  const posts = overrides.posts ?? [makePost()]
  const reports = overrides.reports ?? []
  const postRepository = repo(posts)
  const reportRepository = repo(reports)
  const userRepository = repo([makeAuthor()])
  const followRepository = repo()
  const blockRepository = repo(overrides.blocks ?? [])
  const privacyRepository = repo()
  const dataSource = {
    getRepository: (entity: any) => {
      assert.strictEqual(entity, UserPrivacySettings)
      return privacyRepository
    },
  } as any

  const service = new PostsService(
    postRepository, repo(), repo(), repo(), repo(), repo(), repo(), repo(), repo(), reportRepository,
    userRepository, followRepository, blockRepository, dataSource,
    {} as any, {} as any, {} as any, {} as any, {} as any,
  )
  return { service, reports }
}

describe('Current reporting surface', () => {
  test('there is no legacy moderation service and post reporting is a JWT-protected controller route', () => {
    assert.strictEqual(existsSync(resolve(__dirname, '../src/moderation/moderation.service.ts')), false)
    assert.strictEqual(typeof PostsService.prototype.reportPost, 'function')
    assert.strictEqual(Reflect.getMetadata(PATH_METADATA, PostsController), 'posts')

    const handler = PostsController.prototype.reportPost
    assert.strictEqual(Reflect.getMetadata(PATH_METADATA, handler), ':postId/report')
    assert.strictEqual(Reflect.getMetadata(METHOD_METADATA, handler), RequestMethod.POST)
    assert.deepStrictEqual(Reflect.getMetadata(GUARDS_METADATA, handler), [JwtAuthGuard])
  })
})

describe('PostsService reportPost', () => {
  test('records a report for a viewable post', async () => {
    const { service, reports } = makeService()
    assert.deepStrictEqual(await service.reportPost(2, 'post-1', 'spam'), { reported: true })
    assert.strictEqual(reports.length, 1)
    assert.deepStrictEqual(reports[0], { id: 1, reporter_id: 2, post_id: 10, reason: 'spam' })
  })

  test('deduplicates per reporter and post without blocking another reporter', async () => {
    const { service, reports } = makeService()
    await service.reportPost(2, 'post-1', 'spam')
    assert.deepStrictEqual(await service.reportPost(2, 'post-1', 'spam again'), { reported: false })
    assert.strictEqual(reports.length, 1)
    assert.deepStrictEqual(await service.reportPost(3, 'post-1', 'abuse'), { reported: true })
    assert.strictEqual(reports.length, 2)
  })

  test('rejects missing, deleted, or non-viewable posts without inserting a report', async () => {
    const unavailablePosts = [
      [],
      [makePost({ deleted_at: new Date() })],
      [makePost({ visibility: Visibility.PRIVATE })],
    ]
    for (const posts of unavailablePosts) {
      const { service, reports } = makeService({ posts })
      await assert.rejects(() => service.reportPost(2, 'post-1', 'spam'), NotFoundException)
      assert.strictEqual(reports.length, 0)
    }
  })
})
