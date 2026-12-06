import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import {
  REDACTED,
  HarnessFailure,
  api,
  waitFor,
  findFatalEvent,
  redactEvidence,
  sanitizeResultPayload,
  sanitizeError,
  validateSnapshot,
  evaluateSocketGates,
  evaluateViewerMedia,
  buildHostConfig,
  buildViewerConfig,
  assertViewerPublishDenied,
  evaluateSessionEnd,
  evaluateRedisAfterEnd,
  evaluateMediaMTXObservation,
  calculatePass,
  selectHarnessPage,
  cdpInvokeHarnessStop,
  waitForProcessExit,
} from '../lib/harness-core.mjs'

const syntheticToken = 'synthetic.in-memory.token'
const syntheticPassword = 'synthetic-password-value'

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
    json: async () => body,
  }
}

test('api sends the real in-memory bearer token and retains successful token JSON only in memory', async () => {
  let captured
  const result = await api('POST', '/probe', { ok: true }, syntheticToken, {
    apiBase: 'http://127.0.0.1:1234/api/v1',
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return jsonResponse(200, { success: true, data: { access_token: syntheticToken } })
    },
  })
  assert.equal(captured.init.headers.Authorization, `Bearer ${syntheticToken}`)
  assert.equal(result.json.data.access_token, syntheticToken)
  assert.equal(JSON.stringify(redactEvidence(result, [syntheticToken])).includes(syntheticToken), false)
})

test('api refuses redacted-placeholder bearer tokens', async () => {
  await assert.rejects(
    api('GET', '/probe', undefined, REDACTED, { apiBase: 'http://127.0.0.1:1234' }),
    error => error instanceof HarnessFailure && error.summary === 'refusing_redacted_bearer_token',
  )
})

test('API failures discard response bodies and return only safe status/category data', async () => {
  const result = await api('GET', '/private', undefined, syntheticToken, {
    apiBase: 'http://127.0.0.1:1234',
    fetchImpl: async () => jsonResponse(403, { token: syntheticToken, password: syntheticPassword, detail: 'raw response' }),
  })
  assert.equal(result.status, 403)
  assert.equal(result.json, null)
  assert.deepEqual(result.error, { type: 'error', category: 'client_error_4xx', statusCode: 403, operation: '_private' })
  assert.equal(JSON.stringify(result).includes(syntheticToken), false)
  assert.equal(JSON.stringify(result).includes('raw response'), false)
})

test('redaction covers nested keys, known secrets, bearer text, URL/JSON tokens, shell assignments, and session IDs', () => {
  const input = {
    password: syntheticPassword,
    nested: { authToken: syntheticToken, Authorization: `Bearer ${syntheticToken}` },
    text: `Bearer ${syntheticToken} https://media.invalid/whep?token=${syntheticToken} HOST_PASSWORD=${syntheticPassword}`,
    jsonText: `{"access_token":"${syntheticToken}"}`,
    sessionId: 'raw-session-id',
    viewerSessionId: 'raw-viewer-id',
    harmless: 'kept',
  }
  const output = redactEvidence(input, [syntheticToken, syntheticPassword])
  const serialized = JSON.stringify(output)
  assert.equal(serialized.includes(syntheticToken), false)
  assert.equal(serialized.includes(syntheticPassword), false)
  assert.equal(serialized.includes('raw-session-id'), false)
  assert.equal(serialized.includes('raw-viewer-id'), false)
  assert.equal(output.password, REDACTED)
  assert.equal(output.nested.authToken, REDACTED)
  assert.equal(output.sessionId, REDACTED)
  assert.equal(output.harmless, 'kept')
  assert.match(output.text, /HOST_PASSWORD=\[REDACTED\]/)
})

test('result sanitization keeps raw session IDs for runner comparison while removing credentials', () => {
  const result = sanitizeResultPayload({ role: 'guest1', sessionId: 'raw-session-id', viewerSessionId: 'raw-viewer-id', authToken: syntheticToken })
  assert.equal(result.sessionId, 'raw-session-id')
  assert.equal(result.viewerSessionId, 'raw-viewer-id')
  assert.equal(result.authToken, REDACTED)
})

test('sanitizeError never serializes exception messages or credential text', () => {
  const result = sanitizeError(new Error(`failure ${syntheticToken}`), '/socket probe')
  assert.deepEqual(result, { type: 'error', category: 'socket_error', statusCode: 'unknown', operation: '_socket_probe' })
})

