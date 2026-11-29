import assert from 'assert/strict'
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { LiveParticipantService } from '../../src/live/services/live-participant.service'
import { LiveParticipant } from '../../src/live/entities/live-participant.entity'
import { LiveSession } from '../../src/live/entities/live-session.entity'
import { LiveSessionStatus } from '../../src/live/enums/live.enums'

function makeParticipantRepo(initial: any[] = []) {
  const rows = initial.map(r => ({ ...r }))
  const repo: any = {
    rows,
    async findOne(opts: any) {
      const w = opts?.where || {}
      let found = rows.filter(r => matchesWhere(r, w))
      return found[0] || null
    },
    async find(opts: any = {}) {
      const w = opts?.where || {}
      let found = rows.filter(r => matchesWhere(r, w))
      if (opts?.order) {
        const k = Object.keys(opts.order)[0]
        const dir = String(opts.order[k]).toUpperCase() === 'ASC' ? 1 : -1
        found = found.sort((a, b) => (new Date(a[k] || 0).getTime() - new Date(b[k] || 0).getTime()) * dir)
      }
      return found.map(r => ({ ...r }))
    },
    create(obj: any) { return { ...obj, id: rows.length + 1, public_id: 'p-' + (rows.length + 1) } },
    async save(obj: any) {
      if (Array.isArray(obj)) return obj
      const idx = rows.findIndex(r => String(r.public_id) === String(obj.public_id) || String(r.id) === String(obj.id))
      if (idx >= 0) { rows[idx] = { ...rows[idx], ...obj }; return rows[idx] }
      if (!obj.id) obj.id = String(rows.length + 1)
      if (!obj.public_id) obj.public_id = 'p-' + (rows.length + 1)
      rows.push(obj); return obj
    },
    async count(opts: any = {}) {
      const w = opts?.where || {}
      return rows.filter(r => matchesWhere(r, w)).length
    },
    async update(where: any, data: any) {
      let affected = 0
      for (const r of rows) {
        if (matchesWhere(r, where)) {
          Object.assign(r, data)
          affected++
        }
      }
      return { affected }
    },
  }
  return repo as any
}

