import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startHarnessServer } from './harness-server.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const EVIDENCE_DIR = path.join(__dirname, 'evidence')
fs.mkdirSync(EVIDENCE_DIR, { recursive: true })

const API = process.env.API_BASE || 'http://localhost:3001/api/v1'
const EDGE = process.env.EDGE_BIN || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TS = new Date().toISOString().replace(/[:.]/g, '-')
const CREATOR_USERNAME = process.env.TEST_CREATOR_USERNAME
const CREATOR_PASSWORD = process.env.TEST_CREATOR_PASSWORD
const VIEWER_USERNAME = process.env.TEST_VIEWER_USERNAME
const VIEWER_PASSWORD = process.env.TEST_VIEWER_PASSWORD

const REQUEST_TIMEOUT_MS = 15000
const DOCKER_TIMEOUT_MS = 15000
const NODE_EVAL_TIMEOUT_MS = 20000
const WAIT_POLL_MS = 1000

if (!CREATOR_USERNAME || !CREATOR_PASSWORD || !VIEWER_USERNAME || !VIEWER_PASSWORD) {
  console.error('Missing required env vars: TEST_CREATOR_USERNAME, TEST_CREATOR_PASSWORD, TEST_VIEWER_USERNAME, TEST_VIEWER_PASSWORD')
  process.exit(1)
}

const evidence = {
  meta: { ts: new Date().toISOString(), api: API, browser: 'Edge', mediamtxVersion: 'v1.21.3', phase: '3.1-recovered-hardened' },
  protocol: {},
  assertions: [],
  steps: [],
  publisher: {},
  viewer: {},
  db: {},
  redis: {},
  mediamtx: {},
  errors: [],
  cleanup: {},
  sanitized: {},
  result: { status: 'NOT_COMPLETED', exitCode: 1 },
}

function nowIso() { return new Date().toISOString() }
function log(msg, obj) {
  const safeObj = obj === undefined ? undefined : sanitizeValue(obj)
  console.log(`[harness] ${msg}`, safeObj ? JSON.stringify(safeObj) : '')
  evidence.steps.push({ at: nowIso(), msg, ...(safeObj && typeof safeObj === 'object' ? safeObj : {}) })
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

const SENSITIVE_KEY_RE = /(password|passwd|secret|token|authorization|cookie|set-cookie|bearer)/i
function sanitizeString(s) {
  if (typeof s !== 'string') return s
  let out = s.replace(/([?&](?:token|access_token|refresh_token|jwt)=)[^&\s"']+/gi, '$1[REDACTED]')
  out = out.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/g, 'Bearer [REDACTED]')
  if (out.length > 500) out = out.slice(0, 500) + '...[truncated]'
  return out
}
function sanitizeValue(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return value
  if (typeof value === 'string') return sanitizeString(value)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'bigint') return value.toString()
  if (depth > 8) return '[MaxDepth]'
  if (typeof value === 'object') {
    if (seen.has(value)) return '[Circular]'
    seen.add(value)
    if (Array.isArray(value)) return value.slice(0, 50).map(v => sanitizeValue(v, depth + 1, seen))
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(k)) {
        out[k] = '[REDACTED]'
      } else {
        out[k] = sanitizeValue(v, depth + 1, seen)
      }
    }
    return out
  }
  return String(value)
}
function sanitizeEvent(e) { return sanitizeValue(e) }

function recordAssertion(name, status, detail = {}) {
  const entry = { at: nowIso(), name, status, detail: sanitizeValue(detail) }
  evidence.assertions.push(entry)
  log('assertion', entry)
  return entry
}
function assertOk(name, condition, detail = {}) {
  return recordAssertion(name, condition ? 'PASS' : 'FAIL', detail)
}
function assertFail(name, detail = {}) {
  return recordAssertion(name, 'FAIL', detail)
}
function assertNotTested(name, detail = {}) {
  return recordAssertion(name, 'NOT_TESTED', detail)
}

function safeErrorMessage(err) {
  const msg = err?.name === 'AbortError' ? `timeout after ${err?.timeoutMs || 'unknown'}ms` : String(err?.message || err || 'unknown error')
  return sanitizeString(msg)
}

async function withTimeout(promise, ms, label) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error(`${label} timed out after ${ms}ms`)
      e.name = 'AbortError'
      e.timeoutMs = ms
      reject(e)
    }, ms)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

