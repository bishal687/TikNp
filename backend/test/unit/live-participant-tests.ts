import 'reflect-metadata'
import assert from 'assert/strict'
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { UpdateCapacityDto, UpdateParticipantDto } from '../../src/live/dto/participant.dto'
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
      if (opts?.take) found = found.slice(0, opts.take)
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
    }
    return cb(manager)
  },
} as any

const sessionRepo = makeSessionRepo([])
const participantRepo = makeParticipantRepo([])

const userRepo = {
  rows: [{ id: 42, account_status: 'active' }, { id: 77, account_status: 'active' }, { id: 88, account_status: 'active' }],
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
  const userRepo = {
    rows: [{ id: 42, account_status: 'active' }, { id: 77, account_status: 'active' }, { id: 88, account_status: 'active' }, { id: 99, account_status: 'active' }],
    async findOne(opts: any) {
      const w = opts?.where || {}
      const found = this.rows.find(r => String(r.id) === String(w.id))
      return found || null
    },
  } as any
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
        count: async (entity: any, opts: any) => {
          if (entity === LiveParticipant) return pRepo.count(opts)
          return 0
        },
        create: (entity: any, obj: any) => pRepo.create(obj),
        save: async (obj: any) => pRepo.save(obj),
      }
      return cb(manager)
    },
  } as any
  const mediaMtx = { getEndpointConfiguration: () => ({ publicWebrtcBaseUrl: 'https://rtc.test' }) } as any
  return { svc: new LiveParticipantService(pRepo, sRepo, ds, mediaMtx), sRepo, pRepo, userRepo }
}

