process.env.NODE_ENV = 'development'
process.env.ALLOW_DEV_OTP = 'true'

import { test, describe } from 'node:test'
import assert from 'node:assert'
import { AuthService } from '../src/auth/services/auth.service'
import { User } from '../src/users/entities/user.entity'
import { RefreshToken } from '../src/auth/entities/refresh-token.entity'
import { OAuthIdentity } from '../src/auth/entities/oauth-identity.entity'
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy'
import { createHash } from 'node:crypto'

function makeUser(id: number, overrides: any = {}): User {
  return { id, public_id: `user-${id}`, username: `user${id}`, full_name: `U${id}`, email: `u${id}@t.com`, password: '', phone_number: null, date_of_birth: null, bio: null, website: null, location: null, avatar_storage_key: null, cover_storage_key: null, account_status: 'active', is_verified: false, is_private: false, email_verified_at: null, phone_verified_at: null, last_login_at: null, created_at: new Date(), updated_at: new Date(), deleted_at: null, auth_provider: 'email', toDto: () => ({}), ...overrides } as any
}

function isNullOp(v: any) { return typeof v === 'object' && v !== null && v._type === 'isNull' }

function repo(items: any[] = []) {
  const store = items
  return {
    findOne: async (opts: any) => {
      if (!opts || !opts.where) return undefined
      const where = opts.where
      const arr = Array.isArray(where) ? where : [where]
      return store.find((e) => arr.some((w) => Object.entries(w).every(([k, v]) => {
        if (isNullOp(v)) return e[k] === null
        if (v === null) return e[k] === null
        return e[k] === v
      }))) ?? undefined
    },
    find: async (opts: any) => [...store],
    save: async (e: any) => {
      if (!e.id) e.id = store.length + 1
      if (!e.public_id) e.public_id = `u-${store.length + 1}`
      const idx = store.findIndex((x) => x.id === e.id)
      if (idx >= 0) store[idx] = e
      else store.push(e)
      return e
    },
    create: (dto: any) => ({ ...dto }),
    update: async (opts: any, values: any) => {
      const where = opts?.where ?? opts
      let affected = 0
      for (const e of store) {
        let match = true
        for (const [k, v] of Object.entries(where)) if (e[k] !== v) { match = false; break }
        if (match) { Object.assign(e, values); affected++ }
      }
      return { affected }
    },
    [Symbol.for('store')]: store,
  } as any
}

function makeRedisMock() {
  const kv = new Map<string, string>()
  const counters = new Map<string, number>()
  return {
    incr: async (key: string) => {
      const v = (counters.get(key) ?? 0) + 1
      counters.set(key, v)
      return v
    },
    expire: async () => 1,
    eval: async (_script: string, _keys: number, key: string) => {
      const v = Number(kv.get(key) ?? 0) + 1
      kv.set(key, String(v))
      return v
    },
    get: async (key: string) => kv.get(key) ?? null,
    set: async (key: string, val: string, ...args: any[]) => { kv.set(key, val); return 'OK' },
    del: async (key: string) => { kv.delete(key); return 1 },
    disconnect: () => undefined,
  }
}