async function api(method, p, body, token) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await fetch(`${API}${p}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: controller.signal })
    const text = await res.text()
    let json = null
    try { json = text ? JSON.parse(text) : null } catch { json = null }
    const safeBody = json !== null ? sanitizeValue(json) : { nonJson: true, length: text.length }
    return { status: res.status, ok: res.ok, json, safeBody }
  } catch (e) {
    return { status: 0, ok: false, json: null, safeBody: { error: safeErrorMessage(e) }, error: safeErrorMessage(e) }
  } finally {
    clearTimeout(timer)
  }
}

async function waitFor(predicate, { timeoutMs = 30000, intervalMs = WAIT_POLL_MS, label = 'condition' } = {}) {
  const start = Date.now()
  let last
  while (Date.now() - start < timeoutMs) {
    try {
      last = await predicate()
    } catch (e) {
      last = { ok: false, error: safeErrorMessage(e) }
    }
    if (last && last.ok) return last
    if (last && last.fatal) throw new Error(`Fatal while waiting for ${label}: ${JSON.stringify(sanitizeValue(last.summary || last.value || last))}`)
    await sleep(intervalMs)
  }
  throw new Error(`Timeout waiting for ${label}: ${JSON.stringify(sanitizeValue(last && (last.summary || last.value || last.status || last.fatal)))}`)
}function runProcess(cmd, args, { cwd = ROOT, timeoutMs = 15000, env = process.env } = {}) {
  return new Promise((resolve) => {
    const p = spawn(cmd, args, { cwd, shell: false, env, windowsHide: true })
    let out = ''
    let err = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try { p.kill('SIGTERM') } catch {}
      setTimeout(() => { try { if (!p.killed) p.kill('SIGKILL') } catch {} }, 2000).unref?.()
      resolve({ code: -1, out, err: err + `\nTIMEOUT after ${timeoutMs}ms`, timedOut: true })
    }, timeoutMs)
    p.stdout.on('data', d => { out += d.toString(); if (out.length > 20000) out = out.slice(-20000) })
    p.stderr.on('data', d => { err += d.toString(); if (err.length > 20000) err = err.slice(-20000) })
    p.on('error', e => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code: -1, out, err: err + String(e?.message || e), timedOut: false })
    })
    p.on('close', code => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ code: code ?? -1, out, err, timedOut: false })
    })
  })
}

function runDocker(args, timeoutMs = DOCKER_TIMEOUT_MS) {
  return runProcess('docker', args, { cwd: ROOT, timeoutMs })
}

function runNodeEval(script, timeoutMs = NODE_EVAL_TIMEOUT_MS) {
  return runProcess('node', ['-e', script], { cwd: path.join(ROOT, 'backend'), timeoutMs, env: process.env })
}

async function dbQuery(sql, params = []) {
  const paramsJson = JSON.stringify(params)
  const script = `
const fs=require('fs'),path=require('path');
function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\"]|['\\"]$/g,'')}return o}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
let db=env.DATABASE_URL||''; try{const u=new URL(db); if(['postgres','db','avyra-postgres'].includes(u.hostname)) u.hostname='127.0.0.1'; db=u.toString()}catch(e){}
const {Client}=require('pg');
(async()=>{const c=new Client({connectionString:db,connectionTimeoutMillis:7000});await c.connect();const r=await c.query(${JSON.stringify(sql)}, ${paramsJson});console.log(JSON.stringify(r.rows));await c.end()})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)})
`
  const r = await runNodeEval(script)
  if (r.code !== 0) throw new Error(`dbQuery failed: ${sanitizeString((r.err || r.out || '').trim()).slice(0, 300)}`)
  const lines = r.out.trim().split(/\r?\n/).filter(Boolean)
  return JSON.parse(lines[lines.length - 1] || '[]')
}

async function redisKeysAndTtl(sessionId) {
  const script = `
