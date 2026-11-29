import assert from 'assert/strict'
import { randomBytes } from 'crypto'
import { LiveGateway } from '../../src/live/live.gateway'
import { LiveParticipantService } from '../../src/live/services/live-participant.service'
import { LiveSessionsService } from '../../src/live/services/live-sessions.service'

// ---- Mocks ----

function makeMockJwtService() {
  return {
    verifyAsync: async (token: string) => {
      if (token === 'valid-token') return { sub: '42', id: '42', purpose: 'access', exp: Math.floor(Date.now() / 1000) + 3600 }
      if (token === 'expired-token') throw new Error('Token expired')
      if (token === 'invalid-token') throw new Error('Invalid token')
      throw new Error('Authentication failed')
    },
  } as any
}

function makeMockConfigService(overrides: any = {}) {
  const config: any = {
    'auth.jwtAccessSecret': randomBytes(32).toString('hex'),
    'auth.jwtRefreshSecret': randomBytes(32).toString('hex'),
    'app.nodeEnv': 'development',
    'redis': { host: 'localhost', port: 6379 },
  }
  return { get: (key: string) => config[key] ?? overrides[key] } as any
}

function makeMockLiveSessionsService(overrides: any = {}) {
  return {
    join: async (sessionId: string, userId: string, dto?: any) => ({
      viewerSessionId: 'vs-' + userId,
      playback: { sessionId, options: [] },
      viewerCount: 1,
    }),
    leave: async () => ({ viewerCount: 0 }),
    sendChat: async () => ({ id: 'msg-1', content: 'hi', userId: '42', createdAt: new Date().toISOString() }),
    heartbeat: async () => ({ viewerCount: 1, updatedAt: new Date().toISOString() }),
    getSession: async (sessionId: string, userId: string) => {
      if (sessionId === 'private-session' && userId !== '42') throw new Error('Not accessible')
      if (sessionId === 'ended-session') throw new Error('Session not joinable')
      return { public_id: sessionId, status: 'LIVE', creator_id: '42' }
    },
    viewerCount: async () => ({ count: 1, updatedAt: new Date().toISOString() }),
    ...overrides,
  } as any
}

function makeMockAuthService() {
  return { findUserById: async (id: number) => ({ id: String(id), account_status: 'active' }) } as any
}

function makeMockParticipantService(overrides: any = {}) {
  return {
    getSnapshot: async (sessionId: string) => ({
      sessionId,
      participants: [],
      activeParticipantCount: 0,
      maxVideoParticipants: 16,
      serverTime: new Date().toISOString(),
    }),
    ...overrides,
  } as any
}

function makeMockSocket(overrides: any = {}) {
  const events: any = {}
  const rooms = new Set<string>()
  const socket: any = {
    id: 'socket-1',
    data: {},
    handshake: { auth: {}, query: {} },
    connected: true,
    disconnect: (close?: boolean) => { socket.connected = false },
    join: async (room: string) => { rooms.add(room) },
    leave: async (room: string) => { rooms.delete(room) },
    emit: (event: string, payload: any) => {
      if (!events[event]) events[event] = []
      events[event].push(payload)
    },
    on: (event: string, handler: any) => { events[event] = handler },
    removeAllListeners: () => {},
    rooms: {
      has: (room: string) => rooms.has(room),
      add: (room: string) => rooms.add(room),
      delete: (room: string) => rooms.delete(room),
    },
    ...overrides,
  }
  return { socket, events, rooms }
}

function makeMockServer() {
  const rooms: any = {}
  const emitted: any[] = []
  return {
    to: (room: string) => ({
      emit: (event: string, payload: any) => {
        if (!rooms[room]) rooms[room] = []
        rooms[room].push({ event, payload })
        emitted.push({ room, event, payload })
      },
    }),
    adapter: (adapterObj: any) => {},
    emitted,
    rooms,
  } as any
}

function makeGateway(overrides: any = {}) {
  const jwtService = makeMockJwtService()
  const configService = makeMockConfigService(overrides.config)
  const liveSessionsService = makeMockLiveSessionsService(overrides.live)
  const participantService = makeMockParticipantService(overrides.participants)
  const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
  return { gateway, jwtService, configService, liveSessionsService, participantService }
}

