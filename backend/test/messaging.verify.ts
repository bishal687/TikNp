import { test, describe } from 'node:test'
import assert from 'node:assert'
import { MessagingService } from '../src/messaging/messaging.service'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { SendMessageDto } from '../src/messaging/dto/messaging.dto'
import { Conversation } from '../src/messaging/entities/conversation.entity'
import { Message } from '../src/messaging/entities/message.entity'
import { User } from '../src/users/entities/user.entity'
import { Post } from '../src/posts/entities/post.entity'
import { Block } from '../src/users/entities/block.entity'
import { UserPrivacySettings } from '../src/users/entities/user-privacy-settings.entity'
import { Follow } from '../src/follows/entities/follow.entity'

function makeUser(id: number, overrides: any = {}): User {
  return { id, public_id: `user-${id}`, username: `user${id}`, full_name: `User ${id}`, password: 'x', account_status: 'active', is_private: false, is_verified: false, avatar_storage_key: null, created_at: new Date(), updated_at: new Date(), deleted_at: null, ...overrides }
}

function makeConversation(id: number, p1: number, p2: number, overrides: any = {}): Conversation {
  return { id, public_id: `conv-${id}`, participant_one_id: p1, participant_two_id: p2, last_message_id: null, last_message_at: null, status: 'active', archived_by_one: false, archived_by_two: false, created_at: new Date(), updated_at: new Date(), ...overrides }
}

function makeMessage(id: number, convId: number, senderId: number, overrides: any = {}): Message {
  return { id, public_id: `msg-${id}`, conversation_id: convId, sender_id: senderId, type: 'TEXT', content: 'hi', shared_post_id: null, shared_post: null, client_message_id: null, delivery_status: 'SENT', status: 'active', delivered_at: null, read_at: null, created_at: new Date(), updated_at: new Date(), deleted_at: null, ...overrides }
}

function isNullOp(v: any) { return typeof v === 'object' && v !== null && v._type === 'isNull' }
function matches(v: any, value: any) {
  if (isNullOp(v)) return value === null
  if (v === null) return value === null
  if (v?._type === 'in') return v._value.includes(value)
  if (v?._type === 'not') return value !== null && value !== undefined && value !== v._value
  if (Array.isArray(v)) return v.includes(value)
  return value === v
}

function repo(items: any[] = []) {
  const store = items
  return {
    findOne: async (opts: any) => {
      if (!opts || !opts.where) return undefined
      const where = opts.where
      const arr = Array.isArray(where) ? where : [where]
      return store.find((e) => arr.some((w) => Object.entries(w).every(([k, v]) => matches(v, e[k])))) ?? undefined
    },
    find: async (opts: any) => {
      if (!opts || !opts.where) return [...store]
      const where = opts.where
      return store.filter((e) => Object.entries(where).every(([k, v]) => matches(v, e[k])))
    },
    save: async (e: any) => {
      if (!e.id) e.id = store.length + 1
      if (!e.public_id) e.public_id = `conv-${store.length + 1}`
      if (!e.created_at) e.created_at = new Date()
      if (!e.updated_at) e.updated_at = new Date()
      const idx = store.findIndex((x) => x.id === e.id)
      if (idx >= 0) store[idx] = e
      else store.push(e)
      return e
    },
    create: (dto: any) => ({ ...dto }),
    delete: async (opts: any) => {
      let where = opts
      if (opts && opts.where) where = opts.where
      const before = store.length
      const kept = store.filter((e) => {
        let match = true
        for (const [k, v] of Object.entries(where)) if (e[k] !== v) { match = false; break }
        return !match
      })
      store.length = 0
      store.push(...kept)
      return { affected: before - kept.length }
    },
    count: async (opts: any) => {
      if (!opts || !opts.where) return store.length
      const where = opts.where
      return store.filter((e) => Object.entries(where).every(([k, v]) => matches(v, e[k]))).length
    },
    [Symbol.for('store')]: store,
  } as any
}

function makeQb(items: any[]) {
  const qb: any = {
    where: () => qb,
    andWhere: () => qb,
    orderBy: () => qb,
    addOrderBy: () => qb,
    take: () => qb,
    getMany: async () => [...items],
    innerJoin: () => qb,
  }
  return qb
}