const fs=require('fs'),path=require('path');const {spawn}=require('child_process');
function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\"]|['\\"]$/g,'')}return o}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
const pass=env.REDIS_PASSWORD||'';
function cli(args){return new Promise((res,rej)=>{const a=['exec','avyra-redis','redis-cli']; if(pass){a.push('-a',pass,'--no-auth-warning')} a.push(...args); const p=spawn('docker',a,{shell:false}); let out='',err=''; p.stdout.on('data',d=>out+=d.toString()); p.stderr.on('data',d=>err+=d.toString()); p.on('close',c=>c===0?res(out.trim()):rej(new Error(err||out)))})}
(async()=>{
  const pat='live:session:${sessionId}*';
  const keysRaw=await cli(['KEYS',pat]).catch(()=>'');
  const keys=keysRaw?keysRaw.split(/\\r?\\n/).filter(Boolean):[];
  const out=[]; for(const k of keys){ const t=await cli(['TYPE',k]).catch(()=>''); const ttl=await cli(['TTL',k]).catch(()=>''); let val=''; if(t==='string') val=await cli(['GET',k]).catch(()=>''); if(t==='set') val=await cli(['SCARD',k]).catch(()=>''); out.push({key:k,type:t,ttl,val:String(val).slice(0,120)}); }
  console.log(JSON.stringify(out));
})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)})
`
  const r = await runNodeEval(script)
  if (r.code !== 0) throw new Error(`redis inspect failed: ${sanitizeString((r.err || r.out || '').trim()).slice(0, 300)}`)
  const lines = r.out.trim().split(/\r?\n/).filter(Boolean)
  return JSON.parse(lines[lines.length - 1] || '[]')
}

function launchBrowser(url, userDataDir) {
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    url,
  ]
  return spawn(EDGE, args, { windowsHide: true })
}

async function stopProcess(proc, name) {
  if (!proc) return { name, status: 'not_started' }
  if (proc.killed) return { name, status: 'already_killed' }
  try {
    proc.kill('SIGTERM')
    await sleep(1500)
    if (!proc.killed) {
      try { proc.kill('SIGKILL') } catch {}
    }
    return { name, status: 'stopped' }
  } catch (e) {
    return { name, status: 'error', error: safeErrorMessage(e) }
  }
}
async function finalizeAndWriteEvidence(outPath, resultStatus, exitCode) {
  evidence.result = { status: resultStatus, exitCode, finishedAt: nowIso() }
  evidence.sanitized = sanitizeValue({
    assertions: evidence.assertions,
    publisher: evidence.publisher,
    viewer: evidence.viewer,
    db: evidence.db,
    redis: evidence.redis,
    mediamtx: evidence.mediamtx,
    errors: evidence.errors,
    cleanup: evidence.cleanup,
    result: evidence.result,
  })
  try {
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8')
    log('evidence_written', { outPath })
  } catch (e) {
    console.error('[harness] evidence write failed', safeErrorMessage(e))
  }
}

function allRequiredAssertionsPass() {
  const required = evidence.assertions.filter(a => a.status !== 'NOT_TESTED')
  return required.length > 0 && required.every(a => a.status === 'PASS') && !evidence.assertions.some(a => a.status === 'FAIL')
}

async function main() {
  let publisherProc, viewerProc, harness
  let sessionId = null
  let creatorToken = null
  let streamPath = null
  let terminalStateConfirmed = false
  const pubProfile = path.join(EVIDENCE_DIR, `_edge_pub_${TS}`)
  const viewProfile = path.join(EVIDENCE_DIR, `_edge_view_${TS}`)
  const config = { publisher: {}, viewer: {} }
  const finalEvidencePath = path.join(EVIDENCE_DIR, `stage3-phase1-evidence-${TS}.json`)
  let fatalError = null

  try {
    evidence.protocol = {
      version: 'v1.21.3',
      publish: 'WHIP (WebRTC-HTTP Ingestion Protocol)',
      read: 'WHEP (WebRTC-HTTP Egress Protocol)',
      publishUrl: 'POST http(s)://<webrtc-base>/<streamPath>/whip?token=<publishToken> (SDP offer/answer)',
      readUrl: 'POST http(s)://<webrtc-base>/<streamPath>/whep?token=<publishToken> (SDP offer/answer)',
      authHook: 'MediaMTX external HTTP auth -> POST /api/v1/internal/live/mediamtx/auth {action,path,token,...} (publish/read)',
      pathFormat: 'live/<session-public-uuid>',
      activePublisherDetection: 'MediaMTX Control API GET /v3/paths/get/<urlEncodedPath> (ready, source, sourceType, sourceId, readers) and /v3/paths/list',
    }
    log('protocol_verified', evidence.protocol)

    const creatorLogin = await api('POST', '/auth/login', { identifier: CREATOR_USERNAME, password: CREATOR_PASSWORD })
    const viewerLogin = await api('POST', '/auth/login', { identifier: VIEWER_USERNAME, password: VIEWER_PASSWORD })
    const authOk = creatorLogin.ok && viewerLogin.ok && !!creatorLogin.json?.data?.access_token && !!viewerLogin.json?.data?.access_token
    assertOk('auth.creator_viewer', authOk, { creatorStatus: creatorLogin.status, viewerStatus: viewerLogin.status })
    if (!authOk) throw new Error(`login failed creator=${creatorLogin.status} viewer=${viewerLogin.status}`)

    creatorToken = creatorLogin.json?.data?.access_token
    const viewerToken = viewerLogin.json?.data?.access_token
    const creatorUser = creatorLogin.json?.data?.user || {}
    const viewerUser = viewerLogin.json?.data?.user || {}
    evidence.meta.creator = { username: creatorUser.username, public_id: creatorUser.public_id }
    evidence.meta.viewer = { username: viewerUser.username, public_id: viewerUser.public_id }
    log('auth_ok', { creator: { username: creatorUser.username, public_id: creatorUser.public_id }, viewer: { username: viewerUser.username, public_id: viewerUser.public_id } })

    const existingSessions = await api('GET', '/live/sessions', null, creatorToken)
    log('existing_sessions_check', { status: existingSessions.status, count: existingSessions.json?.data?.length, creatorUserId: creatorUser.id })
    if (existingSessions.ok && Array.isArray(existingSessions.json?.data)) {
      for (const s of existingSessions.json.data) {
        if (String(s.creatorId) === String(creatorUser.id)) {
          log('cleanup_existing_session', { sessionId: s.id, status: s.status })
          const endRes = await api('POST', `/live/sessions/${encodeURIComponent(s.id)}/end`, { reason: 'stage3 recovery cleanup' }, creatorToken)
          log('cleanup_end_result', { status: endRes.status, ok: endRes.ok })
          await sleep(1000)
        }
      }
    }

    const create = await api('POST', '/live/sessions', { title: `Stage3 Recovery ${TS}` }, creatorToken)
    const createOk = create.ok && !!create.json?.data?.id
    assertOk('session.create', createOk, { status: create.status, body: create.safeBody })
    if (!createOk) throw new Error(`create session failed: ${create.status}`)
    const session = create.json?.data
    sessionId = session?.id
    streamPath = session?.streamPath
    evidence.publisher.sessionCreated = { id: sessionId, status: session?.status, streamPath: session?.streamPath }
    log('session_created', { sessionId, status: session?.status, streamPath, creatorId: session?.creatorId })

    const prep = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/prepare`, {}, creatorToken)
    const publishDesc = prep.json?.data?.publish || {}
    const pubToken = publishDesc.token
    const whipUrl = publishDesc.whipUrl
    const whepUrl = publishDesc.whepUrl
    streamPath = publishDesc.streamPath || streamPath
    const prepOk = prep.ok && !!pubToken && !!whipUrl && !!streamPath
    assertOk('session.prepare', prepOk, { status: prep.status, body: prep.safeBody, hasToken: !!pubToken, hasWhipUrl: !!whipUrl, streamPath })
    if (!prepOk) throw new Error(`prepare failed: ${prep.status}`)
    evidence.publisher.prepare = { status: prep.json?.data?.session?.status, streamPath, whepUrl: sanitizeString(whepUrl), whipUrl: sanitizeString(whipUrl), tokenReturned: !!publishDesc.tokenReturned, expiresAt: publishDesc.expiresAt }

    const startNoPub = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, creatorToken)
    const startNoPubOk = !startNoPub.ok && (startNoPub.status === 400 || startNoPub.status === 409 || startNoPub.status === 422)
    assertOk('negative.start_without_publisher_rejected', startNoPubOk, { status: startNoPub.status, body: startNoPub.safeBody })
    evidence.publisher.negativeStartNoPublisher = { status: startNoPub.status, body: startNoPub.safeBody }

    const unauthStart = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, viewerToken)
    const unauthStartOk = !unauthStart.ok && (unauthStart.status === 401 || unauthStart.status === 403)
    assertOk('negative.wrong_creator_cannot_start', unauthStartOk, { status: unauthStart.status, body: unauthStart.safeBody })
    evidence.publisher.negativeStartWrongCreator = { status: unauthStart.status, body: unauthStart.safeBody }
    config.publisher = { whipUrl, token: pubToken, streamPath, iceServers: publishDesc.iceServers || [] }
    config.viewer = {}
    harness = await withTimeout(startHarnessServer({ config, onResult: () => {} }), 15000, 'startHarnessServer')
    log('harness_server_started', { port: harness.port })
    if (!fs.existsSync(EDGE)) throw new Error(`Edge not found: ${EDGE}`)

    publisherProc = launchBrowser(`http://127.0.0.1:${harness.port}/publisher-stage3`, pubProfile)
    log('publisher_browser_launched', { pid: publisherProc.pid, syntheticFakeDevices: true })

    const whipOk = await waitFor(async () => {
      const fail = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_failed')
      const ok = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_ok')
      if (fail) return { ok: false, fatal: true, summary: sanitizeEvent(fail) }
      if (ok) return { ok: true, value: ok }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 500, label: 'WHIP publish ok' })
    const whipPass = whipOk.value?.status === 200 || whipOk.value?.status === 201
    assertOk('publisher.whip_publish_succeeds', whipPass, { status: whipOk.value?.status, hasLocation: !!whipOk.value?.hasLocation, answerBytes: whipOk.value?.answerBytes })
    evidence.publisher.whip = { status: whipOk.value?.status, hasLocation: !!whipOk.value?.hasLocation, answerBytes: whipOk.value?.answerBytes }

    const pubStats1 = await waitFor(async () => {
      const stats = harness.results.filter(x => x.role === 'publisher' && x.event === 'stats')
      const last = stats[stats.length - 1]
      if (last && (last.outPackets || 0) > 0 && (last.outBytes || 0) > 0) return { ok: true, value: last }
      return { ok: false, summary: sanitizeEvent(last || {}) }
    }, { timeoutMs: 30000, intervalMs: 1000, label: 'publisher outbound RTP packets' })
    await sleep(4000)
    const pubStats2 = harness.results.filter(x => x.role === 'publisher' && x.event === 'stats').slice(-1)[0] || pubStats1.value
    const pubRtpIncreasing = (pubStats2.outPackets || 0) > (pubStats1.value.outPackets || 0) && (pubStats2.outBytes || 0) > (pubStats1.value.outBytes || 0)
    assertOk('publisher.outbound_rtp_increases', pubRtpIncreasing, { first: { outPackets: pubStats1.value.outPackets, outBytes: pubStats1.value.outBytes }, second: { outPackets: pubStats2.outPackets, outBytes: pubStats2.outBytes } })
    evidence.publisher.media = { first: { outPackets: pubStats1.value.outPackets, outBytes: pubStats1.value.outBytes, kinds: pubStats1.value.kinds }, second: { outPackets: pubStats2.outPackets, outBytes: pubStats2.outBytes, kinds: pubStats2.kinds } }

    const encPath = encodeURIComponent(streamPath)
    const pathRes = await runDocker(['exec', 'avyra-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathInfo = null; try { pathInfo = JSON.parse((pathRes.out || '').trim()) } catch { pathInfo = { raw: sanitizeString((pathRes.out || pathRes.err || '').trim()), code: pathRes.code } }
    evidence.mediamtx.activePath = sanitizeValue(pathInfo)
    const mediamtxPublisherOk = !!pathInfo?.ready && !!pathInfo?.source && String(pathInfo?.name || '') === String(streamPath)
    assertOk('mediamtx.active_publisher_confirmed', mediamtxPublisherOk, { name: pathInfo?.name, ready: pathInfo?.ready, source: !!pathInfo?.source, expectedPath: streamPath })

    const verifyPub = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
    evidence.publisher.verifyApi = { status: verifyPub.status, body: verifyPub.safeBody }
    let sessionStatus = String(verifyPub.json?.data?.session?.status || '').toUpperCase()
    let verified = verifyPub.json?.data?.verified === true
    if (!verified || sessionStatus !== 'LIVE') {
      const start = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, creatorToken)
      evidence.publisher.startApi = { status: start.status, body: start.safeBody }
      sessionStatus = String(start.json?.data?.session?.status || sessionStatus).toUpperCase()
      verified = start.json?.data?.verified === true || verified
    }
    const sessionGetLive = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}`)
    const apiLiveStatus = String(sessionGetLive.json?.data?.status || sessionStatus).toUpperCase()
    const backendLiveOk = sessionGetLive.ok && apiLiveStatus === 'LIVE'
    assertOk('backend.session_genuinely_live', backendLiveOk, { status: sessionGetLive.status, sessionStatus: apiLiveStatus, verified })

    const dbAfterLive = await dbQuery('select id,public_id,creator_id,status,stream_path,visibility,started_at,ended_at,publish_token_revoked_at,peak_viewers,updated_at from live_sessions where public_id=$1', [sessionId])
    evidence.db.afterLive = dbAfterLive
    const dbLiveOk = String(dbAfterLive?.[0]?.status || '').toUpperCase() === 'LIVE'
    assertOk('db.session_live', dbLiveOk, { status: dbAfterLive?.[0]?.status, startedAt: !!dbAfterLive?.[0]?.started_at })
    const playback = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}/playback?mode=webrtc`)
    evidence.viewer.playback = { status: playback.status, body: playback.safeBody }
    const join = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/join`, { mode: 'webrtc' }, viewerToken)
    evidence.viewer.join = { status: join.status, body: join.safeBody }
    const joinOk = join.ok && !!join.json?.data?.viewerSessionId
    assertOk('viewer.join_succeeds', joinOk, { status: join.status })
    if (!joinOk) throw new Error(`viewer join failed: ${join.status}`)
    const viewerSessionId = join.json?.data?.viewerSessionId
    const playbackOpt = (join.json?.data?.playback?.options || []).find(o => String(o.protocol) === 'webrtc' || String(o.type).includes('PLAY_WEBRTC')) || {}
    config.viewer = { whepUrl: playbackOpt.url || whepUrl, token: playbackOpt.token || null, iceServers: join.json?.data?.playback?.iceServers || playbackOpt.iceServers || publishDesc.iceServers || [] }

    viewerProc = launchBrowser(`http://127.0.0.1:${harness.port}/viewer-stage3`, viewProfile)
    log('viewer_browser_launched', { pid: viewerProc.pid })

    const whepOk = await waitFor(async () => {
      const fail = harness.results.find(x => x.role === 'viewer' && x.event === 'whep_failed')
      const ok = harness.results.find(x => x.role === 'viewer' && x.event === 'whep_ok')
      if (fail) return { ok: false, fatal: true, summary: sanitizeEvent(fail) }
      if (ok) return { ok: true, value: ok }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 500, label: 'WHEP playback ok' })
    const whepPass = whepOk.value?.status === 200 || whepOk.value?.status === 201
    assertOk('viewer.whep_playback_succeeds', whepPass, { status: whepOk.value?.status, hasLocation: !!whepOk.value?.hasLocation })
    evidence.viewer.whep = { status: whepOk.value?.status, hasLocation: !!whepOk.value?.hasLocation }

    const inStats1 = await waitFor(async () => {
      const stats = harness.results.filter(x => x.role === 'viewer' && x.event === 'stats')
      const last = stats[stats.length - 1]
      if (last && (last.inPackets || 0) > 0 && (last.inBytes || 0) > 0) return { ok: true, value: last }
      return { ok: false, summary: sanitizeEvent(last || {}) }
    }, { timeoutMs: 45000, intervalMs: 1000, label: 'viewer inbound RTP packets' })
    await sleep(4000)
    const inStats2 = harness.results.filter(x => x.role === 'viewer' && x.event === 'stats').slice(-1)[0] || inStats1.value
    const viewerRtpIncreasing = (inStats2.inPackets || 0) > (inStats1.value.inPackets || 0) && (inStats2.inBytes || 0) > (inStats1.value.inBytes || 0)
    assertOk('viewer.inbound_rtp_increases', viewerRtpIncreasing, { first: { inPackets: inStats1.value.inPackets, inBytes: inStats1.value.inBytes }, second: { inPackets: inStats2.inPackets, inBytes: inStats2.inBytes } })
    evidence.viewer.media = { first: { inPackets: inStats1.value.inPackets, inBytes: inStats1.value.inBytes, kinds: inStats1.value.kinds }, second: { inPackets: inStats2.inPackets, inBytes: inStats2.inBytes, kinds: inStats2.kinds } }

    const pathReaders = await runDocker(['exec', 'avyra-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathWithReaders = null; try { pathWithReaders = JSON.parse((pathReaders.out || '').trim()) } catch { pathWithReaders = { raw: sanitizeString((pathReaders.out || '').trim()), code: pathReaders.code } }
    evidence.mediamtx.pathWithReader = sanitizeValue(pathWithReaders)
    const readerCount = Array.isArray(pathWithReaders?.readers) ? pathWithReaders.readers.length : Number(pathWithReaders?.readers || 0)
    assertOk('mediamtx.reader_confirmed', readerCount > 0 && String(pathWithReaders?.name || '') === String(streamPath), { name: pathWithReaders?.name, readers: pathWithReaders?.readers, expectedPath: streamPath })

    const trackReplaceResult = await waitFor(async () => {
      const succeeded = harness.results.find(x => x.role === 'publisher' && x.event === 'track_replace_succeeded')
      const failed = harness.results.find(x => x.role === 'publisher' && x.event === 'track_replace_failed')
      if (succeeded) return { ok: true, value: { succeeded: true, ...sanitizeEvent(succeeded) } }
      if (failed) return { ok: true, value: { succeeded: false, ...sanitizeEvent(failed) } }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 2000, label: 'track replacement test' })
    evidence.publisher.trackReplace = trackReplaceResult.value
    assertOk('publisher.track_replace_succeeds', trackReplaceResult.value?.succeeded === true, trackReplaceResult.value)

    const viewerMediaAfterReplace = await waitFor(async () => {
      const stats = harness.results.filter(x => x.role === 'viewer' && x.event === 'stats')
      const last = stats[stats.length - 1]
      if (last && (last.inPackets || 0) > (inStats2.inPackets || inStats1.value.inPackets || 0)) return { ok: true, value: last }
      return { ok: false, summary: sanitizeEvent(last || {}) }
    }, { timeoutMs: 30000, intervalMs: 1000, label: 'viewer media after track replace' })
    evidence.viewer.mediaAfterTrackReplace = { inPackets: viewerMediaAfterReplace.value.inPackets, inBytes: viewerMediaAfterReplace.value.inBytes, kinds: viewerMediaAfterReplace.value.kinds }
    assertOk('viewer.rtp_continues_after_track_replace', (viewerMediaAfterReplace.value.inPackets || 0) > (inStats2.inPackets || 0), { before: { inPackets: inStats2.inPackets, inBytes: inStats2.inBytes }, after: { inPackets: viewerMediaAfterReplace.value.inPackets, inBytes: viewerMediaAfterReplace.value.inBytes } })
    const heartbeat = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/heartbeat`, { viewerSessionId }, viewerToken)
    evidence.viewer.heartbeat = { status: heartbeat.status, body: heartbeat.safeBody }
    assertOk('viewer.heartbeat_succeeds', heartbeat.ok && heartbeat.status === 200, { status: heartbeat.status, body: heartbeat.safeBody })

    const redisLive = await redisKeysAndTtl(sessionId)
    evidence.redis.live = redisLive
    const viewerCountKey = `live:session:${sessionId}:viewer_count`
    const viewerCountRaw = redisLive.find(k => k.key === viewerCountKey)?.val
    const viewerCount = viewerCountRaw === undefined ? null : Number(viewerCountRaw)
    const hasPresenceKeys = redisLive.some(k => /live:session:.*:viewers|live:session:.*:presence/.test(k.key) || k.key === viewerCountKey)
    assertOk('redis.viewer_count_presence_consistent', Number.isFinite(viewerCount) && viewerCount >= 1 && hasPresenceKeys, { viewerCount, keys: redisLive.map(k => ({ key: k.key, type: k.type, ttl: k.ttl, val: k.val })) })

    const leave = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/leave`, { viewerSessionId }, viewerToken)
    evidence.viewer.leave = { status: leave.status, body: leave.safeBody }
    assertOk('viewer.leave_recorded', leave.ok && (leave.status === 200 || leave.status === 201), { status: leave.status, body: leave.safeBody })

    await sleep(1500)
    const redisAfterLeave = await redisKeysAndTtl(sessionId)
    evidence.redis.afterLeave = redisAfterLeave
    const vcAfter = redisAfterLeave.find(k => k.key === viewerCountKey)?.val
    const viewerCountAfterLeave = vcAfter === undefined ? null : Number(vcAfter)
    assertOk('redis.viewer_presence_cleaned_after_leave', Number.isFinite(viewerCountAfterLeave) ? viewerCountAfterLeave <= 0 : true, { viewerCountAfterLeave, keys: redisAfterLeave.map(k => ({ key: k.key, type: k.type, ttl: k.ttl, val: k.val })) })

    const end1 = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'stage3 recovery hardened e2e' }, creatorToken)
    evidence.publisher.end = { status: end1.status, body: end1.safeBody }
    const endOk = end1.ok && ['ENDED', 'CANCELLED'].includes(String(end1.json?.data?.status || '').toUpperCase())
    assertOk('session.end_succeeds', endOk, { status: end1.status, sessionStatus: end1.json?.data?.status })

    await sleep(2000)
    const dbAfterEnd = await dbQuery('select id,public_id,creator_id,status,stream_path,visibility,started_at,ended_at,publish_token_revoked_at,peak_viewers,updated_at from live_sessions where public_id=$1', [sessionId])
    evidence.db.afterEnd = dbAfterEnd
    const dbEndOk = String(dbAfterEnd?.[0]?.status || '').toUpperCase() === 'ENDED' && !!dbAfterEnd?.[0]?.ended_at && !!dbAfterEnd?.[0]?.publish_token_revoked_at
    assertOk('db.session_ended_and_token_revoked', dbEndOk, { status: dbAfterEnd?.[0]?.status, endedAt: !!dbAfterEnd?.[0]?.ended_at, revokedAt: !!dbAfterEnd?.[0]?.publish_token_revoked_at })
    terminalStateConfirmed = dbEndOk

    const pathAfterEnd = await runDocker(['exec', 'avyra-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathEndInfo = null; try { pathEndInfo = JSON.parse((pathAfterEnd.out || '').trim()) } catch { pathEndInfo = { raw: sanitizeString((pathAfterEnd.out || pathAfterEnd.err || '').trim()), code: pathAfterEnd.code } }
    evidence.mediamtx.afterEnd = sanitizeValue(pathEndInfo)
    const cleanupPathOk = pathAfterEnd.code !== 0 || pathEndInfo?.error || !pathEndInfo?.ready
    assertOk('mediamtx.publisher_path_cleaned_or_not_ready', cleanupPathOk, { code: pathAfterEnd.code, ready: pathEndInfo?.ready, error: pathEndInfo?.error })

    const end2 = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'stage3 recovery hardened e2e repeat' }, creatorToken)
    evidence.publisher.endRepeat = { status: end2.status, body: end2.safeBody }
    const idempotentOk = end2.status === 200 || end2.status === 409
    assertOk('session.end_idempotent_or_conflict', idempotentOk, { status: end2.status, body: end2.safeBody })

    const verifyAfterEnd = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
    evidence.publisher.verifyAfterEnd = { status: verifyAfterEnd.status, body: verifyAfterEnd.safeBody }
    const verifyAfterEndOk = !verifyAfterEnd.ok || verifyAfterEnd.json?.data?.verified === false
    assertOk('publisher.verify_after_end_rejected_or_false', verifyAfterEndOk, { status: verifyAfterEnd.status, verified: verifyAfterEnd.json?.data?.verified })

    evidence.publisher.failedEvents = harness.results.filter(x => x.role === 'publisher' && String(x.event).includes('failed')).map(sanitizeEvent)
    evidence.viewer.failedEvents = harness.results.filter(x => x.role === 'viewer' && String(x.event).includes('failed')).map(sanitizeEvent)
    evidence.publisher.sampleEvents = harness.results.filter(x => x.role === 'publisher').slice(-25).map(sanitizeEvent)
    evidence.viewer.sampleEvents = harness.results.filter(x => x.role === 'viewer').slice(-25).map(sanitizeEvent)

  } catch (e) {
    fatalError = e
    const msg = safeErrorMessage(e)
    evidence.errors.push({ at: nowIso(), message: msg })
    log('fatal_error', { message: msg })
  } finally {
    const cleanup = { at: nowIso(), steps: [] }

    cleanup.steps.push(await stopProcess(viewerProc, 'viewer_browser'))
    cleanup.steps.push(await stopProcess(publisherProc, 'publisher_browser'))

    if (sessionId && creatorToken && !terminalStateConfirmed) {
      try {
        const endCleanup = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'harness cleanup after failure' }, creatorToken)
        cleanup.steps.push({ name: 'cleanup_end', status: endCleanup.status, ok: endCleanup.ok, body: endCleanup.safeBody })
        await sleep(1500)
        const dbTerm = await dbQuery('select status,ended_at,publish_token_revoked_at from live_sessions where public_id=$1', [sessionId]).catch(e => { throw e })
        evidence.db.cleanupTerminalCheck = dbTerm
        cleanup.steps.push({ name: 'cleanup_terminal_check', status: 'ok', row: sanitizeValue(dbTerm?.[0]) })
        terminalStateConfirmed = ['ENDED', 'CANCELLED'].includes(String(dbTerm?.[0]?.status || '').toUpperCase())
      } catch (ce) {
        cleanup.steps.push({ name: 'cleanup_end', status: 'error', error: safeErrorMessage(ce) })
      }
    } else {
      cleanup.steps.push({ name: 'cleanup_end', status: 'skipped', reason: !sessionId ? 'no_session' : !creatorToken ? 'no_creator_token' : 'already_terminal' })
    }

    if (harness) {
      try {
        await withTimeout(harness.close(), 10000, 'harness.close')
        cleanup.steps.push({ name: 'harness_server', status: 'closed' })
      } catch (e) {
        cleanup.steps.push({ name: 'harness_server', status: 'error', error: safeErrorMessage(e) })
      }
    } else {
      cleanup.steps.push({ name: 'harness_server', status: 'not_started' })
    }

    evidence.cleanup = cleanup

    // Required assertion matrix - ensure every required check is present
    const requiredNames = [
      'auth.creator_viewer',
      'session.create',
      'session.prepare',
      'negative.start_without_publisher_rejected',
      'negative.wrong_creator_cannot_start',
      'publisher.whip_publish_succeeds',
      'publisher.outbound_rtp_increases',
      'mediamtx.active_publisher_confirmed',
      'backend.session_genuinely_live',
      'db.session_live',
      'viewer.whep_playback_succeeds',
      'viewer.inbound_rtp_increases',
      'mediamtx.reader_confirmed',
      'publisher.track_replace_succeeds',
      'viewer.rtp_continues_after_track_replace',
      'viewer.heartbeat_succeeds',
      'redis.viewer_count_presence_consistent',
      'viewer.leave_recorded',
      'redis.viewer_presence_cleaned_after_leave',
      'session.end_succeeds',
      'db.session_ended_and_token_revoked',
      'mediamtx.publisher_path_cleaned_or_not_ready',
      'session.end_idempotent_or_conflict',
      'publisher.verify_after_end_rejected_or_false',
    ]
    for (const name of requiredNames) {
      if (!evidence.assertions.some(a => a.name === name)) {
        assertNotTested(name, { reason: 'not_reached_or_not_recorded' })
      }
    }

    const failed = evidence.assertions.filter(a => a.status === 'FAIL')
    const notTested = evidence.assertions.filter(a => a.status === 'NOT_TESTED')
    const passed = evidence.assertions.filter(a => a.status === 'PASS')
    const allPass = failed.length === 0 && notTested.length === 0 && requiredNames.every(n => evidence.assertions.some(a => a.name === n && a.status === 'PASS'))
    const resultStatus = fatalError ? 'ERROR' : (allPass ? 'PASS' : 'FAIL')
    const exitCode = resultStatus === 'PASS' ? 0 : 1

    await finalizeAndWriteEvidence(finalEvidencePath, resultStatus, exitCode)
    log('summary', { result: resultStatus, pass: passed.length, fail: failed.length, notTested: notTested.length, evidence: finalEvidencePath })
    if (exitCode !== 0) process.exit(exitCode)
  }
}

