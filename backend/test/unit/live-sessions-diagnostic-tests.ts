// Diagnostic wrapper for live-sessions-tests.ts with unhandled rejection tracking
import assert from 'assert/strict'
import { createHash, randomBytes } from 'crypto'
import { LiveSessionsService } from '../../src/live/services/live-sessions.service'
import { LiveSessionStatus, LiveViewerState } from '../../src/live/enums/live.enums'

function makeRepo(initial: any[] = []) {
  const rows = initial.map(r => ({ ...r }))
  const repo: any = {
    rows,
    async findOne(opts: any) {
      const w = opts?.where || {}
      const order = opts?.order || {}
      let found = rows.filter(r => matchesWhere(r, w))
      const orderKeys = Object.keys(order)
      if (orderKeys.length) {
        const k = orderKeys[0]
        const dir = String(order[k]).toUpperCase() === 'ASC' ? 1 : -1
        found = found.sort((a, b) => (new Date(a[k] || 0).getTime() - new Date(b[k] || 0).getTime()) * dir)
      }
      return found[0] || null
    },
    async find(opts: any = {}) {
      const w = opts?.where || {}
      let found = rows.filter(r => matchesWhere(r, w))
      if (opts?.take) found = found.slice(0, opts.take)
      return found.map(r => ({ ...r }))
    },
    create(obj: any) { return { ...obj } },
    async save(obj: any) {
      if (Array.isArray(obj)) return obj
      const idx = rows.findIndex(r => ((r.id && obj.id && String(r.id) === String(obj.id)) || (r.public_id && obj.public_id && String(r.public_id) === String(obj.public_id))))
      if (idx >= 0) { rows[idx] = { ...rows[idx], ...obj }; return rows[idx] }
      if (!obj.id) obj.id = String(rows.length + 1)
      rows.push(obj); return rows[obj.length ? obj.length - 1 : rows.length - 1]
    },
    async update(where: any, patch: any) {
      let n = 0
      for (const r of rows) { if (matchesWhere(r, where || {})) { Object.assign(r, patch); n++ } }
      return { affected: n }
    },
    async count(opts: any = {}) {
      const w = opts?.where || {}
      return rows.filter(r => matchesWhere(r, w)).length
    },
    createQueryBuilder() {
      const state: any = { mode: null, patch: null, conds: [] as any[] }
      const self: any = {
        update() { state.mode = 'update'; return self },
        set(p: any) { state.patch = p; return self },
        where(sql: string, p: any) { state.conds.push({ sql, p }); return self },
        andWhere(sql: string, p: any) { state.conds.push({ sql, p }); return self },
        async execute() {
          let n = 0
          for (const r of rows) {
            if (qbMatches(r, state.conds)) { Object.assign(r, state.patch || {}); n++ }
          }
          return { affected: n }
        },
      }
      return self
    },
  }
  return repo as any
}

function matchesWhere(row: any, where: any): boolean {
  if (Array.isArray(where)) return where.some(w => matchesWhere(row, w))
  return Object.entries(where || {}).every(([k, v]: any) => {
    if (v && typeof v === 'object' && (v.constructor?.name === 'FindOperator' || v._type)) return true
    return String(row[k]) === String(v)
  })
}

function qbMatches(row: any, conds: any[]): boolean {
  return conds.every(c => {
    const sql = c.sql || ''
    const p = c.p || {}
    if (sql.includes('live_session_id =')) if (String(row.live_session_id) !== String(p.sessionId)) return false
    if (sql.includes('state =')) if (String(row.state) !== String(p.state)) return false
    if (sql.includes('last_seen_at IS NOT NULL AND last_seen_at <')) if (!row.last_seen_at || new Date(row.last_seen_at).getTime() >= new Date(p.staleBefore).getTime()) return false
    if (sql.includes('last_seen_at <')) if (row.last_seen_at && new Date(row.last_seen_at).getTime() >= new Date(p.staleBefore).getTime()) return false
    return true
  })
}

const media = {
  getEndpointConfiguration: () => ({ publicWebrtcBaseUrl: 'http://wrtc', publicHlsBaseUrl: 'http://hls', publicPlaybackBaseUrl: '', publishBaseUrl: 'http://wrtc', metricsConfigured: false, externalAuthEnabled: false, internalApiUrl: null }),
  getIceServers: () => [],
  isPathPublishing: async () => ({ known: true, publishing: true }),
  getWebRTCSessions: async () => [],
} as any

const assignment = {
  assignIngestNode: async () => ({ node: null, assignment: null }),
  releaseSessionAssignments: async () => {},
} as any