async function main() {
  // addParticipant: host can add a guest
  {
    const { svc, pRepo } = makeSvc()
    const created = await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    assert.equal(created.userId, '77')
    assert.equal(created.role, 'guest')
    assert.equal(created.state, 'active')
    assert.equal(created.mediaState.video, true)
    assert.equal(created.mediaState.audio, true)
    assert.equal(pRepo.rows.length, 1)
  }

  // addParticipant: duplicate active join is idempotent (returns existing)
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const again = await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    assert.equal(again.publicId, pRepo.rows[0].public_id)
    assert.equal(pRepo.rows.length, 1, 'no duplicate row created')
  }

  // addParticipant: guest cannot add another participant
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await expectReject(svc.addParticipant('sess-1', '77', { userId: '88', role: 'guest' }), 'Only the host')
  }

  // addParticipant: capacity enforcement (409 capacity_exceeded)
  {
    const { svc, sRepo } = makeSvc()
    const session = sRepo.rows[0]
    session.max_video_participants = 2
    await sRepo.save(session)
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    const err = await expectReject(svc.addParticipant('sess-1', '42', { userId: '99', role: 'guest' }), 'capacity')
    assert.equal(err.response?.error, 'capacity_exceeded')
    assert.equal(err.response?.capacity, 2)
  }

  // addParticipant: duplicate active join remains idempotent even when room is full
  {
    const { svc, sRepo, pRepo } = makeSvc()
    const session = sRepo.rows[0]
    session.max_video_participants = 1
    await sRepo.save(session)
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const again = await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    assert.equal(again.publicId, pRepo.rows[0].public_id)
    assert.equal(again.newlyCreated, false)
    assert.equal(pRepo.rows.length, 1)
  }

  // getParticipants: returns list + capacity
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'co-host' })
    const list = await svc.getParticipants('sess-1')
    assert.equal(list.count, 2)
    assert.equal(list.capacity, 16)
    assert.equal(list.participants.length, 2)
    assert.equal(list.participants[0].userId, '77')
    assert.equal(list.participants[1].role, 'co-host')
  }

  // removeParticipant: host can remove a guest
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const removed = await svc.removeParticipant('sess-1', pRepo.rows[0].public_id, '42')
    assert.equal(removed.ok, true)
    assert.equal(removed.userId, '77')
    assert.equal(removed.participantId, pRepo.rows[0].public_id)
    assert.equal(pRepo.rows[0].state, 'left')
  }

  // removeParticipant: guest cannot remove another
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await expectReject(svc.removeParticipant('sess-1', pRepo.rows[0].public_id, '77'), 'Only the host')
  }

  // removeParticipant: cannot remove non-active
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.removeParticipant('sess-1', pRepo.rows[0].public_id, '42')
    await expectReject(svc.removeParticipant('sess-1', pRepo.rows[0].public_id, '42'), 'not active')
  }

  // updateMediaState: self can update own media
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const updated = await svc.updateMediaState('sess-1', pRepo.rows[0].public_id, '77', { mediaState: { video: false } })
    assert.equal(updated.mediaState.video, false)
    assert.equal(updated.mediaState.audio, true)
  }

  // updateMediaState: guest cannot update another's media
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await expectReject(svc.updateMediaState('sess-1', pRepo.rows[0].public_id, '88', { mediaState: { video: false } }), 'only update your own')
  }

  // updateMediaState: host can change role
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const updated = await svc.updateMediaState('sess-1', pRepo.rows[0].public_id, '42', { role: 'co-host' })
    assert.equal(updated.role, 'co-host')
  }

  // updateMediaState: guest cannot change role
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await expectReject(svc.updateMediaState('sess-1', pRepo.rows[0].public_id, '77', { role: 'co-host' }), 'Only the host')
  }

  // issueMediaToken: host can issue, returns token + expiry
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const token = await svc.issueMediaToken('sess-1', pRepo.rows[0].public_id, '42')
    assert.equal(token.participantId, pRepo.rows[0].public_id)
    assert.ok(token.token, 'token returned')
    assert.ok(token.expiresAt, 'expiresAt returned')
    assert.ok(new Date(token.expiresAt!).getTime() > Date.now(), 'expiry in future')
    assert.equal(pRepo.rows[0].media_token_hash?.length, 64, 'token hash persisted')
    assert.notEqual(pRepo.rows[0].media_token_hash, token.token, 'raw token is not persisted')
    assert.ok(pRepo.rows[0].media_token_expires_at instanceof Date, 'token expiry persisted')
  }

  // issueMediaToken: unrelated guest cannot issue for another participant
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await expectReject(svc.issueMediaToken('sess-1', pRepo.rows[0].public_id, '88'), 'Only the host')
  }
  // issueMediaToken: participant may issue their own token (self-service contract)
  {
    const { svc, pRepo } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const t = await svc.issueMediaToken('sess-1', pRepo.rows[0].public_id, '77')
    assert.ok(t.token, 'self-issued token returned')
  }

  // assertCapacity: returns remaining and atCapacity
  {
    const { svc, sRepo } = makeSvc()
    const session = sRepo.rows[0]
    session.max_video_participants = 3
    await sRepo.save(session)
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    const cap = await svc.assertCapacity('sess-1')
    assert.equal(cap.remaining, 2)
    assert.equal(cap.atCapacity, false)
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '99', role: 'guest' })
    const cap2 = await svc.assertCapacity('sess-1')
    assert.equal(cap2.remaining, 0)
    assert.equal(cap2.atCapacity, true)
  }

  // setCapacity: host can set capacity within 1-16
  {
    const { svc } = makeSvc()
    const result = await svc.setCapacity('sess-1', 8, '42')
    assert.equal(result.maxVideoParticipants, 8)
  }

  // setCapacity: validation rejects out of range
  {
    const { svc } = makeSvc()
    await expectReject(svc.setCapacity('sess-1', 0, '42'), 'between 1 and 16')
    await expectReject(svc.setCapacity('sess-1', 17, '42'), 'between 1 and 16')
  }

  // setCapacity: cannot reduce below active count
  {
    const { svc } = makeSvc()
    await svc.addParticipant('sess-1', '42', { userId: '77', role: 'guest' })
    await svc.addParticipant('sess-1', '42', { userId: '88', role: 'guest' })
    await expectReject(svc.setCapacity('sess-1', 1, '42'), 'below current active')
  }

  // setCapacity: guest cannot change capacity
  {
    const { svc } = makeSvc()
    await expectReject(svc.setCapacity('sess-1', 8, '77'), 'Only the host')
  }

  // requireSession: not found
  {
    const { svc } = makeSvc()
    await expectReject(svc.getParticipants('missing'), 'Live session not found')
  }

  // DTO validation: frontend capacity payload is a number in range
  {
    const dto = plainToInstance(UpdateCapacityDto, { maxVideoParticipants: 8 })
    assert.equal((await validate(dto)).length, 0)
  }

  // DTO validation: nested media state rejects non-boolean values
  {
    const dto = plainToInstance(UpdateParticipantDto, { mediaState: { video: 'false' } })
    assert.ok((await validate(dto)).length > 0)
  }

  console.log('live-participant-tests: PASS')
}

main().catch(e => { console.error(e); process.exit(1) })
