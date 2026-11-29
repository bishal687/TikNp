import { test, describe } from 'node:test'
import assert from 'node:assert'
import { GUARDS_METADATA } from '@nestjs/common/constants'
import { OptionalJwtAuthGuard } from '../src/auth/guards/optional-jwt-auth.guard'
import { LiveSessionsService } from '../src/live/services/live-sessions.service'
import { LiveController } from '../src/live/controllers/live.controller'
import { LiveGateway } from '../src/live/live.gateway'
import { LiveSessionStatus } from '../src/live/enums/live.enums'
import { createHmac } from 'node:crypto'

const ACCESS_SECRET = 'test-access-secret-0123456789abcdef'
const REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef'
const MEDIA_READ_SECRET = createHmac('sha256', ACCESS_SECRET).update('tiknp:live-read:v1').digest('hex')

function matches(row: any, where: any): boolean {
  if (Array.isArray(where)) return where.some((condition) => matches(row, condition))
  return Object.entries(where ?? {}).every(([key, value]) => String(row[key]) === String(value))
}

function repo(rows: any[] = []) {
  return {
    rows,
    findOne: async ({ where }: any) => rows.find((row) => matches(row, where)) ?? null,
    find: async ({ where }: any = {}) => rows.filter((row) => matches(row, where)),
    count: async () => rows.length,
  } as any
}

function makeService(overrides: any = {}) {
  const session = {
    id: '1',
    public_id: 'session-1',
    creator_id: '2',
    status: LiveSessionStatus.LIVE,
    visibility: 'public',
    stream_path: 'live/session-1',
    ...overrides.session,
  }
  const tokens = new Map<string, any>()
  const signOptions: any[] = []
  let sequence = 0
  const jwt = {
    sign: (payload: any, options: any) => {
      assert.strictEqual(options.secret, MEDIA_READ_SECRET)
      assert.notStrictEqual(options.secret, ACCESS_SECRET)
      assert.ok(options.expiresIn >= 30 && options.expiresIn <= 300)
      signOptions.push(options)
      const token = `read-${++sequence}`
      tokens.set(token, payload)
      return token
    },
    verify: (token: string, options: any) => {
      assert.strictEqual(options.secret, MEDIA_READ_SECRET)
      assert.notStrictEqual(options.secret, ACCESS_SECRET)
      if (overrides.expired) throw new Error('expired')
      const payload = tokens.get(token)
      if (!payload) throw new Error('invalid')
      return payload
    },
  }
  const config = {
    get: (key: string) => key === 'auth.jwtAccessSecret' ? ACCESS_SECRET
      : key === 'auth.jwtRefreshSecret' ? REFRESH_SECRET
        : key === 'mediamtx.readTokenTtlSeconds' ? overrides.ttl ?? 120
          : undefined,
  } as any
  const privacy = repo(overrides.privacy ?? [])
  const dataSource = { getRepository: () => privacy } as any
  const media = {
    getEndpointConfiguration: () => ({ publicWebrtcBaseUrl: 'https://media.test', publicHlsBaseUrl: 'https://media.test' }),
    getIceServers: () => [],
  } as any
  const users = repo(overrides.users ?? [
    { id: 2, account_status: 'active', is_private: false, deleted_at: null },
    { id: 3, account_status: 'active', is_private: false, deleted_at: null },
  ])
  const blocks = repo(overrides.blocks ?? [])
  const follows = repo(overrides.follows ?? [])
  const sessions = repo(overrides.sessions ?? [session])
  const service = new LiveSessionsService(
    sessions, repo(), repo(), repo(), users,
    follows, blocks,
    media, {} as any, {} as any, dataSource, null, config, jwt,
  )
  return { service, session, sessions, tokens, signOptions, users, blocks, follows }
}