const participants = {} as any

const config = {
  get(key: string) {
    if (key === 'auth.jwtAccessSecret') return randomBytes(32).toString('hex')
    if (key === 'auth.jwtRefreshSecret') return randomBytes(32).toString('hex')
    if (key === 'mediamtx.readTokenTtlSeconds') return 120
    return undefined
  },
} as any
const jwt = { sign: () => 'signed-read-token' } as any

function makeRedis() {
  const store = new Map<string, string>()
  const sets = new Map<string, Set<string>>()
  return {
    store, sets,
    async set(k: string, v: string) { store.set(k, v); return 'OK' },
    async get(k: string) { return store.has(k) ? store.get(k)! : null },
    async del(k: string) { store.delete(k); sets.delete(k); return 1 },
    async incr(k: string) { const n = (parseInt(store.get(k) || '0', 10) || 0) + 1; store.set(k, String(n)); return n },
    async decr(k: string) { const n = (parseInt(store.get(k) || '0', 10) || 0) - 1; store.set(k, String(n)); return n },
    async expire() { return 1 },
    async exists(k: string) { return store.has(k) ? 1 : 0 },
    async sadd(k: string, v: string) { if (!sets.has(k)) sets.set(k, new Set()); sets.get(k)!.add(v); return 1 },
    async srem(k: string, v: string) { sets.get(k)?.delete(v); return 1 },
    async smembers(k: string) { return Array.from(sets.get(k) || []) },
    multi() {
      const ops: any[] = []
      const api: any = {
        set: (...a: any[]) => { ops.push(['set', ...a]); return api },
        del: (...a: any[]) => { ops.push(['del', ...a]); return api },
        incr: (...a: any[]) => { ops.push(['incr', ...a]); return api },
        decr: (...a: any[]) => { ops.push(['decr', ...a]); return api },
        expire: (...a: any[]) => { ops.push(['expire', ...a]); return api },
        sadd: (...a: any[]) => { ops.push(['sadd', ...a]); return api },
        srem: (...a: any[]) => { ops.push(['srem', ...a]); return api },
        exec: async () => { for (const [op, ...a] of ops) await (this as any)[op](...a); return [] },
      }
      return api
    },
  } as any
}

const redis = makeRedis()
const dataSource = {
  getRepository: () => makeRepo(),
} as any

function baseSession(overrides: any = {}) {
  return {
    id: '1', public_id: 'sess-1', creator_id: '42', title: 't', description: null,
    status: LiveSessionStatus.PREPARING, visibility: 'public', stream_path: 'live/sess-1',
    publish_token_hash: createHash('sha256').update('good-token').digest('hex'),
    publish_token_created_at: new Date(), publish_token_expires_at: new Date(Date.now() + 3600000),
    publish_token_revoked_at: null, peak_viewers: 0, total_comments: 0, total_gifts: 0,
    failure_reason: null, started_at: null, ended_at: null, last_activity_at: null, stream_key: null,
    created_at: new Date(), updated_at: new Date(), creator: { id: '42', public_id: 'u42', username: 'creator', full_name: 'Creator' },
    ...overrides,
  }
}

function svcWith(sessionOverrides: any = {}, opts: any = {}) {
  const sessionRepo = makeRepo([baseSession(sessionOverrides)])
  const endpointRepo = makeRepo(opts.endpoints || [])
  const viewerRepo = makeRepo(opts.viewers || [])
  const chatRepo = makeRepo(opts.chat || [])
  const userRepo = makeRepo(opts.users || [{ id: 42, account_status: 'active' }, { id: 77, account_status: 'active' }, { id: 88, account_status: 'active' }, { id: 99, account_status: 'active' }])
  const followRepo = makeRepo(opts.follows || [])
  const blockRepo = makeRepo(opts.blocks || [])
  const m = { ...media, ...(opts.media || {}) }
  return { svc: new LiveSessionsService(sessionRepo, endpointRepo, viewerRepo, chatRepo, userRepo, followRepo, blockRepo, m, assignment, participants, dataSource, redis, config, jwt), sessionRepo, viewerRepo }
}

async function expectReject(p: Promise<any>, msgPart?: string) {
  let err: any
  try { await p } catch (e) { err = e }
  assert.ok(err, 'expected rejection')
  if (msgPart) assert.ok(String(err.message || err).toLowerCase().includes(msgPart.toLowerCase()), `expected "${msgPart}" in "${err.message}"`)
  return err
}

