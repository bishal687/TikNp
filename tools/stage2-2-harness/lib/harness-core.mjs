export const REDACTED = '[REDACTED]'

const SENSITIVE_KEYS = new Set([
  'token', 'authtoken', 'accesstoken', 'refreshtoken', 'publishtoken',
  'password', 'passwd', 'secret', 'clientsecret', 'authorization',
  'cookie', 'setcookie', 'credential', 'credentials', 'privatekey', 'streamkey',
])
const SENSITIVE_TEXT_KEYS = '(?:token|access_token|refresh_token|authToken|password|secret|authorization|cookie)'
const SHELL_SECRET_ASSIGNMENT = /\b([A-Z][A-Z0-9_]*(?:PASSWORD|TOKEN|SECRET))\s*=\s*[^\s,;]+/g

export class HarnessFailure extends Error {
  constructor(summary, operation = 'harness') {
    super(summary)
    this.name = 'HarnessFailure'
    this.summary = summary
    this.operation = operation
  }
}

function redactString(value, secrets) {
  let out = String(value)
  for (const secret of [...secrets].filter(Boolean).sort((a, b) => b.length - a.length)) {
    out = out.split(secret).join(REDACTED)
  }
  out = out.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, `Bearer ${REDACTED}`)
  out = out.replace(new RegExp(`([?&]${SENSITIVE_TEXT_KEYS}=)[^&#\\s]*`, 'gi'), `$1${REDACTED}`)
  out = out.replace(new RegExp(`(["']${SENSITIVE_TEXT_KEYS}["']\\s*:\\s*["'])[^"']*(["'])`, 'gi'), `$1${REDACTED}$2`)
  out = out.replace(SHELL_SECRET_ASSIGNMENT, `$1=${REDACTED}`)
  return out.length > 1000 ? `${out.slice(0, 1000)}...[truncated]` : out
}

export function redactEvidence(value, secrets = [], { redactSessionId = true } = {}) {
  const knownSecrets = secrets instanceof Set ? secrets : new Set(secrets)
  if (typeof value === 'string') return redactString(value, knownSecrets)
  if (value === null || value === undefined || typeof value !== 'object') return value
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(item => redactEvidence(item, knownSecrets, { redactSessionId }))

  const out = {}
  for (const [key, item] of Object.entries(value)) {
    const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '')
    if (SENSITIVE_KEYS.has(normalized) || (redactSessionId && ['sessionid', 'viewersessionid'].includes(normalized))) {
      out[key] = REDACTED
    } else {
      out[key] = redactEvidence(item, knownSecrets, { redactSessionId })
    }
  }
  return out
}

export function sanitizeResultPayload(payload) {
  return redactEvidence(payload, [], { redactSessionId: false })
}

export function sanitizeError(error, operation = 'unknown') {
  const rawStatus = error?.status ?? error?.response?.status ?? error?.StatusCode ?? 'unknown'
  const statusCode = Number.isInteger(Number(rawStatus)) && Number(rawStatus) >= 0 ? Number(rawStatus) : 'unknown'
  let category = 'api_error'
  if (statusCode === 0 || statusCode === 'unknown') category = 'network_error'
  else if (statusCode >= 400 && statusCode < 500) category = 'client_error_4xx'
  else if (statusCode >= 500) category = 'server_error_5xx'
  if (operation.includes('socket')) category = 'socket_error'
  return {
    type: 'error',
    category,
    statusCode,
    operation: String(operation).replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 80),
  }
}

function validateApiBase(apiBase) {
  const url = new URL(apiBase)
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new HarnessFailure('invalid_api_base', 'api')
  }
  return apiBase.replace(/\/$/, '')
}