function makeListingService(rows: any[], overrides: any = {}) {
  const result = makeService({ ...overrides, sessions: rows })
  result.sessions.createQueryBuilder = () => {
    let visibility: string | undefined
    let status: string | undefined
    let offset = 0
    let limit = rows.length
    const qb: any = {
      leftJoinAndSelect: () => qb,
      where: (sql: string, params: any) => {
        if (sql.includes('s.visibility')) visibility = params.visibility
        return qb
      },
      andWhere: (sql: string, params: any) => {
        if (sql.includes('s.status =')) status = params.status ?? params.live
        return qb
      },
      orderBy: () => qb,
      addOrderBy: () => qb,
      skip: (value: number) => { offset = value; return qb },
      take: (value: number) => { limit = value; return qb },
      getMany: async () => rows
        .filter((row) => (!visibility || row.visibility === visibility) && (!status || row.status === status))
        .slice(offset, offset + limit),
    }
    return qb
  }
  return result
}

function tokenFor(tokens: Map<string, any>, overrides: any = {}) {
  const token = [...tokens.keys()][0]
  tokens.set(token, { sub: 0, purpose: 'live-read', sessionId: 'session-1', mediaPath: 'live/session-1', ...overrides })
  return token
}

describe('Phase 0 LIVE media authorization', () => {
  test('playback issues short-lived read tokens without publisher capability', async () => {
    const { service, tokens } = makeService()
    const playback = await service.playback('session-1', undefined, '3')
    assert.strictEqual(tokens.size, 1)
    const payload = [...tokens.values()][0]
    assert.strictEqual(payload.purpose, 'live-read')
    assert.strictEqual(payload.sub, 3)
    assert.strictEqual(payload.sessionId, 'session-1')
    assert.strictEqual(payload.mediaPath, 'live/session-1')
    assert.ok(playback.options.every((option: any) => option.url.includes('token=read-1')))
    assert.ok(playback.options.every((option: any) => !JSON.stringify(option).includes('publish')))
  })

  test('read authorization requires a valid purpose session and path-bound token', async () => {
    const missing = makeService()
    assert.deepStrictEqual(await missing.service.authorizeRead('live/session-1'), { allowed: false, reason: 'token_required' })
    for (const override of [
      { purpose: 'access' },
      { sessionId: 'other-session' },
      { mediaPath: 'live/other-session' },
      { sub: -1 },
    ]) {
      const { service, tokens } = makeService()
      const token = tokenFor(tokens, override)
      assert.strictEqual((await service.authorizeRead('live/session-1', token)).allowed, false)
    }
    const expired = makeService({ expired: true })
    const playback = await expired.service.playback('session-1')
    const token = [...playback.options[0].url.matchAll(/token=([^&]+)/g)][0][1]
    assert.deepStrictEqual(await expired.service.authorizeRead('live/session-1', token), { allowed: false, reason: 'invalid_token' })
  })

  test('anonymous read tokens can access only public sessions', async () => {
    const publicSession = makeService()
    const playback = await publicSession.service.playback('session-1')
    const token = [...playback.options[0].url.matchAll(/token=([^&]+)/g)][0][1]
    assert.strictEqual((await publicSession.service.authorizeRead('live/session-1', token)).allowed, true)
    for (const visibility of ['private', 'followers_only']) {
      const restricted = makeService()
      await restricted.service.playback('session-1')
      restricted.session.visibility = visibility
      const restrictedToken = [...restricted.tokens.keys()][0]
      assert.deepStrictEqual(await restricted.service.authorizeRead('live/session-1', restrictedToken), { allowed: false, reason: 'access_denied' })
    }
  })

  test('private creator settings require an accepted follow and honor public overrides', async () => {
    const restricted = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    await assert.rejects(() => restricted.service.playback('session-1', 'webrtc', '3'), /not accessible/)
    restricted.follows.rows.push({ follower_id: 3, following_id: 2, status: 'accepted' })
    const restrictedPlayback = await restricted.service.playback('session-1', 'webrtc', '3')
    const restrictedToken = [...restrictedPlayback.options[0].url.matchAll(/token=([^&]+)/g)][0][1]
    assert.strictEqual((await restricted.service.authorizeRead('live/session-1', restrictedToken)).allowed, true)

    const accepted = makeService({ privacy: [{ user_id: 2, is_private: true }], follows: [{ follower_id: 3, following_id: 2, status: 'accepted' }] })
    const acceptedPlayback = await accepted.service.playback('session-1', 'webrtc', '3')
    const acceptedToken = [...acceptedPlayback.options[0].url.matchAll(/token=([^&]+)/g)][0][1]
    assert.strictEqual((await accepted.service.authorizeRead('live/session-1', acceptedToken)).allowed, true)

    const publicOverride = makeService({ users: [{ id: 2, account_status: 'active', is_private: true, deleted_at: null }, { id: 3, account_status: 'active', is_private: false, deleted_at: null }], privacy: [{ user_id: 2, is_private: false }] })
    const publicPlayback = await publicOverride.service.playback('session-1', 'webrtc', '3')
    const publicToken = [...publicPlayback.options[0].url.matchAll(/token=([^&]+)/g)][0][1]
    assert.strictEqual((await publicOverride.service.authorizeRead('live/session-1', publicToken)).allowed, true)
  })

  test('blocks inactive accounts and terminal sessions deny media reads', async () => {
    const blocked = makeService()
    await blocked.service.playback('session-1', 'webrtc', '3')
    blocked.blocks.rows.push({ blocker_id: 2, blocked_id: 3 })
    assert.strictEqual((await blocked.service.authorizeRead('live/session-1', [...blocked.tokens.keys()][0])).allowed, false)

    const inactive = makeService()
    await inactive.service.playback('session-1', 'webrtc', '3')
    inactive.users.rows.find((row: any) => String(row.id) === '3').account_status = 'suspended'
    assert.strictEqual((await inactive.service.authorizeRead('live/session-1', [...inactive.tokens.keys()][0])).allowed, false)

    const ended = makeService()
    await ended.service.playback('session-1', 'webrtc', '3')
    ended.session.status = LiveSessionStatus.ENDED
    assert.strictEqual((await ended.service.authorizeRead('live/session-1', [...ended.tokens.keys()][0])).allowed, false)
  })

  test('session listing applies requester visibility before pagination without restricted metadata', async () => {
    const users = [
      { id: 2, public_id: 'creator-public', username: 'public', account_status: 'active', is_private: false, deleted_at: null },
      { id: 3, public_id: 'viewer', username: 'viewer', account_status: 'active', is_private: false, deleted_at: null },
      { id: 4, public_id: 'creator-private', username: 'private', account_status: 'active', is_private: true, deleted_at: null },
      { id: 6, public_id: 'creator-private-session', username: 'private-session', account_status: 'active', is_private: false, deleted_at: null },
      { id: 7, public_id: 'creator-blocked', username: 'blocked', account_status: 'active', is_private: false, deleted_at: null },
      { id: 8, public_id: 'creator-inactive', username: 'inactive', account_status: 'suspended', is_private: false, deleted_at: null },
    ]
    const row = (publicId: string, creatorId: number, visibility = 'public') => ({
      id: publicId,
      public_id: publicId,
      creator_id: String(creatorId),
      creator: users.find((user) => user.id === creatorId),
      title: publicId,
      description: null,
      status: LiveSessionStatus.LIVE,
      visibility,
      stream_path: `live/${publicId}`,
    })
    const rows = [
      row('inactive-creator-session', 8),
      row('public-session', 2),
      row('blocked-session', 7),
      row('private-session', 6, 'private'),
      row('private-creator-session', 4, 'followers_only'),
    ]
    const follow = { follower_id: 3, following_id: 4, status: 'pending' }
    const { service } = makeListingService(rows, {
      users,
      follows: [follow],
      blocks: [{ blocker_id: 7, blocked_id: 3 }],
    })
    const ids = (result: any) => result.items.map((item: any) => item.id)

    assert.deepStrictEqual(ids(await service.listSessions()), ['public-session', 'blocked-session'])
    assert.deepStrictEqual(ids(await service.listSessions({ limit: 1 })), ['public-session'])
    assert.deepStrictEqual(ids(await service.listSessions({ requesterId: '3' })), ['public-session'])

    follow.status = 'accepted'
    const acceptedFollowerItems = await service.listSessions({ requesterId: '3' })
    assert.deepStrictEqual(ids(acceptedFollowerItems), ['public-session', 'private-creator-session'])
    const serialized = JSON.stringify(acceptedFollowerItems)
    for (const restrictedId of ['blocked-session', 'inactive-creator-session', 'private-session']) {
      assert.strictEqual(serialized.includes(restrictedId), false)
    }
  })

  test('listing route optionally authenticates requesters and propagates invalid credentials', async () => {
    const calls: any[] = []
    const controller = new LiveController(
      { listSessions: async (opts: any) => { calls.push(opts); return [] } } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    )
    const response = await controller.list({}, { id: 3 })
    assert.strictEqual(calls[0].requesterId, '3')
    assert.deepStrictEqual(Object.keys(response).sort(), ['data', 'message', 'success'])

    const guards = Reflect.getMetadata(GUARDS_METADATA, LiveController.prototype.list)
    assert.ok(guards.includes(OptionalJwtAuthGuard))
    const guard = new OptionalJwtAuthGuard()
    assert.strictEqual(guard.handleRequest(null, null), null)
    assert.throws(() => guard.handleRequest(new Error('invalid token'), null), /invalid token/)
  })

  test('connection status and participant listing enforce centralized LIVE visibility', async () => {
    const restricted = makeService({ privacy: [{ user_id: 2, is_private: true }] })
    await assert.rejects(() => restricted.service.connectionStatus('session-1', '3'), /not accessible/)
    let participantCalls = 0
    const controller = new LiveController(
      restricted.service,
      {} as any,
      { getParticipants: async () => { participantCalls++; return [] } } as any,
      {} as any,
      {} as any,
    )
    await assert.rejects(() => controller.listParticipants('session-1', { id: 3 }), /not accessible/)
    assert.strictEqual(participantCalls, 0)

    restricted.follows.rows.push({ follower_id: 3, following_id: 2, status: 'accepted' })
    assert.strictEqual((await restricted.service.connectionStatus('session-1', '3')).viewerCount, 0)
    const result = await controller.listParticipants('session-1', { id: 3 })
    assert.deepStrictEqual(result.data, [])
    assert.strictEqual(participantCalls, 1)
  })

  test('LIVE room revalidation removes revoked viewers and emits access errors', async () => {
    const config = { get: (key: string) => key === 'auth.jwtAccessSecret' ? ACCESS_SECRET : key === 'auth.jwtRefreshSecret' ? REFRESH_SECRET : undefined } as any
    const jwt = { verifyAsync: async () => ({ sub: 3, purpose: 'access' }) } as any
    const live = { getSession: async () => { throw new Error('revoked') } } as any
    const gateway = new LiveGateway(jwt, config, {} as any, {} as any, {} as any)
    const left: string[] = []
    const events: any[] = []
    const client = {
      userId: '3',
      liveSessionId: 'session-1',
      viewerSessionId: 'viewer-1',
      participantRooms: new Set(['session-1']),
      leave: async (room: string) => { left.push(room) },
      emit: (...args: any[]) => { events.push(args) },
    } as any
    await gateway.revalidateSocketAccess(client)
    assert.deepStrictEqual(left.sort(), ['live:participants:session-1', 'live:session-1'])
    assert.strictEqual(client.participantRooms.size, 0)
    assert.strictEqual(client.liveSessionId, undefined)
    assert.strictEqual(client.viewerSessionId, undefined)
    assert.deepStrictEqual(events, [['live.error', { code: 'access_revoked', message: 'Live access is no longer available' }]])
    gateway.onModuleDestroy()
  })

  test('configured token TTL is clamped to the safe range', async () => {
    for (const [ttl, expected] of [[1, 30], [999, 300]] as const) {
      const { service, signOptions } = makeService({ ttl })
      await service.playback('session-1', 'webrtc', '3')
      assert.strictEqual(signOptions[0].expiresIn, expected)
    }
  })
})
