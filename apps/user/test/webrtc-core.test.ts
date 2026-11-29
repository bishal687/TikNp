import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  sleep,
  backoffDelay,
  safeClosePc,
  createAbortController,
  isTerminalPhase,
  isRecoveryPhase,
  classifyConnectionHealth,
  createGraceTimer,
  createRecoveryLock,
  shouldRetryOnError,
  resetRetryCounters,
} from '../src/features/live/webrtc/connection-state.ts'
import { DEFAULT_RECOVERY_CONFIG } from '../src/features/live/webrtc/webrtc-types.ts'
import { normalizeIceServers, withToken, buildConfig, extractIceCredentialsFromSdp, createIceRestartOffer } from '../src/features/live/webrtc/ice-configuration.ts'
import { replaceTrack, onDeviceChange } from '../src/features/live/webrtc/media-device-manager.ts'

describe('connection-state utilities', () => {
  it('sleep resolves after delay', async () => {
    const start = Date.now()
    await sleep(10)
    assert.ok(Date.now() - start >= 5)
  })

  it('backoffDelay increases exponentially with jitter', () => {
    const d1 = backoffDelay(1, 1000, 15000)
    const d2 = backoffDelay(2, 1000, 15000)
    const d3 = backoffDelay(3, 1000, 15000)
    assert.ok(d2 > d1)
    assert.ok(d3 > d2)
    assert.ok(d1 >= 1000 && d1 <= 15000)
    assert.ok(d2 >= 2000 && d2 <= 15000)
    assert.ok(d3 >= 4000 && d3 <= 15000)
  })

  it('safeClosePc handles null gracefully', () => {
    const cleanups = safeClosePc(null)
    assert.deepEqual(cleanups, [])
  })

  it('createAbortController returns AbortController', () => {
    const ctrl = createAbortController()
    assert.ok(ctrl instanceof AbortController)
  })

  it('isTerminalPhase identifies terminal phases', () => {
    assert.ok(isTerminalPhase('failed'))
    assert.ok(isTerminalPhase('stopped'))
    assert.ok(isTerminalPhase('ended'))
    assert.ok(!isTerminalPhase('connected'))
    assert.ok(!isTerminalPhase('reconnecting'))
  })

  it('isRecoveryPhase identifies recovery phases', () => {
    assert.ok(isRecoveryPhase('reconnecting'))
    assert.ok(isRecoveryPhase('interrupted'))
    assert.ok(isRecoveryPhase('disconnected'))
    assert.ok(!isRecoveryPhase('connected'))
    assert.ok(!isRecoveryPhase('failed'))
  })

  it('classifyConnectionHealth returns null for null pc', () => {
    const result = classifyConnectionHealth(null)
    assert.equal(result, null)
  })

  it('createGraceTimer calls callback after timeout', async () => {
    let called = false
    const { promise, cancel } = createGraceTimer(10, () => { called = true })
    await promise
    assert.ok(called)
    cancel()
  })

  it('createGraceTimer can be cancelled', async () => {
    let called = false
    const { promise, cancel } = createGraceTimer(50, () => { called = true })
    cancel()
    await promise
    assert.ok(!called)
  })

  it('createRecoveryLock prevents concurrent access', () => {
    const { tryLock, unlock } = createRecoveryLock()
    assert.ok(tryLock())
    assert.ok(!tryLock())
    unlock()
    assert.ok(tryLock())
  })

  it('shouldRetryOnError returns false for auth errors', () => {
    assert.ok(!shouldRetryOnError(new Error('401 Unauthorized')))
    assert.ok(!shouldRetryOnError(new Error('403 Forbidden')))
    assert.ok(!shouldRetryOnError(new Error('unauthorized')))
    assert.ok(!shouldRetryOnError(new Error('forbidden')))
    assert.ok(!shouldRetryOnError(new Error('token revoked')))
    assert.ok(!shouldRetryOnError(new Error('token expired')))
    assert.ok(!shouldRetryOnError(new Error('session ended')))
    assert.ok(!shouldRetryOnError(new Error('cancelled')))
  })

  it('shouldRetryOnError returns true for network errors', () => {
    assert.ok(shouldRetryOnError(new Error('Network error')))
    assert.ok(shouldRetryOnError(new Error('timeout')))
    assert.ok(shouldRetryOnError(new Error('ICE failed')))
    assert.ok(shouldRetryOnError(new Error('connection failed')))
  })

  it('resetRetryCounters returns zeroed counters', () => {
    const { attempt, iceRestartAttempts } = resetRetryCounters()
    assert.equal(attempt, 0)
    assert.equal(iceRestartAttempts, 0)
  })

  it('DEFAULT_RECOVERY_CONFIG has expected defaults', () => {
    assert.equal(DEFAULT_RECOVERY_CONFIG.iceDisconnectGraceMs, 4000)
    assert.equal(DEFAULT_RECOVERY_CONFIG.maxIceRestartAttempts, 3)
    assert.equal(DEFAULT_RECOVERY_CONFIG.maxReconnectAttempts, 5)
    assert.equal(DEFAULT_RECOVERY_CONFIG.backoffBaseMs, 1000)
    assert.equal(DEFAULT_RECOVERY_CONFIG.backoffCapMs, 15000)
    assert.equal(DEFAULT_RECOVERY_CONFIG.recoveryTimeoutMs, 30000)
    assert.equal(DEFAULT_RECOVERY_CONFIG.statsPollIntervalMs, 3000)
    assert.equal(DEFAULT_RECOVERY_CONFIG.stableMediaThresholdMs, 10000)
  })
})