main().catch(async (e) => {
  const msg = safeErrorMessage(e)
  evidence.errors.push({ at: nowIso(), message: msg, phase: 'main.catch' })
  for (const name of [
    'auth.creator_viewer','session.create','session.prepare','negative.start_without_publisher_rejected','negative.wrong_creator_cannot_start',
    'publisher.whip_publish_succeeds','publisher.outbound_rtp_increases','mediamtx.active_publisher_confirmed','backend.session_genuinely_live','db.session_live',
    'viewer.whep_playback_succeeds','viewer.inbound_rtp_increases','mediamtx.reader_confirmed','publisher.track_replace_succeeds','viewer.rtp_continues_after_track_replace',
    'viewer.heartbeat_succeeds','redis.viewer_count_presence_consistent','viewer.leave_recorded','redis.viewer_presence_cleaned_after_leave',
    'session.end_succeeds','db.session_ended_and_token_revoked','mediamtx.publisher_path_cleaned_or_not_ready','session.end_idempotent_or_conflict','publisher.verify_after_end_rejected_or_false',
  ]) {
    if (!evidence.assertions.some(a => a.name === name)) assertNotTested(name, { reason: 'main_catch' })
  }
  const outPath = path.join(EVIDENCE_DIR, `stage3-phase1-evidence-${TS}.json`)
  await finalizeAndWriteEvidence(outPath, 'ERROR', 1)
  console.error('[harness] fatal', msg)
  process.exit(1)
})
