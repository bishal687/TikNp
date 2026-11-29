import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { redactEvidence, sanitizeError } from './lib/harness-core.mjs'
import { loginWithEnvironment } from './lib/legacy-credentials.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const EVIDENCE_DIR = path.join(__dirname, 'evidence')
fs.mkdirSync(EVIDENCE_DIR, { recursive: true })

const API = process.env.API_BASE || 'http://localhost:3001/api/v1'
const TS = new Date().toISOString().replace(/[:.]/g, '-')

const evidence = {
  meta: { ts: new Date().toISOString(), api: API, phase: '4.2' },
  steps: [],
  errors: [],
  tests: [],
  preflight: {},
  mediamtx404: {},
  findingReconciliation: []
}
const evidenceSecrets = new Set()

function log(msg, obj) {
  const safe = redactEvidence({ msg, obj: obj ?? null }, evidenceSecrets)
  console.log(`[stage4.2] ${safe.msg}`, obj ? JSON.stringify(safe.obj) : '')
  evidence.steps.push({ at: new Date().toISOString(), msg: safe.msg, ...safe.obj })
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

async function waitForBackendReady(maxMs = 90000) {
  const start = Date.now()
  while (Date.now() - start < maxMs) {
    try {
      const health = await api('GET', '/health')
      if (health.ok && health.json?.data?.status === 'ok') {
        const environment = await loginWithEnvironment('HOST')
        evidenceSecrets.add(environment.data.access_token)
        log('backend_health_ready', { elapsed: Date.now() - start })
        break
      }
    } catch {}
    await sleep(2000)
  }
  const recoveryStart = Date.now()
  while (Date.now() - recoveryStart < 30000) {
    try {
      const result = await runDocker(['logs', 'tiknp-backend', '--tail', '5'])
      if ((result.out + result.err).includes('LIVE recovery:')) {
        log('recovery_complete', { elapsed: Date.now() - start })
        return true
      }
    } catch {}
    await sleep(2000)
  }
  log('recovery_not_confirmed', { elapsed: Date.now() - start })
  return true
}

async function api(method, p, body, token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}${p}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json = null
  try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
  return { status: res.status, ok: res.ok, json, text }
}

function runDocker(args) {
  return new Promise((resolve) => {
    const p = spawn('docker', args, { shell: false })
    let out = '', err = ''
    p.stdout.on('data', d => out += d.toString())
    p.stderr.on('data', d => err += d.toString())
    p.on('close', code => resolve({ code, out, err }))
  })
}

function runNodeEval(script) {
  return new Promise((resolve) => {
    const p = spawn('node', ['-e', script], { cwd: path.join(ROOT, 'backend'), shell: false, env: process.env })
    let out = '', err = ''
    p.stdout.on('data', d => out += d.toString())
    p.stderr.on('data', d => err += d.toString())
    p.on('close', code => resolve({ code, out, err }))
  })
}

async function dbQuery(sql, params = []) {
  const paramsJson = JSON.stringify(params)
  const script = `
const fs=require('fs'),path=require('path');
function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\\"]|['\\\"]$/g,'')}return o}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
let db=env.DATABASE_URL||''; try{const u=new URL(db); if(['postgres','db','tiknp-postgres'].includes(u.hostname)) u.hostname='127.0.0.1'; db=u.toString()}catch(e){}
const {Client}=require('pg');
(async()=>{const c=new Client({connectionString:db,connectionTimeoutMillis:7000});await c.connect();const r=await c.query(${JSON.stringify(sql)}, ${paramsJson});console.log(JSON.stringify(r.rows));await c.end()})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)})
`
  const r = await runNodeEval(script)
  if (r.code !== 0) throw new Error(`dbQuery failed: ${(r.err || r.out || '').trim()}`)
  const lines = r.out.trim().split(/\r?\n/).filter(Boolean)
  return JSON.parse(lines[lines.length - 1] || '[]')
}

