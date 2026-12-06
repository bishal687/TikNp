import test from 'node:test'
import assert from 'node:assert/strict'
import { startHarnessServer } from '../harness-server.mjs'
import { REDACTED } from '../lib/harness-core.mjs'

const syntheticToken = 'synthetic.server.token'
const syntheticPassword = 'synthetic-server-password'

async function fixture(t, config) {
  const harness = await startHarnessServer({ config })
  t.after(() => harness.close())
  const base = `http://127.0.0.1:${harness.port}`
  return { harness, base }
}

test('role config is served once and repeat retrieval returns 409', async t => {
  const { harness, base } = await fixture(t, {
    host: {
      whipUrl: 'http://media.invalid/whip',
      token: syntheticToken,
      streamPath: 'live/test',
      sessionId: 'raw-session-id',
      authToken: syntheticToken,
      role: 'host',
      capabilities: { publish: true, play: false },
    },
  })
  const first = await fetch(`${base}/config?role=host`)
  assert.equal(first.status, 200)
  assert.equal(first.headers.get('cache-control'), 'no-store')
  assert.equal(first.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(first.headers.get('x-content-type-options'), 'nosniff')
  const firstBody = await first.json()
  assert.equal(firstBody.token, syntheticToken)
  assert.equal(firstBody.capabilities.publish, true)

  const second = await fetch(`${base}/config?role=host`)
  assert.equal(second.status, 409)
  assert.deepEqual(await second.json(), { error: 'config_already_retrieved' })
  assert.deepEqual(harness.configRequests.map(item => item.status), [200, 409])
})

test('viewer config strips publish token and WHIP URL even if accidentally supplied', async t => {
  const { base } = await fixture(t, {
    guest1: {
      whepUrl: 'http://media.invalid/whep',
      streamPath: 'live/test',
      sessionId: 'raw-session-id',
      authToken: syntheticToken,
      token: syntheticToken,
      whipUrl: 'http://media.invalid/whip',
      role: 'guest1',
      capabilities: { publish: true, play: true },
      unexpected: 'must not leak',
    },
  })
  const response = await fetch(`${base}/config?role=guest1`)
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal('token' in body, false)
  assert.equal('whipUrl' in body, false)
  assert.equal('unexpected' in body, false)
  assert.deepEqual(body.capabilities, { publish: false, play: true })
  assert.equal(body.authToken, syntheticToken)
})

test('unknown or not-ready roles return 404 without consuming the one-time slot', async t => {
  const config = {
    guest2: {
      whepUrl: 'http://media.invalid/whep',
      sessionId: 'raw-session-id',
      authToken: syntheticToken,
      role: 'guest2',
    },
  }
  const { harness, base } = await fixture(t, config)
  assert.equal((await fetch(`${base}/config?role=unknown`)).status, 404)
  assert.equal((await fetch(`${base}/config?role=guest1`)).status, 404)
  config.guest1 = {
    whepUrl: 'http://media.invalid/whep',
    sessionId: 'raw-session-id',
    authToken: syntheticToken,
    role: 'guest1',
  }
  assert.equal((await fetch(`${base}/config?role=guest1`)).status, 200)
  assert.equal((await fetch(`${base}/config?role=guest1`)).status, 409)
  assert.deepEqual(harness.configRequests.map(item => [item.role, item.status]), [
    ['unknown', 404],
    ['guest1', 404],
    ['guest1', 200],
    ['guest1', 409],
  ])
})

test('result storage retains raw session IDs in memory but redacts credentials', async t => {
  const { harness, base } = await fixture(t, {})
  const response = await fetch(`${base}/result`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      role: 'guest1',
      event: 'snapshot_received',
      sessionId: 'raw-session-id',
      viewerSessionId: 'raw-viewer-id',
      authToken: syntheticToken,
      nested: { password: syntheticPassword, authorization: `Bearer ${syntheticToken}` },
    }),
  })
  assert.equal(response.status, 200)
  assert.equal(harness.results.length, 1)
  const stored = harness.results[0]
  assert.equal(stored.sessionId, 'raw-session-id')
  assert.equal(stored.viewerSessionId, 'raw-viewer-id')
  assert.equal(stored.authToken, REDACTED)
  assert.equal(stored.nested.password, REDACTED)
  assert.equal(stored.nested.authorization, REDACTED)
  assert.equal(JSON.stringify(stored).includes(syntheticToken), false)
  assert.equal(JSON.stringify(stored).includes(syntheticPassword), false)
})

test('oversized or malformed result bodies are rejected without storing data', async t => {
  const { harness, base } = await fixture(t, {})
  const oversized = await fetch(`${base}/result`, { method: 'POST', body: 'x'.repeat(65537) })
  assert.equal(oversized.status, 413)
  const malformed = await fetch(`${base}/result`, { method: 'POST', body: '{not-json' })
  assert.equal(malformed.status, 400)
  assert.equal(harness.results.length, 0)
})