describe('ice-configuration', () => {
  it('normalizeIceServers handles empty input', () => {
    assert.deepEqual(normalizeIceServers(null), [])
    assert.deepEqual(normalizeIceServers(undefined), [])
    assert.deepEqual(normalizeIceServers('not-array'), [])
  })

  it('normalizeIceServers parses valid servers', () => {
    const input = [
      { urls: 'stun:stun.example.com' },
      { urls: ['turn:turn.example.com'], username: 'user', credential: 'pass' },
    ]
    const result = normalizeIceServers(input)
    assert.equal(result.length, 2)
    assert.equal(result[0].urls, 'stun:stun.example.com')
    // urls is normalized to array
    assert.deepEqual(result[1].urls, ['turn:turn.example.com'])
    assert.equal(result[1].username, 'user')
    assert.equal(result[1].credential, 'pass')
  })

  it('withToken adds token to URL', () => {
    const url = 'https://example.com/whip'
    const result = withToken(url, 'test-token')
    assert.ok(result?.includes('token=test-token'))
  })

  it('withToken does not duplicate token', () => {
    const url = 'https://example.com/whip?token=existing'
    const result = withToken(url, 'new-token')
    assert.ok(result?.includes('token=existing'))
    assert.ok(!result?.includes('token=new-token'))
  })

  it('buildConfig creates valid config', () => {
    const config = buildConfig({
      whipUrl: 'https://example.com/whip',
      whepUrl: 'https://example.com/whep',
      token: 'test-token',
      iceServers: [{ urls: 'stun:stun.example.com' }],
      iceTransportPolicy: 'relay',
    })
    assert.equal(config.whipUrl, 'https://example.com/whip')
    assert.equal(config.whepUrl, 'https://example.com/whep')
    assert.equal(config.token, 'test-token')
    assert.equal(config.iceTransportPolicy, 'relay')
    assert.equal(config.iceServers.length, 1)
  })

  it('extractIceCredentialsFromSdp extracts ufrag and pwd', () => {
    const sdp = `v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\na=ice-ufrag:abc123\r\na=ice-pwd:def456\r\n`
    const result = extractIceCredentialsFromSdp(sdp)
    assert.ok(result)
    assert.equal(result?.ufrag, 'abc123')
    assert.equal(result?.pwd, 'def456')
  })

  it('extractIceCredentialsFromSdp returns null for missing credentials', () => {
    const sdp = `v=0\r\no=- 0 0 IN IP4 127.0.0.1\r\n`
    const result = extractIceCredentialsFromSdp(sdp)
    assert.equal(result, null)
  })

  it('createIceRestartOffer returns a promise (skipped in Node.js)', () => {
    // RTCPeerConnection is not available in Node.js, test in browser
  })
})

describe('media-device-manager', () => {
  it('replaceTrack returns error for closed pc (skipped in Node.js)', () => {
    // RTCPeerConnection is not available in Node.js, test in browser
  })

  it('replaceTrack returns error for missing sender (skipped in Node.js)', () => {
    // RTCPeerConnection is not available in Node.js, test in browser
  })

  it('onDeviceChange returns cleanup function', () => {
    const cleanup = onDeviceChange(() => {})
    assert.ok(typeof cleanup === 'function')
    cleanup()
  })
})