// Unhandled rejection tracking
const unhandledRejections: Array<{ reason: any; promise: Promise<any> }> = []
const originalHandler = process.listeners('unhandledRejection')
process.removeAllListeners('unhandledRejection')
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  unhandledRejections.push({ reason, promise })
  console.error(`[UNHANDLED REJECTION] reason: ${reason?.message ?? reason}`, new Error().stack?.split('\n').slice(0, 5).join('\n'))
})

async function main() {
  // publish/read authorization
  let { svc } = svcWith()
  assert.equal((await svc.authorizePublish('live/sess-1', 'good-token')).allowed, true)
  assert.equal((await svc.authorizePublish('live/sess-1', 'bad-token')).allowed, false)
  assert.equal((await svc.authorizeRead('live/sess-1')).allowed, false, 'preparing session should not authorize public read until live')

  ;({ svc } = svcWith({ status: LiveSessionStatus.ENDED }))
  assert.equal((await svc.authorizeRead('live/sess-1')).allowed, false)

  ;({ svc } = svcWith({ publish_token_expires_at: new Date(Date.now() - 1000) }))
  assert.equal((await svc.authorizePublish('live/sess-1', 'good-token')).allowed, false)

  // start cannot mint and discard a publish credential
  {
    const { svc: svc2, sessionRepo } = svcWith({ status: LiveSessionStatus.CREATED, publish_token_hash: null, publish_token_expires_at: null, stream_path: null })
    await expectReject(svc2.startSession('sess-1', '42', {} as any), 'prepare')
    assert.equal(sessionRepo.rows[0].publish_token_hash, null)
    assert.equal(sessionRepo.rows[0].status, LiveSessionStatus.CREATED)
  }

  // prepare idempotency retries do not rotate the only copy of a raw token
  {
    const { svc: svc2, sessionRepo } = svcWith({ status: LiveSessionStatus.CREATED, publish_token_hash: null, publish_token_expires_at: null, stream_path: null })
    const first = await svc2.prepareSession('sess-1', '42', { idempotencyKey: 'prepare-1' } as any)
    const firstHash = sessionRepo.rows[0].publish_token_hash
    assert.ok(first.publish.token)
    const retry = await svc2.prepareSession('sess-1', '42', { idempotencyKey: 'prepare-1' } as any)
    assert.equal(retry.publish.reused, true)
    assert.equal(retry.publish.token, null)
    assert.equal(sessionRepo.rows[0].publish_token_hash, firstHash)

    const rotated = await svc2.prepareSession('sess-1', '42', { idempotencyKey: 'prepare-2' } as any)
    assert.equal(rotated.publish.reused, false)
    assert.notEqual(sessionRepo.rows[0].publish_token_hash, firstHash)
    await expectReject(svc2.prepareSession('sess-1', '42', { idempotencyKey: 'prepare-1' } as any), 'superseded')

    const beforeUnkeyed = sessionRepo.rows[0].publish_token_hash
    const unkeyed = await svc2.prepareSession('sess-1', '42', {} as any)
    assert.equal(unkeyed.publish.reused, false)
    assert.notEqual(sessionRepo.rows[0].publish_token_hash, beforeUnkeyed)
  }

  // prepare/start/end lifecycle (verified publisher required)
  {
    const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.CREATED, publish_token_hash: null, publish_token_expires_at: null, stream_path: null })])
    const svc2 = new LiveSessionsService(sessionRepo, makeRepo(), makeRepo(), makeRepo(), makeRepo([{ id: 42, account_status: 'active' }]), makeRepo(), makeRepo(), { ...media, isPathPublishing: async () => ({ known: true, publishing: true }) }, assignment, participants, dataSource, redis, config, jwt)
    const prep = await svc2.prepareSession('sess-1', '42', {} as any)
    assert.equal(prep.session.status, LiveSessionStatus.PREPARING)
    assert.equal(prep.publish.verifiedIngestRequired, true)
    assert.ok(prep.publish.token || prep.publish.tokenReturned || prep.publish.reused === false)

    const started = await svc2.startSession('sess-1', '42', {} as any)
    assert.equal(started.session.status, LiveSessionStatus.LIVE)
    assert.equal(started.verified, true)

    // idempotent end
    const ended = await svc2.endSession('sess-1', '42', { reason: 'done' } as any)
    assert.equal(ended.status, LiveSessionStatus.ENDED)
    const ended2 = await svc2.endSession('sess-1', '42', { reason: 'done again' } as any)
    assert.equal(ended2.status, LiveSessionStatus.ENDED)
  }

  // start must not mark LIVE without verified publisher
  {
    const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.PREPARING })])
    const svc2 = new LiveSessionsService(sessionRepo, makeRepo(), makeRepo(), makeRepo(), makeRepo([{ id: 42, account_status: 'active' }]), makeRepo(), makeRepo(), { ...media, isPathPublishing: async () => ({ known: true, publishing: false }) }, assignment, participants, dataSource, redis, config, jwt)
    await expectReject(svc2.startSession('sess-1', '42', {} as any), 'publisher')
    const s = sessionRepo.rows[0]
    assert.notEqual(s.status, LiveSessionStatus.LIVE)
  }

  // invalid transition: ended cannot go live/start
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.ENDED })
    await expectReject(svc2.startSession('sess-1', '42', {} as any))
  }

  // ownership
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.PREPARING })
    await expectReject(svc2.endSession('sess-1', '99', {} as any), 'owner')
  }

  // viewer join only when LIVE, heartbeat/leave ownership
  {
    const viewers = makeRepo([])
    const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.LIVE, visibility: 'public' })])
    const r = makeRedis()
    const svc2 = new LiveSessionsService(sessionRepo, makeRepo(), viewers, makeRepo(), makeRepo([{ id: 42, account_status: 'active' }, { id: 77, account_status: 'active' }, { id: 88, account_status: 'active' }]), makeRepo(), makeRepo(), media, assignment, participants, dataSource, r, config, jwt)
    const joined = await svc2.join('sess-1', '77', { mode: 'webrtc' } as any)
    assert.ok(joined.viewerSessionId)
    assert.equal(joined.viewerCount >= 1, true)

    const hb = await svc2.heartbeat('sess-1', '77', joined.viewerSessionId!)
    assert.equal(hb.ok, true)
    await expectReject(svc2.heartbeat('sess-1', '88', joined.viewerSessionId!), 'owned')

    const left = await svc2.leave('sess-1', '77', joined.viewerSessionId!)
    assert.equal(left.ok, true)
  }

  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.PREPARING })
    await expectReject(svc2.join('sess-1', '77', { mode: 'webrtc' } as any), 'not currently available')
  }

  // session detail/read regressions (TypeORM v1 relation syntax + serialization)
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.PREPARING, creator_id: '42' }, { viewers: [] })
    const detail = await svc2.getSession('sess-1', '42')
    assert.equal(detail.id, 'sess-1')
    assert.equal(detail.status, LiveSessionStatus.PREPARING)
    assert.equal(detail.viewerCount, 0)
    assert.equal(detail.creator.id, 'u42')
  }
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.PREPARING })
    await expectReject(svc2.getSession('missing', '42'), 'not found')
  }

  // visibility/access control
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.LIVE, visibility: 'private', creator_id: '42' })
    await expectReject(svc2.getSession('sess-1', '77'), 'accessible')
  }
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.LIVE, visibility: 'followers_only', creator_id: '42' }, { follows: [{ follower_id: 77, following_id: 42, status: 'accepted' }] })
    const detail = await svc2.getSession('sess-1', '77')
    assert.equal(detail.id, 'sess-1')
  }
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.LIVE, visibility: 'followers_only', creator_id: '42' }, { follows: [] })
    await expectReject(svc2.join('sess-1', '77', { mode: 'webrtc' } as any), 'followers')
  }
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.LIVE, visibility: 'public', creator_id: '42' }, { blocks: [{ blocker_id: 42, blocked_id: 77 }] })
    await expectReject(svc2.join('sess-1', '77', { mode: 'webrtc' } as any), 'accessible')
  }
  {
    const { svc: svc2 } = svcWith({ status: LiveSessionStatus.LIVE, visibility: 'public', creator_id: '42' }, { users: [{ id: 42, account_status: 'active' }, { id: 77, account_status: 'suspended' }] })
    await expectReject(svc2.sendChat('sess-1', '77', 'hello'), 'permitted')
  }

  // Wait briefly to catch any delayed unhandled rejections
  await new Promise(resolve => setTimeout(resolve, 500))

  if (unhandledRejections.length > 0) {
    console.error(`\n${unhandledRejections.length} UNHANDLED REJECTION(S) DETECTED:`)
    for (const rej of unhandledRejections) {
      console.error(`  Reason: ${rej.reason?.message ?? rej.reason}`)
      console.error(`  Stack: ${rej.reason?.stack?.split('\n').slice(0, 3).join('\n') ?? ''}`)
    }
    process.exit(1)
  }

  console.log('live-sessions-tests: PASS')
}

main().catch(e => { console.error(e); process.exit(1) })
