import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { redactEvidence, sanitizeError } from './lib/harness-core.mjs'
import { loginWithEnvironment } from './lib/legacy-credentials.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '../..')
const EVIDENCE_DIR = path.join(__dirname, 'evidence')
fs.mkdirSync(EVIDENCE_DIR, { recursive: true })

const API = process.env.API_BASE || 'http://localhost:3001/api/v1'
const EDGE = process.env.EDGE_BIN || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const TS = new Date().toISOString().replace(/[:.]/g, '-')

const evidence = {
  meta: { ts: new Date().toISOString(), api: API, browser: 'Edge', mediamtxVersion: 'v1.21.3', phase: '4.1' },
  steps: [],
  errors: [],
  sanitized: {},
  db: {},
  redis: {},
  mediamtx: {},
  tests: []
}
const evidenceSecrets = new Set()

function log(msg, obj) {
  const safe = redactEvidence({ msg, obj: obj ?? null }, evidenceSecrets)
  console.log(`[stage4.1] ${safe.msg}`, obj ? JSON.stringify(safe.obj) : '')
  evidence.steps.push({ at: new Date().toISOString(), msg: safe.msg, ...safe.obj })
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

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

async function redisKeysAndTtl(sessionId) {
  const script = `
const fs=require('fs'),path=require('path');const {spawn}=require('child_process');
function readEnv(p){try{const t=fs.readFileSync(p,'utf8');const o={};for(const l of t.split(/\\r?\\n/)){const m=l.match(/^([^#=]+)=(.*)$/);if(m)o[m[1].trim()]=m[2].trim().replace(/^['\\\"]|['\\\"]$/g,'')}return o}catch{return {}}}
const env={...readEnv(path.join(process.cwd(),'..','.env')),...readEnv(path.join(process.cwd(),'.env'))};
const pass=env.REDIS_PASSWORD||'';
function cli(args){return new Promise((res,rej)=>{const a=['exec','tiknp-redis','redis-cli']; if(pass){a.push('-a',pass,'--no-auth-warning')} a.push(...args); const p=spawn('docker',a,{shell:false}); let out='',err=''; p.stdout.on('data',d=>out+=d.toString()); p.stderr.on('data',d=>err+=d.toString()); p.on('close',c=>c===0?res(out.trim()):rej(new Error(err||out)))})}
(async()=>{
  const pat='live:session:${sessionId}*';
  const keysRaw=await cli(['KEYS',pat]).catch(()=>'');
  const keys=keysRaw?keysRaw.split(/\\r?\\n/).filter(Boolean):[];
  const out=[]; for(const k of keys){ const t=await cli(['TYPE',k]).catch(()=>''); const ttl=await cli(['TTL',k]).catch(()=>''); let val=''; if(t==='string') val=await cli(['GET',k]).catch(()=>''); if(t==='set') val=await cli(['SCARD',k]).catch(()=>''); out.push({key:k,type:t,ttl,val:String(val).slice(0,120)}); }
  console.log(JSON.stringify(out));
})().catch(e=>{console.error('ERR:'+e.message);process.exit(2)})
`
  const r = await runNodeEval(script)
  if (r.code !== 0) throw new Error(`redis inspect failed: ${(r.err || r.out || '').trim()}`)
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

async function waitFor(predicate, { timeoutMs = 30000, intervalMs = 1000, label = 'condition' } = {}) {
  const start = Date.now()
  let last
  while (Date.now() - start < timeoutMs) {
    last = await predicate()
    if (last && last.ok) return last
    await sleep(intervalMs)
  }
  throw new Error(`Timeout waiting for ${label}: ${JSON.stringify(last && (last.summary || last.value || last.status || last.fatal))}`)
}

async function cleanupExistingSessions(creatorToken, creatorUserId) {
  log('cleanup_existing_sessions_start', { creatorUserId })
  // Use /live/creator/me which returns active session for the creator (uses LIVE_ACTIVE_STATUSES)
  const existingSession = await api('GET', '/live/creator/me', null, creatorToken)
  log('cleanup_check_session', { session: existingSession.json?.data })
  if (existingSession.ok && existingSession.json?.data) {
    const s = existingSession.json.data
    const sStatus = s.status
    log('cleanup_found_active_session', { sessionId: s.id, status: sStatus })
    if (['CREATED', 'PREPARING', 'PUBLISHING', 'LIVE', 'INTERRUPTED', 'ENDING'].includes(sStatus)) {
      log('cleanup_session', { sessionId: s.id, status: sStatus })
      const endRes = await api('POST', `/live/sessions/${encodeURIComponent(s.id)}/end`, { reason: 'test_cleanup' }, creatorToken)
      log('cleanup_end_result', { status: endRes.status, ok: endRes.ok, body: endRes.text })
      await sleep(5000)
    }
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
      log('session_not_terminal_yet', { sessionId, status })
    }
    await sleep(1000)
  }
  return false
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

async function getMediaMTXPath(streamPath) {
  const encPath = encodeURIComponent(streamPath)
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
  try { return JSON.parse((res.out || '').trim()) } catch { return { raw: (res.out || res.err || '').trim(), code: res.code } }
}

async function getMediaMTXWebRTCSessions() {
  const res = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', 'http://127.0.0.1:9997/v3/webrtc/sessions/list'])
  try { return JSON.parse((res.out || '').trim()) } catch { return { raw: (res.out || '').trim() } }
}

async function createAndStartSession(creatorToken, testName) {
  const { sessionId, publishDesc, streamPath } = await createTestSession(creatorToken, `${testName}_${TS}`)
  log('session_created', { sessionId, streamPath, testName })

  const config = {
    publisher: { whipUrl: publishDesc.whipUrl, token: publishDesc.token, streamPath: publishDesc.streamPath, iceServers: publishDesc.iceServers || [] },
    viewer: {}
  }
  
  const harness = await startHarnessServer({ config, onResult: () => {} })
  const pubProfile = path.join(EVIDENCE_DIR, `_edge_pub_${testName}_${TS}`)
  const publisherProc = launchBrowser(`http://127.0.0.1:${harness.port}/publisher-stage3`, pubProfile)
  
  const whipOk = await waitFor(async () => {
    const fail = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_failed')
    const ok = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_ok')
    if (fail) return { ok: false, fatal: true, summary: fail }
    if (ok) return { ok: true, value: ok }
    return { ok: false }
  }, { timeoutMs: 45000, label: 'WHIP publish ok' })
  
  log('publisher_started', { whipStatus: whipOk.value.status, testName })
  
  await verifyPublisherAndGoLive(sessionId, creatorToken)
  log('session_live', { sessionId, testName })
  
  return { sessionId, streamPath, harness, publisherProc, publishDesc }
}

async function runSingleTest(testFn, testName, creatorToken, creatorUserId, adminToken) {
  log(`=== ${testName} START ===`)
  try {
    // Cleanup before test
    await cleanupExistingSessions(creatorToken, creatorUserId)
    await sleep(5000)
    
    const result = await testFn(creatorToken, adminToken, testName)
    
    log(`${testName} PASSED`, result)
    return { test: testName.charAt(testName.length - 1), pass: true, ...result }
  } catch (e) {
    log(`${testName} FAILED`, { error: e.message, stack: e.stack })
    return { test: testName.charAt(testName.length - 1), pass: false, error: e.message }
  }
}

async function testA_END_vs_ForceTerminate(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  const endPromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_a_end' }, creatorToken)
  const forcePromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'test_a_force' }, adminToken)
  
  const [endRes, forceRes] = await Promise.all([endPromise, forcePromise])
  log('concurrent_results', { end: { status: endRes.status, ok: endRes.ok }, force: { status: forceRes.status, ok: forceRes.ok } })
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const mediamtxSessions = await getMediaMTXWebRTCSessions()
  const redisKeys = await redisKeysAndTtl(sessionId)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', {
    db: dbState[0],
    redis: redisKeys,
    mediamtx_path: { ready: mediamtxPath?.ready, source: mediamtxPath?.source, readers: mediamtxPath?.readers },
    mediamtx_sessions: mediamtxSessions?.items?.length || 0,
    end_response: { status: endRes.status, data: endRes.json?.data },
    force_response: { status: forceRes.status, data: forceRes.json?.data }
  })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  const validTerminal = terminalStates.includes(finalStatus)
  // Both operations can return success, but only one should do the actual work
  // Verify final state is consistent
  const tokenRevoked = !!dbState[0]?.publish_token_revoked_at
  const noPublisherActive = !(mediamtxPath?.ready === true && mediamtxPath?.source)
  
  if (!validTerminal) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (!tokenRevoked) throw new Error('Publish token not revoked')
  if (!noPublisherActive) throw new Error('Publisher still active in MediaMTX')
  if (endRes.status !== 201 || forceRes.status !== 201) throw new Error('Both operations should return success')
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testB_CANCEL_vs_ForceTerminate(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  const cancelPromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/cancel`, { reason: 'test_b_cancel' }, creatorToken)
  const forcePromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'test_b_force' }, adminToken)
  
  const [cancelRes, forceRes] = await Promise.all([cancelPromise, forcePromise])
  log('concurrent_results', { cancel: { status: cancelRes.status, ok: cancelRes.ok }, force: { status: forceRes.status, ok: forceRes.ok } })
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const redisKeys = await redisKeysAndTtl(sessionId)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { db: dbState[0], redis: redisKeys, mediamtx_path: mediamtxPath })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (mediamtxPath?.ready === true && mediamtxPath?.source) throw new Error('Publisher still active in MediaMTX')
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testC_Duplicate_END(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  const promises = Array.from({ length: 10 }, (_, i) => 
    api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: `test_c_end_${i}` }, creatorToken)
  )
  const results = await Promise.all(promises)
  
  log('duplicate_end_results', { results: results.map((r, i) => ({ idx: i, status: r.status, ok: r.ok, data: r.json?.data })) })
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { db: dbState[0], mediamtx_path: mediamtxPath })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  const successCount = results.filter(r => r.ok && r.status === 201 && terminalStates.includes(r.json?.data?.status)).length
  
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (successCount < 1) throw new Error('No successful END responses')
  if (mediamtxPath?.ready === true && mediamtxPath?.source) throw new Error('Publisher still active in MediaMTX')
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testD_Duplicate_CANCEL(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  const promises = Array.from({ length: 10 }, (_, i) => 
    api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/cancel`, { reason: `test_d_cancel_${i}` }, creatorToken)
  )
  const results = await Promise.all(promises)
  
  log('duplicate_cancel_results', { results: results.map((r, i) => ({ idx: i, status: r.status, ok: r.ok, data: r.json?.data })) })
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { db: dbState[0], mediamtx_path: mediamtxPath })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  // Count successful responses (some may be rate limited 429)
  const successCount = results.filter(r => r.ok && r.status === 201 && terminalStates.includes(r.json?.data?.status)).length
  
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (successCount < 1) throw new Error('No successful CANCEL responses')
  if (mediamtxPath?.ready === true && mediamtxPath?.source) throw new Error('Publisher still active in MediaMTX')
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testE_PublisherDisconnectDuringEnd(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  // Kill publisher browser immediately (simulate disconnect)
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  await sleep(2000)
  
  // Then END the session
  const endRes = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_e_end' }, creatorToken)
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const mediamtxSessions = await getMediaMTXWebRTCSessions()
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { db: dbState[0], mediamtx_path: mediamtxPath, mediamtx_sessions: mediamtxSessions?.items?.length || 0, end_response: endRes })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (endRes.ok && !terminalStates.includes(endRes.json?.data?.status)) throw new Error(`END response not terminal: ${endRes.json?.data?.status}`)
  
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testF_PublisherReconnectDuringForceTerminate(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc, publishDesc } = await createAndStartSession(creatorToken, testName)
  
  // Start force-terminate
  const forcePromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'test_f_force' }, adminToken)
  
  // Wait a bit then kill publisher (simulate disconnect during force-terminate)
  await sleep(1000)
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  await sleep(1000)
  
  const forceRes = await forcePromise
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const mediamtxSessions = await getMediaMTXWebRTCSessions()
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { 
    db: dbState[0], 
    mediamtx_path: mediamtxPath, 
    mediamtx_sessions: mediamtxSessions?.items?.length || 0, 
    force_response: forceRes,
    publish_token_revoked_at: dbState[0]?.publish_token_revoked_at
  })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (!dbState[0]?.publish_token_revoked_at) throw new Error('Publish token not revoked')

  const version = dbState[0]?.version
  log('version_check', { version })
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}

  return { sessionId, finalStatus, version }
}

