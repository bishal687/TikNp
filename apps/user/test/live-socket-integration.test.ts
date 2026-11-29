import { describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { LiveParticipantRoleChangedPayload, LiveWsEvents } from '../src/features/live/hooks/useLiveSocket.ts'
import { setupLiveSocketListeners } from '../src/features/live/hooks/useLiveSocket.ts'
import type { LiveParticipant } from '../src/features/live/types/live.types.ts'
import { applyRolePatch } from '../src/features/live/utils/liveParticipantActions.ts'

function createMockSocket() {
  const emitCalls: Array<[string, any]> = []
  const onCalls: Array<string> = []
  const offCalls: Array<string | [string, any]> = []
  let disconnectCalled = false
  let disconnectCallCount = 0
  const handlers: Record<string, any[]> = {}
  const connected = true

  return {
    on: mock.fn((event: string, handler: any) => {
      onCalls.push(event)
      if (!handlers[event]) handlers[event] = []
      handlers[event].push(handler)
    }),
    off: mock.fn((event: string, handler?: any) => {
      if (handler) {
        offCalls.push([event, handler])
        handlers[event] = handlers[event]?.filter((h) => h !== handler) || []
      } else {
        offCalls.push(event)
        handlers[event] = []
      }
    }),
    emit: mock.fn((event: string, data: any) => {
      emitCalls.push([event, data])
    }),
    removeAllListeners: mock.fn(() => {
      Object.keys(handlers).forEach((k) => (handlers[k] = []))
    }),
    disconnect: mock.fn(() => {
      disconnectCalled = true
      disconnectCallCount += 1
    }),
    connected,
    _emitCalls: emitCalls,
    _onCalls: onCalls,
    _offCalls: offCalls,
    _disconnectCalled: () => disconnectCalled,
    _disconnectCallCount: () => disconnectCallCount,
    _handlers: handlers,
    _trigger: (event: string, data: any) => {
      handlers[event]?.forEach((h) => h(data))
    },
  } as any
}

function createEvents(overrides: Partial<LiveWsEvents> = {}): LiveWsEvents {
  return {
    onViewerCount: overrides.onViewerCount,
    onChatMessage: overrides.onChatMessage,
    onSessionState: overrides.onSessionState,
    onJoined: overrides.onJoined,
    onError: overrides.onError,
    onParticipantJoined: overrides.onParticipantJoined,
    onParticipantLeft: overrides.onParticipantLeft,
    onParticipantUpdated: overrides.onParticipantUpdated,
    onParticipantMediaState: overrides.onParticipantMediaState,
    onParticipantRoleChanged: overrides.onParticipantRoleChanged,
    onParticipantCapacityReached: overrides.onParticipantCapacityReached,
    onParticipantSnapshot: overrides.onParticipantSnapshot,
  }
}

function setupSocket(sessionId: string, events: Partial<LiveWsEvents> = {}) {
  const socket = createMockSocket()
  const cancelledRef = { current: false }
  let connectedState = false
  const setConnected = (v: boolean) => { connectedState = v }
  const cleanup = setupLiveSocketListeners(socket, sessionId, createEvents(events), cancelledRef, setConnected)
  return { socket, cleanup, cancelledRef, connectedState, setConnected }
}

describe('setupLiveSocketListeners', () => {
  it('emits live.session.join and participant:room.join on connect', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    socket._trigger('connect', null)
    const sessionJoin = socket._emitCalls.find((c: any) => c[0] === 'live.session.join')
    const participantJoin = socket._emitCalls.find((c: any) => c[0] === 'participant:room.join')
    assert.ok(sessionJoin, 'live.session.join should be emitted')
    assert.deepStrictEqual(sessionJoin[1], { sessionId: 'sess-1' })
    assert.ok(participantJoin, 'participant:room.join should be emitted')
    assert.deepStrictEqual(participantJoin[1], { sessionId: 'sess-1' })
    cleanup()
  })

  it('emits live.session.leave and participant:room.leave on cleanup', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    socket._trigger('connect', null)
    cleanup()
    const sessionLeave = socket._emitCalls.find((c: any) => c[0] === 'live.session.leave')
    const participantLeave = socket._emitCalls.find((c: any) => c[0] === 'participant:room.leave')
    assert.ok(sessionLeave, 'live.session.leave should be emitted on cleanup')
    assert.deepStrictEqual(sessionLeave[1], { sessionId: 'sess-1' })
    assert.ok(participantLeave, 'participant:room.leave should be emitted on cleanup')
    assert.deepStrictEqual(participantLeave[1], { sessionId: 'sess-1' })
  })

  it('registers all seven participant event listeners', () => {
    const { socket } = setupSocket('sess-1')
    for (const event of [
      'participant:joined',
      'participant:left',
      'participant:updated',
      'participant:media-state',
      'participant:role-changed',
      'participant:capacity-reached',
      'participant:snapshot',
    ]) {
      assert.ok(socket._onCalls.includes(event), `should register listener for ${event}`)
    }
  })

  it('registers existing viewer event listeners', () => {
    const { socket } = setupSocket('sess-1')
    for (const event of [
      'live.session.joined',
      'live.viewer.count.updated',
      'live.viewer.joined',
      'live.viewer.left',
      'live.chat.message',
      'live.session.updated',
      'live.error',
    ]) {
      assert.ok(socket._onCalls.includes(event), `should register listener for ${event}`)
    }
  })

  it('uses the latest callbacks after the socket has connected', () => {
    const socket = createMockSocket()
    const cancelledRef = { current: false }
    let latestCount = 0
    let currentEvents = createEvents({
      onViewerCount: () => { latestCount = 1 },
    })
    const cleanup = setupLiveSocketListeners(
      socket,
      'sess-1',
      currentEvents,
      cancelledRef,
      () => {},
      () => currentEvents,
    )

    currentEvents = createEvents({
      onViewerCount: (payload) => { latestCount = payload.count },
    })
    socket._trigger('live.viewer.count.updated', { sessionId: 'sess-1', count: 42 })

    assert.strictEqual(latestCount, 42)
    cleanup()
  })

  it('participant:joined invokes onParticipantJoined callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantJoined: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      id: 'db-1',
      publicId: 'pub-1',
      userId: 'user-1',
      role: 'guest',
      mediaState: { video: true, audio: true },
      state: 'active',
      joinedAt: '2026-11-27T10:00:00Z',
      leftAt: null,
      isHost: false,
      newlyCreated: true,
    }
    socket._trigger('participant:joined', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('participant:left invokes onParticipantLeft callback with publicId', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantLeft: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      participantId: 'pub-1',
      userId: 'user-1',
    }
    socket._trigger('participant:left', payload)
    assert.deepStrictEqual(received, payload)
    assert.strictEqual(received.participantId, 'pub-1')
  })

  it('participant:updated invokes onParticipantUpdated callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantUpdated: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      participantId: 'pub-1',
      patch: { role: 'co-host' },
    }
    socket._trigger('participant:updated', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('participant:media-state invokes onParticipantMediaState callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantMediaState: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      participantId: 'pub-1',
      userId: 'user-1',
      mediaState: { video: false },
    }
    socket._trigger('participant:media-state', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('participant:role-changed invokes onParticipantRoleChanged callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantRoleChanged: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      participantId: 'pub-1',
      userId: 'user-1',
      previousRole: 'guest',
      newRole: 'co-host',
    }
    socket._trigger('participant:role-changed', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('applies a typed role-change event without mutating existing participant state', () => {
    const participant: LiveParticipant = {
      id: 'db-1',
      publicId: 'pub-1',
      userId: 'user-1',
      role: 'guest',
      mediaState: { video: true, audio: false },
      state: 'active',
      isHost: false,
    }
    const payload: LiveParticipantRoleChangedPayload = {
      sessionId: 'sess-1',
      participantId: 'pub-1',
      userId: 'user-1',
      previousRole: 'guest',
      newRole: 'co-host',
    }
    let received: LiveParticipantRoleChangedPayload | undefined
    const { socket, cleanup } = setupSocket('sess-1', {
      onParticipantRoleChanged: (event) => { received = event },
    })

    socket._trigger('participant:role-changed', payload)
    assert.deepStrictEqual(received, payload)
    assert.ok(received)
    const patched = applyRolePatch([participant], received.participantId, received.newRole)
    assert.ok(patched)
    assert.strictEqual(patched.role, 'co-host')
    assert.deepStrictEqual(patched.mediaState, { video: true, audio: false })
    assert.strictEqual(participant.role, 'guest')
    cleanup()
  })

  it('participant:capacity-reached invokes onParticipantCapacityReached callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantCapacityReached: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      count: 12,
      capacity: 12,
    }
    socket._trigger('participant:capacity-reached', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('participant:snapshot invokes onParticipantSnapshot callback', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onParticipantSnapshot: (p: any) => { received = p },
    })
    const payload = {
      sessionId: 'sess-1',
      participants: [
        { publicId: 'pub-1', userId: 'user-1', role: 'guest', mediaState: { video: true, audio: true }, state: 'active', joinedAt: '2026-11-27T10:00:00Z', isHost: false },
      ],
      activeParticipantCount: 1,
      maxVideoParticipants: 16,
      serverTime: '2026-11-27T10:00:00Z',
    }
    socket._trigger('participant:snapshot', payload)
    assert.deepStrictEqual(received, payload)
  })

  it('viewer listeners still invoke callbacks', () => {
    let received: any = null
    const { socket } = setupSocket('sess-1', {
      onViewerCount: (p: any) => { received = p },
    })
    socket._trigger('live.viewer.count.updated', { sessionId: 'sess-1', count: 42 })
    assert.deepStrictEqual(received, { sessionId: 'sess-1', count: 42 })
  })

  it('cleanup removes registered listeners via off()', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    cleanup()
    assert.ok(socket._offCalls.length > 0, 'should call off() during cleanup to remove listeners')
    // Verify off() was called with event+handler pairs (not just event names)
    const hasHandlerPairs = socket._offCalls.some((c: any) => Array.isArray(c))
    assert.ok(hasHandlerPairs, 'off() should be called with specific handler references')
  })

  it('cleanup calls disconnect()', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    cleanup()
    assert.ok(socket._disconnectCalled(), 'should call disconnect() on cleanup')
  })

  it('connect sets connected state to true', () => {
    const socket = createMockSocket()
    const cancelledRef = { current: false }
    let connectedState = false
    const setConnected = (v: boolean) => { connectedState = v }
    setupLiveSocketListeners(socket, 'sess-1', createEvents(), cancelledRef, setConnected)
    socket._trigger('connect', null)
    assert.strictEqual(connectedState, true)
  })

  it('disconnect sets connected state to false', () => {
    const socket = createMockSocket()
    const cancelledRef = { current: false }
    let connectedState = true
    const setConnected = (v: boolean) => { connectedState = v }
    setupLiveSocketListeners(socket, 'sess-1', createEvents(), cancelledRef, setConnected)
    socket._trigger('disconnect', null)
    assert.strictEqual(connectedState, false)
  })

  it('cleanup disconnects the socket', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    cleanup()
    assert.ok(socket._disconnectCalled(), 'should call disconnect() on cleanup')
  })

  it('cleanup is idempotent across StrictMode and auth-driven remounts', () => {
    const { socket, cleanup } = setupSocket('sess-1')
    socket._trigger('connect', null)

    cleanup()
    const offCallsAfterFirstCleanup = socket._offCalls.length
    cleanup()

    assert.strictEqual(socket._emitCalls.filter(([event]) => event === 'live.session.leave').length, 1)
    assert.strictEqual(socket._emitCalls.filter(([event]) => event === 'participant:room.leave').length, 1)
    assert.strictEqual(socket._offCalls.length, offCallsAfterFirstCleanup)
    assert.strictEqual(socket._disconnectCallCount(), 1)
  })

  it('ignores socket events after cleanup has cancelled the listeners', () => {
    let joins = 0
    const { socket, cleanup } = setupSocket('sess-1', {
      onJoined: () => { joins += 1 },
    })

    cleanup()
    socket._trigger('live.session.joined', { sessionId: 'sess-1' })
    socket._trigger('connect', null)

    assert.strictEqual(joins, 0)
    assert.strictEqual(socket._emitCalls.filter(([event]) => event === 'live.session.join').length, 0)
  })
})

describe('useLiveSocket reactive auth wiring', () => {
  const source = readFileSync(new URL('../src/features/live/hooks/useLiveSocket.ts', import.meta.url), 'utf8')

  it('reads the shared sessionStorage-first auth snapshot', () => {
    assert.match(source, /readAuthValue\(TOKEN_KEY\)/)
    assert.match(source, /useSyncExternalStore\(subscribeAuthState, getAuthTokenSnapshot, getServerAuthTokenSnapshot\)/)
    assert.doesNotMatch(source, /localStorage\.getItem\(['"]tiknp_access_token['"]\)/)
  })

  it('recreates the socket when the reactive token changes and hides stale sockets', () => {
    assert.match(source, /\}, \[sessionId, token\]\)/)
    assert.match(source, /socketTokenRef\.current = token/)
    assert.match(source, /socketTokenRef\.current === token \? socketRef\.current : null/)
    assert.match(source, /socketTokenRef\.current = null/)
  })
})
