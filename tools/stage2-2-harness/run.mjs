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
const evidence = { meta: { ts: new Date().toISOString(), api: API }, protocol: {}, steps: [], publisher: {}, viewer: {}, db: {}, redis: {}, mediamtx: {}, errors: [], sanitized: {} }

function log(msg, obj) { console.log(`[harness] ${msg}`, obj ? JSON.stringify(obj) : ''); evidence.steps.push({ at: new Date().toISOString(), msg, ...(obj || {}) }) }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }
function sanitizeEvent(e) {
  const c = { ...e }
  if (c.token) c.token = '[REDACTED]'
  if (typeof c.whipUrl === 'string' && c.whipUrl.includes('token=')) c.whipUrl = c.whipUrl.replace(/([?&]token=)[^&]+/, '$1[REDACTED]')
  if (typeof c.whepUrl === 'string' && c.whepUrl.includes('token=')) c.whepUrl = c.whepUrl.replace(/([?&]token=)[^&]+/, '$1[REDACTED]')
  if (typeof c.body === 'string' && c.body.length > 300) c.body = c.body.slice(0, 300) + '...[truncated]'
  return c
}

async function api(method, p, body, token) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API}${p}`, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const text = await res.text()
  let json = null; try { json = text ? JSON.parse(text) : null } catch { json = { raw: text } }
  return { status: res.status, ok: res.ok, json, text }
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

async function main() {
  let publisherProc, viewerProc, harness
  const pubProfile = path.join(EVIDENCE_DIR, `_edge_pub_${TS}`)
  const viewProfile = path.join(EVIDENCE_DIR, `_edge_view_${TS}`)
  const config = { publisher: {}, viewer: {} }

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
      notes: 'Verified against pinned v1.21.3 source/docs (internal/servers/webrtc/http_server.go, internal/auth/manager.go): WHIP/WHEP handlers at /<path>/whip|whep, token forwarded in auth request (query/header-derived by server), publish/read actions authorized via authMethod=http.'
    }
    log('protocol_verified', evidence.protocol)

    // Login dedicated test accounts (credentials from environment variables, never hardcoded)
    const creatorUsername = process.env.CREATOR_USERNAME
    const creatorPassword = process.env.CREATOR_PASSWORD
    const viewerUsername = process.env.VIEWER_USERNAME
    const viewerPassword = process.env.VIEWER_PASSWORD
    if (!creatorUsername || !creatorPassword || !viewerUsername || !viewerPassword) {
      throw new Error('Missing credentials: set CREATOR_USERNAME, CREATOR_PASSWORD, VIEWER_USERNAME, VIEWER_PASSWORD')
    }
    const creatorLogin = await api('POST', '/auth/login', { identifier: creatorUsername, password: creatorPassword })
    const viewerLogin = await api('POST', '/auth/login', { identifier: viewerUsername, password: viewerPassword })
    if (!creatorLogin.ok || !viewerLogin.ok) throw new Error(`login failed creator=${creatorLogin.status} viewer=${viewerLogin.status}`)
    const creatorToken = creatorLogin.json?.data?.access_token
    const viewerToken = viewerLogin.json?.data?.access_token
    const creatorUser = creatorLogin.json?.data?.user || {}
    const viewerUser = viewerLogin.json?.data?.user || {}
    log('auth_ok', { creator: { username: creatorUser.username, public_id: creatorUser.public_id }, viewer: { username: viewerUser.username, public_id: viewerUser.public_id } })
    evidence.meta.creator = { username: creatorUser.username, public_id: creatorUser.public_id }
    evidence.meta.viewer = { username: viewerUser.username, public_id: viewerUser.public_id }

    // Create & prepare authorized session (fresh creator, no active session)
    const create = await api('POST', '/live/sessions', { title: `Stage2.2 Controlled Verification ${TS}` }, creatorToken)
    if (!create.ok) throw new Error(`create session failed: ${create.status} ${JSON.stringify(create.json)}`)
    const session = create.json?.data
    const sessionId = session?.id
    log('session_created', { sessionId, status: session?.status, streamPath: session?.streamPath, creatorId: session?.creatorId })
    evidence.publisher.sessionCreated = { id: sessionId, status: session?.status, streamPath: session?.streamPath }

    const prep = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/prepare`, {}, creatorToken)
    if (!prep.ok) throw new Error(`prepare failed: ${prep.status} ${JSON.stringify(prep.json)}`)
    const publishDesc = prep.json?.data?.publish || {}
    const pubToken = publishDesc.token
    const whipUrl = publishDesc.whipUrl
    const whepUrl = publishDesc.whepUrl
    const streamPath = publishDesc.streamPath || session?.streamPath
    if (!pubToken || !whipUrl || !streamPath) throw new Error('missing publish descriptor/token/url/path')
    log('session_prepared', { sessionId, status: prep.json?.data?.session?.status, streamPath, whipUrl, whepUrl, tokenReturned: !!publishDesc.tokenReturned, expiresAt: publishDesc.expiresAt })
    evidence.publisher.prepare = { status: prep.json?.data?.session?.status, streamPath, whipUrl, whepUrl, tokenReturned: !!publishDesc.tokenReturned, expiresAt: publishDesc.expiresAt }

    // Negative: start without active publisher rejected
    const startNoPub = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, creatorToken)
    log('negative_start_without_publisher', { status: startNoPub.status, message: startNoPub.json?.message || null })
    evidence.publisher.negativeStartNoPublisher = { status: startNoPub.status, message: startNoPub.json?.message || null }

    // Negative: unauthorized/wrong-creator start rejected
    const unauthStart = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, viewerToken)
    log('negative_start_wrong_creator', { status: unauthStart.status, message: unauthStart.json?.message || null })
    evidence.publisher.negativeStartWrongCreator = { status: unauthStart.status, message: unauthStart.json?.message || null }

    // Start harness + real browser publisher (synthetic fake-device WebRTC tracks -> actual WHIP publish traffic)
    config.publisher = { whipUrl, token: pubToken, streamPath, iceServers: publishDesc.iceServers || [] }
    config.viewer = {}
    harness = await startHarnessServer({ config, onResult: () => {} })
    log('harness_server_started', { port: harness.port })
    if (!fs.existsSync(EDGE)) throw new Error(`Edge not found: ${EDGE}`)

    publisherProc = launchBrowser(`http://127.0.0.1:${harness.port}/publisher`, pubProfile)
    log('publisher_browser_launched', { pid: publisherProc.pid, syntheticFakeDevices: true })

    const whipOk = await waitFor(async () => {
      const fail = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_failed')
      const ok = harness.results.find(x => x.role === 'publisher' && x.event === 'whip_ok')
      if (fail) return { ok: false, fatal: true, summary: fail }
      if (ok) return { ok: true, value: ok }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 500, label: 'WHIP publish ok' })
    log('whip_published', { status: whipOk.value.status, hasLocation: whipOk.value.hasLocation, answerBytes: whipOk.value.answerBytes })
    evidence.publisher.whip = { status: whipOk.value.status, hasLocation: whipOk.value.hasLocation, answerBytes: whipOk.value.answerBytes }

    const pubStats = await waitFor(async () => {
      const stats = harness.results.filter(x => x.role === 'publisher' && x.event === 'stats')
      const last = stats[stats.length - 1]
      if (last && (last.outPackets || 0) > 0) return { ok: true, value: last }
      return { ok: false, summary: last }
    }, { timeoutMs: 30000, intervalMs: 1000, label: 'publisher outbound RTP packets' })
    log('publisher_media_flowing', { outPackets: pubStats.value.outPackets, outBytes: pubStats.value.outBytes, kinds: pubStats.value.kinds })
    evidence.publisher.media = { outPackets: pubStats.value.outPackets, outBytes: pubStats.value.outBytes, kinds: pubStats.value.kinds }

    // Confirm active publisher on correct session path via MediaMTX Control API
    const encPath = encodeURIComponent(streamPath)
    const pathRes = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathInfo = null; try { pathInfo = JSON.parse((pathRes.out || '').trim()) } catch { pathInfo = { raw: (pathRes.out || pathRes.err || '').trim(), code: pathRes.code } }
    log('mediamtx_path_active_publisher', { name: pathInfo?.name, ready: pathInfo?.ready, source: pathInfo?.source, sourceType: pathInfo?.sourceType, sourceId: pathInfo?.sourceId, readers: pathInfo?.readers })
    evidence.mediamtx.activePath = pathInfo
    const listRes = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', 'http://127.0.0.1:9997/v3/paths/list'])
    let listInfo = null; try { listInfo = JSON.parse((listRes.out || '').trim()) } catch { listInfo = { raw: (listRes.out || '').trim() } }
    evidence.mediamtx.pathsListAfterPublish = listInfo

    // Positive backend LIVE transition via server-side verification of actual ingest
    const verifyPub = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
    log('publisher_verify_api', { status: verifyPub.status, verified: verifyPub.json?.data?.verified, sessionStatus: verifyPub.json?.data?.session?.status, verification: verifyPub.json?.data?.verification })
    evidence.publisher.verifyApi = { status: verifyPub.status, verified: verifyPub.json?.data?.verified, sessionStatus: verifyPub.json?.data?.session?.status, verification: verifyPub.json?.data?.verification }

    let sessionStatus = String(verifyPub.json?.data?.session?.status || '')
    if (sessionStatus.toUpperCase() !== 'LIVE') {
      const start = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/start`, {}, creatorToken)
      log('start_after_verified_publish', { status: start.status, verified: start.json?.data?.verified, sessionStatus: start.json?.data?.session?.status, message: start.json?.message })
      evidence.publisher.startApi = { status: start.status, verified: start.json?.data?.verified, sessionStatus: start.json?.data?.session?.status, verification: start.json?.data?.verification }
      sessionStatus = String(start.json?.data?.session?.status || '')
    }
    const sessionGetLive = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}`)
    log('session_after_live_transition', { status: sessionGetLive.status, sessionStatus: sessionGetLive.json?.data?.status, viewerCount: sessionGetLive.json?.data?.viewerCount })
    evidence.publisher.sessionLive = { httpStatus: sessionGetLive.status, status: sessionGetLive.json?.data?.status }

    evidence.db.afterLive = await dbQuery('select id,public_id,creator_id,status,stream_path,visibility,started_at,ended_at,publish_token_revoked_at,peak_viewers,updated_at from live_sessions where public_id=$1', [sessionId])
    log('db_after_live', { status: evidence.db.afterLive?.[0]?.status, started_at: !!evidence.db.afterLive?.[0]?.started_at, stream_path: evidence.db.afterLive?.[0]?.stream_path })

    // Viewer join (authorized, LIVE session) + actual playback via WHEP
    const playback = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}/playback?mode=webrtc`)
    log('playback_descriptor', { status: playback.status, recommended: playback.json?.data?.recommended })
    evidence.viewer.playback = { status: playback.status, recommended: playback.json?.data?.recommended }

    const join = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/join`, { mode: 'webrtc' }, viewerToken)
    log('viewer_join', { status: join.status, viewerSessionId: join.json?.data?.viewerSessionId, viewerCount: join.json?.data?.viewerCount })
    if (!join.ok) throw new Error(`viewer join failed: ${join.status} ${JSON.stringify(join.json)}`)
    const viewerSessionId = join.json?.data?.viewerSessionId
    const playbackOpt = (join.json?.data?.playback?.options || []).find(o => String(o.protocol) === 'webrtc' || String(o.type).includes('PLAY_WEBRTC')) || {}
    config.viewer = { whepUrl: playbackOpt.url || whepUrl, token: playbackOpt.token || null, iceServers: join.json?.data?.playback?.iceServers || playbackOpt.iceServers || publishDesc.iceServers || [] }
    evidence.viewer.join = { status: join.status, viewerSessionId, viewerCount: join.json?.data?.viewerCount }

    viewerProc = launchBrowser(`http://127.0.0.1:${harness.port}/viewer`, viewProfile)
    log('viewer_browser_launched', { pid: viewerProc.pid })
    const whepOk = await waitFor(async () => {
      const fail = harness.results.find(x => x.role === 'viewer' && x.event === 'whep_failed')
      const ok = harness.results.find(x => x.role === 'viewer' && x.event === 'whep_ok')
      if (fail) return { ok: false, fatal: true, summary: fail }
      if (ok) return { ok: true, value: ok }
      return { ok: false }
    }, { timeoutMs: 45000, intervalMs: 500, label: 'WHEP playback ok' })
    log('whep_playback_ok', { status: whepOk.value.status, hasLocation: whepOk.value.hasLocation })
    evidence.viewer.whep = { status: whepOk.value.status, hasLocation: whepOk.value.hasLocation }

    const inStats = await waitFor(async () => {
      const stats = harness.results.filter(x => x.role === 'viewer' && x.event === 'stats')
      const last = stats[stats.length - 1]
      if (last && (last.inPackets || 0) > 0) return { ok: true, value: last }
      return { ok: false, summary: last }
    }, { timeoutMs: 45000, intervalMs: 1000, label: 'viewer inbound RTP packets' })
    log('viewer_media_flowing', { inPackets: inStats.value.inPackets, inBytes: inStats.value.inBytes, kinds: inStats.value.kinds })
    evidence.viewer.media = { inPackets: inStats.value.inPackets, inBytes: inStats.value.inBytes, kinds: inStats.value.kinds }

    // MediaMTX reader evidence after viewer connects
    const pathReaders = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathWithReaders = null; try { pathWithReaders = JSON.parse((pathReaders.out || '').trim()) } catch { pathWithReaders = { raw: (pathReaders.out || '').trim() } }
    log('mediamtx_path_with_reader', { ready: pathWithReaders?.ready, readers: pathWithReaders?.readers, source: pathWithReaders?.source })
    evidence.mediamtx.pathWithReader = pathWithReaders

    // Heartbeat refreshes presence/count
    const hb = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/heartbeat`, { viewerSessionId }, viewerToken)
    log('viewer_heartbeat', { status: hb.status, ok: hb.json?.data?.ok, viewerCount: hb.json?.data?.viewerCount })
    evidence.viewer.heartbeat = { status: hb.status, ok: hb.json?.data?.ok, viewerCount: hb.json?.data?.viewerCount }
    evidence.redis.afterJoin = await redisKeysAndTtl(sessionId)
    log('redis_presence_after_join', { keys: evidence.redis.afterJoin })

    evidence.db.viewersActive = await dbQuery('select public_id,user_id,state,last_seen_at,joined_at,left_at,playback_mode from live_viewer_sessions where live_session_id=(select id from live_sessions where public_id=$1) order by id desc limit 5', [sessionId])
    const vc = await api('GET', `/live/sessions/${encodeURIComponent(sessionId)}/viewers/count`)
    log('viewer_count_endpoint', { status: vc.status, count: vc.json?.data?.count })
    evidence.viewer.countEndpoint = { status: vc.status, count: vc.json?.data?.count }

    // Leave viewer + presence/DB/reader cleanup
    const leave = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/leave`, { viewerSessionId }, viewerToken)
    log('viewer_leave', { status: leave.status, viewerCount: leave.json?.data?.viewerCount })
    evidence.viewer.leave = { status: leave.status, viewerCount: leave.json?.data?.viewerCount }
    try { if (viewerProc && !viewerProc.killed) viewerProc.kill() } catch {}
    await sleep(2000)
    evidence.redis.afterLeave = await redisKeysAndTtl(sessionId)
    evidence.db.viewersAfterLeave = await dbQuery('select public_id,user_id,state,last_seen_at,left_at from live_viewer_sessions where live_session_id=(select id from live_sessions where public_id=$1) order by id desc limit 5', [sessionId])
    log('post_leave_state', { redis: evidence.redis.afterLeave, viewerStates: (evidence.db.viewersAfterLeave || []).map(v => v.state) })

    const pathAfterLeave = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathNoReader = null; try { pathNoReader = JSON.parse((pathAfterLeave.out || '').trim()) } catch { pathNoReader = { raw: (pathAfterLeave.out || '').trim() } }
    log('mediamtx_path_after_viewer_leave', { ready: pathNoReader?.ready, readers: pathNoReader?.readers })
    evidence.mediamtx.pathAfterViewerLeave = pathNoReader

    // End broadcast (authorized creator) + cleanup
    const end = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'stage2.2 controlled verification' }, creatorToken)
    log('session_end', { status: end.status, sessionStatus: end.json?.data?.status, endedAt: end.json?.data?.endedAt, cleanupWarning: end.json?.data?.cleanupWarning || null })
    evidence.publisher.end = { status: end.status, sessionStatus: end.json?.data?.status, endedAt: end.json?.data?.endedAt, cleanupWarning: end.json?.data?.cleanupWarning || null }
    try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
    await sleep(3000)

    const pathAfterEndRes = await runDocker(['exec', 'tiknp-mediamtx', 'wget', '-qO-', '--timeout=5', `http://127.0.0.1:9997/v3/paths/get/${encPath}`])
    let pathAfterEnd = null; try { pathAfterEnd = JSON.parse((pathAfterEndRes.out || '').trim()) } catch { pathAfterEnd = { raw: (pathAfterEndRes.out || pathAfterEndRes.err || '').trim(), code: pathAfterEndRes.code } }
    evidence.mediamtx.pathAfterEnd = pathAfterEnd
    evidence.db.afterEnd = await dbQuery('select id,public_id,status,ended_at,publish_token_revoked_at,failure_reason,peak_viewers,updated_at from live_sessions where public_id=$1', [sessionId])
    evidence.redis.afterEnd = await redisKeysAndTtl(sessionId)
    log('after_end_state', { db: evidence.db.afterEnd?.[0], redis: evidence.redis.afterEnd, mediamtx: pathAfterEnd })

    const endRepeat = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/end`, { reason: 'repeat' }, creatorToken)
    log('session_end_repeat_idempotent', { status: endRepeat.status, sessionStatus: endRepeat.json?.data?.status })
    evidence.publisher.endRepeat = { status: endRepeat.status, sessionStatus: endRepeat.json?.data?.status }

    // Negative: verify after end / no active publisher
    const verifyAfterEnd = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/publisher/verify`, {}, creatorToken)
    log('negative_verify_after_end', { status: verifyAfterEnd.status, verified: verifyAfterEnd.json?.data?.verified, sessionStatus: verifyAfterEnd.json?.data?.session?.status })
    evidence.publisher.verifyAfterEnd = { status: verifyAfterEnd.status, verified: verifyAfterEnd.json?.data?.verified }

    evidence.sanitized.publisherEvents = harness.results.filter(x => x.role === 'publisher').map(sanitizeEvent)
    evidence.sanitized.viewerEvents = harness.results.filter(x => x.role === 'viewer').map(sanitizeEvent)

    const outPath = path.join(EVIDENCE_DIR, `stage2-2-evidence-${TS}.json`)
    fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8')
    log('evidence_written', { outPath })

    const ended = String(evidence.db.afterEnd?.[0]?.status || '').toUpperCase() === 'ENDED'
    const wasLive = String(evidence.db.afterLive?.[0]?.status || '').toUpperCase() === 'LIVE'
    const pubSeen = !!evidence.mediamtx.activePath?.ready || (Array.isArray(evidence.mediamtx.pathsListAfterPublish?.items) && evidence.mediamtx.pathsListAfterPublish.items.some(i => i.name === streamPath))
    const fatalErrors = evidence.errors.filter(e => e.type !== 'note')
    const ok = ended && wasLive && pubSeen && fatalErrors.length === 0
    log('RESULT', { status: ok ? 'PASS' : 'PARTIAL', ended, wasLive, pubSeen, fatalErrors: fatalErrors.length, sessionId })
    process.exitCode = ok ? 0 : 2
  } catch (e) {
    evidence.errors.push({ type: 'fatal', message: String(e?.message || e), stack: String(e?.stack || '').split('\n').slice(0, 8) })
    try { if (harness) { evidence.sanitized.publisherEvents = harness.results.filter(x => x.role === 'publisher').map(sanitizeEvent); evidence.sanitized.viewerEvents = harness.results.filter(x => x.role === 'viewer').map(sanitizeEvent) } } catch {}
    const outPath = path.join(EVIDENCE_DIR, `stage2-2-evidence-${TS}-failed.json`)
    try { fs.writeFileSync(outPath, JSON.stringify(evidence, null, 2), 'utf8') } catch {}
    console.error('[harness] FATAL', e)
    process.exitCode = 1
  } finally {
    try { if (publisherProc && !publisherProc.killed) publisherProc.kill() } catch {}
    try { if (viewerProc && !viewerProc.killed) viewerProc.kill() } catch {}
    try { if (harness) await harness.close() } catch {}
  }
}

main()