function makeService(overrides: any = {}) {
  const userStore = overrides.users ?? []
  const refreshStore = overrides.refresh ?? []
  const identityStore = overrides.identities ?? []
  const userRepository = repo(userStore)
  const refreshTokenRepository = repo(refreshStore)
  const oauthIdentityRepository = repo(identityStore)

  const configService = { get: (key: string) => {
    if (key === 'auth.jwtAccessSecret') return Object.prototype.hasOwnProperty.call(overrides, 'accessSecret') ? overrides.accessSecret : 'test-access-secret-0123456789abcdef'
    if (key === 'auth.jwtAccessExpiresIn') return overrides.accessExpiresIn ?? '15m'
    if (key === 'auth.jwtRefreshSecret') return Object.prototype.hasOwnProperty.call(overrides, 'refreshSecret') ? overrides.refreshSecret : 'test-refresh-secret-0123456789abcdef'
    if (key === 'auth.jwtRefreshExpiresIn') return overrides.refreshExpiresIn ?? '7d'
    if (key === 'auth.googleClientId') return 'test-google-client'
    if (key === 'auth.facebookAppId') return 'test-facebook-app'
    if (key === 'auth.facebookAppSecret') return 'test-facebook-secret'
    if (key === 'auth.facebookGraphVersion') return 'v22.0'
    if (key === 'app.nodeEnv') return 'development'
    if (key === 'redis') return { host: 'localhost', port: 6379 }
    return undefined
  } } as any

  const jwtService = overrides.jwt ?? {
    sign: (payload: any, opts: any) => `token-${payload.sub}-${opts.expiresIn}`,
    verify: (token: string, opts: any) => {
      const m = token.match(/^token-(\d+)-/)
      if (!m) throw new Error('invalid')
      return { sub: parseInt(m[1], 10), publicId: `user-${m[1]}`, username: `user${m[1]}`, purpose: 'access' }
    },
  } as any

  const redis = overrides.omitRedis ? undefined : overrides.redis ?? makeRedisMock()
  const dataSource = {
    getRepository: (entity: any) => entity === OAuthIdentity ? oauthIdentityRepository : userRepository,
    transaction: async (cb: any) => cb({
      getRepository: (entity: any) => entity === RefreshToken ? refreshTokenRepository : entity === OAuthIdentity ? oauthIdentityRepository : userRepository,
    }),
  } as any
  const service = new AuthService(userRepository, refreshTokenRepository, jwtService, configService, dataSource, redis)
  return { service, userStore, refreshStore, identityStore, redis, configService, jwtService, dataSource }
}

