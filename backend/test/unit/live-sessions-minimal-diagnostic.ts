// Minimal diagnostic: isolate unhandled rejection source in live-sessions-tests.ts
import assert from 'assert/strict'
import { createHash } from 'crypto'
import { LiveSessionsService } from '../../src/live/services/live-sessions.service'
import { LiveSessionStatus } from '../../src/live/enums/live.enums'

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
} as any

const assignment = {
  assignIngestNode: async () => ({ node: null, assignment: null }),
  releaseSessionAssignments: async () => {},
} as any

function makeRedis() {
  const store = new Map<string, string>()
  return {
    store,
    async set(k: string, v: string) { store.set(k, v); return 'OK' },
    async get(k: string) { return store.has(k) ? store.get(k)! : null },
    async del(k: string) { store.delete(k); return 1 },
    async incr(k: string) { const n = (parseInt(store.get(k) || '0', 10) || 0) + 1; store.set(k, String(n)); return n },
    async decr(k: string) { const n = (parseInt(store.get(k) || '0', 10) || 0) - 1; store.set(k, String(n)); return n },
    async expire() { return 1 },
    async exists(k: string) { return store.has(k) ? 1 : 0 },
    async sadd(k: string, v: string) { return 1 },
    async srem(k: string, v: string) { return 1 },
    async smembers(k: string) { return [] },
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
const dataSource = {} as any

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

const unhandledRejections: Array<{ reason: any; stack: string }> = []
process.on('unhandledRejection', (reason: any) => {
  unhandledRejections.push({ reason, stack: new Error().stack })
})

async function testEndSessionNonOwner() {
  console.log('=== Test: endSession with non-owner ===')
  const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.PREPARING })])
  const svc = new LiveSessionsService(sessionRepo, makeRepo(), makeRepo(), makeRepo(), makeRepo([{ id: 42, account_status: 'active' }]), makeRepo(), makeRepo(), media, assignment, dataSource, redis)
  
  try {
    await svc.endSession('sess-1', '99', {} as any)
    console.log('  ERROR: should have thrown')
  } catch (e: any) {
    console.log('  Caught:', e.message)
  }
  
  await new Promise(resolve => setTimeout(resolve, 100))
  
  if (unhandledRejections.length > 0) {
    console.log(`  UNHANDLED REJECTIONS: ${unhandledRejections.length}`)
    for (const rej of unhandledRejections) {
      console.log(`  Reason: ${rej.reason?.message ?? rej.reason}`)
      console.log(`  Stack: ${rej.stack.split('\n').slice(0, 5).join('\n')}`)
    }
  } else {
    console.log('  No unhandled rejections')
  }
}

async function testEndSessionOwner() {
  console.log('=== Test: endSession with owner ===')
  const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.PREPARING })])
  const svc = new LiveSessionsService(sessionRepo, makeRepo(), makeRepo(), makeRepo(), makeRepo([{ id: 42, account_status: 'active' }]), makeRepo(), makeRepo(), media, assignment, dataSource, redis)
  
  const result = await svc.endSession('sess-1', '42', { reason: 'done' } as any)
  console.log('  Result status:', result.status)
  
  await new Promise(resolve => setTimeout(resolve, 100))
  
  if (unhandledRejections.length > 0) {
    console.log(`  UNHANDLED REJECTIONS: ${unhandledRejections.length}`)
    for (const rej of unhandledRejections) {
      console.log(`  Reason: ${rej.reason?.message ?? rej.reason}`)
      console.log(`  Stack: ${rej.stack.split('\n').slice(0, 5).join('\n')}`)
    }
  } else {
    console.log('  No unhandled rejections')
  }
}

async function testEndSessionOwnerTwice() {
  console.log('=== Test: endSession with owner twice ===')
  const sessionRepo = makeRepo([baseSession({ status: LiveSessionStatus.PREPARING })])
  const svc = new LiveSessionsService(sessionRepo, makeRepo(), makeRepo(), makeRepo(), makeRepo([{ id: 42, account_status: 'active' }]), makeRepo(), makeRepo(), media, assignment, dataSource, redis)
  
  await svc.endSession('sess-1', '42', { reason: 'done' } as any)
  console.log('  First endSession OK')
  
  const result2 = await svc.endSession('sess-1', '42', { reason: 'done again' } as any)
  console.log('  Second endSession OK, status:', result2.status)
  
  await new Promise(resolve => setTimeout(resolve, 100))
  
  if (unhandledRejections.length > 0) {
    console.log(`  UNHANDLED REJECTIONS: ${unhandledRejections.length}`)
    for (const rej of unhandledRejections) {
      console.log(`  Reason: ${rej.reason?.message ?? rej.reason}`)
      console.log(`  Stack: ${rej.stack.split('\n').slice(0, 5).join('\n')}`)
    }
  } else {
    console.log('  No unhandled rejections')
  }
}

async function main() {
  await testEndSessionNonOwner()
  await testEndSessionOwner()
  await testEndSessionOwnerTwice()
  
  await new Promise(resolve => setTimeout(resolve, 500))
  
  console.log(`\nTOTAL UNHANDLED REJECTIONS: ${unhandledRejections.length}`)
  for (const rej of unhandledRejections) {
    console.log(`  Reason: ${rej.reason?.message ?? rej.reason}`)
  }
  
  if (unhandledRejections.length > 0) process.exit(1)
  else console.log('CLEAN: No unhandled rejections')
}

main().catch(e => { console.error(e); process.exit(1) })
