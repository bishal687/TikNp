import test from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveLegacyApiBase,
  requireLegacyCredentials,
  loginWithEnvironment,
} from '../lib/legacy-credentials.mjs'
import { HarnessFailure } from '../lib/harness-core.mjs'

const originalEnvironment = {
  API_BASE: process.env.API_BASE,
  HOST_USERNAME: process.env.HOST_USERNAME,
  HOST_PASSWORD: process.env.HOST_PASSWORD,
  GUEST1_USERNAME: process.env.GUEST1_USERNAME,
  GUEST1_PASSWORD: process.env.GUEST1_PASSWORD,
}

function restoreEnvironment() {
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
}

test.after(() => restoreEnvironment())

test('legacy API base accepts loopback only and rejects remote or credential-bearing URLs', () => {
  process.env.API_BASE = 'http://127.0.0.1:3001/api/v1/'
  assert.equal(resolveLegacyApiBase(), 'http://127.0.0.1:3001/api/v1')
  process.env.API_BASE = 'http://example.invalid/api/v1'
  assert.throws(() => resolveLegacyApiBase(), error => error instanceof HarnessFailure && error.summary === 'legacy_api_must_be_local')
  process.env.API_BASE = 'http://user:synthetic@127.0.0.1:3001/api/v1'
  assert.throws(() => resolveLegacyApiBase(), HarnessFailure)
  restoreEnvironment()
})

test('legacy credentials are environment-only and missing values fail closed', () => {
  process.env.HOST_USERNAME = 'phase0_host_test'
  process.env.HOST_PASSWORD = 'synthetic-legacy-password'
  assert.deepEqual(requireLegacyCredentials('HOST'), { username: 'phase0_host_test', password: 'synthetic-legacy-password' })
  delete process.env.GUEST1_PASSWORD
  assert.throws(() => requireLegacyCredentials('GUEST1'), error => error instanceof HarnessFailure && error.summary === 'missing_guest1_environment_credentials')
  restoreEnvironment()
})

test('legacy login sends environment credentials and a real bearer-safe response path', async () => {
  process.env.API_BASE = 'http://127.0.0.1:3001/api/v1'
  process.env.HOST_USERNAME = 'phase0_host_test'
  process.env.HOST_PASSWORD = 'synthetic-legacy-password'
  const originalFetch = globalThis.fetch
  let captured
  globalThis.fetch = async (url, init) => {
    captured = { url, init }
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ success: true, data: { access_token: 'synthetic-legacy-token', user: { public_id: 'public-test' } } }),
    }
  }
  try {
    const login = await loginWithEnvironment('HOST')
    assert.equal(captured.url, 'http://127.0.0.1:3001/api/v1/auth/login')
    assert.equal(JSON.parse(captured.init.body).identifier, 'phase0_host_test')
    assert.equal(JSON.parse(captured.init.body).password, 'synthetic-legacy-password')
    assert.equal(login.data.access_token, 'synthetic-legacy-token')
    assert.equal(login.password, null)
  } finally {
    globalThis.fetch = originalFetch
    restoreEnvironment()
  }
})

test('legacy login failure does not fall back to registration or expose response bodies', async () => {
  process.env.API_BASE = 'http://127.0.0.1:3001/api/v1'
  process.env.HOST_USERNAME = 'phase0_host_test'
  process.env.HOST_PASSWORD = 'synthetic-legacy-password'
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    text: async () => JSON.stringify({ detail: 'sensitive raw response' }),
  })
  try {
    await assert.rejects(loginWithEnvironment('HOST'), error => error instanceof HarnessFailure && error.summary === 'environment_login_failed')
  } finally {
    globalThis.fetch = originalFetch
    restoreEnvironment()
  }
})
