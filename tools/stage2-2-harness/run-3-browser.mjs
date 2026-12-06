import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { startHarnessServer } from './harness-server.mjs'
import {
  HarnessFailure, REDACTED, api, assertViewerPublishDenied, buildHostConfig, buildViewerConfig,
  calculatePass, cdpInvokeHarnessStop, evaluateMediaMTXObservation, evaluateRedisAfterEnd,
  evaluateSessionEnd, evaluateSocketGates, evaluateViewerMedia, findFatalEvent, redactEvidence,
  sanitizeError, validateSnapshot, waitFor, waitForProcessExit,
} from './lib/harness-core.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const EVIDENCE_DIR = path.join(__dirname, 'evidence')
fs.mkdirSync(EVIDENCE_DIR, { recursive: true })

const API = process.env.API_BASE || 'http://localhost:3001/api/v1'
const EDGE = process.env.EDGE_BIN || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TS = new Date().toISOString().replace(/[:.]/g, '-')
const ROLES = ['host', 'guest1', 'guest2']
const FATAL_EVENTS = ['whip_failed', 'whep_failed', 'error', 'socket_setup_error', 'socket_connect_error', 'live_error', 'viewer_config_unsafe']
const BROWSERS = [
  { role: 'host', page: '/host', profile: path.join(EVIDENCE_DIR, `_edge_host_${TS}`), debugPort: 9222 },
  { role: 'guest1', page: '/guest1', profile: path.join(EVIDENCE_DIR, `_edge_guest1_${TS}`), debugPort: 9223 },
  { role: 'guest2', page: '/guest2', profile: path.join(EVIDENCE_DIR, `_edge_guest2_${TS}`), debugPort: 9224 },
]

const evidence = {
  meta: { ts: new Date().toISOString(), api: API, mode: 'one-publisher-two-viewers', multiguestCapacityTested: false },
  steps: [],
  host: {},
  guest1: {},
  guest2: {},
  db: {},
  redis: { status: 'NOT_TESTED', reason: 'not_observed' },
  mediamtx: { status: 'NOT_TESTED', reason: 'not_observed' },
  errors: [],
  browserCleanup: {},
  browserIdentities: {},
  socketIo: {},
  result: null,
}

function requireEnvironment(name) {
  const value = process.env[name]
  if (!value) throw new HarnessFailure(`missing_${name.toLowerCase()}`, 'environment')
  return value
}