async function main() {
  // ============ Authentication tests ============

  // Valid token authenticates connection
  {
    const { gateway } = makeGateway()
    const { socket } = makeMockSocket({ handshake: { auth: { token: 'valid-token' } } })
    await gateway.handleConnection(socket)
    assert.equal(socket.userId, '42')
  }

  // No token rejects connection
  {
    const { gateway } = makeGateway()
    const { socket } = makeMockSocket({ handshake: { auth: {} } })
    await gateway.handleConnection(socket)
    assert.equal(socket.connected, false)
  }

  // Invalid token rejects connection
  {
    const { gateway } = makeGateway()
    const { socket } = makeMockSocket({ handshake: { auth: { token: 'invalid-token' } } })
    await gateway.handleConnection(socket)
    assert.equal(socket.connected, false)
  }

  // Empty userId rejects connection
  {
    const { gateway } = makeGateway({ config: { 'auth.jwtAccessSecret': 'test-secret' } })
    const jwtService = makeMockJwtService()
    // Override to return empty sub
    const badJwt = { verifyAsync: async () => ({ sub: '', id: '' }) }
    const gw = new LiveGateway(badJwt, makeMockConfigService(), makeMockLiveSessionsService(), makeMockParticipantService(), makeMockAuthService())
    const { socket } = makeMockSocket({ handshake: { auth: { token: 'some-token' } } })
    await gw.handleConnection(socket)
    assert.equal(socket.connected, false)
  }

  // ============ Participant room join tests ============

  // Authenticated user joins authorized room
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    await gateway.handleParticipantRoomJoin(socket, { sessionId: 'sess-1' })
    assert.ok(events['participant:snapshot'], 'snapshot emitted')
    assert.equal(events['participant:snapshot'][0].sessionId, 'sess-1')
  }

  // Unauthenticated user cannot join participant room
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket()
    socket.userId = undefined
    await gateway.handleParticipantRoomJoin(socket, { sessionId: 'sess-1' })
    assert.equal(events['participant:snapshot'], undefined, 'no snapshot for unauthenticated')
  }

  // Cannot join private session without authorization
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '77' // not the creator
    await gateway.handleParticipantRoomJoin(socket, { sessionId: 'private-session' })
    assert.ok(events['live.error'], 'error emitted for unauthorized')
    assert.equal(events['live.error'][0].message, 'Not accessible')
  }

  // Ended session rejects new subscriptions
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    await gateway.handleParticipantRoomJoin(socket, { sessionId: 'ended-session' })
    assert.ok(events['live.error'], 'error for ended session')
  }

  // Duplicate room join is idempotent
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    socket.participantRooms = new Set(['sess-1'])
    await gateway.handleParticipantRoomJoin(socket, { sessionId: 'sess-1' })
    assert.equal(events['participant:snapshot'], undefined, 'no duplicate snapshot for already-joined room')
  }

  // ============ Participant room leave tests ============

  // Leave removes from participant room only
  {
    const { gateway } = makeGateway()
    const { socket, rooms } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    socket.participantRooms = new Set(['sess-1'])
    rooms.add('live:participants:sess-1')
    rooms.add('live:sess-1') // viewer room still present
    await gateway.handleParticipantRoomLeave(socket, { sessionId: 'sess-1' })
    assert.ok(!socket.participantRooms.has('sess-1'), 'removed from participantRooms set')
  }

  // Leave non-joined room is safe
  {
    const { gateway } = makeGateway()
    const { socket } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    socket.participantRooms = new Set()
    await gateway.handleParticipantRoomLeave(socket, { sessionId: 'sess-1' })
    // Should not throw
  }

  // ============ Snapshot request tests ============

  // Authorized snapshot request returns current state
  {
    const { gateway, participantService } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '42'
    const snapData = {
      participants: [{ publicId: 'p-1', userId: '77', role: 'guest', mediaState: { video: true, audio: true }, state: 'active', joinedAt: new Date(), isHost: false }],
      activeParticipantCount: 1,
      maxVideoParticipants: 16,
    }
    ;(participantService.getSnapshot as any) = async () => ({
      sessionId: 'sess-1',
      ...snapData,
      serverTime: new Date().toISOString(),
    })
    await gateway.handleParticipantSnapshotRequest(socket, { sessionId: 'sess-1' })
    assert.ok(events['participant:snapshot'], 'snapshot emitted')
    assert.equal(events['participant:snapshot'][0].activeParticipantCount, 1)
  }

  // Unauthorized snapshot request rejected
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket({
      handshake: { auth: { token: 'valid-token' } },
    })
    socket.userId = '77'
    await gateway.handleParticipantSnapshotRequest(socket, { sessionId: 'private-session' })
    assert.ok(events['live.error'], 'error for unauthorized snapshot')
  }

  // ============ Event emission methods ============

  // emitParticipantJoinedV2 emits participant:joined to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantJoinedV2('sess-1', { participantId: 'p-1', userId: '77', role: 'guest', isHost: false })
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.ok(roomEvents, 'events in participant room')
    assert.equal(roomEvents[0].event, 'participant:joined')
    assert.equal(roomEvents[0].payload.sessionId, 'sess-1')
    assert.equal(roomEvents[0].payload.participantId, 'p-1')
  }

  // emitParticipantLeftV2 emits participant:left to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantLeftV2('sess-1', 'p-1', '77')
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.ok(roomEvents, 'events in participant room')
    assert.equal(roomEvents[0].event, 'participant:left')
    assert.equal(roomEvents[0].payload.participantId, 'p-1')
    assert.equal(roomEvents[0].payload.userId, '77')
  }

  // emitParticipantUpdatedV2 emits participant:updated to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantUpdatedV2('sess-1', 'p-1', { role: 'co-host', mediaState: { video: true } })
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.equal(roomEvents[0].event, 'participant:updated')
    assert.equal(roomEvents[0].payload.role, 'co-host')
  }

  // emitParticipantMediaState emits participant:media-state to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantMediaState('sess-1', 'p-1', '77', { video: false })
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.equal(roomEvents[0].event, 'participant:media-state')
    assert.equal(roomEvents[0].payload.mediaState.video, false)
  }

  // emitParticipantRoleChanged emits participant:role-changed to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantRoleChanged('sess-1', 'p-1', '42', 'guest', 'co-host')
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.equal(roomEvents[0].event, 'participant:role-changed')
    assert.equal(roomEvents[0].payload.previousRole, 'guest')
    assert.equal(roomEvents[0].payload.newRole, 'co-host')
  }

  // emitCapacityReachedV2 emits participant:capacity-reached to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitCapacityReachedV2('sess-1', 16, 16)
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.equal(roomEvents[0].event, 'participant:capacity-reached')
    assert.equal(roomEvents[0].payload.count, 16)
    assert.equal(roomEvents[0].payload.capacity, 16)
  }

  // emitParticipantSnapshot sends snapshot to specific client
  {
    const { gateway } = makeGateway()
    const { socket, events } = makeMockSocket()
    gateway.emitParticipantSnapshot(socket, 'sess-1', [{ publicId: 'p-1', userId: '77', role: 'guest', mediaState: { video: true, audio: true }, state: 'active', joinedAt: new Date(), isHost: false }], 1, 16)
    assert.ok(events['participant:snapshot'], 'snapshot sent to client')
    assert.equal(events['participant:snapshot'][0].activeParticipantCount, 1)
    assert.equal(events['participant:snapshot'][0].maxVideoParticipants, 16)
    assert.equal(events['participant:snapshot'][0].participants.length, 1)
  }

  // ============ Existing events preserved ============

  // Existing emitParticipantJoined still emits to viewer room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantJoined('sess-1', { participantId: 'p-1', userId: '77', role: 'guest', isHost: false })
    const roomEvents = server.rooms['live:sess-1']
    assert.ok(roomEvents, 'events in viewer room')
    assert.equal(roomEvents[0].event, 'live.participant.joined')
  }

  // Existing emitParticipantLeft still emits to viewer room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantLeft('sess-1', 'p-1', '77')
    const roomEvents = server.rooms['live:sess-1']
    assert.equal(roomEvents[0].event, 'live.participant.left')
  }

  // Existing emitParticipantUpdated still emits to viewer room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantUpdated('sess-1', 'p-1', { role: 'co-host' })
    const roomEvents = server.rooms['live:sess-1']
    assert.equal(roomEvents[0].event, 'live.participant.updated')
  }

  // Existing emitCapacityReached still emits to viewer room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitCapacityReached('sess-1', 16, 16)
    const roomEvents = server.rooms['live:sess-1']
    assert.equal(roomEvents[0].event, 'live.capacity.reached')
  }

  // ============ Media-state event emission ============

  // emitParticipantMediaState emits participant:media-state to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantMediaState('sess-1', 'p-1', '77', { video: false, audio: true })
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.ok(roomEvents, 'events in participant room')
    assert.equal(roomEvents[0].event, 'participant:media-state')
    assert.equal(roomEvents[0].payload.mediaState.video, false)
    assert.equal(roomEvents[0].payload.mediaState.audio, true)
    assert.equal(roomEvents[0].payload.userId, '77')
  }

  // ============ Role-changed event emission ============

  // emitParticipantRoleChanged emits participant:role-changed to participant room
  {
    const { gateway } = makeGateway()
    const server = makeMockServer()
    gateway.server = server
    gateway.emitParticipantRoleChanged('sess-1', 'p-1', '42', 'guest', 'co-host')
    const roomEvents = server.rooms['live:participants:sess-1']
    assert.ok(roomEvents, 'events in participant room')
    assert.equal(roomEvents[0].event, 'participant:role-changed')
    assert.equal(roomEvents[0].payload.previousRole, 'guest')
    assert.equal(roomEvents[0].payload.newRole, 'co-host')
    assert.equal(roomEvents[0].payload.userId, '42')
  }

  // ============ Redis adapter state tracking ============

  // adapterInitialized is true after successful init with ready clients
  {
    const configService = makeMockConfigService()
    const jwtService = makeMockJwtService()
    const liveSessionsService = makeMockLiveSessionsService()
    const participantService = makeMockParticipantService()
    const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
    // Simulate both clients ready
    gateway.socketIoPubClient = { status: 'ready' } as any
    gateway.socketIoSubClient = { status: 'ready' } as any
    gateway.updateAdapterState()
    assert.equal(gateway.adapterInitialized, true, 'adapter initialized when both clients ready')
  }

  // adapterInitialized is false when publisher disconnects
  {
    const configService = makeMockConfigService()
    const jwtService = makeMockJwtService()
    const liveSessionsService = makeMockLiveSessionsService()
    const participantService = makeMockParticipantService()
    const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
    gateway.socketIoPubClient = { status: 'ready' } as any
    gateway.socketIoSubClient = { status: 'ready' } as any
    gateway.updateAdapterState()
    assert.equal(gateway.adapterInitialized, true)
    // Publisher disconnects
    gateway.socketIoPubClient = { status: 'close' } as any
    gateway.updateAdapterState()
    assert.equal(gateway.adapterInitialized, false, 'adapter not initialized after publisher disconnect')
  }

  // adapterInitialized is false when subscriber disconnects
  {
    const configService = makeMockConfigService()
    const jwtService = makeMockJwtService()
    const liveSessionsService = makeMockLiveSessionsService()
    const participantService = makeMockParticipantService()
    const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
    gateway.socketIoPubClient = { status: 'ready' } as any
    gateway.socketIoSubClient = { status: 'close' } as any
    gateway.updateAdapterState()
    assert.equal(gateway.adapterInitialized, false, 'adapter not initialized when subscriber not ready')
  }

  // adapterInitialized is false when no clients
  {
    const configService = makeMockConfigService()
    const jwtService = makeMockJwtService()
    const liveSessionsService = makeMockLiveSessionsService()
    const participantService = makeMockParticipantService()
    const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
    gateway.updateAdapterState()
    assert.equal(gateway.adapterInitialized, false, 'adapter not initialized with no clients')
  }

  // Production mode without Redis config fails startup
  {
    const configService = {
      get: (key: string) => {
        if (key === 'app.nodeEnv') return 'production'
        if (key === 'auth.jwtAccessSecret') return 'test-secret-12345'
        return undefined
      },
    } as any
    const jwtService = makeMockJwtService()
    const liveSessionsService = makeMockLiveSessionsService()
    const participantService = makeMockParticipantService()
    const gateway = new LiveGateway(jwtService, configService, liveSessionsService, participantService, makeMockAuthService())
    let threw = false
    try {
      await gateway.onModuleInit()
    } catch (e: any) {
      threw = true
      assert.ok(String(e.message).includes('Redis required'), 'production fails without Redis')
    }
    assert.equal(threw, true, 'production startup fails without Redis config')
  }

  console.log('live-phase2b-gateway-tests: PASS')
}

main().catch(e => { console.error(e); process.exit(1) })