test('waitFor fails immediately on a fatal record', async () => {
  let calls = 0
  await assert.rejects(
    waitFor(async () => {
      calls += 1
      return { fatal: true, summary: 'whep_failed' }
    }, { timeoutMs: 1000, intervalMs: 1, label: 'viewer' }),
    error => error instanceof HarnessFailure && error.summary === 'whep_failed' && error.operation === 'viewer',
  )
  assert.equal(calls, 1)
})

test('findFatalEvent is scoped to the requested role', () => {
  const events = [
    { role: 'host', event: 'whip_failed' },
    { role: 'guest1', event: 'whep_failed' },
  ]
  assert.equal(findFatalEvent(events, 'guest1', ['whep_failed']).role, 'guest1')
  assert.equal(findFatalEvent(events, 'guest2', ['whep_failed']), null)
})

test('snapshot validation compares the raw session ID before structural checks', () => {
  const snapshot = {
    sessionId: 'expected-session',
    participants: [{ id: 'p1' }],
    activeParticipantCount: 1,
    maxVideoParticipants: 16,
    serverTime: new Date().toISOString(),
  }
  assert.equal(validateSnapshot(snapshot, 'expected-session').ok, true)
  assert.deepEqual(validateSnapshot({ ...snapshot, sessionId: REDACTED }, 'expected-session'), { ok: false, reason: 'snapshot_session_id_mismatch' })
  assert.deepEqual(validateSnapshot({ ...snapshot, activeParticipantCount: 2 }, 'expected-session'), { ok: false, reason: 'snapshot_count_mismatch' })
  assert.deepEqual(validateSnapshot({ ...snapshot, participants: null }, 'expected-session'), { ok: false, reason: 'snapshot_participants_invalid' })
  assert.deepEqual(validateSnapshot({ ...snapshot, maxVideoParticipants: 0 }, 'expected-session'), { ok: false, reason: 'snapshot_capacity_invalid' })
  assert.deepEqual(validateSnapshot({ ...snapshot, serverTime: 'invalid' }, 'expected-session'), { ok: false, reason: 'snapshot_server_time_invalid' })
})

test('socket gates require connection, room join, and authoritative snapshot for every viewer', () => {
  const complete = ['socket_connected', 'participant_room_join_emitted', 'snapshot_received']
  const events = [
    ...complete.map(event => ({ role: 'guest1', event })),
    ...complete.map(event => ({ role: 'guest2', event })),
  ]
  assert.equal(evaluateSocketGates(events, ['guest1', 'guest2']).pass, true)
  assert.equal(evaluateSocketGates(events.filter(event => event.event !== 'snapshot_received' || event.role !== 'guest2'), ['guest1', 'guest2']).pass, false)
})

function mediaEvents({ audio = true, video = true, audioGrows = true, videoGrows = true, totalGrows = true } = {}) {
  return [
    ...(audio ? [{ role: 'guest1', event: 'track', kind: 'audio', readyState: 'live' }] : []),
    ...(video ? [{ role: 'guest1', event: 'track', kind: 'video', readyState: 'live' }] : []),
    { role: 'guest1', event: 'stats', inBytes: 100, kinds: [{ kind: 'audio', bytes: 40 }, { kind: 'video', bytes: 60 }] },
    {
      role: 'guest1',
      event: 'stats',
      inBytes: totalGrows ? 300 : 100,
      kinds: [
        { kind: 'audio', bytes: audioGrows ? 120 : 40 },
        { kind: 'video', bytes: videoGrows ? 180 : 60 },
      ],
    },
  ]
}

test('viewer media requires live audio/video tracks and increasing total plus per-kind inbound bytes', () => {
  assert.equal(evaluateViewerMedia(mediaEvents(), 'guest1').ok, true)
  assert.equal(evaluateViewerMedia(mediaEvents({ audio: false }), 'guest1').ok, false)
  assert.equal(evaluateViewerMedia(mediaEvents({ video: false }), 'guest1').ok, false)
  assert.equal(evaluateViewerMedia(mediaEvents({ audioGrows: false }), 'guest1').ok, false)
  assert.equal(evaluateViewerMedia(mediaEvents({ videoGrows: false }), 'guest1').ok, false)
  assert.equal(evaluateViewerMedia(mediaEvents({ totalGrows: false }), 'guest1').ok, false)
  assert.equal(evaluateViewerMedia(mediaEvents().slice(0, 3), 'guest1').ok, false)
})