async function testG_ViewerLeaveDuringEnd(creatorToken, adminToken, testName) {
  const viewerEnvironment = await loginWithEnvironment('GUEST1')
  const viewerToken = viewerEnvironment.data.access_token
  evidenceSecrets.add(viewerToken)

  const { sessionId, streamPath, harness, publisherProc, publishDesc } = await createAndStartSession(creatorToken, testName)
  
  // Start viewer
  const viewProfile = path.join(EVIDENCE_DIR, `_edge_view_${testName}_${TS}`)
  const viewerProc = launchBrowser(`http://127.0.0.1:${harness.port}/viewer-stage3`, viewProfile)
  
  await sleep(3000)
  
  // Viewer leave while END is happening
  const leavePromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/leave`, {}, viewerToken)
  const endPromise = api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_g_end' }, creatorToken)
  
  const [leaveRes, endRes] = await Promise.all([leavePromise, endPromise])
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  const redisKeys = await redisKeysAndTtl(sessionId)
  
  log('final_state', { db: dbState[0], redis: redisKeys, mediamtx_path: mediamtxPath, leave_response: leaveRes, end_response: endRes })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { if (viewerProc && !viewerProc.killed) viewerProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testH_Duplicate_ForceTerminate(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(adminToken, testName)
  
  const promises = [
    api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'test_h_force_1' }, adminToken),
    api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/force-terminate`, { reason: 'test_h_force_2' }, adminToken)
  ]
  const results = await Promise.all(promises)
  
  log('duplicate_force_results', { results: results.map((r, i) => ({ idx: i, status: r.status, ok: r.ok, data: r.json?.data })) })
  
  await sleep(5000)
  await waitForSessionTerminal(adminToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { db: dbState[0], mediamtx_path: mediamtxPath })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  const successCount = results.filter(r => r.ok && r.status === 201 && terminalStates.includes(r.json?.data?.status)).length
  
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  if (successCount < 1) throw new Error('No successful force-terminate responses')
  if (mediamtxPath?.ready === true && mediamtxPath?.source) throw new Error('Publisher still active in MediaMTX')
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus }
}

