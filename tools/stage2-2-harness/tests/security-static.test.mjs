import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const HARNESS = path.resolve(__dirname, '..')
const read = name => fs.readFileSync(path.join(HARNESS, name), 'utf8')

function ordered(source, earlier, later) {
  const first = source.indexOf(earlier)
  const second = source.indexOf(later)
  assert.notEqual(first, -1, `missing source marker: ${earlier}`)
  assert.notEqual(second, -1, `missing source marker: ${later}`)
  assert.ok(first < second, `${earlier} must precede ${later}`)
}

test('three-browser runner never authenticates with a redacted placeholder', () => {
  const source = read('run-3-browser.mjs')
  assert.doesNotMatch(source, /Bearer\s+\[REDACTED\]/i)
  assert.match(source, /api\(method, requestPath, body, token, \{ apiBase: API \}\)/)
  assert.match(read('lib/harness-core.mjs'), /headers\.Authorization = `Bearer \$\{token\}`/)
  for (const name of ['HOST_USERNAME', 'HOST_PASSWORD', 'GUEST1_USERNAME', 'GUEST1_PASSWORD', 'GUEST2_USERNAME', 'GUEST2_PASSWORD']) {
    assert.match(source, new RegExp(`requireEnvironment\\('${name}'\\)`))
  }
  assert.match(source, /multiguestCapacityTested:\s*false/)
})

test('runner enforces host LIVE and authorized REST joins before launching viewers', () => {
  const source = read('run-3-browser.mjs')
  ordered(source, "launchRole('host')", '/publisher/verify')
  ordered(source, '/publisher/verify', "mode: 'webrtc'")
  ordered(source, "mode: 'webrtc'", "launchRole('guest1')")
  ordered(source, "launchRole('guest1')", 'const media = evaluateViewerMedia')
  assert.match(source, /publisher_not_verified_live/)
  assert.match(source, /guest_join_session_not_live/)
})

test('viewer page cannot consume publish credentials and waits for snapshot before WHEP', () => {
  const source = read('viewer.html')
  assert.doesNotMatch(source, /cfg\.(token|whipUrl)\b/)
  assert.doesNotMatch(source, /searchParams\.set\(['"]token['"]/)
  assert.doesNotMatch(source, /mediaConstraints[\s\S]*?audio:\s*true/)
  assert.match(source, /'token' in cfg/)
  assert.match(source, /'whipUrl' in cfg/)
  ordered(source, "socket.on('participant:snapshot'", "await connectParticipantRoom(cfg)")
  ordered(source, 'await connectParticipantRoom(cfg)', 'const whepResponse = await fetch')
  assert.match(source, /addTransceiver\('audio'/)
  assert.match(source, /addTransceiver\('video'/)
})

test('server config is one-time and viewer responses are allowlisted read-only', () => {
  const source = read('harness-server.mjs')
  assert.match(source, /const servedRoles = new Set\(\)/)
  assert.match(source, /servedRoles\.has\(role\)/)
  assert.match(source, /config_already_retrieved/)
  assert.match(source, /delete safe\.token/)
  assert.match(source, /delete safe\.whipUrl/)
  assert.match(source, /safe\.capabilities = \{ publish: false, play: true \}/)
})

test('runner compares raw snapshot IDs before display/persistence redaction', () => {
  const source = read('run-3-browser.mjs')
  ordered(source, 'validateSnapshot(snapshot, sessionId)', 'redactEvidence(harness.results.filter')
  assert.match(source, /if \(!validation\.ok\)/)
  assert.match(read('lib/harness-core.mjs'), /snapshot_session_id_mismatch/)
})

test('fatal WHIP/WHEP records and per-viewer media proof are mandatory', () => {
  const source = read('run-3-browser.mjs')
  assert.match(source, /FATAL_EVENTS[\s\S]*?whip_failed[\s\S]*?whep_failed/)
  assert.match(source, /findFatalEvent\(harness\.results, role, FATAL_EVENTS\)/)
  assert.match(source, /evaluateViewerMedia\(harness\.results, role\)/)
  assert.match(source, /whep\.hasLocation === true && media\.ok/)
})

test('PASS and evidence persistence occur only after cleanup in the common finally path', () => {
  const source = read('run-3-browser.mjs')
  assert.match(source, /\} finally \{/)
  ordered(source, 'evidence.browserCleanup[role] = cleanup', 'checks.harnessClosed = harnessClosed')
  ordered(source, 'checks.harnessClosed = harnessClosed', 'const pass = calculatePass')
  ordered(source, 'const pass = calculatePass', 'const persisted = redactEvidence')
  ordered(source, 'const persisted = redactEvidence', 'fs.writeFileSync')
  assert.match(source, /browserCleanup: evidence\.browserCleanup/)
  assert.match(source, /cdpInvokeHarnessStop/)
  assert.match(source, /waitForProcessExit\(proc\)/)
})

test('repeat end, database state, and observation status are explicitly represented', () => {
  const source = read('run-3-browser.mjs')
  assert.match(source, /evaluateSessionEnd/)
  assert.match(source, /evaluateRedisAfterEnd/)
  assert.match(source, /evaluateMediaMTXObservation/)
  assert.match(source, /redis\.status = 'NOT_TESTED'/)
  assert.match(source, /mediamtx\.status = 'NOT_TESTED'/)
  assert.match(source, /repeatEnd/)
})

test('legacy JavaScript harnesses use environment input without literal login fields or token output', () => {
  const files = [
    'test-whip.mjs',
    'test-ice-restart.mjs',
    'run-stage4-recovery-browser.mjs',
    'run-stage4-phase1.mjs',
    'run-stage4-phase2.mjs',
    'test-scenarios.js',
    'lib/legacy-credentials.mjs',
  ]
  for (const file of files) {
    const source = read(file)
    assert.doesNotMatch(source, /(?:password|identifier)\s*:\s*['"][^'"]+['"]/i, `${file} contains a literal login field`)
    assert.doesNotMatch(source, /Bearer\s+\[REDACTED\]/i, `${file} contains placeholder authentication`)
    assert.doesNotMatch(source, /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/, `${file} contains a JWT literal`)
    assert.doesNotMatch(source, /console\.(?:log|error)[^\n]*(?:access_token|refresh_token|password\s*:)/i, `${file} prints credential fields`)
    assert.match(source, /process\.env\[?`?\$\{prefix\}|loginWithEnvironment|process\.env\.API_BASE|process\.env\[/, `${file} lacks environment-driven input`)
  }
})

test('account setup scripts preserve a secure environment-only wrapper and no login fallback', () => {
  const legacy = read('setup-test-accounts.ps1')
  const secure = read('setup-test-accounts-secure.ps1')
  assert.match(legacy, /setup-test-accounts-secure\.ps1/)
  assert.match(legacy, /-UseEnvironment/)
  assert.doesNotMatch(legacy, /TestPass|password\s*=|token\s*=/i)
  assert.match(secure, /\[CmdletBinding\(\)\]/)
  assert.match(secure, /Set-StrictMode -Version Latest/)
  assert.match(secure, /Read-Host -AsSecureString/)
  assert.match(secure, /GetEnvironmentVariable/)
  assert.match(secure, /\/auth\/register/)
  assert.match(secure, /\$response\.data\.status -eq 'ok'/)
  assert.doesNotMatch(secure, /\/auth\/login/i)
  assert.doesNotMatch(secure, /Write-Host[^\n]*(?:\$password|\$token|PasswordPlain|access_token)/i)
  assert.match(secure, /duplicate_abort|duplicate_conflict|duplicate_username/)
})