async function main() {
  const procs = {}
  const configs = {}
  const secrets = new Set()
  let harness = null
  let harnessClosed = false
  const checks = {
    hostWhip: false,
    hostLive: false,
    guest1Join: false,
    guest2Join: false,
    viewerPublishDenied: false,
    socketGates: false,
    guest1Media: false,
    guest2Media: false,
    guest1Leave: false,
    guest2Leave: false,
    sessionEnd: false,
    repeatEnd: false,
    dbLive: false,
    dbEnded: false,
    harnessClosed: false,
  }

  const log = (msg, obj) => {
    const safe = redactEvidence({ at: new Date().toISOString(), msg, ...(obj || {}) }, secrets)
    console.log(`[harness-3browser] ${msg}`, Object.keys(obj || {}).length ? JSON.stringify(safe) : '')
    evidence.steps.push(safe)
  }
  const request = (method, requestPath, body, token) => api(method, requestPath, body, token, { apiBase: API })
  const sessionPath = sessionId => `/live/sessions/${encodeURIComponent(sessionId)}`

  try {
    const hostUsername = requireEnvironment('HOST_USERNAME')
    const hostPassword = requireEnvironment('HOST_PASSWORD')
    const guest1Username = requireEnvironment('GUEST1_USERNAME')
    const guest1Password = requireEnvironment('GUEST1_PASSWORD')
    const guest2Username = requireEnvironment('GUEST2_USERNAME')
    const guest2Password = requireEnvironment('GUEST2_PASSWORD')
    secrets.add(hostPassword)
    secrets.add(guest1Password)
    secrets.add(guest2Password)

    const [hostLogin, guest1Login, guest2Login] = await Promise.all([
      request('POST', '/auth/login', { identifier: hostUsername, password: hostPassword }),
      request('POST', '/auth/login', { identifier: guest1Username, password: guest1Password }),
      request('POST', '/auth/login', { identifier: guest2Username, password: guest2Password }),
    ])
    if (!hostLogin.ok) throw new HarnessFailure('host_login_failed', 'auth')
    if (!guest1Login.ok) throw new HarnessFailure('guest1_login_failed', 'auth')
    if (!guest2Login.ok) throw new HarnessFailure('guest2_login_failed', 'auth')

    const hostToken = hostLogin.json?.data?.access_token
    const guest1Token = guest1Login.json?.data?.access_token
    const guest2Token = guest2Login.json?.data?.access_token
    if (!hostToken || !guest1Token || !guest2Token) throw new HarnessFailure('login_token_missing', 'auth')
    secrets.add(hostToken)
    secrets.add(guest1Token)
    secrets.add(guest2Token)

    const hostUser = hostLogin.json?.data?.user || {}
    const guest1User = guest1Login.json?.data?.user || {}
    const guest2User = guest2Login.json?.data?.user || {}
    const publicIds = [hostUser.public_id, guest1User.public_id, guest2User.public_id]
    if (publicIds.some(id => typeof id !== 'string' || !id) || new Set(publicIds).size !== 3) {
      throw new HarnessFailure('browser_identities_not_distinct', 'auth')
    }
    evidence.browserIdentities = {
      host: { role: 'host', username: hostUser.username, public_id: hostUser.public_id },
      guest1: { role: 'guest1', username: guest1User.username, public_id: guest1User.public_id },
      guest2: { role: 'guest2', username: guest2User.username, public_id: guest2User.public_id },
    }
    log('auth_ok', { distinctIdentities: true })

    const create = await request('POST', '/live/sessions', { title: `Three-Browser Verification ${TS}` }, hostToken)
    if (!create.ok) throw new HarnessFailure('create_session_failed', 'session_create')
    const session = create.json?.data
    const sessionId = session?.id
    const streamPath = session?.streamPath
    if (!sessionId || !streamPath) throw new HarnessFailure('session_descriptor_incomplete', 'session_create')
    secrets.add(sessionId)
    evidence.host.sessionCreated = { sessionId, status: session?.status, streamPath }
    log('session_created', { status: session?.status })

    const prep = await request('POST', `${sessionPath(sessionId)}/prepare`, {}, hostToken)
    if (!prep.ok) throw new HarnessFailure('prepare_session_failed', 'session_prepare')
    const publish = prep.json?.data?.publish
    configs.host = buildHostConfig({ publish, sessionId, authToken: hostToken, iceServers: publish?.iceServers || [] })
    const pubToken = publish?.token
    if (pubToken) secrets.add(pubToken)

    harness = await startHarnessServer({ config: configs, onResult: () => {} })
    log('harness_server_started', { port: harness.port })
    if (!fs.existsSync(EDGE)) throw new HarnessFailure('edge_not_found', 'browser_launch')

    const launchRole = role => {
      const browser = BROWSERS.find(item => item.role === role)
      const url = `http://127.0.0.1:${harness.port}${browser.page}?role=${role}`
      const proc = launchBrowser(url, browser.profile, browser.debugPort)
      proc.on('error', () => evidence.errors.push(sanitizeError({ status: 0 }, `${role}_browser_spawn`)))
      procs[role] = proc
      log(`${role}_browser_launched`, { role, page: `${browser.page}?role=${role}`, debugPort: browser.debugPort })
      return url
    }

    // Only the host starts before WHIP and authoritative LIVE verification.
    launchRole('host')
    const whip = await waitFor(async () => {
      const fatal = findFatalEvent(harness.results, 'host', FATAL_EVENTS)
      if (fatal) return { ok: false, fatal: true, summary: fatal.event }
      const ok = harness.results.find(event => event.role === 'host' && event.event === 'whip_ok')
      if (ok && Number(ok.status) >= 200 && Number(ok.status) < 300 && ok.hasLocation === true) return { ok: true, value: ok }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 500, label: 'host_whip' })
    checks.hostWhip = true
    evidence.host.whip = { status: whip.value.status, hasLocation: true }
    log('host_whip_published', { status: whip.value.status, hasLocation: true })

    const verify = await request('POST', `${sessionPath(sessionId)}/publisher/verify`, {}, hostToken)
    if (!verify.ok) throw new HarnessFailure('publisher_verify_failed', 'publisher_verify')
    let verified = verify.json?.data?.verified === true
    let liveStatus = String(verify.json?.data?.session?.status || '').toUpperCase()
    if (!verified || liveStatus !== 'LIVE') {
      const start = await request('POST', `${sessionPath(sessionId)}/start`, {}, hostToken)
      if (!start.ok) throw new HarnessFailure('publisher_start_failed', 'publisher_verify')
      verified = start.json?.data?.verified === true
      liveStatus = String(start.json?.data?.session?.status || '').toUpperCase()
    }
    if (!verified || liveStatus !== 'LIVE') throw new HarnessFailure('publisher_not_verified_live', 'publisher_verify')
    checks.hostLive = true
    evidence.host.verification = { verified, status: liveStatus }
    log('host_verified_live', { verified, status: liveStatus })

    // Guest REST admission is authoritative and happens before viewer configs/pages exist.
    const join1 = await request('POST', `${sessionPath(sessionId)}/join`, { mode: 'webrtc' }, guest1Token)
    if (!join1.ok) throw new HarnessFailure('guest1_join_failed', 'guest_join')
    const join2 = await request('POST', `${sessionPath(sessionId)}/join`, { mode: 'webrtc' }, guest2Token)
    if (!join2.ok) throw new HarnessFailure('guest2_join_failed', 'guest_join')
    const guest1ViewerSessionId = join1.json?.data?.viewerSessionId
    const guest2ViewerSessionId = join2.json?.data?.viewerSessionId
    if (!guest1ViewerSessionId || !guest2ViewerSessionId) throw new HarnessFailure('viewer_session_id_missing', 'guest_join')
    secrets.add(guest1ViewerSessionId)
    secrets.add(guest2ViewerSessionId)
    if (String(join1.json?.data?.session?.status || '').toUpperCase() !== 'LIVE' || String(join2.json?.data?.session?.status || '').toUpperCase() !== 'LIVE') {
      throw new HarnessFailure('guest_join_session_not_live', 'guest_join')
    }
    configs.guest1 = buildViewerConfig({ join: join1.json?.data, sessionId, authToken: guest1Token, role: 'guest1' })
    configs.guest2 = buildViewerConfig({ join: join2.json?.data, sessionId, authToken: guest2Token, role: 'guest2' })
    checks.guest1Join = true
    checks.guest2Join = true
    evidence.guest1.join = { viewerCount: join1.json?.data?.viewerCount, viewerSessionId: guest1ViewerSessionId }
    evidence.guest2.join = { viewerCount: join2.json?.data?.viewerCount, viewerSessionId: guest2ViewerSessionId }
    log('guests_authorized_join', { guest1ViewerCount: join1.json?.data?.viewerCount, guest2ViewerCount: join2.json?.data?.viewerCount })

    const denial = await assertViewerPublishDenied(configs.host.whipUrl, guest1Token)
    checks.viewerPublishDenied = true
    evidence.viewerPublishDenial = denial
    log('viewer_publish_denied', { status: denial.status })

    launchRole('guest1')
    launchRole('guest2')

    await waitFor(async () => {
      for (const role of ROLES) {
        const fatal = findFatalEvent(harness.results, role, FATAL_EVENTS)
        if (fatal) return { ok: false, fatal: true, summary: `${role}_${fatal.event}` }
      }
      const gates = evaluateSocketGates(harness.results, ROLES)
      if (!gates.pass) return { ok: false }
      for (const snapshot of harness.results.filter(event => event.event === 'snapshot_received')) {
        const validation = validateSnapshot(snapshot, sessionId)
        if (!validation.ok) return { ok: false, fatal: true, summary: validation.reason }
      }
      return { ok: true, value: gates }
    }, { timeoutMs: 60000, intervalMs: 500, label: 'socket_gates' })
    const socketGates = evaluateSocketGates(harness.results, ROLES)
    checks.socketGates = socketGates.pass
    evidence.socketIo = { ...socketGates.gates, snapshotCount: harness.results.filter(event => event.event === 'snapshot_received').length, snapshotSessionIdsMatched: true }
    log('socket_io_gates_ok', { perRolePass: Object.fromEntries(ROLES.map(role => [role, socketGates.gates[role].pass])) })

    for (const role of ['guest1', 'guest2']) {
      const playback = await waitFor(async () => {
        const fatal = findFatalEvent(harness.results, role, FATAL_EVENTS)
        if (fatal) return { ok: false, fatal: true, summary: `${role}_${fatal.event}` }
        const whep = harness.results.find(event => event.role === role && event.event === 'whep_ok')
        const media = evaluateViewerMedia(harness.results, role)
        if (whep && Number(whep.status) >= 200 && Number(whep.status) < 300 && whep.hasLocation === true && media.ok) {
          return { ok: true, value: { whep, media } }
        }
        return { ok: false }
      }, { timeoutMs: 45000, intervalMs: 500, label: `${role}_whep_media` })
      evidence[role].whep = { status: playback.value.whep.status, hasLocation: true }
      evidence[role].media = playback.value.media
      checks[`${role}Media`] = true
      log(`${role}_whep_media_ok`, { status: playback.value.whep.status, ...playback.value.media })
    }

    const activeMediaMTX = await inspectMediaMTX(streamPath)
    const activeMediaMTXCheck = evaluateMediaMTXObservation(activeMediaMTX, streamPath, 'active')
    evidence.mediamtx.active = activeMediaMTX
    evidence.mediamtx.activeStatus = activeMediaMTXCheck.status
    evidence.mediamtx.status = activeMediaMTXCheck.status
    if (!activeMediaMTXCheck.ok) throw new HarnessFailure('mediamtx_active_observation_failed', 'mediamtx')
    log('mediamtx_active_observation', activeMediaMTXCheck)

    evidence.db.afterJoin = await dbQuery(
      'select id,public_id,creator_id,status,stream_path,visibility,started_at from live_sessions where public_id=$1',
      [sessionId],
    )
    checks.dbLive = evidence.db.afterJoin?.length === 1 && String(evidence.db.afterJoin[0].status).toUpperCase() === 'LIVE'
    if (!checks.dbLive) throw new HarnessFailure('database_not_live_after_join', 'database')
    log('db_after_join', { status: evidence.db.afterJoin[0].status })

    const leave1 = await request('POST', `${sessionPath(sessionId)}/leave`, { viewerSessionId: guest1ViewerSessionId }, guest1Token)
    if (!leave1.ok) throw new HarnessFailure('guest1_leave_failed', 'guest_leave')
    checks.guest1Leave = true
    evidence.guest1.leave = { status: leave1.status, viewerCount: leave1.json?.data?.viewerCount }

    const leave2 = await request('POST', `${sessionPath(sessionId)}/leave`, { viewerSessionId: guest2ViewerSessionId }, guest2Token)
    if (!leave2.ok) throw new HarnessFailure('guest2_leave_failed', 'guest_leave')
    checks.guest2Leave = true
    evidence.guest2.leave = { status: leave2.status, viewerCount: leave2.json?.data?.viewerCount }
    log('guests_left', { guest1: true, guest2: true })

    const end = await request('POST', `${sessionPath(sessionId)}/end`, { reason: 'three-browser harness verification' }, hostToken)
    if (!end.ok || String(end.json?.data?.status || '').toUpperCase() !== 'ENDED') throw new HarnessFailure('session_end_failed', 'session_end')
    checks.sessionEnd = true
    evidence.host.end = { status: end.status, sessionStatus: end.json?.data?.status }

    await sleep(2000)
    const repeat = await request('POST', `${sessionPath(sessionId)}/end`, { reason: 'repeat' }, hostToken)
    if (!repeat.ok || String(repeat.json?.data?.status || '').toUpperCase() !== 'ENDED') throw new HarnessFailure('repeat_session_end_failed', 'session_end_repeat')
    checks.repeatEnd = true
    evidence.host.endRepeat = { status: repeat.status, sessionStatus: repeat.json?.data?.status }
    log('session_end_repeat_ok', { status: repeat.status, sessionStatus: repeat.json?.data?.status })

    await sleep(2000)
    evidence.db.afterEnd = await dbQuery('select id,public_id,status,ended_at from live_sessions where public_id=$1', [sessionId])
    const endState = evaluateSessionEnd({ end, repeat, dbRows: evidence.db.afterEnd })
    checks.dbEnded = endState.ok
    if (!endState.ok) throw new HarnessFailure('database_end_state_invalid', 'database')
    log('after_end_state', { dbStatus: endState.dbStatus, endedAtPresent: true })

    try {
      evidence.redis.afterEnd = await redisKeysAndTtl(sessionId)
      const redisCheck = evaluateRedisAfterEnd(evidence.redis.afterEnd, sessionId)
      evidence.redis.status = redisCheck.ok ? 'PASS' : 'FAIL'
      evidence.redis.assertion = redisCheck
      if (!redisCheck.ok) throw new HarnessFailure('redis_end_state_invalid', 'redis')
      log('redis_end_state_ok', redisCheck)
    } catch (error) {
      if (error instanceof HarnessFailure && error.summary === 'redis_end_state_invalid') throw error
      evidence.redis.status = 'NOT_TESTED'
      evidence.redis.reason = 'observation_unavailable'
      log('redis_observation_not_tested', { reason: 'observation_unavailable' })
    }

    try {
      evidence.mediamtx.afterEnd = await inspectMediaMTX(streamPath)
      const finalMediaMTXCheck = evaluateMediaMTXObservation(evidence.mediamtx.afterEnd, streamPath, 'ended')
      evidence.mediamtx.afterEndStatus = finalMediaMTXCheck.status
      evidence.mediamtx.status = activeMediaMTXCheck.status === 'PASS' && finalMediaMTXCheck.status === 'PASS'
        ? 'PASS'
        : activeMediaMTXCheck.status === 'NOT_TESTED' || finalMediaMTXCheck.status === 'NOT_TESTED' ? 'NOT_TESTED' : 'FAIL'
      if (!finalMediaMTXCheck.ok) throw new HarnessFailure('mediamtx_end_observation_failed', 'mediamtx')
      log('mediamtx_end_state_ok', finalMediaMTXCheck)
    } catch (error) {
      if (error instanceof HarnessFailure && error.operation === 'mediamtx') throw error
      evidence.mediamtx.afterEndStatus = 'NOT_TESTED'
      evidence.mediamtx.status = 'NOT_TESTED'
      evidence.mediamtx.afterEnd = { checked: false, reason: 'observation_unavailable' }
      log('mediamtx_end_observation_not_tested', { reason: 'observation_unavailable' })
    }
  } catch (error) {
    const safe = sanitizeError(error, error?.operation || 'scenario')
    if (error instanceof HarnessFailure) safe.summary = error.summary
    evidence.errors.push(safe)
  } finally {
    for (const role of ROLES) {
      const browser = BROWSERS.find(item => item.role === role)
      const proc = procs[role]
      if (!proc) {
        evidence.browserCleanup[role] = { ok: false, reason: 'not_launched' }
        log('browser_cleanup', { role, ok: false, reason: 'not_launched' })
        continue
      }
      const url = `http://127.0.0.1:${harness?.port || 0}${browser.page}?role=${role}`
      const cdp = harness ? await cdpInvokeHarnessStop(browser.debugPort, { url, role }) : { ok: false, reason: 'harness_unavailable' }
      let killError = false
      try { if (!proc.killed) proc.kill() } catch { killError = true }
      const exited = await waitForProcessExit(proc)
      const cleanup = { ...cdp, processExited: exited.ok, killError, ok: cdp.ok && exited.ok && !killError }
      if (!cleanup.ok && cdp.ok) cleanup.reason = exited.reason || 'process_cleanup_failed'
      evidence.browserCleanup[role] = cleanup
      log('browser_cleanup', { role, ...cleanup })
    }

    if (harness) {
      try { await harness.close(); harnessClosed = true }
      catch { evidence.errors.push(sanitizeError({ status: 0 }, 'harness_close')) }
    } else {
      harnessClosed = true
    }
    checks.harnessClosed = harnessClosed

    if (harness) {
      evidence.protocol = { configRequests: harness.configRequests }
      for (const role of ROLES) evidence.sanitized[`${role}Events`] = redactEvidence(harness.results.filter(event => event.role === role), secrets)
    }
    const pass = calculatePass({ checks, errors: evidence.errors, browserCleanup: evidence.browserCleanup, roles: ROLES })
    evidence.result = {
      status: pass.pass ? 'PASS' : 'FAIL',
      checks,
      checksPass: pass.checksPass,
      allCleanupPass: pass.cleanupPass,
      fatalErrors: pass.fatalErrors,
      mediaMtxStatus: evidence.mediamtx.status,
      redisStatus: evidence.redis.status,
    }
    log('RESULT', evidence.result)

    const persisted = redactEvidence(evidence, secrets)
    const outPath = path.join(EVIDENCE_DIR, `three-browser-evidence-${TS}${pass.pass ? '' : '-failed'}.json`)
    let exitCode = pass.pass ? 0 : evidence.errors.length ? 1 : 2
    try {
      fs.writeFileSync(outPath, JSON.stringify(persisted, null, 2), 'utf8')
      console.log(`[harness-3browser] evidence_written ${JSON.stringify({ status: persisted.result.status, outPath })}`)
    } catch {
      evidence.errors.push(sanitizeError({ status: 0 }, 'evidence_write'))
      exitCode = 1
      console.error('[harness-3browser] evidence_write_failed')
    }
    process.exitCode = exitCode
  }
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)) }