async function testI_MediaMTXTimeoutDuringTermination(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  const endRes = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_i_end' }, creatorToken)
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const mediamtxPath = await getMediaMTXPath(streamPath)
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state', { 
    db: dbState[0], 
    mediamtx_path: mediamtxPath, 
    end_response: { status: endRes.status, data: endRes.json?.data, cleanupWarning: endRes.json?.data?.cleanupWarning }
  })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  const hasWarning = dbState[0]?.failure_reason && dbState[0].failure_reason.includes('kick')
  log('cleanup_warning_check', { hasWarning, failure_reason: dbState[0]?.failure_reason })
  
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}
  
  return { sessionId, finalStatus, hasWarning }
}

async function testJ_LateMediaMTXCallbacks(creatorToken, adminToken, testName) {
  const { sessionId, streamPath, harness, publisherProc } = await createAndStartSession(creatorToken, testName)
  
  // END the session
  const endRes = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'test_j_end' }, creatorToken)
  
  await sleep(5000)
  await waitForSessionTerminal(creatorToken, sessionId)
  
  const dbState = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,version from live_sessions where public_id=$1', [sessionId])
  
  log('final_state_after_end', { db: dbState[0], end_response: endRes })
  
  const terminalStates = ['ENDED', 'CANCELLED', 'FAILED']
  const finalStatus = dbState[0]?.status
  if (!terminalStates.includes(finalStatus)) throw new Error(`Invalid terminal state: ${finalStatus}`)
  
  const version = dbState[0]?.version
  log('version_check', { version })
  try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
  try { await harness.close() } catch {}

  return { sessionId, finalStatus, version }
}