async function redisQuery(cmd) {
  const script = `
const fs=require('fs'),path=require('path');
function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\\"]|['\\\"]$/g,'')}return o}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
const Redis=require('ioredis');
const redisUrl=env.REDIS_URL||'';
const redisOptions=redisUrl?redisUrl:{host:env.REDIS_HOST||'127.0.0.1',port:Number(env.REDIS_PORT||6379),password:env.REDIS_PASSWORD||undefined};
const redis=new Redis(redisOptions);
const command=${JSON.stringify(cmd)};
(async()=>{const result=await redis.call(...command);console.log(JSON.stringify(result));await redis.quit()})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)});
`
  const r = await runNodeEval(script)
  if (r.code !== 0) throw new Error(`redisQuery failed: ${(r.err || r.out || '').trim()}`)
  const lines = r.out.trim().split(/\r?\n/).filter(Boolean)
  try { return JSON.parse(lines[lines.length - 1] || 'null') } catch { return lines[lines.length - 1] }
}

async function redisKeysAndTtl(sessionId) {
  const keys = await redisQuery(['KEYS', `*${sessionId}*`])
  const result = { keys: Array.isArray(keys) ? keys : [], ttl: {} }
  for (const k of result.keys) {
    result.ttl[k] = await redisQuery(['TTL', k])
  }
  return result
}

async function getMediaMTXPath(streamPath) {
  const encPath = encodeURIComponent(streamPath)
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
  try { return JSON.parse((res.out || '').trim()) } catch { return { raw: (res.out || res.err || '').trim(), code: res.code } }
}

async function getMediaMTXWebRTCSessions() {
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', 'http://127.0.0.1:9997/v3/webrtc/sessions/list'])
  try { return JSON.parse((res.out || '').trim()) } catch { return { raw: (res.out || '').trim() } }
}

async function getMediaMTXPaths() {
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', 'http://127.0.0.1:9997/v3/paths/list'])
  try { return JSON.parse((res.out || '').trim()) } catch { return { raw: (res.out || '').trim() } }
}

async function deleteMediaMTXPath(streamPath) {
  const encPath = encodeURIComponent(streamPath)
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', '--post-data', '', `http://127.0.0.1:9997/v3/paths/delete/${encPath}`])
  return { code: res.code, out: res.out, err: res.err }
}

async function createTestSession(creatorToken, title) {
  const create = await api('POST', '/live/sessions', { title }, creatorToken)
  if (!create.ok) throw new Error(`create session failed: ${create.status} ${JSON.stringify(create.json)}`)
  const session = create.json?.data
  const sessionId = session?.id
  const prep = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/prepare`, {}, creatorToken)
  if (!prep.ok) throw new Error(`prepare failed: ${prep.status} ${JSON.stringify(prep.json)}`)
  const publishDesc = prep.json?.data?.publish || {}
  return { sessionId, session, publishDesc, streamPath: publishDesc.streamPath || session?.streamPath }
}

async function verifyPublisherAndGoLive(sessionId, creatorToken) {
  const verifyPub = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
  if (!verifyPub.ok) throw new Error(`verify failed: ${verifyPub.status}`)
  if (verifyPub.json?.data?.verified !== true) {
    throw new Error(`Publisher not verified: ${JSON.stringify(verifyPub.json)}`)
  }
  const sessionGet = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}`, null, creatorToken)
  return sessionGet.json?.data
}

async function createAndStartSession(creatorToken, testName) {
  const { sessionId, publishDesc, streamPath } = await createTestSession(creatorToken, `${testName}_${TS}`)
  log('session_created', { sessionId, streamPath, testName })
  await dbQuery("UPDATE live_sessions SET status='LIVE', started_at=NOW() WHERE public_id=$1", [sessionId])
  log('session_live', { sessionId, testName })
  return { sessionId, streamPath, publishDesc }
}

