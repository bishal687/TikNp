import { test, describe } from 'node:test'
import assert from 'node:assert'
import { FollowsService } from '../src/follows/services/follows.service'
import { UserPrivacySettings } from '../src/users/entities/user-privacy-settings.entity'

function matches(row: any, where: any): boolean {
  if (Array.isArray(where)) return where.some((condition) => matches(row, condition))
  return Object.entries(where ?? {}).every(([key, value]) => value?._type === 'isNull' ? row[key] === null : row[key] === value)
}

function repo(rows: any[] = []) {
  return {
    rows,
    findOne: async ({ where }: any) => rows.find((row) => matches(row, where)) ?? null,
    find: async ({ where }: any = {}) => rows.filter((row) => matches(row, where)),
    create: (value: any) => ({ ...value }),
    save: async (value: any) => {
      if (!value.id) value.id = rows.length + 1
      const index = rows.findIndex((row) => row.id === value.id)
      if (index >= 0) rows[index] = value
      else rows.push(value)
      return value
    },
    remove: async (value: any) => {
      const index = rows.findIndex((row) => row.id === value.id)
      if (index >= 0) rows.splice(index, 1)
      return value
    },
  } as any
}

function makeService(overrides: any = {}) {
  const users = repo([
    { id: 1, public_id: 'user-1', account_status: 'active', is_private: false, deleted_at: null },
    { id: 2, public_id: 'user-2', account_status: 'active', is_private: false, deleted_at: null },
    { id: 3, public_id: 'user-3', account_status: 'active', is_private: false, deleted_at: null },
  ])
  const follows = repo(overrides.follows ?? [])
  const blocks = repo(overrides.blocks ?? [])
  const privacy = repo(overrides.privacy ?? [])
  const notifications: any[] = []
  let queue = Promise.resolve()
  const dataSource = {
    getRepository: (entity: any) => entity === UserPrivacySettings ? privacy : follows,
    transaction: async (callback: any) => {
      const result = queue.then(() => callback({ getRepository: () => follows }))
      queue = result.catch(() => undefined)
      return result
    },
  } as any
  const service = new FollowsService(follows, users, blocks, dataSource, {
    createNotification: async (notification: any) => { notifications.push(notification) },
  } as any)
  return { service, follows, notifications, users, privacy }
}

describe('Phase 0 private follow integrity', () => {
  test('privacy settings override legacy privacy when creating follow requests', async () => {
    const pending = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    assert.deepStrictEqual(await pending.service.follow(1, 'user-2'), { status: 'pending' })
    const accepted = makeService({ privacy: [{ user_id: 2, is_private: false }] })
    accepted.users.rows[1].is_private = true
    assert.deepStrictEqual(await accepted.service.follow(1, 'user-2'), { status: 'accepted' })
  })

  test('repeated pending follows do not self-approve or duplicate notifications', async () => {
    const { service, follows, notifications } = makeService({
      privacy: [{ user_id: 2, is_private: true }],
      follows: [{ id: 1, follower_id: 1, following_id: 2, status: 'pending' }],
    })
    assert.deepStrictEqual(await service.follow(1, 'user-2'), { status: 'pending' })
    assert.deepStrictEqual(await service.follow(1, 'user-2'), { status: 'pending' })
    assert.strictEqual(follows.rows.length, 1)
    assert.strictEqual(follows.rows[0].status, 'pending')
    assert.strictEqual(notifications.length, 0)
  })

  test('concurrent follow requests create one row and one notification', async () => {
    const { service, follows, notifications } = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    const results = await Promise.all([service.follow(1, 'user-2'), service.follow(1, 'user-2')])
    assert.ok(results.every((result) => result.status === 'pending'))
    assert.strictEqual(follows.rows.length, 1)
    assert.strictEqual(notifications.length, 1)
  })

  test('a concurrent unique insert is resolved without a duplicate notification', async () => {
    const { service, follows, notifications } = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    follows.save = async (value: any) => {
      follows.rows.push({ id: 1, follower_id: 1, following_id: 2, status: 'pending' })
      throw Object.assign(new Error('duplicate'), { code: '23505' })
    }
    assert.deepStrictEqual(await service.follow(1, 'user-2'), { status: 'pending' })
    assert.strictEqual(follows.rows.length, 1)
    assert.strictEqual(notifications.length, 0)
  })

  test('request decisions target the exact requester and recipient', async () => {
    const { service, follows } = makeService({
      follows: [{ id: 1, follower_id: 1, following_id: 2, status: 'pending' }],
    })
    await assert.rejects(() => service.acceptFollowRequest(2, 'user-3'), /not found/)
    assert.strictEqual(follows.rows[0].status, 'pending')
    assert.deepStrictEqual(await service.acceptFollowRequest(2, 'user-1'), { status: 'accepted' })
    assert.strictEqual(follows.rows[0].status, 'accepted')
  })

  test('blocked request acceptance and inactive followers are rejected', async () => {
    const blocked = makeService({
      follows: [{ id: 1, follower_id: 1, following_id: 2, status: 'pending' }],
      blocks: [{ blocker_id: 1, blocked_id: 2 }],
    })
    await assert.rejects(() => blocked.service.acceptFollowRequest(2, 'user-1'), /blocked/)
    const inactive = makeService()
    inactive.users.rows[0].account_status = 'suspended'
    await assert.rejects(() => inactive.service.follow(1, 'user-2'), /not active/)
  })
})
