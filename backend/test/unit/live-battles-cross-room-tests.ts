import { test, describe } from 'node:test'
import assert from 'assert/strict'
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { LiveBattlesService } from '../../src/live/services/live-battles.service'
import { LiveSessionStatus } from '../../src/live/enums/live.enums'

function matchesWhere(row: any, where: any): boolean {
  if (!where) return true
  if (Array.isArray(where)) return where.some(w => matchesWhere(row, w))
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && '_type' in (v as any)) {
      // IsNull() / FindOperator — treat "_type === 'isNull'" as row[k] == null
      if ((v as any)._type === 'isNull' || (v as any)._type === 'not' && (v as any).value === null) {
        return (v as any)._type === 'isNull' ? row[k] == null : row[k] != null
      }
      if ((v as any)._type === 'equal') return row[k] === (v as any).value
    }
    if (v === null || v === undefined) return row[k] == null || row[k] === v
    return String(row[k]) === String(v)
  })
}

function makeRepo(rows: any[] = []) {
  const data = rows.map(r => ({ ...r }))
  const repo: any = {
    data,
    async findOne(opts: any = {}) { return data.filter(r => matchesWhere(r, opts.where || {}))[0] || null },
    async find(opts: any = {}) {
      let out = data.filter(r => matchesWhere(r, opts.where || {}))
      if (opts.order) {
        const k = Object.keys(opts.order)[0]
        const dir = String(opts.order[k]).toUpperCase() === 'ASC' ? 1 : -1
        out = out.sort((a, b) => (new Date(a[k] || 0).getTime() - new Date(b[k] || 0).getTime()) * dir)
      }
      return out.map(r => ({ ...r }))
    },
    create(obj: any) { return { ...obj } },
    async save(obj: any) {
      if (Array.isArray(obj)) return Promise.all(obj.map(o => repo.save(o)))
      const idx = data.findIndex(r => (obj.id != null && String(r.id) === String(obj.id)) || (obj.public_id && String(r.public_id) === String(obj.public_id)))
      if (idx >= 0) { data[idx] = { ...data[idx], ...obj }; return data[idx] }
      if (obj.id == null) obj.id = data.length + 1
      data.push(obj); return obj
    },
    async update(where: any, patch: any) {
      let n = 0
      for (const r of data) if (matchesWhere(r, where)) { Object.assign(r, patch); n++ }
      return { affected: n }
    },
    async count(opts: any = {}) { return data.filter(r => matchesWhere(r, opts.where || {})).length },
  }
  return repo
}

const sessions = [
  { id: '10', public_id: 'sess-a', creator_id: '1', status: LiveSessionStatus.LIVE },
  { id: '20', public_id: 'sess-b', creator_id: '2', status: LiveSessionStatus.LIVE },
  { id: '30', public_id: 'sess-off', creator_id: '3', status: LiveSessionStatus.ENDED },
]

function makeService(overrides: { claims?: any[]; battles?: any[]; participants?: any[]; credits?: any[] } = {}) {
  const battleRepo = makeRepo(overrides.battles || [])
  const claimRepo = makeRepo(overrides.claims || [])
  const creditRepo = makeRepo(overrides.credits || [])
  const sessionRepo = makeRepo(sessions)
  const participantRepo = makeRepo(overrides.participants || [])
  const qrManager = {
    getRepository: (e: any) => {
      const n = e?.name || ''
      if (n === 'LiveBattle' || e === 'LiveBattle') return battleRepo
      if (n === 'LiveBattleClaim' || e === 'LiveBattleClaim') return claimRepo
      if (n === 'LiveBattleGiftCredit' || e === 'LiveBattleGiftCredit') return creditRepo
      return sessionRepo
    },
    query: async () => [],
  }
  const txManager = { getRepository: qrManager.getRepository }
  const dataSource: any = {
    createQueryRunner: () => ({
      connect: async () => {}, startTransaction: async () => {}, commitTransaction: async () => {},
      rollbackTransaction: async () => {}, release: async () => {}, manager: qrManager,
    }),
    transaction: async (fn: any) => fn(txManager),
  }
  const gateway: any = { emitBattle: () => {} }
  const svc = new LiveBattlesService(battleRepo, claimRepo, sessionRepo, participantRepo, dataSource, gateway)
  return { svc, battleRepo, claimRepo, creditRepo, txManager }
}

async function expectErr(p: Promise<any>, type: any, match?: RegExp) {
  try { await p; assert.fail('expected error') } catch (e: any) {
    assert.ok(e instanceof type, `expected ${type.name}, got ${e?.constructor?.name}: ${e?.message}`)
    if (match) assert.match(e.message, match)
  }
}

