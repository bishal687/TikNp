import { api, HarnessFailure } from './harness-core.mjs'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1'])

export function resolveLegacyApiBase() {
  const value = process.env.API_BASE || 'http://localhost:3001/api/v1'
  const url = new URL(value)
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (!['http:', 'https:'].includes(url.protocol) || !LOCAL_HOSTS.has(host) || url.username || url.password || url.search || url.hash) {
    throw new HarnessFailure('legacy_api_must_be_local', 'environment')
  }
  return value.replace(/\/$/, '')
}

export function requireLegacyCredentials(prefix = 'HOST') {
  const username = process.env[`${prefix}_USERNAME`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (typeof username !== 'string' || !username.trim() || typeof password !== 'string' || !password) {
    throw new HarnessFailure(`missing_${prefix.toLowerCase()}_environment_credentials`, 'environment')
  }
  return { username: username.trim(), password }
}

export async function loginWithEnvironment(prefix = 'HOST') {
  const apiBase = resolveLegacyApiBase()
  const { username, password } = requireLegacyCredentials(prefix)
  const result = await api('POST', '/auth/login', { identifier: username, password }, null, { apiBase })
  if (!result.ok || !result.json?.success || !result.json?.data?.access_token) {
    throw new HarnessFailure('environment_login_failed', 'auth')
  }
  return { apiBase, username, password: null, data: result.json.data }
}

export function safeFailure(error) {
  return { category: error?.code || 'legacy_harness_error', operation: error?.stage || 'runtime' }
}