test('host config retains publish capability while viewer config is receive-only', () => {
  const host = buildHostConfig({ publish: { token: syntheticToken, whipUrl: 'http://media.invalid/whip', streamPath: 'live/test' }, sessionId: 's1', authToken: syntheticToken })
  assert.equal(host.capabilities.publish, true)
  assert.equal(host.token, syntheticToken)
  const viewer = buildViewerConfig({
    join: { playback: { options: [{ type: 'play_webrtc', url: 'http://media.invalid/whep' }] } },
    sessionId: 's1',
    authToken: syntheticToken,
    role: 'guest1',
  })
  assert.deepEqual(viewer.capabilities, { publish: false, play: true })
  assert.equal('token' in viewer, false)
  assert.equal('whipUrl' in viewer, false)
})

test('viewer config rejects token-bearing WHEP URLs', () => {
  assert.throws(
    () => buildViewerConfig({
      join: { playback: { options: [{ type: 'play_webrtc', url: `http://media.invalid/whep?token=${syntheticToken}` }] } },
      sessionId: 's1',
      authToken: syntheticToken,
      role: 'guest1',
    }),
    error => error instanceof HarnessFailure && error.summary === 'viewer_config_contains_publish_capability',
  )
})

test('viewer publish denial strips URL tokens, uses only the viewer bearer, and accepts 401/403', async () => {
  for (const status of [401, 403]) {
    let captured
    const result = await assertViewerPublishDenied(`http://media.invalid/whip?token=${syntheticToken}`, syntheticToken, {
      fetchImpl: async (url, init) => {
        captured = { url, init }
        return { status, body: { cancel: async () => {} } }
      },
    })
    assert.equal(result.status, status)
    assert.equal(new URL(captured.url).searchParams.has('token'), false)
    assert.equal(captured.init.headers.Authorization, `Bearer ${syntheticToken}`)
  }
  await assert.rejects(
    assertViewerPublishDenied('http://media.invalid/whip', syntheticToken, {
      fetchImpl: async () => ({ status: 201, body: { cancel: async () => {} } }),
    }),
    error => error instanceof HarnessFailure && error.summary === 'viewer_publish_was_not_denied',
  )
})

test('session end requires first END, repeated END, and one terminal database row', () => {
  const end = { ok: true, json: { data: { status: 'ENDED' } } }
  const repeat = { ok: true, json: { data: { status: 'ENDED' } } }
  const rows = [{ status: 'ENDED', ended_at: new Date().toISOString() }]
  assert.equal(evaluateSessionEnd({ end, repeat, dbRows: rows }).ok, true)
  assert.equal(evaluateSessionEnd({ end, repeat: { ok: true, json: { data: { status: 'LIVE' } } }, dbRows: rows }).ok, false)
  assert.equal(evaluateSessionEnd({ end, repeat, dbRows: [...rows, rows[0]] }).ok, false)
  assert.equal(evaluateSessionEnd({ end, repeat, dbRows: [{ status: 'ENDED', ended_at: null }] }).ok, false)
})

test('Redis post-end assertions distinguish incomplete observation from checked invalid state', () => {
  assert.deepEqual(evaluateRedisAfterEnd([{ error: 'unavailable' }], 's1'), { ok: false, reason: 'redis_observation_incomplete' })
  assert.equal(evaluateRedisAfterEnd([], 's1').ok, true)
  assert.equal(evaluateRedisAfterEnd([{ key: 'live:session:s1:state', val: 'ENDED', ttl: 30 }], 's1').ok, true)
  assert.equal(evaluateRedisAfterEnd([{ key: 'live:session:s1:state', val: 'LIVE', ttl: 30 }], 's1').ok, false)
  assert.equal(evaluateRedisAfterEnd([{ key: 'live:session:s1:viewer_count', val: '1', ttl: 30 }], 's1').ok, false)
})

test('MediaMTX observations assert active readers and ended path absence, or report NOT_TESTED', () => {
  assert.deepEqual(evaluateMediaMTXObservation({ checked: false }, 'live/test', 'active'), { ok: true, status: 'NOT_TESTED' })
  assert.equal(evaluateMediaMTXObservation({ checked: true, present: true, nameMatches: true, ready: true, readerCount: 2 }, 'live/test', 'active').status, 'PASS')
  assert.equal(evaluateMediaMTXObservation({ checked: true, present: true, nameMatches: true, ready: true, readerCount: 1 }, 'live/test', 'active').status, 'FAIL')
  assert.equal(evaluateMediaMTXObservation({ checked: true, present: false, nameMatches: true }, 'live/test', 'ended').status, 'PASS')
  assert.equal(evaluateMediaMTXObservation({ checked: true, present: true, nameMatches: true }, 'live/test', 'ended').status, 'FAIL')
})

