import { test, describe } from 'node:test'
import assert from 'node:assert'
import { CommentService } from '../src/posts/services/comment.service'
import { UserPrivacySettings } from '../src/users/entities/user-privacy-settings.entity'
import { Follow } from '../src/follows/entities/follow.entity'
import { Block } from '../src/users/entities/block.entity'

function matches(row: any, where: any): boolean {
  if (Array.isArray(where)) return where.some((condition) => matches(row, condition))
  return Object.entries(where ?? {}).every(([key, value]) => {
    if (value?._type === 'isNull') return row[key] === null
    if (value?._type === 'in') return value._value.includes(row[key])
    return row[key] === value
  })
}

function repo(rows: any[] = []) {
  return {
    rows,
    findOne: async ({ where }: any) => rows.find((row) => matches(row, where)) ?? null,
    find: async ({ where }: any = {}) => rows.filter((row) => matches(row, where)),
    create: (value: any) => ({ ...value }),
    save: async (value: any) => {
      if (!value.id) value.id = rows.length + 1
      if (!value.public_id) value.public_id = `comment-${value.id}`
      value.created_at ??= new Date()
      value.updated_at ??= new Date()
      const index = rows.findIndex((row) => row.id === value.id)
      if (index >= 0) rows[index] = value
      else rows.push(value)
      return value
    },
  } as any
}

function makeService(overrides: any = {}) {
  const users = repo([
    { id: 1, public_id: 'viewer', username: 'viewer', account_status: 'active', is_private: false, deleted_at: null },
    { id: 2, public_id: 'author', username: 'author', account_status: 'active', is_private: false, deleted_at: null },
    { id: 3, public_id: 'mentioned', username: 'mentioned', account_status: 'active', is_private: false, deleted_at: null },
    ...(overrides.users ?? []),
  ])
  const posts = repo([{ id: 10, public_id: 'post-1', user_id: 2, status: 'published', visibility: 'public', deleted_at: null, comments_enabled: true, ...overrides.post }])
  const comments = repo(overrides.comments ?? [])
  const privacy = repo(overrides.privacy ?? [])
  const follows = repo(overrides.follows ?? [])
  const blocks = repo(overrides.blocks ?? [])
  const notifications: any[] = []
  const dataSource = {
    getRepository: (entity: any) => entity === UserPrivacySettings ? privacy : entity === Follow ? follows : entity === Block ? blocks : repo([]),
  } as any
  const service = new CommentService(comments, posts, users, repo(), dataSource, {
    createNotification: async (notification: any) => { notifications.push(notification) },
  } as any)
  const originalFindOne = comments.findOne
  comments.findOne = async (options: any) => {
    const found = await originalFindOne(options)
    if (found && options?.relations?.user) found.user = users.rows.find((row: any) => row.id === found.user_id)
    return found
  }
  return { service, comments, notifications }
}

describe('Phase 0 comment privacy', () => {
  test('post privacy settings are enforced before creating comments', async () => {
    const { service, comments } = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    await assert.rejects(() => service.createComment(1, { postId: 'post-1', content: 'hello' }), /Post not found/)
    assert.strictEqual(comments.rows.length, 0)
  })

  test('comment policies deny no_one and require accepted followers', async () => {
    const noOne = makeService({ privacy: [{ user_id: 2, is_private: false, who_can_comment: 'no_one' }] })
    await assert.rejects(() => noOne.service.createComment(1, { postId: 'post-1', content: 'hello' }), /Cannot comment/)
    const pending = makeService({ privacy: [{ user_id: 2, is_private: false, who_can_comment: 'followers' }], follows: [{ follower_id: 1, following_id: 2, status: 'pending' }] })
    await assert.rejects(() => pending.service.createComment(1, { postId: 'post-1', content: 'hello' }), /Cannot comment/)
    const accepted = makeService({ privacy: [{ user_id: 2, is_private: false, who_can_comment: 'followers' }], follows: [{ follower_id: 1, following_id: 2, status: 'accepted' }] })
    const created = await accepted.service.createComment(1, { postId: 'post-1', content: 'hello' })
    assert.strictEqual(created.content, 'hello')
  })

  test('disabled comments and invalid parent comments are rejected', async () => {
    const disabled = makeService({ post: { comments_enabled: false } })
    await assert.rejects(() => disabled.service.createComment(1, { postId: 'post-1', content: 'hello' }), /disabled/)
    const wrongParent = makeService({ comments: [{ id: 99, public_id: 'parent-1', post_id: 11, user_id: 2, parent_id: null, deleted_at: null }] })
    await assert.rejects(() => wrongParent.service.createComment(1, { postId: 'post-1', content: 'reply', parentId: 'parent-1' }), /does not belong/)
  })

  test('parent public UUID resolves to the internal parent ID', async () => {
    const { service, comments } = makeService({ comments: [{ id: 99, public_id: 'parent-1', post_id: 10, user_id: 2, parent_id: null, deleted_at: null }] })
    await service.createComment(1, { postId: 'post-1', content: 'reply', parentId: 'parent-1' })
    assert.strictEqual(comments.rows.at(-1).parent_id, 99)
  })

  test('mention privacy is checked before saving or notifying', async () => {
    const denied = makeService({ privacy: [{ user_id: 3, is_private: false, who_can_mention: 'no_one' }] })
    await assert.rejects(() => denied.service.createComment(1, { postId: 'post-1', content: '@mentioned hello' }), /Cannot mention/)
    assert.strictEqual(denied.comments.rows.length, 0)
    assert.strictEqual(denied.notifications.length, 0)

    const accepted = makeService({ privacy: [{ user_id: 3, is_private: false, who_can_mention: 'followers' }], follows: [{ follower_id: 1, following_id: 3, status: 'accepted' }] })
    await accepted.service.createComment(1, { postId: 'post-1', content: '@mentioned hello' })
    assert.ok(accepted.notifications.some((notification) => notification.recipientId === 3))
  })
})
