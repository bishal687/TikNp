import { test, describe } from 'node:test'
import assert from 'node:assert'
import { LiveGateway } from '../src/live/live.gateway'
import { MessagingGateway } from '../src/messaging/messaging.gateway'

const ACCESS_SECRET = 'test-access-secret-0123456789abcdef'
const REFRESH_SECRET = 'test-refresh-secret-0123456789abcdef'

function makeDeps(active = true) {
  const config = { get: (key: string) => key === 'auth.jwtAccessSecret' ? ACCESS_SECRET : key === 'auth.jwtRefreshSecret' ? REFRESH_SECRET : key === 'app.nodeEnv' ? 'test' : undefined } as any
  const jwt = {
    verifyAsync: async (token: string, options: any) => {
      assert.strictEqual(options.secret, ACCESS_SECRET)
      if (token === 'invalid') throw new Error('invalid token')
      if (token === 'media') return { sub: 0, purpose: 'live-read' }
      if (token === 'purpose') return { sub: 1 }
      if (token === 'refresh') return { sub: 1, purpose: 'refresh' }
      if (token === 'zero') return { sub: 0 }
      if (token === 'expired') return { sub: 1, purpose: 'access', exp: Math.floor(Date.now() / 1000) - 1 }
      if (token === 'expiring') return { sub: 1, purpose: 'access', exp: 2_000_000_000 }
      return { sub: 1, purpose: 'access' }
    },
  } as any
  const auth = { findUserById: async () => active ? { id: 1, public_id: 'user-1', account_status: 'active' } : null } as any
  return { config, jwt, auth }
}

function client(token?: string) {
  const state = { disconnected: false, joined: [] as string[], left: [] as string[], events: [] as any[] }
  return {
    state,
    id: 'socket-1',
    handshake: { auth: token ? { token } : {}, query: {} },
    disconnect: () => { state.disconnected = true },
    join: async (room: string) => { state.joined.push(room) },
    leave: async (room: string) => { state.left.push(room) },
    emit: (...args: any[]) => { state.events.push(args) },
  } as any
}

