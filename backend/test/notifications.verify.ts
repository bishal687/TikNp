import { test, describe } from 'node:test'
import assert from 'node:assert'
import { NotificationsService } from '../src/notifications/notifications.service'
import { Notification, NotificationType } from '../src/notifications/entities/notification.entity'
import { User } from '../src/users/entities/user.entity'
import { DataSource } from 'typeorm'

function makeUser(id: number, overrides: Partial<User> = {}): User {
  return {
    id,
    public_id: `user-${id}`,
    username: `user${id}`,
    full_name: `User ${id}`,
    password: 'x',
    account_status: 'active',
    is_private: false,
    is_verified: false,
    avatar_storage_key: null,
    created_at: new Date(),
    updated_at: new Date(),
    deleted_at: null,
    ...overrides,
  }
}

function makeNotification(id: number, recipientId: number, actorId: number | null, type: NotificationType): Notification {
  return {
    id,
    public_id: `notif-${id}`,
    recipient_id: recipientId,
    recipient: makeUser(recipientId),
    actor_id: actorId,
    actor: actorId ? makeUser(actorId) : null,
    type,
    target_type: 'post',
    target_id: 10,
    post_id: 10,
    comment_id: null,
    follow_id: null,
    read: false,
    metadata: null,
    created_at: new Date(),
  }
}

type MockRepo = {
  findOne: any
  save: any
  create: any
  count: any
  delete: any
  update: any
  [key: string]: any
}

function isNullOp(v: any): boolean {
  return typeof v === 'object' && v !== null && v._type === 'isNull'
}

function repo<T>(items: any[] = []): MockRepo {
  const store = items
  return {
    findOne: async (opts: any) => {
      if (!opts || !opts.where) return undefined
      const where = opts.where
      return store.find((e) => {
        for (const [k, v] of Object.entries(where)) {
          if (isNullOp(v)) {
            if (e[k] !== null) return false
          } else if (v === null) {
            if (e[k] !== null) return false
          } else if (e[k] !== v) return false
        }
        return true
      }) ?? undefined
    },
    save: async (e: any) => {
      if (!e.id) e.id = store.length + 1
      if (!e.public_id) e.public_id = `notif-${store.length + 1}`
      store.push(e)
      return e
    },
    create: (dto: any) => dto,
    count: async (opts: any) => {
      if (!opts || !opts.where) return store.length
      const where = opts.where
      return store.filter((e) => {
        for (const [k, v] of Object.entries(where)) {
          if (e[k] !== v) return false
        }
        return true
      }).length
    },
    delete: async (criteria: any) => {
      let where = criteria
      if (criteria && criteria.where) where = criteria.where
      if (!where) return { affected: 0 }
      const before = store.length
      const kept = store.filter((e) => {
        let match = true
        for (const [k, v] of Object.entries(where)) {
          if (e[k] !== v) { match = false; break }
        }
        return !match
      })
      store.length = 0
      store.push(...kept)
      return { affected: before - kept.length }
    },
    remove: async (e: any) => {
      const idx = store.indexOf(e)
      if (idx >= 0) store.splice(idx, 1)
    },
    update: async (criteria: any, values: any) => {
      let where = criteria
      if (criteria && criteria.where) where = criteria.where
      let affected = 0
      for (const e of store) {
        let match = true
        for (const [k, v] of Object.entries(where)) {
          if (e[k] !== v) { match = false; break }
        }
        if (match) { Object.assign(e, values); affected++ }
      }
      return { affected }
    },
    [Symbol.for('store')]: store,
  } as any
}

function makeQb(items: any[]) {
  let recipientId: number | null = null
  let typeFilter: string | null = null
  let unreadOnly = false
  let cursorCreatedAt: Date | null = null
  let cursorId: number | null = null
  const qb: any = {
    leftJoinAndSelect: () => qb,
    where: (cond: string, params: any) => {
      if (params && params.recipientId !== undefined) recipientId = params.recipientId
      return qb
    },
    andWhere: (cond: string, params: any) => {
      if (params) {
        if (params.type !== undefined) typeFilter = params.type
        if (params.read !== undefined) unreadOnly = true
        if (params.createdAt !== undefined) cursorCreatedAt = new Date(params.createdAt)
        if (params.id !== undefined) cursorId = params.id
      }
      return qb
    },
    orderBy: () => qb,
    addOrderBy: () => qb,
    take: () => qb,
    getMany: async () => {
      let out = [...items]
      if (recipientId !== null) out = out.filter(e => e.recipient_id === recipientId)
      if (typeFilter !== null) out = out.filter(e => e.type === typeFilter)
      if (unreadOnly) out = out.filter(e => e.read === false)
      if (cursorCreatedAt && cursorId !== null) {
        out = out.filter(e => {
          const c = new Date(e.created_at)
          if (c.getTime() < cursorCreatedAt.getTime()) return true
          if (c.getTime() === cursorCreatedAt.getTime() && e.id < cursorId) return true
          return false
        })
      }
      return out
    },
  }
  return qb
}