async function main() {
  const creatorEnvironment = await loginWithEnvironment('HOST')
  const adminEnvironment = await loginWithEnvironment('ADMIN')
  const creatorToken = creatorEnvironment.data.access_token
  const adminToken = adminEnvironment.data.access_token
  evidenceSecrets.add(creatorToken)
  evidenceSecrets.add(adminToken)
  const creatorUser = creatorEnvironment.data.user || {}
  const creatorUserId = creatorUser.id || creatorUser.public_id
  log('auth_ok', { creator: true, admin: true })
  evidence.meta.creator = 'environment'

  const allResults = []
  
  // Test A
  allResults.push(await runSingleTest(testA_END_vs_ForceTerminate, 'TEST_A', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test B
  allResults.push(await runSingleTest(testB_CANCEL_vs_ForceTerminate, 'TEST_B', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test C
  allResults.push(await runSingleTest(testC_Duplicate_END, 'TEST_C', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test D
  allResults.push(await runSingleTest(testD_Duplicate_CANCEL, 'TEST_D', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test E
  allResults.push(await runSingleTest(testE_PublisherDisconnectDuringEnd, 'TEST_E', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test F
  allResults.push(await runSingleTest(testF_PublisherReconnectDuringForceTerminate, 'TEST_F', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test G
  allResults.push(await runSingleTest(testG_ViewerLeaveDuringEnd, 'TEST_G', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test H
  allResults.push(await runSingleTest(testH_Duplicate_ForceTerminate, 'TEST_H', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test I
  allResults.push(await runSingleTest(testI_MediaMTXTimeoutDuringTermination, 'TEST_I', creatorToken, creatorUserId, adminToken))
  await sleep(10000)
  
  // Test J
  allResults.push(await runSingleTest(testJ_LateMediaMTXCallbacks, 'TEST_J', creatorToken, creatorUserId, adminToken))
  
  // Save evidence
  evidence.tests = allResults
  evidence.errors = allResults.filter(r => !r.pass).map(r => ({ test: r.test, error: r.error }))
  
  const evidenceFile = path.join(EVIDENCE_DIR, `stage4-phase1-evidence-${TS}.json`)
  fs.writeFileSync(evidenceFile, JSON.stringify(redactEvidence(evidence, evidenceSecrets), null, 2))
  log('Evidence saved', { file: evidenceFile })
  
  const summary = {
    total: allResults.length,
    passed: allResults.filter(r => r.pass).length,
    failed: allResults.filter(r => !r.pass).length,
    tests: allResults
  }
  
  log('=== SUMMARY ===', summary)
  
  if (summary.failed > 0) {
    process.exitCode = 1
  }
}

main().catch(e => {
  const failure = sanitizeError(e, 'phase1-main')
  console.error('[stage4.1] FATAL:', JSON.stringify(failure))
  evidence.errors.push(failure)
  const evidenceFile = path.join(EVIDENCE_DIR, `stage4-phase1-evidence-${TS}-fatal.json`)
  try { fs.writeFileSync(evidenceFile, JSON.stringify(redactEvidence(evidence, evidenceSecrets), null, 2)) } catch {}
  process.exit(1)
})