describe('AuthService', () => {
  test('register creates user and returns tokens', async () => {
    const { service, userStore } = makeService()
    const res = await service.register({ fullName: 'Test User', username: 'testuser', email: 'test@t.com', password: 'password123', dateOfBirth: '2000-01-01' })
    assert.ok(res.access_token)
    assert.strictEqual(userStore.length, 1)
    assert.strictEqual(userStore[0].username, 'testuser')
    assert.strictEqual(userStore[0].auth_provider, 'email')
  })

  test('register rejects duplicate username', async () => {
    const existing = makeUser(1, { username: 'testuser' })
    const { service } = makeService({ users: [existing] })
    await assert.rejects(() => service.register({ fullName: 'X', username: 'testuser', email: 'x@t.com', password: 'password123' }), /Username already taken/)
  })

  test('register rejects duplicate email', async () => {
    const existing = makeUser(1, { email: 'test@t.com' })
    const { service } = makeService({ users: [existing] })
    await assert.rejects(() => service.register({ fullName: 'X', username: 'newuser', email: 'test@t.com', password: 'password123' }), /Email already registered/)
  })

  test('register rejects invalid username', async () => {
    const { service } = makeService()
    await assert.rejects(() => service.register({ fullName: 'X', username: 'ab', email: 'x@t.com', password: 'password123' }), /Invalid username/)
  })

  test('register rejects underage', async () => {
    const { service } = makeService()
    await assert.rejects(() => service.register({ fullName: 'X', username: 'younguser', email: 'y@t.com', password: 'password123', dateOfBirth: new Date().toISOString().slice(0, 10) }), /at least 13/)
  })

  test('login succeeds with correct credentials', async () => {
    // Need a user with hashed password. Use bcrypt.
    const bcrypt = await import('bcryptjs')
    const hash = await bcrypt.hash('password123', 12)
    const u = makeUser(1, { username: 'testuser', email: 'test@t.com', password: hash })
    const { service } = makeService({ users: [u] })
    const res = await service.login('testuser', 'password123')
    assert.ok(res.access_token)
  })

  test('login fails with wrong password', async () => {
    const bcrypt = await import('bcryptjs')
    const hash = await bcrypt.hash('password123', 12)
    const u = makeUser(1, { username: 'testuser', email: 'test@t.com', password: hash })
    const { service } = makeService({ users: [u] })
    await assert.rejects(() => service.login('testuser', 'wrongpass'), /Invalid credentials/)
  })

  test('login lockout rejects the next request after 5 failed attempts', async () => {
    const bcrypt = await import('bcryptjs')
    const hash = await bcrypt.hash('password123', 12)
    const u = makeUser(1, { username: 'testuser', email: 'test@t.com', password: hash })
    const { service, redis } = makeService({ users: [u] })
    for (let i = 0; i < 6; i++) {
      try { await service.login('testuser', 'wrongpass') } catch {}
    }
    await assert.rejects(() => service.login('testuser', 'wrongpass'), /Too many failed/)
  })

  test('authentication rejects missing short equal and fallback secrets', () => {
    assert.throws(() => makeService({ accessSecret: undefined }), /JWT_ACCESS_SECRET/)
    assert.throws(() => makeService({ accessSecret: 'short' }), /at least 32/)
    assert.throws(() => makeService({ refreshSecret: 'test-access-secret-0123456789abcdef' }), /must be different/)
    assert.throws(() => makeService({ accessSecret: 'change-in-production' }), /unpredictable/)
    assert.throws(() => makeService({ accessExpiresIn: 'tomorrow' }), /JWT expiry/)
  })

  test('login fails closed when Redis lockout state is unavailable', async () => {
    const redis = { ...makeRedisMock(), get: async () => { throw new Error('redis down') } }
    const { service } = makeService({ redis })
    await assert.rejects(() => service.login('missing', 'password'), /temporarily unavailable/)
  })

  test('failed-attempt accounting fails closed when Redis cannot record an attempt', async () => {
    const redis = { ...makeRedisMock(), eval: async () => { throw new Error('redis down') } }
    const { service } = makeService({ redis })
    await assert.rejects(() => service.login('missing', 'password'), /temporarily unavailable/)
  })

  test('successful login clears prior failed attempts', async () => {
    const bcrypt = await import('bcryptjs')
    const hash = await bcrypt.hash('password123', 4)
    const user = makeUser(1, { username: 'testuser', password: hash })
    const { service, redis } = makeService({ users: [user] })
    for (let i = 0; i < 4; i++) {
      await assert.rejects(() => service.login('testuser', 'wrongpass'), /Invalid credentials/)
    }
    assert.ok(await service.login('testuser', 'password123'))
    assert.strictEqual(await redis.get('auth:lockout:testuser'), null)
  })

  test('findUserById rejects suspended banned and deleted accounts', async () => {
    for (const account_status of ['suspended', 'banned']) {
      const { service } = makeService({ users: [makeUser(1, { account_status })] })
      assert.strictEqual(await service.findUserById(1), null)
    }
    const { service } = makeService({ users: [makeUser(1, { deleted_at: new Date() })] })
    assert.strictEqual(await service.findUserById(1), null)
  })

  test('refresh replay revokes every session after the rotation transaction commits', async () => {
    let sequence = 0
    const jwt = {
      sign: (payload: any) => `refresh-${payload.sub}-${++sequence}`,
      verify: (token: string) => {
        if (token !== 'refresh-1-1') throw new Error('invalid')
        return { sub: 1, purpose: 'access' }
      },
    }
    const original = 'refresh-1-1'
    const stored = { id: 1, user_id: 1, token_hash: createHash('sha256').update(original).digest('hex'), expires_at: new Date(Date.now() + 60_000), revoked: false }
    const { service, refreshStore } = makeService({ users: [makeUser(1)], refresh: [stored], jwt })
    await service.refresh(original)
    assert.strictEqual(stored.revoked, true)
    assert.strictEqual(refreshStore.length, 2)
    await assert.rejects(() => service.refresh(original), /reuse detected/)
    assert.ok(refreshStore.every((token: any) => token.revoked))
  })

  test('concurrent refresh requests allow one rotation and revoke the replayed session', async () => {
    let sequence = 0
    const jwt = {
      sign: (payload: any) => `refresh-${payload.sub}-${++sequence}`,
      verify: () => ({ sub: 1, purpose: 'access' }),
    }
    const original = 'refresh-1-1'
    const stored = { id: 1, user_id: 1, token_hash: createHash('sha256').update(original).digest('hex'), expires_at: new Date(Date.now() + 60_000), revoked: false }
    const { service, refreshStore, dataSource } = makeService({ users: [makeUser(1)], refresh: [stored], jwt })
    const transaction = dataSource.transaction
    let queue = Promise.resolve()
    dataSource.transaction = (callback: any) => {
      const result = queue.then(() => transaction(callback))
      queue = result.catch(() => undefined)
      return result
    }
    const results = await Promise.allSettled([service.refresh(original), service.refresh(original)])
    assert.strictEqual(results.filter((result) => result.status === 'fulfilled').length, 1)
    assert.strictEqual(results.filter((result) => result.status === 'rejected').length, 1)
    assert.ok(refreshStore.every((token: any) => token.revoked))
  })

  test('shutdown disconnects only the Redis client owned by AuthService', () => {
    let injectedDisconnected = false
    const redis = { ...makeRedisMock(), disconnect: () => { injectedDisconnected = true } }
    const injected = makeService({ redis }).service
    injected.onModuleDestroy()
    assert.strictEqual(injectedDisconnected, false)

    const owned = makeService({ omitRedis: true }).service
    assert.strictEqual((owned as any).ownsRedis, true)
    const ownedRedis = (owned as any).redis
    const disconnect = ownedRedis.disconnect.bind(ownedRedis)
    let ownedDisconnected = false
    ownedRedis.disconnect = () => { ownedDisconnected = true; disconnect() }
    owned.onModuleDestroy()
    assert.strictEqual(ownedDisconnected, true)
  })

  test('me returns user', async () => {
    const u = makeUser(1)
    const { service } = makeService({ users: [u] })
    const res = await service.me(1)
    assert.strictEqual(res.username, 'user1')
  })

  test('forgotPassword returns success (dev includes token)', async () => {
    const u = makeUser(1, { email: 'test@t.com' })
    const { service } = makeService({ users: [u] })
    const res = await service.forgotPassword('test@t.com')
    assert.strictEqual(res.success, true)
    assert.ok(res.resetToken)
  })

  test('resetPassword resets password', async () => {
    const bcrypt = await import('bcryptjs')
    const hash = await bcrypt.hash('password123', 12)
    const u = makeUser(1, { email: 'test@t.com', password: hash })
    const { service, redis } = makeService({ users: [u] })
    const fp = await service.forgotPassword('test@t.com')
    const res = await service.resetPassword(fp.resetToken!, 'newpassword123')
    assert.strictEqual(res.success, true)
  })

  test('sendPhoneOtp returns code in dev', async () => {
    const { service } = makeService()
    const res = await service.sendPhoneOtp('9800000000')
    assert.strictEqual(res.success, true)
    assert.ok(res.otp)
  })

  test('verifyPhoneOtp verifies', async () => {
    const { service } = makeService()
    const sent = await service.sendPhoneOtp('9800000000')
    const res = await service.verifyPhoneOtp('9800000000', sent.otp)
    assert.strictEqual(res.success, true)
  })

  test('REST JWT validation rejects missing or non-access token purposes', async () => {
    const { service, configService } = makeService({ users: [makeUser(1)] })
    const strategy = new JwtStrategy(service, configService)
    for (const purpose of [undefined, 'live-read', 'refresh']) {
      await assert.rejects(() => strategy.validate({ sub: 1, purpose } as any), /Invalid token purpose/)
    }
    const user = await strategy.validate({ sub: 1, purpose: 'access' } as any)
    assert.strictEqual(user.id, 1)
  })

  test('refresh rejects a non-access token purpose before reading storage', async () => {
    const jwt = { verify: () => ({ sub: 1, purpose: 'refresh' }) } as any
    const { service } = makeService({ jwt })
    await assert.rejects(() => service.refresh('wrong-purpose'), /Invalid refresh token purpose/)
  })

  test('oauthLogin creates a user and persists its provider identity', async () => {
    const originalFetch = global.fetch
    global.fetch = (async () => ({ ok: true, json: async () => ({
      sub: 'g1', email: 'g@g.com', name: 'Google User', picture: 'https://example.com/a.png',
      email_verified: 'true', iss: 'https://accounts.google.com', aud: 'test-google-client', exp: Math.floor(Date.now() / 1000) + 300,
    }) })) as any
    try {
      const { service, userStore, identityStore } = makeService()
      const res = await service.oauthLogin('google', { token: 'fake-token' })
      assert.ok(res.access_token)
      assert.strictEqual(userStore.length, 1)
      assert.strictEqual(userStore[0].auth_provider, 'google')
      assert.match(userStore[0].username, /^[a-z0-9_]{3,30}$/)
      assert.deepStrictEqual(identityStore.map(({ provider, provider_user_id, user_id }: any) => ({ provider, provider_user_id, user_id })), [
        { provider: 'google', provider_user_id: 'g1', user_id: userStore[0].id },
      ])
    } finally {
      global.fetch = originalFetch
    }
  })

  test('Google OAuth rejects wrong audience issuer expiry and unverified email', async () => {
    const originalFetch = global.fetch
    const valid = {
      sub: 'g1', email: 'g@g.com', email_verified: 'true', iss: 'https://accounts.google.com',
      aud: 'test-google-client', exp: Math.floor(Date.now() / 1000) + 300,
    }
    try {
      for (const claims of [
        { ...valid, aud: 'another-client' },
        { ...valid, iss: 'https://example.com' },
        { ...valid, exp: Math.floor(Date.now() / 1000) - 1 },
        { ...valid, email_verified: 'false' },
      ]) {
        global.fetch = (async () => ({ ok: true, json: async () => claims })) as any
        const { service, userStore } = makeService()
        await assert.rejects(() => service.oauthLogin('google', { token: 'fake-token' }), /Invalid Google token/)
        assert.strictEqual(userStore.length, 0)
      }
    } finally {
      global.fetch = originalFetch
    }
  })

  test('OAuth email matching does not automatically link an existing account', async () => {
    const originalFetch = global.fetch
    global.fetch = (async () => ({ ok: true, json: async () => ({
      sub: 'g1', email: 'existing@t.com', email_verified: 'true', iss: 'https://accounts.google.com',
      aud: 'test-google-client', exp: Math.floor(Date.now() / 1000) + 300,
    }) })) as any
    try {
      const existing = makeUser(1, { email: 'existing@t.com' })
      const { service, userStore, identityStore } = makeService({ users: [existing] })
      await assert.rejects(() => service.oauthLogin('google', { token: 'fake-token' }), /link the provider explicitly/)
      assert.strictEqual(userStore.length, 1)
      assert.strictEqual(identityStore.length, 0)
    } finally {
      global.fetch = originalFetch
    }
  })

  test('OAuth login accepts a persisted provider identity', async () => {
    const originalFetch = global.fetch
    global.fetch = (async () => ({ ok: true, json: async () => ({
      sub: 'g1', email: 'new@t.com', email_verified: 'true', iss: 'https://accounts.google.com',
      aud: 'test-google-client', exp: Math.floor(Date.now() / 1000) + 300,
    }) })) as any
    try {
      const user = makeUser(1)
      const identity = { id: 1, provider: 'google', provider_user_id: 'g1', user_id: 1, user }
      const { service, identityStore } = makeService({ users: [user], identities: [identity] })
      const result = await service.oauthLogin('google', { token: 'fake-token' })
      assert.ok(result.access_token)
      assert.strictEqual(identityStore.length, 1)
    } finally {
      global.fetch = originalFetch
    }
  })

  test('Facebook OAuth requires app-bound valid metadata and a matching profile', async () => {
    const originalFetch = global.fetch
    const metadata = { is_valid: true, app_id: 'test-facebook-app', user_id: 'fb1', expires_at: Math.floor(Date.now() / 1000) + 300 }
    const profile = { id: 'fb1', name: 'Facebook User', email: 'fb@t.com' }
    try {
      for (const scenario of [
        { metadata, profile, expectedCalls: 2, ok: true },
        { metadata: { ...metadata, app_id: 'another-app' }, profile, expectedCalls: 1, ok: false },
        { metadata: { ...metadata, is_valid: false }, profile, expectedCalls: 1, ok: false },
        { metadata: { ...metadata, expires_at: Math.floor(Date.now() / 1000) - 1 }, profile, expectedCalls: 1, ok: false },
        { metadata, profile: { ...profile, id: 'fb2' }, expectedCalls: 2, ok: false },
      ]) {
        let calls = 0
        global.fetch = (async () => {
          const data = ++calls === 1 ? { data: scenario.metadata } : scenario.profile
          return { ok: true, json: async () => data }
        }) as any
        const { service, userStore } = makeService()
        if (scenario.ok) {
          const result = await service.oauthLogin('facebook', { token: 'fake-token' })
          assert.ok(result.access_token)
          assert.strictEqual(userStore[0].is_verified, false)
        } else {
          await assert.rejects(() => service.oauthLogin('facebook', { token: 'fake-token' }), /Invalid Facebook token/)
          assert.strictEqual(userStore.length, 0)
        }
        assert.strictEqual(calls, scenario.expectedCalls)
      }
    } finally {
      global.fetch = originalFetch
    }
  })
})