describe('Phase 0 Socket.IO authentication', () => {
  test('LIVE socket rejects missing invalid media and inactive credentials', async () => {
    for (const active of [true, false]) {
      const deps = makeDeps(active)
      const gateway = new LiveGateway(deps.jwt, deps.config, {} as any, {} as any, deps.auth)
      for (const token of [undefined, 'invalid', 'media', 'purpose', 'refresh', 'zero', 'valid']) {
        const socket = client(token)
        await gateway.handleConnection(socket)
        assert.strictEqual(socket.state.disconnected, token !== 'valid' || !active)
        if (token === 'valid' && active) assert.strictEqual(socket.userId, '1')
      }
      gateway.onModuleDestroy()
    }
  })

  test('LIVE socket stores JWT expiry and blocks every expired privileged event', async () => {
    const deps = makeDeps()
    let revalidations = 0
    let chats = 0
    let joins = 0
    let heartbeats = 0
    let snapshots = 0
    const live = {
      getSession: async () => { revalidations++; return {} },
      sendChat: async () => { chats++; return { id: 'message-1' } },
      join: async () => { joins++; return {} },
      heartbeat: async () => { heartbeats++; return {} },
    } as any
    const participants = { getSnapshot: async () => { snapshots++; return {} } } as any
    const gateway = new LiveGateway(deps.jwt, deps.config, live, participants, deps.auth)

    const alreadyExpiredSocket = client('expired')
    await gateway.handleConnection(alreadyExpiredSocket)
    assert.strictEqual(alreadyExpiredSocket.state.disconnected, true)
    assert.strictEqual(alreadyExpiredSocket.userId, undefined)

    const revalidationSocket = client('expiring')
    await gateway.handleConnection(revalidationSocket)
    assert.strictEqual(revalidationSocket.accessTokenExp, 2_000_000_000)
    revalidationSocket.accessTokenExp = Math.floor(Date.now() / 1000) - 1
    await gateway.revalidateSocketAccess(revalidationSocket)
    assert.strictEqual(revalidationSocket.state.disconnected, true)
    assert.strictEqual(revalidations, 0)

    const expiredSocket = client('expiring')
    await gateway.handleConnection(expiredSocket)
    expiredSocket.accessTokenExp = Math.floor(Date.now() / 1000) - 1
    await gateway.handleChat(expiredSocket, { sessionId: 'session-1', content: 'expired' })
    await gateway.handleJoin(expiredSocket, { sessionId: 'session-1' })
    await gateway.handleHeartbeat(expiredSocket, { sessionId: 'session-1', viewerSessionId: 'viewer-1' })
    await gateway.handleParticipantRoomJoin(expiredSocket, { sessionId: 'session-1' })
    await gateway.handleParticipantSnapshotRequest(expiredSocket, { sessionId: 'session-1' })
    assert.strictEqual(expiredSocket.state.disconnected, true)
    assert.deepStrictEqual({ chats, joins, heartbeats, revalidations, snapshots }, { chats: 0, joins: 0, heartbeats: 0, revalidations: 0, snapshots: 0 })
    gateway.onModuleDestroy()
  })

  test('LIVE A to B joins retain both viewer rooms and revalidate each one', async () => {
    const deps = makeDeps()
    const revoked = new Set<string>()
    const checked: string[] = []
    const leftViewers: any[] = []
    const live = {
      join: async (sessionId: string) => ({ viewerSessionId: `viewer-${sessionId}`, playback: {}, viewerCount: 1 }),
      leave: async (...args: any[]) => { leftViewers.push(args); return { viewerCount: 0 } },
      getSession: async (sessionId: string) => {
        checked.push(sessionId)
        if (revoked.has(sessionId)) throw new Error('revoked')
        return {}
      },
    } as any
    const gateway = new LiveGateway(deps.jwt, deps.config, live, {} as any, deps.auth)
    gateway.server = { to: () => ({ emit: () => undefined }) } as any
    const socket = client('valid')
    socket.userId = '1'
    socket.participantRooms = new Set(['session-a'])

    await gateway.handleJoin(socket, { sessionId: 'session-a' })
    await gateway.handleJoin(socket, { sessionId: 'session-b' })
    assert.deepStrictEqual([...socket.viewerRooms], ['session-a', 'session-b'])
    assert.strictEqual(socket.viewerSessionIds.get('session-a'), 'viewer-session-a')
    assert.strictEqual(socket.viewerSessionIds.get('session-b'), 'viewer-session-b')

    revoked.add('session-a')
    await gateway.revalidateSocketAccess(socket)
    assert.deepStrictEqual(checked, ['session-a', 'session-b'])
    assert.deepStrictEqual(socket.state.left.sort(), ['live:participants:session-a', 'live:session-a'])
    assert.deepStrictEqual([...socket.viewerRooms], ['session-b'])
    assert.strictEqual(socket.viewerSessionIds.has('session-a'), false)
    assert.strictEqual(socket.liveSessionId, 'session-b')
    assert.strictEqual(socket.viewerSessionId, 'viewer-session-b')
    assert.deepStrictEqual(socket.participantRooms, new Set())
    assert.deepStrictEqual(leftViewers, [['session-a', '1', 'viewer-session-a']])
    gateway.onModuleDestroy()
  })

  test('LIVE disconnect cleans every viewer and participant room', async () => {
    const deps = makeDeps()
    const leftViewers: any[] = []
    const live = {
      join: async (sessionId: string) => ({ viewerSessionId: `viewer-${sessionId}`, playback: {}, viewerCount: 1 }),
      leave: async (...args: any[]) => { leftViewers.push(args); return { viewerCount: 0 } },
    } as any
    const gateway = new LiveGateway(deps.jwt, deps.config, live, {} as any, deps.auth)
    gateway.server = { to: () => ({ emit: () => undefined }) } as any
    const socket = client('valid')
    socket.userId = '1'
    socket.participantRooms = new Set(['session-a', 'session-b'])

    await gateway.handleJoin(socket, { sessionId: 'session-a' })
    await gateway.handleJoin(socket, { sessionId: 'session-b' })
    await gateway.handleDisconnect(socket)
    assert.deepStrictEqual(leftViewers, [
      ['session-a', '1', 'viewer-session-a'],
      ['session-b', '1', 'viewer-session-b'],
    ])
    assert.deepStrictEqual(socket.state.left.sort(), [
      'live:participants:session-a',
      'live:participants:session-b',
      'live:session-a',
      'live:session-b',
    ])
    assert.strictEqual(socket.viewerRooms.size, 0)
    assert.strictEqual(socket.viewerSessionIds.size, 0)
    assert.strictEqual(socket.participantRooms.size, 0)
    assert.strictEqual(socket.liveSessionId, undefined)
    assert.strictEqual(socket.viewerSessionId, undefined)
    gateway.onModuleDestroy()
  })

  test('chat socket requires an active user before joining user rooms', async () => {
    const deps = makeDeps()
    const events: any[] = []
    const messaging = { setPresence: async () => undefined } as any
    const gateway = new MessagingGateway(deps.jwt, deps.config, messaging, deps.auth)
    gateway.server = { to: () => ({ emit: (...args: any[]) => events.push(args) }) } as any
    for (const token of [undefined, 'invalid', 'media', 'purpose', 'refresh', 'zero']) {
      const socket = client(token)
      await gateway.handleConnection(socket)
      assert.strictEqual(socket.state.disconnected, true)
      assert.strictEqual(socket.state.joined.length, 0)
    }
    const valid = client('valid')
    await gateway.handleConnection(valid)
    assert.strictEqual(valid.state.disconnected, false)
    assert.deepStrictEqual(valid.state.joined, ['user:1'])
    assert.strictEqual(valid.userId, 1)
    assert.strictEqual(events.length, 1)

    const inactiveDeps = makeDeps(false)
    const inactiveGateway = new MessagingGateway(inactiveDeps.jwt, inactiveDeps.config, messaging, inactiveDeps.auth)
    const inactive = client('valid')
    await inactiveGateway.handleConnection(inactive)
    assert.strictEqual(inactive.state.disconnected, true)
    assert.strictEqual(inactive.state.joined.length, 0)
  })
})