function makeRedisMock() {
  return {
    get: async () => null,
    set: async () => 'OK',
    del: async () => 1,
  }
}

function makeService(overrides: {
  notifications?: any[]
  users?: any[]
  qbItems?: any[]
} = {}) {
  const notificationRepository = repo(overrides.notifications ?? [])
  const userRepository = repo(overrides.users ?? [])
  const dataSource = {
    createQueryBuilder: () => makeQb(overrides.qbItems ?? overrides.notifications ?? []),
  } as any
  const configService = {
    get: () => undefined,
  } as any
  const redis = makeRedisMock()

  const service = new NotificationsService(
    notificationRepository,
    userRepository,
    dataSource,
    configService,
    redis,
  )
  return { service, notificationRepository, userRepository, dataSource }
}

const ACTOR = 1
const RECIPIENT = 2

describe('NotificationsService', () => {
  test('createNotification creates a notification for a like', async () => {
    const { service } = makeService({
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
    })
    const n = await service.createNotification({
      actorId: ACTOR,
      recipientId: RECIPIENT,
      type: NotificationType.LIKE,
      targetType: 'post',
      targetId: 100,
      postId: 100,
      metadata: { post_public_id: 'p1' },
    })
    assert.ok(n)
    assert.strictEqual(n.recipient_id, RECIPIENT)
    assert.strictEqual(n.actor_id, ACTOR)
    assert.strictEqual(n.type, NotificationType.LIKE)
    assert.strictEqual(n.read, false)
  })

  test('createNotification prevents self-notification', async () => {
    const { service } = makeService({
      users: [makeUser(ACTOR)],
    })
    const n = await service.createNotification({
      actorId: ACTOR,
      recipientId: ACTOR,
      type: NotificationType.LIKE,
      targetType: 'post',
      targetId: 100,
      postId: 100,
    })
    assert.strictEqual(n, null)
  })

  test('createNotification returns null for unknown recipient', async () => {
    const { service } = makeService({ users: [] })
    const n = await service.createNotification({
      actorId: ACTOR,
      recipientId: 99999,
      type: NotificationType.LIKE,
      targetType: 'post',
      targetId: 100,
      postId: 100,
    })
    assert.strictEqual(n, null)
  })

  test('createNotification is idempotent (no duplicate on retry)', async () => {
    const store: any[] = []
    const notificationRepository = {
      findOne: async () => store[0] ?? undefined,
      save: async (e: any) => { if (!e.id) e.id = store.length + 1; store.push(e); return e },
      create: (dto: any) => dto,
      count: async () => store.length,
      delete: async () => ({ affected: 0 }),
      update: async () => ({ affected: 0 }),
    } as any
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository,
      userRepository,
      dataSource,
      configService,
      makeRedisMock(),
    )

    const n1 = await service.createNotification({
      actorId: ACTOR, recipientId: RECIPIENT, type: NotificationType.LIKE,
      targetType: 'post', targetId: 100, postId: 100,
    })
    const n2 = await service.createNotification({
      actorId: ACTOR, recipientId: RECIPIENT, type: NotificationType.LIKE,
      targetType: 'post', targetId: 100, postId: 100,
    })
    assert.strictEqual(n1.public_id, n2.public_id)
    assert.strictEqual(store.length, 1)
  })

  test('getNotifications returns items with actor and pagination', async () => {
    const notifs = [makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE)]
    const { service } = makeService({
      notifications: notifs,
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
      qbItems: notifs,
    })
    const result = await service.getNotifications(RECIPIENT, { limit: 20 })
    assert.strictEqual(result.items.length, 1)
    assert.strictEqual(result.items[0].id, 'notif-1')
    assert.ok(result.items[0].actor)
    assert.strictEqual(result.items[0].actor.username, 'user1')
    assert.strictEqual(result.pagination.hasMore, false)
    assert.strictEqual(result.unreadCount, 1)
  })

  test('getNotifications filters by type', async () => {
    const notifs = [
      makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE),
      makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW),
    ]
    const { service } = makeService({
      notifications: notifs,
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
      qbItems: notifs.filter(n => n.type === NotificationType.LIKE),
    })
    const result = await service.getNotifications(RECIPIENT, { limit: 20, type: NotificationType.LIKE })
    assert.strictEqual(result.items.length, 1)
    assert.strictEqual(result.items[0].type, NotificationType.LIKE)
  })

  test('getNotifications filters unreadOnly', async () => {
    const notifs = [
      { ...makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE), read: true },
      makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW),
    ]
    const { service } = makeService({
      notifications: notifs,
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
      qbItems: [notifs[1]],
    })
    const result = await service.getNotifications(RECIPIENT, { limit: 20, unreadOnly: true })
    assert.strictEqual(result.items.length, 1)
    assert.strictEqual(result.items[0].read, false)
  })

  test('getNotifications supports cursor pagination', async () => {
    const now = new Date()
    const notifs = [
      makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE),
      makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW),
    ]
    notifs[0].created_at = new Date(now.getTime() + 1000)
    notifs[1].created_at = now
    const qbItems = [...notifs]
    const { service } = makeService({
      notifications: notifs,
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
      qbItems,
    })
    const page1 = await service.getNotifications(RECIPIENT, { limit: 1 })
    assert.strictEqual(page1.items.length, 1)
    assert.strictEqual(page1.pagination.hasMore, true)
    assert.ok(page1.pagination.nextCursor)

    const page2 = await service.getNotifications(RECIPIENT, { limit: 1, cursor: page1.pagination.nextCursor })
    assert.strictEqual(page2.items.length, 1)
    assert.notStrictEqual(page2.items[0].id, page1.items[0].id)
    assert.strictEqual(page2.pagination.hasMore, false)
  })

  test('getUnreadCount returns count', async () => {
    const notifs = [
      makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE),
      makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW),
    ]
    notifs[0].read = true
    const { service } = makeService({
      notifications: notifs,
      users: [makeUser(ACTOR), makeUser(RECIPIENT)],
      qbItems: notifs,
    })
    const result = await service.getUnreadCount(RECIPIENT)
    assert.strictEqual(result.unreadCount, 1)
  })

  test('markAsRead marks notification read for owner', async () => {
    const store = [makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE)]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    const result = await service.markAsRead(RECIPIENT, 'notif-1')
    assert.strictEqual(result.success, true)
    assert.strictEqual(store[0].read, true)
  })

  test('markAsRead rejects non-owner', async () => {
    const store = [makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE)]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    await assert.rejects(() => service.markAsRead(999, 'notif-1'), /do not own/)
  })

  test('markAsRead rejects missing notification', async () => {
    const { service } = makeService({ users: [makeUser(RECIPIENT)] })
    await assert.rejects(() => service.markAsRead(RECIPIENT, 'notif-missing'), /not found/)
  })

  test('markAllAsRead marks all unread as read', async () => {
    const store = [
      makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE),
      { ...makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW), read: true },
    ]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    const result = await service.markAllAsRead(RECIPIENT)
    assert.strictEqual(result.success, true)
    assert.strictEqual(result.markedCount, 1)
    assert.strictEqual(store[0].read, true)
  })

  test('deleteNotification deletes owned notification', async () => {
    const store = [makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE)]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    const result = await service.deleteNotification(RECIPIENT, 'notif-1')
    assert.strictEqual(result.success, true)
    assert.strictEqual(store.length, 0)
  })

  test('deleteNotification rejects non-owner', async () => {
    const store = [makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE)]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    await assert.rejects(() => service.deleteNotification(999, 'notif-1'), /do not own/)
  })

  test('clearNotifications deletes all notifications for recipient', async () => {
    const store = [
      makeNotification(1, RECIPIENT, ACTOR, NotificationType.LIKE),
      makeNotification(2, RECIPIENT, ACTOR, NotificationType.FOLLOW),
      makeNotification(3, 999, ACTOR, NotificationType.LIKE),
    ]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(ACTOR), makeUser(RECIPIENT)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    const result = await service.clearNotifications(RECIPIENT)
    assert.strictEqual(result.success, true)
    assert.strictEqual(result.deletedCount, 2)
    assert.strictEqual(store.length, 1)
    assert.strictEqual(store[0].recipient_id, 999)
  })

  test('user data isolation: recipient B cannot read A notifications', async () => {
    const store = [makeNotification(1, 999, ACTOR, NotificationType.LIKE)]
    const notificationRepository = repo(store)
    const userRepository = repo([makeUser(RECIPIENT), makeUser(999)])
    const dataSource = { createQueryBuilder: () => makeQb([]) } as any
    const configService = { get: () => undefined } as any
    const service = new NotificationsService(
      notificationRepository, userRepository, dataSource, configService, makeRedisMock(),
    )

    const result = await service.getNotifications(RECIPIENT, { limit: 20 })
    assert.strictEqual(result.items.length, 0)
    assert.strictEqual(result.unreadCount, 0)
  })
})
