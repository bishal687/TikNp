import { test, describe } from 'node:test'
import assert from 'node:assert'
import { ForbiddenException, HttpException, ServiceUnavailableException } from '@nestjs/common'
import { AdminGuard } from '../src/auth/guards/admin.guard'
import { OptionalJwtAuthGuard } from '../src/auth/guards/optional-jwt-auth.guard'
import { StaffAccessService } from '../src/auth/services/staff-access.service'
import { STAFF_PERMISSION_KEY } from '../src/auth/decorators/staff-permission.decorator'
import { RedisRateLimitGuard } from '../src/common/guards/redis-rate-limit.guard'
import { SimpleRateLimitGuard } from '../src/common/guards/simple-rate-limit.guard'
import { applyPostVisibility, evaluatePostVisibility } from '../src/common/privacy/content-visibility'
import { Post } from '../src/posts/entities/post.entity'
import { User } from '../src/users/entities/user.entity'
import { AddStaffRbacAndRefreshUniqueness1795770000000 } from '../src/database/migrations/1795770000000-add-staff-rbac-and-refresh-uniqueness'
import { AddOAuthIdentitiesAndAttachmentIntegrity1795824000001 } from '../src/database/migrations/1795824000001-add-oauth-identities-and-attachment-integrity'
import { databaseConfig, walletConfig } from '../src/config'

function user(id: number, overrides: any = {}): User {
  return { id, public_id: `user-${id}`, username: `user${id}`, account_status: 'active', is_private: false, deleted_at: null, ...overrides } as User
}

function repo(items: any[] = []) {
  return {
    findOne: async ({ where }: any) => {
      const conditions = Array.isArray(where) ? where : [where]
      return items.find((item) => conditions.some((condition) => Object.entries(condition).every(([key, value]) => item[key] === value))) ?? null
    },
  } as any
}

function post(overrides: any = {}): Post {
  return { id: 1, public_id: 'post-1', user_id: 2, status: 'published', visibility: 'public', deleted_at: null, ...overrides } as Post
}

function context(overrides: any = {}) {
  return {
    users: repo([user(2)]),
    follows: repo([]),
    blocks: repo([]),
    privacySettings: repo([]),
    ...overrides,
  }
}

function httpContext(userId?: number) {
  const request = userId === undefined ? {} : { user: { id: userId } }
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as any
}