export async function api(method, requestPath, body, token, options = {}) {
  const base = validateApiBase(options.apiBase || process.env.API_BASE || 'http://localhost:3001/api/v1')
  const fetchImpl = options.fetchImpl || fetch
  const headers = { 'Content-Type': 'application/json' }
  if (token) {
    if (typeof token !== 'string' || /^\[REDACTED\]$/i.test(token)) {
      throw new HarnessFailure('refusing_redacted_bearer_token', 'api')
    }
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetchImpl(`${base}${requestPath}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    return { status: 0, ok: false, json: null, error: sanitizeError({ status: 0 }, requestPath) }
  }

  const text = await response.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { json = null }
  if (!response.ok) {
    return { status: response.status, ok: false, json: null, error: sanitizeError({ status: response.status }, requestPath) }
  }
  return { status: response.status, ok: true, json }
}

export async function waitFor(predicate, options = {}) {
  const timeoutMs = options.timeoutMs ?? 30000
  const intervalMs = options.intervalMs ?? 1000
  const label = options.label || 'condition'
  const sleep = options.sleepImpl || (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const start = Date.now()
  let last = null
  while (Date.now() - start < timeoutMs) {
    last = await predicate()
    if (last?.ok) return last
    if (last?.fatal) {
      const summary = typeof last.summary === 'string' ? last.summary.replace(/[^a-zA-Z0-9_.:-]/g, '_').slice(0, 80) : 'fatal_condition'
      throw new HarnessFailure(summary, label)
    }
    await sleep(intervalMs)
  }
  throw new HarnessFailure('timeout', label)
}

export function findFatalEvent(events, role, fatalEvents) {
  return events.find(event => event.role === role && fatalEvents.includes(event.event)) || null
}

export function validateSnapshot(entry, expectedSessionId) {
  if (!entry || entry.sessionId !== expectedSessionId) return { ok: false, reason: 'snapshot_session_id_mismatch' }
  if (!Array.isArray(entry.participants) || !entry.participants.every(item => item && typeof item === 'object')) {
    return { ok: false, reason: 'snapshot_participants_invalid' }
  }
  if (!Number.isInteger(entry.activeParticipantCount) || entry.activeParticipantCount < 0) {
    return { ok: false, reason: 'snapshot_active_count_invalid' }
  }
  if (!Number.isInteger(entry.maxVideoParticipants) || entry.maxVideoParticipants <= 0) {
    return { ok: false, reason: 'snapshot_capacity_invalid' }
  }
  if (entry.activeParticipantCount !== entry.participants.length) {
    return { ok: false, reason: 'snapshot_count_mismatch' }
  }
  if (typeof entry.serverTime !== 'string' || !Number.isFinite(Date.parse(entry.serverTime))) {
    return { ok: false, reason: 'snapshot_server_time_invalid' }
  }
  return { ok: true }
}

export function evaluateSocketGates(events, roles) {
  const gates = {}
  for (const role of roles) {
    const roleEvents = events.filter(event => event.role === role)
    gates[role] = {
      connected: roleEvents.some(event => event.event === 'socket_connected'),
      roomJoined: roleEvents.some(event => event.event === 'participant_room_join_emitted'),
      snapshotReceived: roleEvents.some(event => event.event === 'snapshot_received'),
    }
    gates[role].pass = gates[role].connected && gates[role].roomJoined && gates[role].snapshotReceived
  }
  return { gates, pass: roles.every(role => gates[role].pass) }
}

export function evaluateViewerMedia(events, role) {
  const roleEvents = events.filter(event => event.role === role)
  const liveTracks = new Set(roleEvents.filter(event => event.event === 'track' && event.readyState === 'live').map(event => event.kind))
  const samples = roleEvents.filter(event => event.event === 'stats' && Number.isFinite(event.inBytes) && Array.isArray(event.kinds))
  const first = samples[0]
  const last = samples[samples.length - 1]
  const tracksPass = liveTracks.has('audio') && liveTracks.has('video')
  const bytesPass = !!first && !!last && samples.length >= 2 && first.inBytes >= 0 && last.inBytes > first.inBytes
  const perKindBytesPass = !!first && !!last && ['audio', 'video'].every(kind => {
    const before = first.kinds.find(item => item.kind === kind && Number.isFinite(item.bytes))
    const after = last.kinds.find(item => item.kind === kind && Number.isFinite(item.bytes))
    return !!before && !!after && before.bytes >= 0 && after.bytes > before.bytes
  })
  return {
    ok: tracksPass && bytesPass && perKindBytesPass,
    audioTrack: liveTracks.has('audio'),
    videoTrack: liveTracks.has('video'),
    statsSamples: samples.length,
    firstInBytes: first?.inBytes ?? null,
    lastInBytes: last?.inBytes ?? null,
    increasingInBytes: bytesPass && perKindBytesPass,
  }
}

export function buildHostConfig({ publish, sessionId, authToken, iceServers = [] }) {
  if (!publish?.token || !publish?.whipUrl || !publish?.streamPath || !sessionId || !authToken) {
    throw new HarnessFailure('invalid_host_config', 'config')
  }
  return Object.freeze({
    whipUrl: publish.whipUrl,
    token: publish.token,
    streamPath: publish.streamPath,
    sessionId,
    authToken,
    iceServers,
    role: 'host',
    capabilities: Object.freeze({ publish: true, play: false }),
  })
}

export function buildViewerConfig({ join, sessionId, authToken, role, iceServers = [] }) {
  const option = join?.playback?.options?.find(item => item?.type === 'play_webrtc' || item?.protocol === 'webrtc')
  if (!option?.url || !sessionId || !authToken || !['guest1', 'guest2'].includes(role)) {
    throw new HarnessFailure('invalid_viewer_config', 'config')
  }
  const url = new URL(option.url)
  if (!url.pathname.endsWith('/whep') || url.searchParams.has('token')) {
    throw new HarnessFailure('viewer_config_contains_publish_capability', 'config')
  }
  return Object.freeze({
    whepUrl: option.url,
    streamPath: join?.session?.streamPath || option.streamPath || null,
    sessionId,
    authToken,
    iceServers: option.iceServers || iceServers,
    role,
    capabilities: Object.freeze({ publish: false, play: true }),
  })
}

const DENIAL_PROBE_SDP = [
  'v=0', 'o=- 0 0 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111', 'c=IN IP4 0.0.0.0', 'a=mid:0', 'a=sendonly', 'a=rtcp-mux',
  '',
].join('\r\n')

export async function assertViewerPublishDenied(whipUrl, viewerToken, options = {}) {
  const url = new URL(whipUrl)
  url.searchParams.delete('token')
  const fetchImpl = options.fetchImpl || fetch
  const headers = { 'Content-Type': 'application/sdp' }
  if (viewerToken) headers.Authorization = `Bearer ${viewerToken}`
  let response
  try { response = await fetchImpl(url.toString(), { method: 'POST', headers, body: DENIAL_PROBE_SDP }) }
  catch { throw new HarnessFailure('viewer_publish_denial_probe_network_error', 'viewer_publish_denial') }
  try { await response.body?.cancel() } catch {}
  if (![401, 403].includes(response.status)) {
    throw new HarnessFailure('viewer_publish_was_not_denied', 'viewer_publish_denial')
  }
  return { ok: true, status: response.status }
}

export function evaluateSessionEnd({ end, repeat, dbRows }) {
  const endStatus = String(end?.json?.data?.status || '').toUpperCase()
  const repeatStatus = String(repeat?.json?.data?.status || '').toUpperCase()
  const dbStatus = String(dbRows?.[0]?.status || '').toUpperCase()
  const endPass = end?.ok === true && endStatus === 'ENDED'
  const repeatPass = repeat?.ok === true && repeatStatus === 'ENDED'
  const dbPass = Array.isArray(dbRows) && dbRows.length === 1 && dbStatus === 'ENDED' && !!dbRows[0].ended_at
  return { ok: endPass && repeatPass && dbPass, endStatus, repeatStatus, dbStatus, endPass, repeatPass, dbPass }
}

export function evaluateRedisAfterEnd(entries, sessionPublicId) {
  if (!Array.isArray(entries) || entries.some(entry => entry.error)) return { ok: false, reason: 'redis_observation_incomplete' }
  const state = entries.find(entry => entry.key === `live:session:${sessionPublicId}:state`)
  const statePass = !state || (String(state.val).toUpperCase() === 'ENDED' && Number(state.ttl) > 0)
  const viewerKeys = entries.filter(entry => /:viewer:|:viewers$|:viewer_count$/.test(entry.key))
  return { ok: statePass && viewerKeys.length === 0, state: state?.val || null, viewerKeyCount: viewerKeys.length }
}

export function evaluateMediaMTXObservation(observation, streamPath, phase) {
  if (!observation?.checked) return { ok: true, status: 'NOT_TESTED' }
  if (phase === 'active') {
    const ok = observation.present === true && observation.nameMatches === true && observation.ready === true && observation.readerCount >= 2
    return { ok, status: ok ? 'PASS' : 'FAIL', readerCount: observation.readerCount }
  }
  const ok = observation.present === false && observation.nameMatches === true
  return { ok, status: ok ? 'PASS' : 'FAIL', present: observation.present }
}

export function calculatePass({ checks, errors, browserCleanup, roles }) {
  const cleanupPass = roles.every(role => browserCleanup?.[role]?.ok === true)
  const fatalErrors = errors.filter(error => error.type !== 'note')
  const checksPass = Object.values(checks).every(value => value === true)
  return { pass: checksPass && fatalErrors.length === 0 && cleanupPass, checksPass, cleanupPass, fatalErrors: fatalErrors.length }
}

export function selectHarnessPage(targets, expectedUrl) {
  const expected = new URL(expectedUrl)
  const matches = targets.filter(target => {
    if (target.type !== 'page' || typeof target.url !== 'string') return false
    const actual = new URL(target.url)
    return actual.origin === expected.origin && actual.pathname === expected.pathname && actual.search === expected.search
  })
  if (matches.length !== 1 || !matches[0].webSocketDebuggerUrl) {
    throw new HarnessFailure('harness_page_target_not_unique', 'cdp_cleanup')
  }
  return matches[0]
}

export async function cdpInvokeHarnessStop(port, { url, role }, options = {}) {
  const fetchImpl = options.fetchImpl || fetch
  const WebSocketImpl = options.WebSocketImpl || WebSocket
  const timeoutMs = options.timeoutMs || 3000
  let response
  try { response = await fetchImpl(`http://127.0.0.1:${port}/json/list`) }
  catch { return { ok: false, reason: 'cdp_unavailable' } }
  if (!response.ok) return { ok: false, reason: 'cdp_unavailable' }
  let target
  try {
    const targets = await response.json()
    target = selectHarnessPage(targets, url)
    if (new URL(target.url).searchParams.get('role') !== role) return { ok: false, reason: 'cdp_role_mismatch' }
  } catch { return { ok: false, reason: 'cdp_target_invalid' } }

  return new Promise(resolve => {
    let settled = false
    let socket = null
    const finish = result => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { socket?.close() } catch {}
      resolve(result)
    }
    const timer = setTimeout(() => finish({ ok: false, reason: 'cdp_timeout' }), timeoutMs)
    try { socket = new WebSocketImpl(target.webSocketDebuggerUrl) }
    catch { finish({ ok: false, reason: 'cdp_socket_error' }); return }

    socket.onopen = () => {
      const expression = `(async () => {
        if (typeof window.__harnessStop !== 'function') return { ok: false, reason: 'stop_missing' };
        const result = await window.__harnessStop();
        return { role: window.__harnessRole, page: window.__harnessPage, result };
      })()`
      socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }))
    }
    socket.onmessage = event => {
      let message
      try { message = JSON.parse(event.data) } catch { finish({ ok: false, reason: 'cdp_parse_error' }); return }
      if (message.id !== 1) return
      if (message.error) { finish({ ok: false, reason: 'cdp_error' }); return }
      if (message.result?.exceptionDetails) { finish({ ok: false, reason: 'cdp_javascript_exception' }); return }
      const value = message.result?.value
      if (value?.role !== role || value?.page !== new URL(url).pathname) {
        finish({ ok: false, reason: 'cdp_page_marker_mismatch' }); return
      }
      if (value?.result?.completed !== true || value.result.ok !== true) {
        finish({ ok: false, reason: 'cleanup_not_confirmed' }); return
      }
      finish({ ok: true, reason: 'cleanup_confirmed', targetId: target.id })
    }
    socket.onerror = () => finish({ ok: false, reason: 'cdp_socket_error' })
    socket.onclose = () => finish({ ok: false, reason: 'cdp_closed_before_confirmation' })
  })
}

export async function waitForProcessExit(proc, timeoutMs = 5000) {
  if (!proc) return { ok: true, reason: 'not_launched' }
  if (proc.exitCode !== null || proc.signalCode !== null) return { ok: true, code: proc.exitCode, signal: proc.signalCode }
  return new Promise(resolve => {
    let settled = false
    const finish = result => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      proc.off('exit', onExit)
      resolve(result)
    }
    const onExit = (code, signal) => finish({ ok: true, code, signal })
    proc.once('exit', onExit)
    const timer = setTimeout(() => finish({ ok: false, reason: 'process_exit_timeout' }), timeoutMs)
  })
}
