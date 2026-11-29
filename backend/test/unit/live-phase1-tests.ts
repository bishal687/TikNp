import assert from 'assert/strict'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { LiveSessionsService } from '../../src/live/services/live-sessions.service'
import { LiveEngagementService } from '../../src/live/services/live-engagement.service'
import { LiveModerationService } from '../../src/live/services/live-moderation.service'
import { ListLiveSessionsDto } from '../../src/live/dto/list-live-sessions.dto'
import { LiveSessionStatus } from '../../src/live/enums/live.enums'

function matches(row: any, where: any = {}) {
  return Object.entries(where).every(([key, value]) => row[key] === value)
}

function repo(rows: any[] = []) {
  return {
    rows,
    create(value: any) { return { ...value } },
    async findOne(options: any = {}) { return rows.find(row => matches(row, options.where)) ?? null },
    async find(options: any = {}) { return rows.filter(row => matches(row, options.where)) },
    async save(value: any) {
      if (!value.id) value.id = String(rows.length + 1)
      if (!value.public_id) value.public_id = '00000000-0000-4000-8000-000000000001'
      if (!value.created_at) value.created_at = new Date()
      const index = rows.findIndex(row => String(row.id) === String(value.id))
      if (index >= 0) rows[index] = value
      else rows.push(value)
      return value
    },
    async count(options: any = {}) { return rows.filter(row => matches(row, options.where)).length },
    async update(where: any, patch: any) {
      let affected = 0
      for (const row of rows) if (matches(row, where)) { Object.assign(row, patch); affected++ }
      return { affected }
    },
    async remove(value: any) {
      const index = rows.indexOf(value)
      if (index >= 0) rows.splice(index, 1)
    },
    createQueryBuilder() {
      const state: any = { where: [], patch: null }
      const qb: any = {
        update() { return qb },
        set(patch: any) { state.patch = patch; return qb },
        where(sql: string, params: any) { state.where.push({ sql, params }); return qb },
        andWhere(sql: string, params: any) { state.where.push({ sql, params }); return qb },
        orderBy() { return qb },
        async getOne() { return rows.find(row => state.where.every(condition => condition.params.sessionId === row.session_id)) ?? null },
        async execute() {
          let affected = 0
          for (const row of rows) if (state.where.every(condition => !condition.params.sessionId || condition.params.sessionId === row.session_id)) {
            if (state.where.some(condition => condition.sql.includes('pinned_at IS NOT NULL')) && !row.pinned_at) continue
            Object.assign(row, state.patch || {})
            affected++
          }
          return { affected }
        },
      }
      return qb
    },
  } as any
}

const users = [
  { id: 1, public_id: '00000000-0000-4000-8000-000000000011', username: 'host', full_name: 'Host', account_status: 'active', deleted_at: null, is_private: false, avatar_storage_key: null, is_verified: false },
  { id: 2, public_id: '00000000-0000-4000-8000-000000000022', username: 'viewer', full_name: 'Viewer', account_status: 'active', deleted_at: null, is_private: false, avatar_storage_key: null, is_verified: false },
]

function session(overrides: any = {}) {
  return {
    id: '10',
    public_id: '00000000-0000-4000-8000-000000000010',
    creator_id: '1',
    creator: users[0],
    title: 'Phase 1 LIVE',
    description: null,
    status: LiveSessionStatus.LIVE,
    visibility: 'public',
    scheduled_at: null,
    started_at: new Date(),
    ended_at: null,
    total_comments: 0,
    total_hearts: 0,
    config: {},
    created_at: new Date(),
    updated_at: new Date(),
    ...overrides,
  }
}

function sessionsService(current: any, chatRows: any[] = [], restrictions?: any) {
  const sessions = repo([current])
  const chat = repo(chatRows)
  const dataSource = { getRepository: () => repo() } as any
  const service = new LiveSessionsService(
    sessions,
    repo(),
    repo(),
    chat,
    repo(users.map(user => ({ ...user }))),
    repo(),
    repo(),
    { isPathPublishing: async () => ({ known: true, publishing: true }) } as any,
    {} as any,
    {} as any,
    dataSource,
    null,
    {} as any,
    {} as any,
    undefined,
    restrictions,
  )
  return { service, sessions, chat }
}

async function main() {
  const invalidList = plainToInstance(ListLiveSessionsDto, { limit: 101, following: 'yes', scheduled: 'false' })
  const listErrors = await validate(invalidList)
  assert.ok(listErrors.some(error => error.property === 'limit'))
  assert.ok(listErrors.some(error => error.property === 'following'))
  assert.equal((invalidList as any).scheduled, false)

  const future = new Date(Date.now() + 60 * 60 * 1000)
  const created = session({ status: LiveSessionStatus.CREATED, scheduled_at: future })
  const { service: scheduledService } = sessionsService(created)
  await assert.rejects(() => scheduledService.startSession(created.public_id, '1'), /not reached/)

  const keywordSession = session({ config: { chat: { slowModeSeconds: 0, keywordFilters: ['blocked-word'] } } })
  const keyword = sessionsService(keywordSession)
  await assert.rejects(() => keyword.service.sendChat(keywordSession.public_id, '2', 'contains blocked-word'), /creator filters/)

  const slowSession = session({ config: { chat: { slowModeSeconds: 30, keywordFilters: [] } } })
  const slow = sessionsService(slowSession)
  await slow.service.sendChat(slowSession.public_id, '2', 'first message')
  await assert.rejects(() => slow.service.sendChat(slowSession.public_id, '2', 'second message'), /Slow mode/)

  const reactionRows: any[] = []
  const heartSession = session()
  const manager: any = {
    async findOne(_entity: any, options: any) { return options.where.public_id ? heartSession : reactionRows.find(row => matches(row, options.where)) ?? null },
    create(_entity: any, value: any) { return value },
    async save(first: any, second?: any) { const value = second ?? first; if (!value.id) value.id = String(reactionRows.length + 1); if (!value.public_id) value.public_id = '00000000-0000-4000-8000-000000000099'; if (value !== heartSession) reactionRows.push(value); return value },
    async remove(value: any) { reactionRows.splice(reactionRows.indexOf(value), 1) },
    async count(_entity: any, options: any) { return reactionRows.filter(row => matches(row, options.where)).length },
  }
  const heartRepo: any = { manager: { transaction: async (callback: any) => callback(manager) } }
  const engagement = new LiveEngagementService(repo(reactionRows), heartRepo, { getSession: async () => ({ totalHearts: 0 }) } as any)
  const first = await engagement.setHeart(heartSession.public_id, '2', true)
  const second = await engagement.setHeart(heartSession.public_id, '2', true)
  assert.equal(first.totalHearts, 1)
  assert.equal(second.totalHearts, 1)
  assert.equal(reactionRows.length, 1)
  const removed = await engagement.setHeart(heartSession.public_id, '2', false)
  assert.equal(removed.totalHearts, 0)
  assert.equal(reactionRows.length, 0)

  const reports = repo()
  const moderation = new LiveModerationService(repo([heartSession]), repo(), repo(), reports, repo(), repo(), repo(users), { getSession: async () => ({}) } as any)
  const report = await moderation.report(heartSession.public_id, '2', { category: 'spam', description: 'test report' })
  assert.equal(report.status, 'OPEN')
  assert.equal(reports.rows.length, 1)

  console.log('live-phase1-tests: PASS')
}

main().catch(error => { console.error(error); process.exit(1) })