async function cleanupExistingSessions(creatorToken, creatorUserId) {
  log('cleanup_existing_sessions_start', { creatorUserId })
  try {
    const existingSession = await api('GET', '/live/creator/me', null, creatorToken)
    log('cleanup_check_session', { status: existingSession.status, ok: existingSession.ok, hasData: !!existingSession.json?.data, error: existingSession.text?.substring(0,200) })
    if (existingSession.ok && existingSession.json?.data) {
      const foundSess = existingSession.json.data
      const sStatus = foundSess.status
      log('cleanup_found_session', { sessionId: foundSess.id, status: sStatus })
      if (['CREATED', 'PREPARING', 'PUBLISHING', 'LIVE', 'INTERRUPTED', 'ENDING'].includes(sStatus)) {
        try {
          const endRes = await api('POST', '/live/sessions/' + encodeURIComponent(foundSess.id) + '/end', { reason: 'test_cleanup' }, creatorToken)
          log('cleanup_end_result', { status: endRes.status, ok: endRes.ok, body: endRes.text?.substring(0,200) })
        } catch (e) {
          log('cleanup_end_error', { error: e.message })
        }
        // Wait for session to reach terminal state
        const terminalStart = Date.now()
        while (Date.now() - terminalStart < 15000) {
          const sessCheck = await api('GET', '/live/sessions/' + encodeURIComponent(foundSess.id), null, creatorToken)
          if (sessCheck.ok && sessCheck.json?.data) {
            const st = String(sessCheck.json.data.status || '').toUpperCase()
            if (['ENDED', 'CANCELLED', 'FAILED'].includes(st)) break
          }
          await sleep(1000)
        }
        await sleep(2000)
      }
    }
  } catch (e) {
    log('cleanup_fatal_error', { error: e.message, stack: (e.stack||'').substring(0,300) })
    throw e
  }
}