describe('Phase 0 staff authorization', () => {
  test('database roles expose only their explicit permissions', async () => {
    const moderator = new StaffAccessService(repo([{ user_id: 1, role: 'MODERATOR' }]))
    const withdrawalAdmin = new StaffAccessService(repo([{ user_id: 2, role: 'WITHDRAWAL_ADMIN' }]))
    const outsider = new StaffAccessService(repo([]))
    assert.deepStrictEqual(await moderator.getPermissions(1), ['live:force-terminate'])
    assert.deepStrictEqual(await withdrawalAdmin.getPermissions(2), ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit'])
    assert.deepStrictEqual(await outsider.getPermissions(3), [])
  })

  test('AdminGuard allows only the configured server permission', async () => {
    const calls: number[] = []
    const staff = { hasPermission: async (id: number) => { calls.push(id); return id === 1 } }
    const reflector = { getAllAndOverride: () => 'withdrawals:approve' }
    const guard = new AdminGuard(reflector as any, staff as any)
    assert.strictEqual(await guard.canActivate(httpContext(1)), true)
    assert.deepStrictEqual(calls, [1])
    await assert.rejects(() => guard.canActivate(httpContext(2)), ForbiddenException)
    await assert.rejects(() => guard.canActivate(httpContext()), ForbiddenException)
  })

  test('AdminGuard fails closed when route permission metadata is missing', async () => {
    const guard = new AdminGuard({ getAllAndOverride: () => undefined } as any, { hasPermission: async () => true } as any)
    await assert.rejects(() => guard.canActivate(httpContext(1)), /not configured/)
  })

  test('optional authentication propagates invalid credentials instead of treating them as anonymous', () => {
    const guard = new OptionalJwtAuthGuard()
    const error = new Error('expired token')
    assert.throws(() => guard.handleRequest(error, undefined), /expired token/)
    assert.strictEqual(guard.handleRequest(null, undefined), null)
    assert.deepStrictEqual(guard.handleRequest(null, { id: 7 }), { id: 7 })
    assert.strictEqual(STAFF_PERMISSION_KEY, 'staffPermission')
  })
})

describe('Phase 0 configuration', () => {
  test('database configuration rejects a missing connection URL', () => {
    const previous = process.env.DATABASE_URL
    delete process.env.DATABASE_URL
    try {
      assert.throws(() => databaseConfig(), /DATABASE_URL is required/)
    } finally {
      if (previous === undefined) delete process.env.DATABASE_URL
      else process.env.DATABASE_URL = previous
    }
  })

  test('production wallet configuration rejects eSewa sandbox credentials and endpoints', () => {
    const keys = ['NODE_ENV', 'ESEWA_MERCHANT_CODE', 'ESEWA_SECRET_KEY', 'ESEWA_FORM_URL', 'ESEWA_STATUS_URL']
    const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
    try {
      Object.assign(process.env, {
        NODE_ENV: 'production',
        ESEWA_MERCHANT_CODE: 'LIVE-MERCHANT',
        ESEWA_SECRET_KEY: 'unit-test-live-secret',
        ESEWA_FORM_URL: 'https://epay.esewa.com.np/api/epay/main/v2/form',
        ESEWA_STATUS_URL: 'https://epay.esewa.com.np/api/epay/transaction/status/',
      })
      assert.strictEqual(walletConfig().esewaMerchantCode, 'LIVE-MERCHANT')
      process.env.ESEWA_MERCHANT_CODE = 'EPAYTEST'
      assert.throws(() => walletConfig(), /live merchant code and secret key/)
      process.env.ESEWA_MERCHANT_CODE = 'LIVE-MERCHANT'
      delete process.env.ESEWA_SECRET_KEY
      assert.throws(() => walletConfig(), /live merchant code and secret key/)
      process.env.ESEWA_SECRET_KEY = 'unit-test-live-secret'
      process.env.ESEWA_FORM_URL = 'https://rc-epay.esewa.com.np/api/epay/main/v2/form'
      assert.throws(() => walletConfig(), /live epay.esewa.com.np endpoints/)
    } finally {
      for (const key of keys) {
        if (previous[key] === undefined) delete process.env[key]
        else process.env[key] = previous[key]
      }
    }
  })
})

describe('Phase 0 refresh-token migration', () => {
  test('collapses exact-token duplicates before creating the unique index', async () => {
    const statements: string[] = []
    const runner = {
      hasTable: async () => false,
      createTable: async () => undefined,
      query: async (sql: string) => { statements.push(sql) },
    } as any
    await new AddStaffRbacAndRefreshUniqueness1795770000000().up(runner)
    const cleanupIndex = statements.findIndex((sql) => sql.includes('bool_or(revoked)'))
    const deleteIndex = statements.findIndex((sql) => sql.includes('DELETE FROM refresh_tokens'))
    const uniqueIndex = statements.findIndex((sql) => sql.includes('IDX_refresh_tokens_hash_unique'))
    const crossUserGuardIndex = statements.findIndex((sql) => sql.includes('count(DISTINCT user_id) > 1'))
    assert.ok(crossUserGuardIndex >= 0 && crossUserGuardIndex < cleanupIndex)
    assert.ok(cleanupIndex > 0 && deleteIndex > cleanupIndex && uniqueIndex > deleteIndex)
    assert.ok(statements[cleanupIndex].includes('duplicate_rank = 1'))
    assert.ok(statements[deleteIndex].includes('duplicate_rank > 1'))
  })
})

describe('Phase 0 OAuth and attachment migration', () => {
  test('creates unique provider identities and refuses ambiguous attachment backfills', async () => {
    const statements: string[] = []
    const tables: any[] = []
    const indexes: any[] = []
    const columns: any[] = []
    const runner = {
      hasTable: async () => false,
      createTable: async (table: any) => { tables.push(table) },
      createIndex: async (_table: string, index: any) => { indexes.push(index) },
      getTable: async () => ({ findColumnByName: () => undefined }),
      addColumn: async (_table: string, column: any) => { columns.push(column) },
      query: async (sql: string) => { statements.push(sql) },
    } as any
    await new AddOAuthIdentitiesAndAttachmentIntegrity1795824000001().up(runner)
    assert.strictEqual(tables[0].name, 'oauth_identities')
    assert.deepStrictEqual(tables[0].columns.map((column: any) => column.name), ['id', 'user_id', 'provider', 'provider_user_id', 'created_at'])
    assert.ok(indexes.every((index) => index.isUnique))
    assert.deepStrictEqual(indexes.map((index) => index.name), ['IDX_oauth_identities_provider_subject', 'IDX_oauth_identities_user_provider'])
    assert.strictEqual(columns[0].name, 'source_storage_key')
    const guard = statements.findIndex((sql) => sql.includes('Duplicate message attachment storage keys require manual remediation'))
    const backfill = statements.findIndex((sql) => sql.includes('SET source_storage_key = storage_key'))
    const uniqueIndex = statements.findIndex((sql) => sql.includes('IDX_message_attachments_storage_key_unique'))
    assert.ok(guard >= 0 && guard < backfill && backfill < uniqueIndex)
    assert.ok(statements[uniqueIndex].includes('CREATE UNIQUE INDEX'))
    assert.ok(statements.some((sql) => sql.includes('IDX_message_attachments_source_key_unique') && sql.includes('source_storage_key IS NOT NULL')))
  })
})

describe('Phase 0 centralized content visibility', () => {
  test('privacy settings override legacy account privacy for direct post access', async () => {
    const privateSettings = context({ privacySettings: repo([{ user_id: 2, is_private: true }]) })
    assert.strictEqual((await evaluatePostVisibility(post(), 1, privateSettings, user(2))).allowed, false)
    const publicSettings = context({ privacySettings: repo([{ user_id: 2, is_private: false }]) })
    assert.strictEqual((await evaluatePostVisibility(post(), 1, publicSettings, user(2, { is_private: true }))).allowed, true)
  })

  test('accepted followers can view private-account posts but pending followers cannot', async () => {
    const pending = context({
      privacySettings: repo([{ user_id: 2, is_private: true }]),
      follows: repo([{ follower_id: 1, following_id: 2, status: 'pending' }]),
    })
    assert.strictEqual((await evaluatePostVisibility(post(), 1, pending, user(2))).allowed, false)
    const accepted = context({
      privacySettings: repo([{ user_id: 2, is_private: true }]),
      follows: repo([{ follower_id: 1, following_id: 2, status: 'accepted' }]),
    })
    assert.strictEqual((await evaluatePostVisibility(post(), 1, accepted, user(2))).allowed, true)
  })

  test('blocks deleted content unavailable accounts and restricted post visibility deny access', async () => {
    const blocked = context({ blocks: repo([{ blocker_id: 1, blocked_id: 2 }]) })
    assert.deepStrictEqual(await evaluatePostVisibility(post(), 1, blocked, user(2)), { allowed: false, reason: 'blocked', isBlocked: true })
    assert.strictEqual((await evaluatePostVisibility(post({ deleted_at: new Date() }), 1, context(), user(2))).allowed, false)
    assert.strictEqual((await evaluatePostVisibility(post(), 1, context(), user(2, { account_status: 'suspended' }))).allowed, false)
    assert.strictEqual((await evaluatePostVisibility(post({ visibility: 'private' }), 1, context(), user(2))).allowed, false)
    assert.strictEqual((await evaluatePostVisibility(post({ visibility: 'followers_only' }), 1, context(), user(2))).allowed, false)
  })

  test('feed and search SQL apply privacy overrides and both block directions before fetching', () => {
    const conditions: string[] = []
    const query = { andWhere: (condition: string) => { conditions.push(condition); return query } } as any
    applyPostVisibility(query, 'p', 'u', 1)
    const sql = conditions.join('\n')
    assert.match(sql, /user_privacy_settings/)
    assert.match(sql, /COALESCE\(\(SELECT privacy\.is_private/)
    assert.match(sql, /blocks p_visibility_blocked_by_viewer/)
    assert.match(sql, /blocks p_visibility_blocked_viewer/)
    assert.match(sql, /p\.status = :p_visibility_status/)
    assert.match(sql, /u\.account_status = :p_visibility_account/)
    assert.match(sql, /p\.visibility = :p_visibility_followers\s+OR \(\(.+\) = true AND p\.visibility = :p_visibility_public\)/)
    assert.ok(!/p\.visibility = :p_visibility_private/.test(sql))
  })
})

describe('Phase 0 endpoint rate-limit identity', () => {
  test('spoofed forwarding headers do not create new endpoint buckets', () => {
    const scope = `phase0-forwarding-${Date.now()}`
    const guard = new SimpleRateLimitGuard(1, 60_000, scope)
    const context = (ip: string, forwardedFor: string) => ({
      switchToHttp: () => ({ getRequest: () => ({ ip, socket: { remoteAddress: ip }, headers: { 'x-forwarded-for': forwardedFor } }) }),
    }) as any
    assert.strictEqual(guard.canActivate(context('10.20.30.40', '198.51.100.1')), true)
    assert.throws(() => guard.canActivate(context('10.20.30.40', '203.0.113.99')), (error: any) => error.getStatus() === 429)
    assert.strictEqual(guard.canActivate(context('10.20.30.41', '198.51.100.1')), true)
  })
})

describe('Phase 0 shared rate limiting', () => {
  function makeGuard(evalResult: () => Promise<any>) {
    const config = {
      get: (key: string) => key === 'redis' ? { host: '127.0.0.1', port: 6379 } : key === 'RATE_LIMIT_REQUESTS_PER_MINUTE' ? 30 : 60,
    } as any
    const guard = new RedisRateLimitGuard(config)
    ;(guard as any).redis = { eval: evalResult }
    return guard
  }

  function request(ip = '127.0.0.1', path = '/api/feed') {
    const headers: Record<string, string> = {}
    return {
      req: { ip, originalUrl: path, socket: { remoteAddress: ip } },
      res: { setHeader: (name: string, value: string) => { headers[name] = value } },
      headers,
      context: { switchToHttp: () => ({ getRequest: () => ({ ip, originalUrl: path, socket: { remoteAddress: ip } }), getResponse: () => ({ setHeader: (name: string, value: string) => { headers[name] = value } }) }) } as any,
    }
  }

  test('separate guard instances share the same Redis bucket', async () => {
    const counts = new Map<string, number>()
    const evalMock = async (_script: string, _keys: number, key: string) => {
      const count = (counts.get(key) ?? 0) + 1
      counts.set(key, count)
      return [count, 60]
    }
    const first = makeGuard(evalMock)
    const second = makeGuard(evalMock)
    for (let i = 0; i < 30; i++) assert.strictEqual(await first.canActivate(request().context), true)
    const limited = request()
    await assert.rejects(() => second.canActivate(limited.context), (err: any) => err instanceof HttpException && err.getStatus() === 429)
    assert.strictEqual(limited.headers['Retry-After'], '60')
  })

  test('Redis failures reject requests and health checks bypass the limiter', async () => {
    let calls = 0
    const unavailable = makeGuard(async () => { calls++; throw new Error('redis down') })
    await assert.rejects(() => unavailable.canActivate(request().context), ServiceUnavailableException)
    const healthy = makeGuard(async () => { calls++; return [1, 60] })
    assert.strictEqual(await healthy.canActivate(request('127.0.0.1', '/health').context), true)
    assert.strictEqual(calls, 1)
  })

  test('module shutdown disconnects the guard-owned Redis client', () => {
    let disconnected = false
    const guard = makeGuard(async () => [1, 60])
    ;(guard as any).redis = { disconnect: () => { disconnected = true } }
    guard.onModuleDestroy()
    assert.strictEqual(disconnected, true)
  })
})