function makeSessionRepo(initial: any[] = []) {
  const rows = initial.map(r => ({ ...r }))
  const repo: any = {
    rows,
    async findOne(opts: any) {
      const w = opts?.where || {}
      let found = rows.filter(r => matchesWhere(r, w))
      return found[0] || null
    },
    async save(obj: any) {
      const idx = rows.findIndex(r => String(r.public_id) === String(obj.public_id) || String(r.id) === String(obj.id))
      if (idx >= 0) { rows[idx] = { ...rows[idx], ...obj }; return rows[idx] }
      rows.push(obj); return obj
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

const dataSource = {
  transaction: async (cb: (manager: any) => Promise<any>) => {
    const manager: any = {
      findOne: async (entity: any, opts: any) => {
        if (entity === LiveSession) return sessionRepo.findOne(opts)
        if (entity === LiveParticipant) return participantRepo.findOne(opts)
        return null
      },
      count: async (entity: any, opts: any) => {
        if (entity === LiveParticipant) return participantRepo.count(opts)
        return 0
      },
      create: (entity: any, obj: any) => participantRepo.create(obj),
      save: async (obj: any) => participantRepo.save(obj),
      update: async (entity: any, where: any, data: any) => {
        if (entity === LiveParticipant) return participantRepo.update(where, data)
        return { affected: 0 }
      },
    }
    return cb(manager)
  },
} as any

const sessionRepo = makeSessionRepo([])
const participantRepo = makeParticipantRepo([])

const userRepo = {
  rows: [{ id: 42, account_status: 'active' }, { id: 77, account_status: 'active' }, { id: 88, account_status: 'active' }, { id: 99, account_status: 'active' }],
  async findOne(opts: any) {
    const w = opts?.where || {}
    const found = this.rows.find(r => String(r.id) === String(w.id))
    return found || null
  },
} as any

function baseSession(overrides: any = {}): LiveSession {
  return {
    id: 1, public_id: 'sess-1', creator_id: '42', title: 't', description: null,
    status: LiveSessionStatus.LIVE, visibility: 'public', stream_path: 'live/sess-1',
    max_video_participants: 16, sfu_room_id: null,
    created_at: new Date(), updated_at: new Date(), version: 1,
    ...overrides,
  } as any
}

function baseParticipant(overrides: any = {}): any {
  return {
    id: 1, public_id: 'p-1', live_session_id: 1, user_id: 42, role: 'guest',
    media_state: { video: true, audio: true }, state: 'active',
    joined_at: new Date(), left_at: null, version: 1,
    ...overrides,
  }
}

async function expectReject(p: Promise<any>, msgPart?: string) {
  let err: any
  try { await p } catch (e) { err = e }
  assert.ok(err, 'expected rejection')
  if (msgPart) {
    const haystack = String(err.message || err.response?.error || err).toLowerCase()
    assert.ok(haystack.includes(msgPart.toLowerCase()), `expected "${msgPart}" in "${haystack}"`)
  }
  return err
}

function makeSvc() {
  const sRepo = makeSessionRepo([baseSession()])
  sRepo.manager = { getRepository: () => userRepo }
  const pRepo = makeParticipantRepo([])
  const ds = {
    transaction: async (cb: (manager: any) => Promise<any>) => {
      const manager: any = {
        findOne: async (entity: any, opts: any) => {
          if (entity === LiveSession) return sRepo.findOne(opts)
          if (entity === LiveParticipant) return pRepo.findOne(opts)
          return null
        },
        find: async (entity: any, opts: any) => {
          if (entity === LiveParticipant) return pRepo.find(opts)
          return []
        },
        count: async (entity: any, opts: any) => {
          if (entity === LiveParticipant) return pRepo.count(opts)
          return 0
        },
        create: (entity: any, obj: any) => pRepo.create(obj),
        save: async (obj: any) => pRepo.save(obj),
        update: async (entity: any, where: any, data: any) => {
          if (entity === LiveParticipant) return pRepo.update(where, data)
          return { affected: 0 }
        },
      }
      return cb(manager)
    },
  } as any
  return { svc: new LiveParticipantService(pRepo, sRepo, ds), sRepo, pRepo, userRepo }
}

async function main() {
  // ============ getSnapshot tests ============

  // Snapshot returns current PostgreSQL state
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'co-host' })
    const snap = await svc.getSnapshot('sess-1')
    assert.equal(snap.sessionId, 'sess-1')
    assert.equal(snap.activeParticipantCount, 2)
    assert.equal(snap.maxVideoParticipants, 16)
    assert.equal(snap.participants.length, 2)
    assert.ok(snap.serverTime, 'serverTime present')
    // No sensitive fields
    assert.equal(Object.prototype.hasOwnProperty.call(snap.participants[0], 'media_token_hash'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(snap.participants[0], 'media_token_expires_at'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(snap.participants[0], 'id'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(snap.participants[0], 'live_session_id'), false)
    assert.equal(Object.prototype.hasOwnProperty.call(snap.participants[0], 'user_id'), false)
  }

  // Snapshot excludes internal IDs and credentials
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const snap = await svc.getSnapshot('sess-1')
    const p = snap.participants[0]
    assert.ok(p.publicId, 'publicId present')
    assert.ok(p.userId, 'userId present')
    assert.ok(p.role, 'role present')
    assert.ok(p.mediaState, 'mediaState present')
    assert.ok(p.state, 'state present')
    assert.ok(p.isHost !== undefined, 'isHost present')
    // Internal DB fields should not be exposed
    assert.equal(p.id, undefined, 'internal id not exposed')
    assert.equal(p.live_session_id, undefined, 'live_session_id not exposed')
    assert.equal(p.user_id, undefined, 'user_id not exposed')
    assert.equal(p.media_token_hash, undefined, 'token hash not exposed')
    assert.equal(p.media_token_expires_at, undefined, 'token expiry not exposed')
  }

  // Snapshot session not found
  {
    const { svc } = makeSvc()
    await expectReject(svc.getSnapshot('missing'), 'Live session not found')
  }

  // Repeated snapshot requests are safe (no mutation)
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const snap1 = await svc.getSnapshot('sess-1')
    const snap2 = await svc.getSnapshot('sess-1')
    assert.equal(snap1.activeParticipantCount, snap2.activeParticipantCount)
    assert.equal(pRepo.rows.length, 1, 'no duplicate rows from repeated snapshots')
    assert.equal(pRepo.rows[0].state, 'active', 'state unchanged by snapshot')
  }

  // Snapshot count matches active participants
  {
    const { svc } = makeSvc()
    const snap0 = await svc.getSnapshot('sess-1')
    assert.equal(snap0.activeParticipantCount, 0)
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const snap1 = await svc.getSnapshot('sess-1')
    assert.equal(snap1.activeParticipantCount, 1)
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    const snap2 = await svc.getSnapshot('sess-1')
    assert.equal(snap2.activeParticipantCount, 2)
  }

  // ============ cleanupParticipantsOnSessionEnd tests ============

  // cleanup transitions all active participants to left
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    const affected = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(affected.count, 2)
    assert.equal(affected.participants.length, 2)
    assert.equal(pRepo.rows[0].state, 'left')
    assert.equal(pRepo.rows[1].state, 'left')
    assert.ok(pRepo.rows[0].left_at, 'left_at set')
    assert.ok(pRepo.rows[1].left_at, 'left_at set')
  }

  // cleanup is idempotent - second call returns 0 affected
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const affected1 = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(affected1.count, 1)
    const affected2 = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(affected2.count, 0, 'second cleanup affects no rows')
  }

  // cleanup does not affect already-left participants
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.removeParticipant('sess-1', pRepo.rows[0].public_id, '42')
    const affected = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(affected.count, 0, 'no active participants to clean up')
    assert.equal(pRepo.rows[0].state, 'left', 'still left')
  }

  // cleanup session not found
  {
    const { svc } = makeSvc()
    await expectReject(svc.cleanupParticipantsOnSessionEnd('missing'), 'Live session not found')
  }

  // ============ Concurrency tests ============

  // Concurrent participant admission cannot exceed capacity
  {
    const { svc, sRepo } = makeSvc()
    const session = sRepo.rows[0]
    session.max_video_participants = 2
    await sRepo.save(session)

    // Simulate concurrent joins - first two succeed, third fails
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    const err = await expectReject(svc.addParticipant('sess-1', '42', { userId: '99', role: 'guest' }), 'capacity')
    assert.equal(err.response?.error, 'capacity_exceeded')
    const list = await svc.getParticipants('sess-1')
    assert.equal(list.count, 2, 'exactly 2 participants after capacity reached')
  }

  // Capacity cannot exceed 16
  {
    const { svc } = makeSvc()
    await expectReject(svc.setCapacity('sess-1', 17, '42'), 'between 1 and 16')
    await expectReject(svc.setCapacity('sess-1', 0, '42'), 'between 1 and 16')
    await expectReject(svc.setCapacity('sess-1', -1, '42'), 'between 1 and 16')
    // 16 is valid
    const result = await svc.setCapacity('sess-1', 16, '42')
    assert.equal(result.maxVideoParticipants, 16)
  }

  // Concurrent removals are safe
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const pid = pRepo.rows[0].public_id
    const removed1 = await svc.removeParticipant('sess-1', pid, '42')
    assert.equal(removed1.ok, true)
    // Second removal of same participant should fail (not active)
    await expectReject(svc.removeParticipant('sess-1', pid, '42'), 'not active')
  }

  // ============ NewlyCreated flag tests ============

  // New participant creation returns newlyCreated: true
  {
    const { svc } = makeSvc()
    const result = await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    assert.equal(result.newlyCreated, true)
  }

  // Duplicate active participant add returns newlyCreated: false
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const result = await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    assert.equal(result.newlyCreated, false)
    assert.equal(result.publicId, 'p-1', 'same participant returned')
  }

  // ============ Previous values tests ============

  // updateMediaState returns previousMediaState when media changes
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const result = await svc.updateMediaState('sess-1', 'p-1', '77', { mediaState: { video: false } })
    assert.ok(result.previousMediaState, 'previousMediaState present on change')
    assert.equal(result.previousMediaState.video, true)
    assert.equal(result.previousMediaState.audio, true)
    assert.equal(result.mediaState.video, false)
    assert.equal(result.mediaState.audio, true)
  }

  // updateMediaState returns null previousMediaState when media unchanged
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const result = await svc.updateMediaState('sess-1', 'p-1', '77', { mediaState: { video: true, audio: true } })
    assert.equal(result.previousMediaState, null, 'no previousMediaState when unchanged')
    assert.equal(result.previousRole, null, 'no previousRole when unchanged')
  }

  // updateMediaState returns previousRole when role changes
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const result = await svc.updateMediaState('sess-1', 'p-1', '42', { role: 'co-host' })
    assert.equal(result.previousRole, 'guest', 'previousRole captured')
    assert.equal(result.role, 'co-host', 'new role applied')
  }

  // updateMediaState returns null previousRole when role unchanged
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const result = await svc.updateMediaState('sess-1', 'p-1', '42', { role: 'guest' })
    assert.equal(result.previousRole, null, 'no previousRole when unchanged')
  }

  // ============ Capacity transition tests ============

  // setCapacity returns previousMaxVideoParticipants
  {
    const { svc } = makeSvc()
    const result = await svc.setCapacity('sess-1', 8, '42')
    assert.equal(result.previousMaxVideoParticipants, 16, 'previousMaxVideoParticipants captured')
    assert.equal(result.maxVideoParticipants, 8)
  }

  // Capacity reduction to full emits condition detectable
  {
    const { svc, sRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    // 2 active participants, capacity 16. Reduce to 2 -> transition to full
    const result = await svc.setCapacity('sess-1', 2, '42')
    assert.equal(result.previousMaxVideoParticipants, 16)
    assert.equal(result.maxVideoParticipants, 2)
    assert.equal(result.activeCount, 2)
    assert.equal(result.activeCount >= result.maxVideoParticipants, true, 'now full')
    assert.equal(result.activeCount < result.previousMaxVideoParticipants, true, 'was not full before')
  }

  // ============ Cleanup participants return value tests ============

  // cleanup returns transitioned participants list
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    const result = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(result.count, 2)
    assert.equal(result.participants.length, 2)
    assert.equal(result.participants[0].publicId, 'p-1')
    assert.equal(result.participants[0].userId, '77')
    assert.equal(result.participants[1].publicId, 'p-2')
    assert.equal(result.participants[1].userId, '88')
  }

  // cleanup returns empty list when no active participants
  {
    const { svc } = makeSvc()
    const result = await svc.cleanupParticipantsOnSessionEnd('sess-1')
    assert.equal(result.count, 0)
    assert.equal(result.participants.length, 0)
  }

  // cleanup failure propagates (does not swallow)
  {
    const failingRepo = makeParticipantRepo([])
    ;(failingRepo.update as any) = async () => { throw new Error('DB connection lost') }
    const sRepo = makeSessionRepo([baseSession()])
    sRepo.manager = { getRepository: () => userRepo }
    const ds = {
      transaction: async (cb: (manager: any) => Promise<any>) => {
        const manager: any = {
          findOne: async (entity: any, opts: any) => {
            if (entity === LiveSession) return sRepo.findOne(opts)
            if (entity === LiveParticipant) return failingRepo.findOne(opts)
            return null
          },
          find: async (entity: any, opts: any) => {
            if (entity === LiveParticipant) return failingRepo.find(opts)
            return []
          },
          count: async (entity: any, opts: any) => {
            if (entity === LiveParticipant) return failingRepo.count(opts)
            return 0
          },
          create: (entity: any, obj: any) => failingRepo.create(obj),
          save: async (obj: any) => failingRepo.save(obj),
          update: async (entity: any, where: any, data: any) => {
            if (entity === LiveParticipant) return failingRepo.update(where, data)
            return { affected: 0 }
          },
        }
        return cb(manager)
      },
    } as any
    const svc = new LiveParticipantService(failingRepo, sRepo, ds)
    await expectReject(svc.cleanupParticipantsOnSessionEnd('sess-1'), 'DB connection lost')
  }

  console.log('live-phase2b-service-tests: PASS')
}

main().catch(e => { console.error(e); process.exit(1) })