function launchBrowser(url, userDataDir, debugPort) {
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`, url,
  ]
  return spawn(EDGE, args, { windowsHide: true })
}

function runDocker(args) {
  return new Promise(resolve => {
    const proc = spawn('docker', args, { shell: false })
    let out = '', err = ''
    proc.stdout.on('data', chunk => { if (out.length < 4_000_000) out += chunk.toString() })
    proc.stderr.on('data', chunk => { if (err.length < 10_000) err += chunk.toString() })
    proc.on('error', () => resolve({ code: null, out: '', err: '' }))
    proc.on('close', code => resolve({ code, out, err: '' }))
  })
}

function runNodeEval(script) {
  return new Promise(resolve => {
    const proc = spawn('node', ['-e', script], { cwd: path.join(ROOT, 'backend'), shell: false, env: process.env })
    let out = ''
    proc.stdout.on('data', chunk => { if (out.length < 4_000_000) out += chunk.toString() })
    proc.stderr.on('data', () => {})
    proc.on('error', () => resolve({ code: null, out: '' }))
    proc.on('close', code => resolve({ code, out }))
  })
}

async function dbQuery(sql, params = []) {
  const script = `
const fs=require('fs'),path=require('path');
function readEnv(file){try{const text=fs.readFileSync(file,'utf8');const out={};for(const line of text.split(/\\r?\\n/)){const match=line.match(/^([^#=]+)=(.*)$/);if(match)out[match[1].trim()]=match[2].trim().replace(/^['\\\\"]|['\\\\"]$/g,'')}return out}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
let connection=env.DATABASE_URL||'';
try{const url=new URL(connection);if(['postgres','db','avyra-postgres'].includes(url.hostname))url.hostname='127.0.0.1';connection=url.toString()}catch{}
const {Client}=require('pg');
(async()=>{const client=new Client({connectionString:connection,connectionTimeoutMillis:7000});await client.connect();try{const result=await client.query(${JSON.stringify(sql)},${JSON.stringify(params)});console.log(JSON.stringify(result.rows))}finally{await client.end()}})().catch(()=>{console.error('db_query_failed');process.exit(2)})
`
  const result = await runNodeEval(script)
  if (result.code !== 0) throw new HarnessFailure('database_observation_failed', 'database')
  const lines = result.out.trim().split(/\r?\n/).filter(Boolean)
  try { return JSON.parse(lines[lines.length - 1] || '[]') }
  catch { throw new HarnessFailure('database_observation_invalid', 'database') }
}

async function redisKeysAndTtl(sessionPublicId) {
  const pattern = `live:session:${sessionPublicId}*`
  const script = `
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
function readEnv(file){try{const text=fs.readFileSync(file,'utf8');const out={};for(const line of text.split(/\\r?\\n/)){const match=line.match(/^([^#=]+)=(.*)$/);if(match)out[match[1].trim()]=match[2].trim().replace(/^['\\\\"]|['\\\\"]$/g,'')}return out}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
const password=env.REDIS_PASSWORD||'';
const pattern=${JSON.stringify(pattern)};
function cli(args){return new Promise((resolve,reject)=>{const command=['exec','avyra-redis','redis-cli'];if(password)command.push('-a',password,'--no-auth-warning');command.push(...args);const proc=spawn('docker',command,{shell:false});let out='';proc.stdout.on('data',chunk=>out+=chunk.toString());proc.stderr.on('data',()=>{});proc.on('error',()=>reject(new Error('spawn_failed')));proc.on('close',code=>code===0?resolve(out.trim()):reject(new Error('redis_command_failed')))})}
(async()=>{
  const keysRaw=await cli(['KEYS',pattern]);
  const keys=keysRaw?keysRaw.split(/\\r?\\n/).filter(Boolean):[];
  const out=[];
  for(const key of keys){
    const type=await cli(['TYPE',key]);
    const ttl=await cli(['TTL',key]);
    let value='';
    if(type==='string')value=await cli(['GET',key]);
    if(type==='set')value=await cli(['SCARD',key]);
    out.push({key,type,ttl,val:String(value).slice(0,120)});
  }
  console.log(JSON.stringify(out));
})().catch(()=>{console.error('redis_inspection_failed');process.exit(2)})
`
  const result = await runNodeEval(script)
  if (result.code !== 0) throw new HarnessFailure('redis_observation_failed', 'redis')
  const lines = result.out.trim().split(/\r?\n/).filter(Boolean)
  try { return JSON.parse(lines[lines.length - 1] || '[]') }
  catch { throw new HarnessFailure('redis_observation_invalid', 'redis') }
}

async function inspectMediaMTX(streamPath) {
  const result = await runDocker(['exec', 'avyra-mediamtx', 'wget', '-qO-', '--timeout=5', 'http://127.0.0.1:9997/v3/paths/list'])
  if (result.code !== 0) return { checked: false, reason: 'mediamtx_unavailable' }
  try {
    const payload = JSON.parse(result.out.trim())
    if (!Array.isArray(payload.items)) return { checked: false, reason: 'mediamtx_response_invalid' }
    const found = payload.items.find(item => item?.name === streamPath)
    return {
      checked: true,
      streamPath,
      present: !!found,
      nameMatches: found ? found.name === streamPath : true,
      ready: found?.ready === true,
      readerCount: Array.isArray(found?.readers) ? found.readers.length : 0,
    }
  } catch { return { checked: false, reason: 'mediamtx_response_invalid' } }
}

main()