function makeService(overrides: any = {}) {
  const conversationStore: any[] = overrides.conversations ?? []
  const messageStore: any[] = overrides.messages ?? []
  const attachmentStore: any[] = overrides.attachments ?? []
  const readStore: any[] = overrides.reads ?? []
  const userStore: any[] = overrides.users ?? []
  const postStore: any[] = overrides.posts ?? []
  const blockStore: any[] = overrides.blocks ?? []
  const privacyStore: any[] = overrides.privacy ?? []
  const followStore: any[] = overrides.follows ?? []
  const reactionStore: any[] = []
  const queryCalls: any[] = []
  const uploadCalls: any[][] = []
  let promotionSequence = 0

  const conversationRepository = repo(conversationStore)
  const messageRepository = repo(messageStore)
  // Add createQueryBuilder support for markAsRead/getUnreadCount
  messageRepository.createQueryBuilder = (alias: string) => {
    const state: any = { cid: null, otherId: null, userId: null }
    const qb: any = {
      where: (cond: string, params: any) => {
        if (params?.cid !== undefined) state.cid = params.cid
        if (params?.conversation_id !== undefined) state.cid = params.conversation_id
        return qb
      },
      andWhere: (cond: string, params: any) => {
        if (params?.otherId !== undefined) state.otherId = params.otherId
        if (params?.userId !== undefined) state.userId = params.userId
        return qb
      },
      innerJoin: () => qb,
      getMany: async () => {
        return messageStore.filter((m) => {
          if (state.cid !== null && m.conversation_id !== state.cid) return false
          if (state.otherId !== null && m.sender_id !== state.otherId) return false
          if (state.userId !== null && m.sender_id === state.userId) return false
          if (m.read_at !== null) return false
          if (m.deleted_at !== null) return false
          if (m.status === 'unsent') return false
          return true
        })
      },
      getCount: async () => {
        return messageStore.filter((m) => {
          if (state.userId !== null) {
            // conversation participant check skipped in mock; count messages from others unread
          }
          if (m.sender_id === state.userId) return false
          if (m.read_at !== null) return false
          if (m.deleted_at !== null) return false
          if (m.status === 'unsent') return false
          return true
        }).length
      },
    }
    return qb
  }
  const attachmentRepository = repo(attachmentStore)
  const conversationReadRepository = repo(readStore)
  const userRepository = repo(userStore)
  const postRepository = repo(postStore)
  const blockRepository = repo(blockStore)
  const privacyRepository = repo(privacyStore)
  const followRepository = repo(followStore)

  const manager = {
    getRepository: (entity: any) => {
      if (entity === Conversation || entity?.name === 'Conversation') return conversationRepository
      if (entity === Message || entity?.name === 'Message') return messageRepository
      if (entity === User || entity?.name === 'User') return userRepository
      if (entity?.name === 'MessageAttachment') return attachmentRepository
      if (entity?.name === 'ConversationRead') return conversationReadRepository
      return repo([])
    },
  }

  const dataSource = {
    transaction: async (callback: any) => {
      const snapshots = new Map<any[], any[]>([
        [conversationStore, structuredClone(conversationStore)],
        [messageStore, structuredClone(messageStore)],
        [attachmentStore, structuredClone(attachmentStore)],
        [readStore, structuredClone(readStore)],
      ])
      let result: any
      try {
        result = await callback(manager)
      } catch (err) {
        for (const [store, snapshot] of snapshots) {
          store.splice(0, store.length, ...snapshot)
        }
        throw err
      }
      if (overrides.errorAfterCommit) throw new Error('connection lost after commit')
      return result
    },
    createQueryBuilder: (entity: any) => {
      if (entity && entity.name === 'Conversation') return makeQb(conversationStore)
      if (entity && entity.name === 'Message') {
        const qb: any = {
          leftJoinAndSelect: () => qb,
          where: (cond: string, params: any) => { qb._cid = params?.cid; return qb },
          andWhere: (cond: string, params: any) => { qb._cursor = params; return qb },
          orderBy: () => qb,
          addOrderBy: () => qb,
          take: () => qb,
          getMany: async () => {
            let out = messageStore.filter((m) => !qb._cid || m.conversation_id === qb._cid)
            if (qb._cursor && qb._cursor.ca) {
              const ca = new Date(qb._cursor.ca).getTime()
              const id = qb._cursor.id
              out = out.filter((m) => {
                const t = new Date(m.created_at).getTime()
                if (t < ca) return true
                if (t === ca && m.id < id) return true
                return false
              })
            }
            // sort DESC by created_at then id
            out = out.sort((a, b) => {
              const ta = new Date(a.created_at).getTime()
              const tb = new Date(b.created_at).getTime()
              if (tb !== ta) return tb - ta
              return b.id - a.id
            })
            return out
          },
        }
        return qb
      }
      return makeQb([])
    },
    getRepository: (entity: any) => {
      if (entity === Follow || entity === 'follows' || entity?.name === 'Follow') return followRepository
      if (entity === UserPrivacySettings || entity === 'UserPrivacySettings' || entity?.name === 'UserPrivacySettings') return privacyRepository
      if (entity === 'blocks') return blockRepository
      return repo([])
    },
    query: async (sql: string, params: any[] = []) => {
      queryCalls.push({ sql, params })
      if (sql.includes('INSERT INTO message_reactions')) {
        const [messageId, userId, reaction] = params
        const existingIndex = reactionStore.findIndex((row) => row.message_id === messageId && row.user_id === userId)
        if (existingIndex >= 0) reactionStore[existingIndex].reaction = reaction
        else reactionStore.push({ message_id: messageId, user_id: userId, reaction })
      }
      if (sql.includes('DELETE FROM message_reactions')) {
        const [messageId, userId] = params
        const index = reactionStore.findIndex((row) => row.message_id === messageId && row.user_id === userId)
        if (index >= 0) reactionStore.splice(index, 1)
      }
      return []
    },
  } as any

  const configService = { get: () => undefined } as any
  const storageService = {
    deleteObject: async () => undefined,
    buildObjectKey: (u: any, p: any, f: any) => `k/${u}/${p}/${f}`,
    presignUpload: async (key: string, mimeType: string, expiresIn: number, ifNoneMatch?: boolean) => {
      uploadCalls.push([key, mimeType, expiresIn, ifNoneMatch])
      return { url: `https://storage.test/${key}`, method: 'PUT', objectKey: key, expiresIn: 900, mimeType }
    },
    headObject: overrides.headObject ?? (async () => ({ exists: false })),
    promoteAttachment: overrides.promoteAttachment ?? (async (sourceKey: string, userId: number) => ({
      storageKey: `chat-media/${userId}/immutable-${++promotionSequence}`,
      etag: `etag-${promotionSequence}`,
    })),
  } as any
  const notificationsService = { createNotification: async () => null } as any
  const redisMock = overrides.redis ?? { get: async () => null, set: async () => 'OK', del: async () => 1, connect: async () => {}, disconnect: () => undefined } as any

  const service = new MessagingService(
    conversationRepository,
    messageRepository,
    attachmentRepository,
    conversationReadRepository,
    userRepository,
    postRepository,
    blockRepository,
    dataSource,
    configService,
    storageService,
    notificationsService,
    redisMock,
  )
  return { service, conversationStore, messageStore, attachmentStore, readStore, userStore, postStore, blockStore, privacyStore, followStore, reactionStore, queryCalls, uploadCalls, storageService, conversationRepository, messageRepository, attachmentRepository, userRepository }
}