test('PASS requires every check, no fatal errors, and confirmed cleanup for every role', () => {
  const checks = { host: true, guest1: true, guest2: true }
  const cleanup = { host: { ok: true }, guest1: { ok: true }, guest2: { ok: true } }
  assert.equal(calculatePass({ checks, errors: [], browserCleanup: cleanup, roles: ['host', 'guest1', 'guest2'] }).pass, true)
  assert.equal(calculatePass({ checks, errors: [], browserCleanup: { ...cleanup, guest2: { ok: false } }, roles: ['host', 'guest1', 'guest2'] }).pass, false)
  assert.equal(calculatePass({ checks: { ...checks, guest2: false }, errors: [], browserCleanup: cleanup, roles: ['host', 'guest1', 'guest2'] }).pass, false)
  assert.equal(calculatePass({ checks, errors: [{ type: 'fatal' }], browserCleanup: cleanup, roles: ['host', 'guest1', 'guest2'] }).pass, false)
})

test('CDP page selection requires one exact harness page target, not the browser socket', () => {
  const expected = 'http://127.0.0.1:4321/viewer?role=guest1'
  const targets = [
    { id: 'browser', type: 'browser', url: expected, webSocketDebuggerUrl: 'ws://browser' },
    { id: 'other', type: 'page', url: 'http://127.0.0.1:4321/viewer?role=guest2', webSocketDebuggerUrl: 'ws://other' },
    { id: 'page', type: 'page', url: expected, webSocketDebuggerUrl: 'ws://page' },
  ]
  assert.equal(selectHarnessPage(targets, expected).id, 'page')
  assert.throws(() => selectHarnessPage([...targets, { id: 'duplicate', type: 'page', url: expected, webSocketDebuggerUrl: 'ws://duplicate' }], expected), HarnessFailure)
})

class FakeWebSocket {
  static last = null
  constructor(url) {
    this.url = url
    FakeWebSocket.last = this
    queueMicrotask(() => this.onopen?.())
  }
  send(raw) {
    const command = JSON.parse(raw)
    assert.equal(command.method, 'Runtime.evaluate')
    assert.equal(command.params.awaitPromise, true)
    queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ id: 1, result: { value: this.value } }) }))
  }
  close() { this.onclose?.() }
}

const cdpTargets = [
  { id: 'browser', type: 'browser', url: 'http://127.0.0.1:4321/viewer?role=guest1', webSocketDebuggerUrl: 'ws://browser' },
  { id: 'guest-page', type: 'page', url: 'http://127.0.0.1:4321/viewer?role=guest1', webSocketDebuggerUrl: 'ws://guest-page' },
]

function cdpOptions(value) {
  return {
    fetchImpl: async () => jsonResponse(200, cdpTargets),
    WebSocketImpl: class extends FakeWebSocket {
      constructor(url) { super(url); this.value = value }
    },
    timeoutMs: 100,
  }
}

test('CDP cleanup validates role/page markers and explicit completed cleanup result', async () => {
  const result = await cdpInvokeHarnessStop(4321, { url: 'http://127.0.0.1:4321/viewer?role=guest1', role: 'guest1' }, cdpOptions({
    role: 'guest1', page: '/viewer', result: { ok: true, completed: true },
  }))
  assert.equal(result.ok, true)
  assert.equal(result.targetId, 'guest-page')
  assert.equal(FakeWebSocket.last.url, 'ws://guest-page')
})

test('CDP cleanup rejects incomplete cleanup and marker mismatches', async () => {
  const incomplete = await cdpInvokeHarnessStop(4321, { url: 'http://127.0.0.1:4321/viewer?role=guest1', role: 'guest1' }, cdpOptions({
    role: 'guest1', page: '/viewer', result: { ok: true, completed: false },
  }))
  assert.deepEqual(incomplete, { ok: false, reason: 'cleanup_not_confirmed' })
  const mismatch = await cdpInvokeHarnessStop(4321, { url: 'http://127.0.0.1:4321/viewer?role=guest1', role: 'guest1' }, cdpOptions({
    role: 'guest2', page: '/viewer', result: { ok: true, completed: true },
  }))
  assert.deepEqual(mismatch, { ok: false, reason: 'cdp_page_marker_mismatch' })
})

test('process cleanup waits for the actual exit event and detects timeouts', async () => {
  const proc = new EventEmitter()
  proc.exitCode = null
  proc.signalCode = null
  const pending = waitForProcessExit(proc, 100)
  queueMicrotask(() => proc.emit('exit', 0, null))
  assert.deepEqual(await pending, { ok: true, code: 0, signal: null })

  const stuck = new EventEmitter()
  stuck.exitCode = null
  stuck.signalCode = null
  assert.deepEqual(await waitForProcessExit(stuck, 5), { ok: false, reason: 'process_exit_timeout' })
})