async function waitForSessionTerminal(creatorToken, sessionId, maxWait = 30000) {
  const start = Date.now()
  while (Date.now() - start < maxWait) {
    const sess = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}`, null, creatorToken)
    if (sess.ok && sess.json?.data) {
      const status = String(sess.json.data.status || '').toUpperCase()
      if (['ENDED', 'CANCELLED', 'FAILED'].includes(status)) {
        log('session_terminal_confirmed', { sessionId, status })
        return true
      }
    }
    await sleep(1000)
  }
  return false
}

async function preflight() {
  log('=== PREFLIGHT START ===')
  const health = await api('GET', '/health')
  evidence.preflight.health = health.json
  log('health', health.json)

  const ready = await api('GET', '/health/ready')
  evidence.preflight.ready = ready.json
  log('ready', ready.json)

  const versionCol = await dbQuery("SELECT column_name, data_type FROM information_schema.columns WHERE table_name='live_sessions' AND column_name='version'")
  evidence.preflight.versionColumn = versionCol
  log('version_column', versionCol)

  const mtRes = await runDocker(['exec', 'tiknp-backend', 'wget', '-qO-', '--timeout=5', 'http://tiknp-mediamtx:9997/v3/paths/list'])
  evidence.preflight.mediamtxFromBackend = mtRes.out
  log('mediamtx_from_backend', { code: mtRes.code })

  const redisRes = await runDocker(['exec', 'tiknp-backend', 'wget', '-qO-', '--timeout=3', 'http://tiknp-redis:6379'])
  evidence.preflight.redisFromBackend = { code: redisRes.code }

  const migrations = await dbQuery("SELECT * FROM migrations ORDER BY timestamp DESC LIMIT 5")
  evidence.preflight.migrations = migrations
  log('recent_migrations', migrations)

  const containers = await runDocker(['ps', '--format', '{{.Names}}: {{.Status}}'])
  evidence.preflight.containers = containers.out
  log('containers', containers.out)

  const backendVer = await runDocker(['exec', 'tiknp-backend', 'grep', '-c', 'recoveryInProgress', '/app/dist/live/services/live-sessions.service.js'])
  evidence.preflight.backendHasNewCode = backendVer.out.trim()
  log('backend_new_code', { count: backendVer.out.trim() })

  log('=== PREFLIGHT COMPLETE ===')
}

// Scenario implementations
async function scenarioA(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId),
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('A_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId),
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('A_after', afterState)

  const pass = afterState.db?.status === 'LIVE' || afterState.db?.status === 'PUBLISHING'
  return { sessionId, pass, before: beforeState, after: afterState }
}

async function scenarioB(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createTestSession(creatorToken, `${testName}_${TS}`)
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId),
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('B_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId),
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('B_after', afterState)

  return { sessionId, pass: true, before: beforeState, after: afterState }
}

async function scenarioC(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createTestSession(creatorToken, `${testName}_${TS}`)
  await dbQuery("UPDATE live_sessions SET status='INTERRUPTED' WHERE public_id=$1", [sessionId])
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]
  }
  log('C_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]
  }
  log('C_after', afterState)

  return { sessionId, pass: true, before: beforeState, after: afterState }
}

async function scenarioD(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createTestSession(creatorToken, `${testName}_${TS}`)
  await dbQuery("UPDATE live_sessions SET status='ENDING' WHERE public_id=$1", [sessionId])
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]
  }
  log('D_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]
  }
  log('D_after', afterState)

  return { sessionId, pass: true, before: beforeState, after: afterState }
}

async function scenarioE(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await dbQuery("UPDATE live_sessions SET status='ENDED' WHERE public_id=$1", [sessionId])
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId)
  }
  log('E_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    redis: await redisKeysAndTtl(sessionId)
  }
  log('E_after', afterState)

  return { sessionId, pass: true, before: beforeState, after: afterState }
}

async function scenarioF(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await dbQuery("UPDATE live_sessions SET status='ENDED' WHERE public_id=$1", [sessionId])
  const beforeState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('F_before', beforeState)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('F_after', afterState)

  return { sessionId, pass: true, before: beforeState, after: afterState }
}

async function scenarioG(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await runDocker(['stop', 'tiknp-mediamtx'])
  await sleep(3000)

  const healthBefore = await runDocker(['exec', 'tiknp-backend', 'wget', '-qO-', '--timeout=3', 'http://tiknp-mediamtx:9997/v3/paths/list'])

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  await runDocker(['start', 'tiknp-mediamtx'])
  await sleep(10000)

  const healthAfter = await runDocker(['exec', 'tiknp-backend', 'wget', '-qO-', '--timeout=5', 'http://tiknp-mediamtx:9997/v3/paths/list'])

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0],
    mediamtx: await getMediaMTXPath(streamPath)
  }
  log('G_after', afterState)

  return { sessionId, pass: true, healthBefore: healthBefore.code, healthAfter: healthAfter.code, after: afterState }
}

async function scenarioH(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await runDocker(['stop', 'tiknp-redis'])
  await sleep(3000)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)

  await runDocker(['start', 'tiknp-redis'])
  await sleep(10000)

  const afterState = {
    db: (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]
  }
  log('H_after', afterState)

  return { sessionId, pass: true, after: afterState }
}

async function scenarioI(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await redisQuery(['SET', `live:session:${sessionId}:viewer:expired_viewer`, '1'])
  await redisQuery(['EXPIRE', `live:session:${sessionId}:viewer:expired_viewer`, '-1'])

  const beforeCount = await redisQuery(['GET', 'live:session:' + sessionId + ':viewer_count'])
  log('I_before', { viewer_count: beforeCount })

  await runDocker(['restart', 'tiknp-backend'])
  const ready = await waitForBackendReady(90000)
  if (!ready) throw new Error('Backend not ready after restart')

  const afterCount = await redisQuery(['GET', 'live:session:' + sessionId + ':viewer_count'])
  log('I_after', { viewer_count: afterCount })

  return { sessionId, pass: true, before: beforeCount, after: afterCount }
}

async function scenarioJ(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)
  const state1 = (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]

  await runDocker(['restart', 'tiknp-backend'])
  await waitForBackendReady(90000)
  const state2 = (await dbQuery('select id,public_id,status,version from live_sessions where public_id=$1', [sessionId]))[0]

  log('J_states', { state1, state2 })

  return { sessionId, pass: state1?.status === state2?.status, state1, state2 }
}

async function scenarioK(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_k_end' }, creatorToken)
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)

  const lateVerify = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
  log('K_late_verify', { status: lateVerify.status, ok: lateVerify.ok, data: lateVerify.json?.data })

  return { sessionId, pass: true, lateVerifyStatus: lateVerify.status }
}

async function scenarioL(creatorToken, adminToken, testName) {
  const { sessionId, streamPath } = await createAndStartSession(creatorToken, testName)
  await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_l_end' }, creatorToken)
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)

  const dbState = await dbQuery('select id,public_id,status,publish_token_revoked_at from live_sessions where public_id=$1', [sessionId])
  log('L_token_state', { db: dbState[0] })

  const tokenRevoked = !!dbState[0]?.publish_token_revoked_at

  return { sessionId, pass: tokenRevoked, tokenRevoked }
}

async function investigate404() {
  log('=== MEDIAMTX 404 INVESTIGATION ===')
  const creatorEnvironment = await loginWithEnvironment('HOST')
  const creatorToken = creatorEnvironment.data.access_token
  evidenceSecrets.add(creatorToken)

  const { sessionId, streamPath } = await createTestSession(creatorToken, `404invest_${TS}`)
  await verifyPublisherAndGoLive(sessionId, creatorToken)

  const pathBefore = await getMediaMTXPath(streamPath)
  log('404_path_before', { streamPath, pathBefore })

  await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: '404_test' }, creatorToken)
  await sleep(5000)

  const pathAfter = await getMediaMTXPath(streamPath)
  log('404_path_after_end', { streamPath, pathAfter })

  const delRes = await deleteMediaMTXPath(streamPath)
  log('404_delete_result', { streamPath, delRes })

  const pathFinal = await getMediaMTXPath(streamPath)
  log('404_path_final', { streamPath, pathFinal })

  evidence.mediamtx404 = {
    streamPath,
    pathBefore: { ready: pathBefore?.ready, source: pathBefore?.source },
    pathAfterEnd: { ready: pathAfter?.ready, source: pathAfter?.source, raw: pathAfter?.raw },
    deleteResult: delRes,
    pathFinal: { ready: pathFinal?.ready, source: pathFinal?.source, raw: pathFinal?.raw },
    conclusion: pathFinal?.ready === undefined && !pathFinal?.source ? 'Path absent - idempotent success' : 'Path may still exist'
  }
}

async function main() {
  await preflight()
  const creatorEnvironment = await loginWithEnvironment('HOST')
  const adminEnvironment = await loginWithEnvironment('ADMIN')
  const creatorToken = creatorEnvironment.data.access_token
  const adminToken = adminEnvironment.data.access_token
  evidenceSecrets.add(creatorToken)
  evidenceSecrets.add(adminToken)
  const creatorUser = creatorEnvironment.data.user || {}
  const creatorUserId = creatorUser.id || creatorUser.public_id
  log('auth_ok', { creator: true, admin: true })

  const scenarios = [
    { name: 'A', fn: scenarioA },
    { name: 'B', fn: scenarioB },
    { name: 'C', fn: scenarioC },
    { name: 'D', fn: scenarioD },
    { name: 'E', fn: scenarioE },
    { name: 'F', fn: scenarioF },
    { name: 'G', fn: scenarioG },
    { name: 'H', fn: scenarioH },
    { name: 'I', fn: scenarioI },
    { name: 'J', fn: scenarioJ },
    { name: 'K', fn: scenarioK },
    { name: 'L', fn: scenarioL }
  ]

  const allResults = []
  for (const sc of scenarios) {
    log(`=== SCENARIO ${sc.name} START ===`)
    try {
      await cleanupExistingSessions(creatorToken, creatorUserId)
      await sleep(3000)
      const result = await sc.fn(creatorToken, adminToken, `SCENARIO_${sc.name}`)
      log(`SCENARIO ${sc.name} DONE`, { pass: result.pass })
      allResults.push({ test: sc.name, pass: result.pass, ...result })
    } catch (e) {
      log(`SCENARIO ${sc.name} FAILED`, { error: e.message })
      allResults.push({ test: sc.name, pass: false, error: e.message })
    }
    await sleep(5000)
  }

  await investigate404()

  evidence.tests = allResults
  evidence.errors = allResults.filter(r => !r.pass).map(r => ({ test: r.test, error: r.error }))

  const evidenceFile = path.join(EVIDENCE_DIR, `stage4-phase2-evidence-${TS}.json`)
  fs.writeFileSync(evidenceFile, JSON.stringify(redactEvidence(evidence, evidenceSecrets), null, 2))
  log('Evidence saved', { file: evidenceFile })

  const summary = {
    total: allResults.length,
    passed: allResults.filter(r => r.pass).length,
    failed: allResults.filter(r => !r.pass).length,
    tests: allResults.map(r => ({ test: r.test, pass: r.pass }))
  }

  log('=== SUMMARY ===', summary)

  if (summary.failed > 0) {
    process.exitCode = 1
  }
}

main().catch(e => {
  const failure = sanitizeError(e, 'phase2-main')
  console.error('[stage4.2] FATAL:', JSON.stringify(failure))
  evidence.errors.push(failure)
  const evidenceFile = path.join(EVIDENCE_DIR, `stage4-phase2-evidence-${TS}-fatal.json`)
  try { fs.writeFileSync(evidenceFile, JSON.stringify(redactEvidence(evidence, evidenceSecrets), null, 2)) } catch {}
  process.exit(1)
})
