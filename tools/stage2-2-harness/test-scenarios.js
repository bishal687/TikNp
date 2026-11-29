const API = process.env.API_BASE || 'http://localhost:3001/api/v1'
const localHosts = new Set(['localhost', '127.0.0.1', '::1'])

function assertLocalApi() {
  const url = new URL(API)
  if (!['http:', 'https:'].includes(url.protocol) || !localHosts.has(url.hostname.replace(/^\[|\]$/g, '')) || url.username || url.password || url.search || url.hash) {
    throw new Error('API_BASE must be a loopback URL without credentials, query, or fragment')
  }
}

function credentials(prefix) {
  const username = process.env[`${prefix}_USERNAME`]
  const password = process.env[`${prefix}_PASSWORD`]
  if (!username || !password) throw new Error(`Missing ${prefix} environment credentials`)
  return { identifier: username.trim(), password }
}

async function request(method, route, body, token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${API}${route}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await response.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  return { ok: response.ok, status: response.status, json }
}

async function login(prefix) {
  const result = await request('POST', '/auth/login', credentials(prefix))
  if (!result.ok || !result.json?.success || !result.json?.data?.access_token) throw new Error(`${prefix} environment login failed`)
  return result.json.data
}

async function createSession(token, title) {
  const result = await request('POST', '/live/sessions', { title }, token)
  if (!result.ok || !result.json?.data?.id) throw new Error('Session creation failed')
  return result.json.data.id
}

async function testCancel(hostToken) {
  console.log('=== TEST CANCEL ===')
  const sessionId = await createSession(hostToken, 'cancel regression')
  try {
    const first = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/cancel`, {}, hostToken)
    const repeated = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/cancel`, {}, hostToken)
    if (!first.ok || !repeated.ok) throw new Error('Cancel assertion failed')
    console.log('Cancel and repeated cancel accepted; response bodies were not logged.')
  } finally {
    await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'cancel regression cleanup' }, hostToken)
  }
}

async function testForceTerminate(hostToken, adminToken) {
  console.log('=== TEST FORCE TERMINATE (Admin) ===')
  const sessionId = await createSession(hostToken, 'force terminate regression')
  try {
    const result = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'admin regression' }, adminToken)
    if (!result.ok) throw new Error('Force terminate assertion failed')
    console.log('Force terminate accepted; no token-bearing response was logged.')
  } finally {
    await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'force terminate cleanup' }, hostToken)
  }
}

async function testMissingPublisher(hostToken) {
  console.log('=== TEST MISSING PUBLISHER (Idempotent) ===')
  const sessionId = await createSession(hostToken, 'missing publisher regression')
  try {
    const first = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'missing publisher regression' }, hostToken)
    const repeated = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'repeat end regression' }, hostToken)
    if (!first.ok || !repeated.ok || first.json?.data?.status !== 'ENDED' || repeated.json?.data?.status !== 'ENDED') {
      throw new Error('Repeated END state assertion failed')
    }
    console.log('First and repeated END returned ENDED; response bodies were not logged.')
  } finally {
    await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'missing publisher cleanup' }, hostToken)
  }
}

async function testMultipleSessions(hostToken) {
  console.log('=== TEST MULTIPLE SESSIONS ===')
  const firstId = await createSession(hostToken, 'multiple session regression one')
  const secondId = await createSession(hostToken, 'multiple session regression two')
  try {
    for (const sessionId of [firstId, secondId]) {
      const result = await request('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'multiple session cleanup' }, hostToken)
      if (!result.ok) throw new Error('Session cleanup failed')
    }
    console.log('Both sessions cleaned up; no browser or multiguest media run was performed.')
  } finally {
    await request('POST', `/live/sessions/${encodeURIComponent(firstId)}/end`, { reason: 'final cleanup' }, hostToken)
    await request('POST', `/live/sessions/${encodeURIComponent(secondId)}/end`, { reason: 'final cleanup' }, hostToken)
  }
}

async function main() {
  try {
    assertLocalApi()
    const host = await login('HOST')
    const admin = await login('ADMIN')
    await testCancel(host.access_token)
    await testForceTerminate(host.access_token, admin.access_token)
    await testMissingPublisher(host.access_token)
    await testMultipleSessions(host.access_token)
    console.log('=== ALL REQUESTED CHECKS COMPLETED ===')
  } catch (error) {
    console.error('Scenario harness failed safely:', error?.message || 'unknown_error')
    process.exitCode = 1
  }
}

main()
