// CG-16.3.6.4 — /live Socket.IO contract regression (source-level contract lock)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const src = readFileSync('src/live/live.gateway.ts', 'utf8')
const EXPECTED_EVENTS = [
  'live.session.join','live.session.leave','live.chat.send','live.viewer.heartbeat',
  'battle:snapshot.request','participant:room.join','participant:room.leave','participant:snapshot.request',
]

test('eight-event contract is locked', () => {
  for (const ev of EXPECTED_EVENTS) assert.ok(src.includes(`'${ev}'`), `missing event ${ev}`)
  const found = [...src.matchAll(/@SubscribeMessage\('([^']+)'\)/g)].map(m => m[1])
  assert.deepEqual(found.sort(), [...EXPECTED_EVENTS].sort(), 'event inventory changed')
})

test('handshake middleware rejects before accept', () => {
  assert.ok(src.includes('server.use('), 'server.use middleware missing')
  assert.ok(src.includes("next(new Error('unauthorized'))"), 'unauthorized rejection missing')
  assert.ok(src.includes('verifyAsync'), 'JWT verify missing')
  assert.ok(src.includes("purpose !== 'access'"), 'purpose check missing')
})

test('identity is JWT-derived only', () => {
  assert.ok(src.includes('client.userId = String(user.id)'), 'userId not set from verified user')
  })

test('no token/secret logging', () => {
  assert.ok(!/logger\.(log|warn|error).*token/i.test(src.replace(/accessTokenExp/g,'')), 'token may be logged')
})

test('join returns deterministic ack', () => {
  assert.ok(src.includes("return { ok: false, error: 'unauthorized' }"), 'failure ack missing')
  assert.ok(src.includes('return { ok: true,'), 'success ack missing')
})