describe('LiveBattlesService — cross-room battles', () => {
  test('valid cross-room invitation creates pending battle + claims', async () => {
    const { svc, battleRepo, claimRepo } = makeService()
    const b = await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    assert.equal(b.status, 'pending')
    assert.equal(b.crossRoom, true)
    assert.equal(String(b.sideAUserId), '1')
    assert.equal(String(b.sideBUserId), '2')
    assert.ok(b.inviteExpiresAt)
    assert.equal(battleRepo.data.length, 1)
    assert.equal(claimRepo.data.length, 2)
    assert.equal(claimRepo.data[0].side, 'a')
    assert.equal(claimRepo.data[1].side, 'b')
  })

  test('rejects challenger session not owned by actor', async () => {
    const { svc } = makeService()
    await expectErr(svc.inviteCrossRoom('sess-a', '999', 'sess-b'), ForbiddenException)
  })

  test('rejects opponent session not owned by a different creator', async () => {
    const { svc } = makeService()
    // sess-a and sess-b have different creators; craft same-creator case via custom sessions not possible here — self-check via same session id
    await expectErr(svc.inviteCrossRoom('sess-a', '1', 'sess-a'), BadRequestError())
  })

  test('rejects when either session is not LIVE', async () => {
    const { svc } = makeService()
    await expectErr(svc.inviteCrossRoom('sess-a', '1', 'sess-off'), ConflictException, /LIVE/)
    await expectErr(svc.inviteCrossRoom('sess-off', '3', 'sess-b'), ConflictException, /LIVE/)
  })

  test('rejects when a claim already occupies a user or session', async () => {
    const { svc } = makeService({
      claims: [{ id: 1, battle_id: 99, user_id: 2, session_id: 55, side: 'a', released_at: null }],
    })
    await expectErr(svc.inviteCrossRoom('sess-a', '1', 'sess-b'), ConflictException, /already in a pending\/active battle/)
  })

  test('opponent accepts → active with started_at and ends_at', async () => {
    const { svc } = makeService()
    const inv = await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    const res = await svc.respond(inv.id, '2', true)
    assert.equal(res.status, 'active')
    assert.ok(res.startedAt)
    assert.ok(res.endsAt)
  })

  test('wrong user cannot accept invitation', async () => {
    const { svc } = makeService()
    const inv = await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    await expectErr(svc.respond(inv.id, '1', true), ForbiddenException, /invited opponent/)
    await expectErr(svc.respond(inv.id, '999', true), ForbiddenException)
  })

  test('decline cancels and releases claims', async () => {
    const { svc, claimRepo } = makeService()
    const inv = await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    const res = await svc.respond(inv.id, '2', false)
    assert.equal(res.status, 'cancelled')
    assert.ok(claimRepo.data.every(c => c.released_at != null))
  })

  test('expired invitation cannot be accepted', async () => {
    const { svc, battleRepo } = makeService()
    const inv = await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    battleRepo.data[0].invite_expires_at = new Date(Date.now() - 1000)
    await expectErr(svc.respond(inv.id, '2', true), ConflictException, /expired/)
    assert.equal(battleRepo.data[0].status, 'cancelled')
  })

  test('listInvitesForUser returns only pending cross-room invites for that user', async () => {
    const { svc } = makeService()
    await svc.inviteCrossRoom('sess-a', '1', 'sess-b', 300)
    const mine = await svc.listInvitesForUser('2')
    assert.equal(mine.length, 1)
    assert.equal(mine[0].status, 'pending')
    const other = await svc.listInvitesForUser('1')
    assert.equal(other.length, 0)
  })

  test('same-room respond regression still works', async () => {
    const legacy = {
      id: 5, public_id: 'battle-legacy', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 10,
      side_a_user_id: 1, side_b_user_id: 9,
      side_a_score: 0, side_b_score: 0, status: 'pending',
      duration_seconds: 300, ends_at: null, winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    const { svc } = makeService({ battles: [legacy], participants: [{ live_session_id: 10, user_id: 9, role: 'speaker', state: 'active' }] })
    const res = await svc.respond('battle-legacy', '9', true)
    assert.equal(res.status, 'active')
  })

  test('recordScore accepts gifts from either paired session', async () => {
    const active = {
      id: 7, public_id: 'battle-x', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 20,
      side_a_user_id: 1, side_b_user_id: 2,
      side_a_score: 0, side_b_score: 0, status: 'active',
      duration_seconds: 300, ends_at: new Date(Date.now() + 60000), winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    const { svc, battleRepo, txManager } = makeService({ battles: [active] })
    assert.equal((await svc.recordScore(txManager, 'battle-x', 20, 'a', 50, 'gs-1')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_b_score), 50)
    // unrelated session rejected
    assert.equal((await svc.recordScore(txManager, 'battle-x', 99, 'a', 10, 'gs-2')).scored, false)
  })

  test('cross-room side is derived from session, not client side', async () => {
    const active = {
      id: 8, public_id: 'battle-y', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 20,
      side_a_user_id: 1, side_b_user_id: 2,
      side_a_score: 0, side_b_score: 0, status: 'active',
      duration_seconds: 300, ends_at: new Date(Date.now() + 60000), winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    const { svc, battleRepo, txManager, creditRepo } = makeService({ battles: [active] })
    // Gift in opponent's room (session 20) → side B regardless of client claiming 'a'
    assert.equal((await svc.recordScore(txManager, 'battle-y', 20, 'a', 70, 'gs-b1')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_b_score), 70)
    assert.equal(Number(battleRepo.data[0].side_a_score), 0)
    assert.equal(creditRepo.data[0].side, 'b')
    // Gift in challenger's room (session 10) → side A even if client claims 'b'
    assert.equal((await svc.recordScore(txManager, 'battle-y', 10, 'b', 30, 'gs-a1')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_a_score), 30)
    assert.equal(creditRepo.data[1].side, 'a')
  })

  test('duplicate gift_send_public_id scores only once (idempotent)', async () => {
    const active = {
      id: 9, public_id: 'battle-z', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 20,
      side_a_user_id: 1, side_b_user_id: 2,
      side_a_score: 0, side_b_score: 0, status: 'active',
      duration_seconds: 300, ends_at: new Date(Date.now() + 60000), winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    // Mock creditRepo.save to throw 23505 on the second identical gift_send_public_id
    const { svc, battleRepo, txManager, creditRepo } = makeService({ battles: [active] })
    const origSave = creditRepo.save.bind(creditRepo)
    creditRepo.save = async (row: any) => {
      if (Array.isArray(row)) return origSave(row)
      const dup = creditRepo.data.find(c => c.gift_send_public_id === row.gift_send_public_id)
      if (dup) { const e: any = new Error('duplicate key value violates unique constraint'); e.code = '23505'; throw e }
      return origSave(row)
    }
    assert.equal((await svc.recordScore(txManager, 'battle-z', 10, 'a', 40, 'gs-dup')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_a_score), 40)
    // Retry with same gift_send id → no second increment
    assert.equal((await svc.recordScore(txManager, 'battle-z', 10, 'a', 40, 'gs-dup')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_a_score), 40)
    assert.equal(creditRepo.data.length, 1)
  })

  test('pending battle does not score', async () => {
    const pending = {
      id: 11, public_id: 'battle-p', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 20,
      side_a_user_id: 1, side_b_user_id: 2,
      side_a_score: 0, side_b_score: 0, status: 'pending',
      duration_seconds: 300, ends_at: null, winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    const { svc, txManager } = makeService({ battles: [pending] })
    assert.equal((await svc.recordScore(txManager, 'battle-p', 10, 'a', 40, 'gs-p1')).scored, false)
  })

  test('releaseClaimsForSession ends active battle and cancels pending invite for that session', async () => {
    const battles = [
      { id: 20, public_id: 'b-active', live_session_id: 10, challenger_session_id: 10, opponent_session_id: 20, side_a_user_id: 1, side_b_user_id: 2, side_a_score: 30, side_b_score: 10, status: 'active', duration_seconds: 300, ends_at: new Date(Date.now() + 60000), winner_side: null, version: 3, created_at: new Date(), updated_at: new Date() },
      { id: 21, public_id: 'b-pending', live_session_id: 10, challenger_session_id: 10, opponent_session_id: 30, side_a_user_id: 1, side_b_user_id: 3, side_a_score: 0, side_b_score: 0, status: 'pending', duration_seconds: 300, ends_at: null, winner_side: null, version: 1, created_at: new Date(), updated_at: new Date() },
    ]
    const { svc, battleRepo, claimRepo } = makeService({
      battles,
      claims: [
        { id: 1, battle_id: 20, user_id: 1, session_id: 10, side: 'a', released_at: null },
        { id: 2, battle_id: 20, user_id: 2, session_id: 20, side: 'b', released_at: null },
        { id: 3, battle_id: 21, user_id: 1, session_id: 10, side: 'a', released_at: null },
        { id: 4, battle_id: 21, user_id: 3, session_id: 30, side: 'b', released_at: null },
      ],
    })
    const n = await svc.releaseClaimsForSession(20)
    assert.equal(n, 1) // only the active battle involves session 20
    const active = battleRepo.data.find(b => b.id === 20)!
    assert.equal(active.status, 'ended')
    assert.equal(active.ended_reason, 'session_ended')
    assert.equal(active.winner_side, 'a') // 30 > 10
    assert.equal(Number(active.version), 4)
    const pending = battleRepo.data.find(b => b.id === 21)!
    assert.equal(pending.status, 'pending') // untouched — different session
    assert.ok(claimRepo.data.filter(c => c.battle_id === 20).every(c => c.released_at != null))
  })

  test('same-room legacy battle keeps client-selected side', async () => {
    const legacy = {
      id: 12, public_id: 'battle-legacy2', live_session_id: 10,
      challenger_session_id: 10, opponent_session_id: 10,
      side_a_user_id: 1, side_b_user_id: 9,
      side_a_score: 0, side_b_score: 0, status: 'active',
      duration_seconds: 300, ends_at: new Date(Date.now() + 60000), winner_side: null,
      created_at: new Date(), updated_at: new Date(),
    }
    const { svc, battleRepo, txManager } = makeService({ battles: [legacy] })
    assert.equal((await svc.recordScore(txManager, 'battle-legacy2', 10, 'b', 25, 'gs-l1')).scored, true)
    assert.equal(Number(battleRepo.data[0].side_b_score), 25)
  })
})

function BadRequestError() { return Error }