const U1 = 1, U2 = 2

describe('MessagingService', () => {
  test('shutdown leaves an injected Redis client connected', () => {
    let disconnected = false
    const redis = { get: async () => null, set: async () => 'OK', del: async () => 1, disconnect: () => { disconnected = true } }
    const { service } = makeService({ redis })
    service.onModuleDestroy()
    assert.strictEqual(disconnected, false)
  })

  test('createOrGetConversation creates a new conversation', async () => {
    const { service, userStore, conversationStore } = makeService({ users: [makeUser(U1), makeUser(U2)] })
    const conv = await service.createOrGetConversation(U1, { participantId: 'user-2' })
    assert.ok(conv.id)
    assert.strictEqual(conv.otherParticipant.username, 'user2')
    assert.strictEqual(conversationStore.length, 1)
  })

  test('createOrGetConversation retrieves existing (no duplicate)', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service, conversationStore } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    const conv = await service.createOrGetConversation(U1, { participantId: 'user-2' })
    assert.strictEqual(conv.id, 'conv-1')
    assert.strictEqual(conversationStore.length, 1)
  })

  test('createOrGetConversation prevents self-conversation', async () => {
    const { service } = makeService({ users: [makeUser(U1)] })
    await assert.rejects(() => service.createOrGetConversation(U1, { participantId: 'user-1' }), /yourself/)
  })

  test('createOrGetConversation blocked users cannot message', async () => {
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], blocks: [{ blocker_id: U1, blocked_id: U2 }] })
    await assert.rejects(() => service.createOrGetConversation(U1, { participantId: 'user-2' }), /Cannot message/)
  })

  test('getConversations returns participant conversations', async () => {
    const conv0 = makeConversation(1, 1, 2, { last_message_at: new Date() })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    const result = await service.getConversations(U1, {})
    assert.strictEqual(result.items.length, 1)
    assert.strictEqual(result.items[0].id, 'conv-1')
  })

  test('sendMessage sends text message and updates conversation', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service, messageStore, conversationStore } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    const msg = await service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'Hello' })
    assert.strictEqual(msg.type, 'TEXT')
    assert.strictEqual(msg.content, 'Hello')
    assert.strictEqual(messageStore.length, 1)
    assert.ok(conv0.last_message_id)
  })

  test('sendMessage rejects empty text', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: '' }), /empty/)
  })

  test('sendMessage shared post validates visibility', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const post = { id: 10, public_id: 'post-1', user_id: U2, status: 'published', visibility: 'public', deleted_at: null } as any
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], posts: [post] })
    const msg = await service.sendMessage(U1, 'conv-1', { type: 'SHARED_POST', sharedPostId: 'post-1' })
    assert.strictEqual(msg.type, 'SHARED_POST')
    assert.strictEqual(msg.sharedPostId, 'post-1')
  })

  test('sendMessage shared post rejects unavailable post', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'SHARED_POST', sharedPostId: 'nope' }), /not available/)
  })

  test('getMessages returns messages oldest-first', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { content: 'first', created_at: new Date(Date.now() - 1000) })
    const m2 = makeMessage(2, 1, U2, { content: 'second', created_at: new Date() })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1, m2] })
    const result = await service.getMessages(U1, 'conv-1', {})
    assert.strictEqual(result.items.length, 2)
    assert.strictEqual(result.items[0].content, 'first')
    assert.strictEqual(result.items[1].content, 'second')
  })

  test('unsent message history and previews withhold content and attachments', async () => {
    const conversation = makeConversation(1, U1, U2, { last_message_id: 1 })
    const message = makeMessage(1, 1, U1, {
      type: 'SHARED_VIDEO',
      content: 'private caption',
      status: 'unsent',
      shared_post: { public_id: 'post-secret' },
    })
    const { service } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [conversation],
      messages: [message],
      attachments: [{
        id: 1,
        public_id: 'attachment-secret',
        message_id: 1,
        media_type: 'video',
        storage_key: 'chat-media/1/private',
        mime_type: 'video/mp4',
        file_size_bytes: 12,
        display_order: 0,
      }],
    })
    const history = await service.getMessages(U1, 'conv-1', {})
    assert.strictEqual(history.items[0].content, null)
    assert.strictEqual(history.items[0].sharedPostId, null)
    assert.deepStrictEqual(history.items[0].attachments, [])
    const preview = await service.getConversation(U1, 'conv-1')
    assert.strictEqual(preview.lastMessage.content, null)
    assert.strictEqual(preview.lastMessage.sharedPostId, null)
    assert.deepStrictEqual(preview.lastMessage.attachments, [])
  })

  test('getMessages rejects non-participant', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2), makeUser(3)], conversations: [conv0] })
    await assert.rejects(() => service.getMessages(3, 'conv-1', {}), /not a participant/)
  })

  test('editMessage edits own text within window', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { content: 'old' })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1] })
    const edited = await service.editMessage(U1, 'msg-1', { content: 'new' })
    assert.strictEqual(edited.content, 'new')
  })

  test('editMessage rejects non-owner', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { content: 'old' })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1] })
    await assert.rejects(() => service.editMessage(U2, 'msg-1', { content: 'x' }), /own messages/)
  })

  test('deleteMessage soft deletes own message', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { content: 'bye' })
    const { service, messageStore } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1] })
    const res = await service.deleteMessage(U1, 'msg-1')
    assert.strictEqual(res.success, true)
    assert.ok(m1.deleted_at)
  })

  test('deleteMessage rejects non-owner', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { content: 'bye' })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1] })
    await assert.rejects(() => service.deleteMessage(U2, 'msg-1'), /own messages/)
  })

  test('markAsRead marks unread messages from other as read', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U2, { read_at: null })
    const m2 = makeMessage(2, 1, U2, { read_at: null })
    const unsent = makeMessage(3, 1, U2, { read_at: null, status: 'unsent' })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1, m2, unsent] })
    const res = await service.markAsRead(U1, 'conv-1')
    assert.strictEqual(res.success, true)
    assert.strictEqual(res.readCount, 2)
    assert.ok(m1.read_at)
    assert.ok(m2.read_at)
    assert.strictEqual(unsent.read_at, null)
  })

  test('markAsRead does not mark own messages', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U1, { read_at: null })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1] })
    const res = await service.markAsRead(U1, 'conv-1')
    assert.strictEqual(res.readCount, 0)
    assert.strictEqual(m1.read_at, null)
  })

  test('getUnreadCount counts unread from others', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const m1 = makeMessage(1, 1, U2, { read_at: null })
    const m2 = makeMessage(2, 1, U2, { read_at: new Date() })
    const m3 = makeMessage(3, 1, U1, { read_at: null })
    const unsent = makeMessage(4, 1, U2, { read_at: null, status: 'unsent' })
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0], messages: [m1, m2, m3, unsent] })
    const res = await service.getUnreadCount(U1)
    assert.strictEqual(res.unreadCount, 1)
  })

  test('deleteConversation archives for participant', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    const res = await service.deleteConversation(U1, 'conv-1')
    assert.strictEqual(res.success, true)
    assert.strictEqual(conv0.archived_by_one, true)
  })

  test('SendMessageDto normalizes uppercase and lowercase message types', async () => {
    for (const type of ['text', 'TEXT', 'image', 'video', 'shared_post', 'SHARED_VIDEO']) {
      const dto = plainToInstance(SendMessageDto, {
        clientMessageId: '123e4567-e89b-12d3-a456-426614174000',
        type,
        content: 'hello',
      })
      assert.deepStrictEqual(await validate(dto), [])
      assert.strictEqual(dto.type, type.toUpperCase())
    }
    const invalid = plainToInstance(SendMessageDto, {
      clientMessageId: '123e4567-e89b-12d3-a456-426614174000',
      type: 'audio',
    })
    assert.ok((await validate(invalid)).length > 0)
  })

  test('sendMessage normalizes lowercase types and rejects unknown types', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service, messageStore } = makeService({ users: [makeUser(U1), makeUser(U2)], conversations: [conv0] })
    await service.sendMessage(U1, 'conv-1', { type: 'text', content: 'lowercase' })
    await service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'uppercase' })
    assert.deepStrictEqual(messageStore.map((message) => message.type), ['TEXT', 'TEXT'])
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'text', content: ' ' }), /empty/)
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'audio', content: 'no' }), /Invalid message type/)
    assert.strictEqual(messageStore.length, 2)
  })

  test('blocked users cannot create conversations or send in either direction', async () => {
    for (const block of [{ blocker_id: U1, blocked_id: U2 }, { blocker_id: U2, blocked_id: U1 }]) {
      const conv0 = makeConversation(1, 1, 2)
      const { service, messageStore } = makeService({
        users: [makeUser(U1), makeUser(U2)],
        conversations: [conv0],
        blocks: [block],
      })
      await assert.rejects(() => service.createOrGetConversation(U1, { recipientId: 'user-2' }), /Cannot message/)
      await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'blocked' }), /Cannot message/)
      assert.strictEqual(messageStore.length, 0)
    }
  })

  test('private-account policy requires an accepted follow at creation and send', async () => {
    const conv0 = makeConversation(1, 1, 2)
    const { service, messageStore } = makeService({
      users: [makeUser(U1), makeUser(U2, { is_private: false })],
      conversations: [conv0],
      privacy: [{ user_id: U2, is_private: true, who_can_message: 'everyone' }],
    })
    await assert.rejects(() => service.createOrGetConversation(U1, { recipientId: 'user-2' }), /Cannot message/)
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'not followed' }), /Cannot message/)
    assert.strictEqual(messageStore.length, 0)
  })

  test('private-account policy rejects pending follows and accepts accepted follows', async () => {
    const privacy = [{ user_id: U2, is_private: true, who_can_message: 'everyone' }]
    const pending = makeService({
      users: [makeUser(U1), makeUser(U2)],
      privacy,
      follows: [{ follower_id: U1, following_id: U2, status: 'pending' }],
    })
    await assert.rejects(() => pending.service.createOrGetConversation(U1, { recipientId: 'user-2' }), /Cannot message/)

    const reverseFollow = makeService({
      users: [makeUser(U1), makeUser(U2)],
      privacy,
      follows: [{ follower_id: U2, following_id: U1, status: 'accepted' }],
    })
    await assert.rejects(() => reverseFollow.service.createOrGetConversation(U1, { recipientId: 'user-2' }), /Cannot message/)

    const accepted = makeService({
      users: [makeUser(U1), makeUser(U2)],
      privacy,
      follows: [{ follower_id: U1, following_id: U2, status: 'accepted' }],
    })
    const conversation = await accepted.service.createOrGetConversation(U1, { recipientId: 'user-2' })
    const message = await accepted.service.sendMessage(U1, conversation.id, { type: 'TEXT', content: 'followed' })
    assert.strictEqual(message.content, 'followed')
  })

  test('followers and no_one message policies are enforced for public accounts', async () => {
    const followersPolicy = [{ user_id: U2, is_private: false, who_can_message: 'followers' }]
    const notFollowing = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      privacy: followersPolicy,
    })
    await assert.rejects(() => notFollowing.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /Cannot message/)

    const following = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      privacy: followersPolicy,
      follows: [{ follower_id: U1, following_id: U2, status: 'accepted' }],
    })
    assert.strictEqual((await following.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'yes' })).content, 'yes')

    const noOne = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      privacy: [{ user_id: U2, is_private: false, who_can_message: 'no_one' }],
      follows: [{ follower_id: U1, following_id: U2, status: 'accepted' }],
    })
    await assert.rejects(() => noOne.service.createOrGetConversation(U1, { recipientId: 'user-2' }), /Cannot message/)
    await assert.rejects(() => noOne.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /Cannot message/)

    const unknownPolicy = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      privacy: [{ user_id: U2, is_private: false, who_can_message: 'sometimes' }],
    })
    await assert.rejects(() => unknownPolicy.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /Cannot message/)
  })

  test('privacy settings override legacy user privacy fields when present', async () => {
    const { service } = makeService({
      users: [makeUser(U1), makeUser(U2, { is_private: true })],
      privacy: [{ user_id: U2, is_private: false, who_can_message: 'everyone' }],
    })
    const conversation = await service.createOrGetConversation(U1, { recipientId: 'user-2' })
    assert.strictEqual(conversation.otherParticipant.id, 'user-2')
  })

  test('send and membership access reject inactive conversations and accounts', async () => {
    const inactiveConversation = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2, { status: 'closed' })],
    })
    await assert.rejects(() => inactiveConversation.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /not active/)
    await assert.rejects(() => inactiveConversation.service.createOrGetConversation(U1, { recipientId: 'user-2' }), /not active/)

    const inactiveSender = makeService({
      users: [makeUser(U1, { account_status: 'suspended' }), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => inactiveSender.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /not active/)

    const suspended = makeService({
      users: [makeUser(U1), makeUser(U2, { account_status: 'suspended' })],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => suspended.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /not active/)
    await assert.rejects(() => suspended.service.archiveConversation(U1, 'conv-1'), /not active/)

    const deleted = makeService({
      users: [makeUser(U1), makeUser(U2, { deleted_at: new Date() })],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => deleted.service.sendMessage(U1, 'conv-1', { type: 'TEXT', content: 'no' }), /not active/)
  })

  test('shared posts normalize lowercase type and require viewer visibility', async () => {
    const post = { id: 10, public_id: 'post-1', user_id: 3, status: 'published', visibility: 'followers_only', deleted_at: null } as any
    const users = [makeUser(U1), makeUser(U2), makeUser(3)]
    const notFollowing = makeService({
      users,
      conversations: [makeConversation(1, 1, 2)],
      posts: [post],
    })
    await assert.rejects(() => notFollowing.service.sendMessage(U1, 'conv-1', { type: 'shared_post', sharedPostId: 'post-1' }), /not available/)

    const recipientNotFollowing = makeService({
      users,
      conversations: [makeConversation(1, 1, 2)],
      posts: [post],
      follows: [{ follower_id: U1, following_id: 3, status: 'accepted' }],
    })
    await assert.rejects(() => recipientNotFollowing.service.sendMessage(U1, 'conv-1', { type: 'shared_post', sharedPostId: 'post-1' }), /Recipient cannot view/)

    const bothFollowing = makeService({
      users,
      conversations: [makeConversation(1, 1, 2)],
      posts: [post],
      follows: [
        { follower_id: U1, following_id: 3, status: 'accepted' },
        { follower_id: U2, following_id: 3, status: 'accepted' },
      ],
    })
    const message = await bothFollowing.service.sendMessage(U1, 'conv-1', { type: 'shared_post', sharedPostId: 'post-1' })
    assert.strictEqual(message.type, 'SHARED_POST')
    assert.strictEqual(message.sharedPostId, 'post-1')
  })

  test('owner-only private posts cannot be shared with another participant', async () => {
    const post = { id: 10, public_id: 'post-1', user_id: U1, status: 'published', visibility: 'private', deleted_at: null } as any
    const { service, messageStore } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      posts: [post],
    })
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { type: 'SHARED_POST', sharedPostId: 'post-1' }), /Recipient cannot view/)
    assert.strictEqual(messageStore.length, 0)
  })

  test('message attachments reject foreign traversal missing and reused keys', async () => {
    const foreign = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => foreign.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/2/owned-by-other', mediaType: 'image' }],
    }), /not owned/)
    await assert.rejects(() => foreign.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/../chat/2/escape', mediaType: 'image' }],
    }), /not owned/)
    assert.strictEqual(foreign.messageStore.length, 0)

    const missing = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => missing.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/not-uploaded', mediaType: 'image' }],
    }), /not been uploaded/)

    const reused = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      attachments: [{ id: 1, message_id: 9, storage_key: 'chat/1/already-used', media_type: 'image' }],
      headObject: async () => ({ exists: true, contentLength: 10, contentType: 'image/jpeg' }),
    })
    await assert.rejects(() => reused.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/already-used', mediaType: 'image' }],
    }), /already been used/)
  })

  test('message attachments reject duplicates excess entries and media mismatches', async () => {
    const { service, messageStore } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      headObject: async (key: string) => ({
        exists: true,
        contentLength: 10,
        contentType: key.includes('video') ? 'video/mp4' : 'image/jpeg',
      }),
    })
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [
        { storageKey: 'chat/1/duplicate', mediaType: 'image' },
        { storageKey: 'chat/1/duplicate', mediaType: 'image' },
      ],
    }), /Duplicate attachment/)
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: Array.from({ length: 11 }, (_, index) => ({ storageKey: `chat/1/image-${index}`, mediaType: 'image' })),
    }), /Too many attachments/)
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/video-file', mediaType: 'video' }],
    }), /does not match the message type/)
    assert.strictEqual(messageStore.length, 0)
  })

  test('message attachments verify storage metadata and use authoritative size', async () => {
    const { service, attachmentStore } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      headObject: async () => ({ exists: true, contentLength: 1234, contentType: 'image/jpeg' }),
    })
    const message = await service.sendMessage(U1, 'conv-1', {
      type: 'image',
      attachments: [{ storageKey: 'chat/1/uploaded-image', mediaType: 'image', mimeType: 'IMAGE/JPEG', size: 999999 }],
    })
    assert.strictEqual(message.type, 'IMAGE')
    assert.strictEqual(message.attachments[0].size, 1234)
    assert.strictEqual(attachmentStore[0].file_size_bytes, 1234)
    assert.match(attachmentStore[0].storage_key, /^chat-media\/1\/immutable-/)
    assert.strictEqual(attachmentStore[0].source_storage_key, 'chat/1/uploaded-image')
    assert.notStrictEqual(message.attachments[0].storageKey, 'chat/1/uploaded-image')

    const mismatch = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      headObject: async () => ({ exists: true, contentLength: 1234, contentType: 'video/mp4' }),
    })
    await assert.rejects(() => mismatch.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/mismatch', mediaType: 'image', mimeType: 'image/jpeg' }],
    }), /does not match/)

    const noStoredMime = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      headObject: async () => ({ exists: true, contentLength: 1234 }),
    })
    await assert.rejects(() => noStoredMime.service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/no-stored-mime', mediaType: 'image', mimeType: 'image/jpeg' }],
    }), /could not be verified/)
  })

  test('attachment presign stays in the sender namespace and validates MIME type', async () => {
    const { service, uploadCalls } = makeService({ users: [makeUser(U1), makeUser(U2)] })
    const upload = await service.presignAttachmentUpload(U1, 'IMAGE/JPEG', 'image')
    assert.strictEqual(uploadCalls[0][2], 900)
    assert.strictEqual(uploadCalls[0][3], true)
    assert.match(upload.storageKey, /^chat\/1\//)
    assert.strictEqual(upload.objectKey, upload.storageKey)
    await assert.rejects(() => service.presignAttachmentUpload(U1, 'text/plain', 'image'), /Unsupported/)
    await assert.rejects(() => service.presignAttachmentUpload(U1, 'image/jpeg', 'audio' as any), /Invalid attachment/)
  })

  test('reactions and removals cannot target another conversation', async () => {
    const conv1 = makeConversation(1, 1, 2)
    const conv2 = makeConversation(2, 2, 3)
    const msg1 = makeMessage(1, 1, U1)
    const msg2 = makeMessage(2, 2, U2)
    const { service, queryCalls } = makeService({
      users: [makeUser(U1), makeUser(U2), makeUser(3)],
      conversations: [conv1, conv2],
      messages: [msg1, msg2],
    })
    await assert.rejects(() => service.addReaction(U1, 'msg-2', '👍'), /not a participant/)
    await assert.rejects(() => service.removeReaction(U1, 'msg-2'), /not a participant/)
    assert.strictEqual(queryCalls.length, 0)
  })

  test('participants can add and remove reactions only on available messages', async () => {
    const msg1 = makeMessage(1, 1, U1)
    const { service, reactionStore } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, 1, 2)],
      messages: [msg1],
    })
    await service.addReaction(U2, 'msg-1', ' 👍 ')
    assert.strictEqual(reactionStore[0].reaction, '👍')
    await service.removeReaction(U2, 'msg-1')
    assert.strictEqual(reactionStore.length, 0)
    await assert.rejects(() => service.addReaction(U2, 'msg-1', ''), /Invalid reaction/)

    msg1.status = 'unsent'
    await assert.rejects(() => service.addReaction(U2, 'msg-1', '👍'), /not available/)
  })

  test('membership mutations reject non-participants before writing', async () => {
    const { service, queryCalls } = makeService({
      users: [makeUser(U1), makeUser(U2), makeUser(3)],
      conversations: [makeConversation(1, 1, 2)],
    })
    await assert.rejects(() => service.archiveConversation(3, 'conv-1'), /not a participant/)
    await assert.rejects(() => service.restoreConversation(3, 'conv-1'), /not a participant/)
    await assert.rejects(() => service.muteConversation(3, 'conv-1', null), /not a participant/)
    await assert.rejects(() => service.pinConversation(3, 'conv-1', true), /not a participant/)
    await assert.rejects(() => service.markAsRead(3, 'conv-1'), /not a participant/)
    assert.strictEqual(await service.isParticipant(3, 'conv-1'), false)
    assert.strictEqual(queryCalls.length, 0)
  })

  test('idempotency cannot return a message from another conversation', async () => {
    const clientMessageId = '123e4567-e89b-12d3-a456-426614174000'
    const existing = makeMessage(1, 1, U1, { client_message_id: clientMessageId })
    const { service, messageStore } = makeService({
      users: [makeUser(U1), makeUser(U2), makeUser(3)],
      conversations: [makeConversation(1, 1, 2), makeConversation(2, 1, 3)],
      messages: [existing],
    })
    await assert.rejects(() => service.sendMessage(U1, 'conv-2', { clientMessageId, type: 'TEXT', content: 'wrong conversation' }), /another conversation/)
    assert.strictEqual(messageStore.length, 1)
    const duplicate = await service.sendMessage(U1, 'conv-1', { clientMessageId, type: 'text', content: 'hi' })
    assert.strictEqual(duplicate.id, 'msg-1')
    assert.strictEqual(messageStore.length, 1)
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', { clientMessageId, type: 'TEXT', content: 'changed' }), /different message/)
  })

  test('successful attachment commit deletes only the staging source objects', async () => {
    const { service, storageService } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, U1, U2)],
      headObject: async () => ({ exists: true, contentLength: 12, contentType: 'image/jpeg' }),
    })
    const deletedKeys: string[] = []
    storageService.deleteObject = async (key: string) => { deletedKeys.push(key) }
    await service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/upload.jpg', mediaType: 'image' }],
    })
    assert.deepStrictEqual(deletedKeys, ['chat/1/upload.jpg'])
  })

  test('send rolls back the message conversation update and read row when attachments fail', async () => {
    const conversation = makeConversation(1, U1, U2)
    const { service, messageStore, readStore, attachmentRepository, storageService } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [conversation],
      headObject: async () => ({ exists: true, contentLength: 12, contentType: 'image/jpeg' }),
    })
    const deletedKeys: string[] = []
    storageService.deleteObject = async (key: string) => { deletedKeys.push(key) }
    attachmentRepository.save = async () => { throw new Error('attachment write failed') }
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      clientMessageId: '123e4567-e89b-12d3-a456-426614174001',
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/upload.jpg', mediaType: 'image' }],
    }), /attachment write failed/)
    assert.strictEqual(messageStore.length, 0)
    assert.strictEqual(readStore.length, 0)
    assert.strictEqual(conversation.last_message_id, null)
    assert.strictEqual(conversation.last_message_at, null)
    assert.strictEqual(deletedKeys.length, 1)
    assert.match(deletedKeys[0], /^chat-media\/1\/immutable-/)
  })

  test('an uncertain commit retains both source and promoted objects', async () => {
    const { service, messageStore, attachmentStore, storageService } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, U1, U2)],
      headObject: async () => ({ exists: true, contentLength: 12, contentType: 'image/jpeg' }),
      errorAfterCommit: true,
    })
    const deletedKeys: string[] = []
    storageService.deleteObject = async (key: string) => { deletedKeys.push(key) }
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [{ storageKey: 'chat/1/upload.jpg', mediaType: 'image' }],
    }), /connection lost after commit/)
    assert.strictEqual(messageStore.length, 1)
    assert.strictEqual(attachmentStore.length, 1)
    assert.match(attachmentStore[0].storage_key, /^chat-media\/1\/immutable-/)
    assert.deepStrictEqual(deletedKeys, [])
  })

  test('failed attachment promotion cleans up objects already promoted', async () => {
    const deletedKeys: string[] = []
    const { service, messageStore, storageService } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      conversations: [makeConversation(1, U1, U2)],
      headObject: async () => ({ exists: true, contentLength: 12, contentType: 'image/jpeg' }),
      promoteAttachment: async (sourceKey: string, userId: number) => {
        if (sourceKey.endsWith('second.jpg')) throw new Error('copy failed')
        return { storageKey: `chat-media/${userId}/first-promoted`, etag: 'etag' }
      },
    })
    storageService.deleteObject = async (key: string) => { deletedKeys.push(key) }
    await assert.rejects(() => service.sendMessage(U1, 'conv-1', {
      type: 'IMAGE',
      attachments: [
        { storageKey: 'chat/1/first.jpg', mediaType: 'image' },
        { storageKey: 'chat/1/second.jpg', mediaType: 'image' },
      ],
    }), /copy failed/)
    assert.deepStrictEqual(deletedKeys, ['chat-media/1/first-promoted'])
    assert.strictEqual(messageStore.length, 0)
  })

  test('chat settings reject invalid message policies', async () => {
    const { service, privacyStore } = makeService({
      users: [makeUser(U1), makeUser(U2)],
      privacy: [{ user_id: U1, is_private: false, who_can_message: 'everyone' }],
    })
    await assert.rejects(() => service.updateChatSettings(U1, { who_can_message: 'sometimes' }), /Invalid/)
    await service.updateChatSettings(U1, { who_can_message: 'followers' })
    assert.strictEqual(privacyStore[0].who_can_message, 'followers')
  })
})
