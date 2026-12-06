import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  Logger,
  Optional,
  ServiceUnavailableException,
  OnModuleDestroy,
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, IsNull } from 'typeorm'
import * as bcrypt from 'bcryptjs'
import * as crypto from 'node:crypto'
import Redis from 'ioredis'
import { User } from '../../users/entities/user.entity'
import { RefreshToken } from '../entities/refresh-token.entity'
import { OAuthIdentity } from '../entities/oauth-identity.entity'
import { getAuthSecrets } from '../auth-secrets'

export interface JwtPayload {
  sub: number
  publicId: string
  username: string
  jti?: string
  purpose?: 'access' | 'live-read'
  sessionId?: string
  mediaPath?: string
}

@Injectable()
export class AuthService implements OnModuleDestroy {
  private readonly logger = new Logger(AuthService.name)
  private readonly redis: Redis
  private readonly ownsRedis: boolean

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
    @Optional() redis?: Redis,
  ) {
    getAuthSecrets(this.configService)
    this.parseExpiry(String(this.configService.get('auth.jwtAccessExpiresIn') ?? '15m'))
    this.parseExpiry(String(this.configService.get('auth.jwtRefreshExpiresIn') ?? '7d'))

    const redisConfig = this.configService.get('redis') as { host: string; port: number; password?: string } | undefined
    if (!redisConfig && !redis) throw new BadRequestException('Redis is not configured.')
    this.ownsRedis = !redis
    if (redis) {
      this.redis = redis
    } else if (redisConfig) {
      this.redis = new Redis({ host: redisConfig.host, port: redisConfig.port, password: redisConfig.password, lazyConnect: true, maxRetriesPerRequest: 2 })
      this.redis.on('error', (err) => {
        this.logger.error('Authentication Redis error; requests fail closed until recovery', err.message)
      })
      void this.redis.connect().catch((err) => {
        this.logger.error('Redis connection failed; authentication safeguards are unavailable', err?.message ?? err)
      })
    }
  }

  onModuleDestroy(): void {
    if (this.ownsRedis) this.redis.disconnect()
  }

  /* ------------------------------------------------------------------ */
  /* Registration                                                       */
  /* ------------------------------------------------------------------ */

  async register(data: { fullName: string; username?: string; email?: string; phoneNumber?: string; password: string; dateOfBirth?: string }) {
    const username = String(data.username ?? '').trim().toLowerCase()
    if (!/^[a-z0-9_]{3,30}$/.test(username)) {
      throw new BadRequestException('Invalid username. Use 3-30 lowercase letters, numbers, underscores.')
    }

    const existingUsername = await this.userRepository.findOne({ where: { username } })
    if (existingUsername) throw new BadRequestException('Username already taken')

    if (data.email) {
      const existingEmail = await this.userRepository.findOne({ where: { email: data.email.toLowerCase() } })
      if (existingEmail) throw new BadRequestException('Email already registered')
    }
    if (data.phoneNumber) {
      const existingPhone = await this.userRepository.findOne({ where: { phone_number: data.phoneNumber } })
      if (existingPhone) throw new BadRequestException('Phone number already registered')
    }

    let dob: Date | null = null
    if (data.dateOfBirth) {
      dob = new Date(data.dateOfBirth)
      if (isNaN(dob.getTime())) throw new BadRequestException('Invalid date of birth')
      const age = (Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)
      if (age < 13) throw new BadRequestException('You must be at least 13 years old')
    }

    const hashed = await bcrypt.hash(data.password, 12)
    const user = this.userRepository.create({
      full_name: data.fullName ?? null,
      username,
      email: data.email ? data.email.toLowerCase() : null,
      phone_number: data.phoneNumber ?? null,
      password: hashed,
      date_of_birth: dob,
      account_status: 'active',
      auth_provider: 'email',
    })
    const saved = await this.userRepository.save(user)
    const tokens = await this.generateTokens(saved)
    return { user: this.toSafeUser(saved), ...tokens }
  }

  /* ------------------------------------------------------------------ */
  /* Login                                                             */
  /* ------------------------------------------------------------------ */

  async login(identifier: string, password: string) {
    const normalizedIdentifier = String(identifier ?? '').trim().toLowerCase()
    const lockKey = `auth:lockout:${normalizedIdentifier}`

    let attempts: number
    try {
      attempts = Number(await this.redis.get(lockKey) ?? 0)
    } catch (err) {
      this.logger.error('Login lockout check failed; rejecting request', (err as Error)?.message ?? err)
      throw new ServiceUnavailableException('Authentication is temporarily unavailable')
    }
    if (attempts >= 5) {
      throw new BadRequestException('Too many failed login attempts. Try again in 1 minute.')
    }

    const user = await this.userRepository.findOne({
      where: [{ username: normalizedIdentifier }, { email: normalizedIdentifier }, { phone_number: identifier }],
    })
    const valid = !!user && !user.deleted_at && await bcrypt.compare(password, user.password)
    if (!user || !valid) {
      await this.recordFailedAttempt(lockKey)
      throw new UnauthorizedException('Invalid credentials')
    }
    this.assertActiveAccount(user)

    try { await this.redis.del(lockKey) } catch (err) {
      this.logger.warn('Failed to clear login lockout after successful authentication', (err as Error)?.message ?? err)
    }

    user.last_login_at = new Date()
    await this.userRepository.save(user)

    const tokens = await this.generateTokens(user)
    return { user: this.toSafeUser(user), ...tokens }
  }

  /* ------------------------------------------------------------------ */
  /* Tokens                                                            */
  /* ------------------------------------------------------------------ */

  async generateTokens(user: User) {
    this.assertActiveAccount(user)
    return this.createTokens(user, this.refreshTokenRepository)
  }

  async refresh(refreshToken: string) {
    const { refresh } = getAuthSecrets(this.configService)
    let payload: JwtPayload
    try {
      payload = this.jwtService.verify(refreshToken, { secret: refresh }) as JwtPayload
    } catch {
      throw new UnauthorizedException('Invalid refresh token')
    }
    if (payload.purpose !== 'access') throw new UnauthorizedException('Invalid refresh token purpose')

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    const result = await this.dataSource.transaction(async (manager) => {
      const repository = manager.getRepository(RefreshToken)
      const stored = await repository.findOne({
        where: { token_hash: tokenHash },
        lock: { mode: 'pessimistic_write' },
      })
      if (!stored || stored.revoked) {
        await repository.update({ user_id: payload.sub }, { revoked: true })
        return { replay: true as const }
      }
      if (new Date(stored.expires_at) < new Date()) {
        throw new UnauthorizedException('Refresh token expired')
      }

      const user = await manager.getRepository(User).findOne({ where: { id: payload.sub, deleted_at: IsNull() } })
      if (!user) throw new UnauthorizedException('User not found')
      this.assertActiveAccount(user)

      stored.revoked = true
      await repository.save(stored)
      return { replay: false as const, tokens: await this.createTokens(user, repository) }
    })
    if (result.replay) {
      throw new UnauthorizedException('Refresh token reuse detected. All sessions revoked.')
    }
    return result.tokens
  }

  private async createTokens(user: User, repository: Repository<RefreshToken>) {
    const secrets = getAuthSecrets(this.configService)
    const accessExpiresIn = String(this.configService.get('auth.jwtAccessExpiresIn') ?? '15m')
    const refreshExpiresIn = String(this.configService.get('auth.jwtRefreshExpiresIn') ?? '7d')
    const payload: JwtPayload = { sub: user.id, publicId: user.public_id, username: user.username, jti: crypto.randomUUID(), purpose: 'access' }
    const accessToken = this.jwtService.sign(payload, { secret: secrets.access, expiresIn: Math.floor(this.parseExpiry(accessExpiresIn) / 1000) })
    const refreshToken = this.jwtService.sign(payload, { secret: secrets.refresh, expiresIn: Math.floor(this.parseExpiry(refreshExpiresIn) / 1000) })

    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
    const expiresAt = new Date(Date.now() + this.parseExpiry(refreshExpiresIn))
    await repository.save(repository.create({
      user_id: user.id,
      token_hash: tokenHash,
      expires_at: expiresAt,
      revoked: false,
    }))

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: accessExpiresIn,
      token_type: 'Bearer',
    }
  }

  async logout(refreshToken?: string) {
    if (refreshToken) {
      const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex')
      await this.refreshTokenRepository.update({ token_hash: tokenHash }, { revoked: true })
    }
    return { success: true }
  }

  async findUserById(userId: number): Promise<User | null> {
    const user = await this.userRepository.findOne({ where: { id: userId, deleted_at: IsNull() } })
    // Deactivated accounts may still authenticate so they can sign back in and reactivate.
    if (!user || !['active', 'deactivated'].includes(user.account_status)) return null
    return user
  }

  async me(userId: number) {
    const user = await this.findUserById(userId)
    if (!user) throw new NotFoundException('User not found')
    return this.toSafeUser(user)
  }

  /* ------------------------------------------------------------------ */
  /* Device sessions (refresh-token backed)                            */
  /* ------------------------------------------------------------------ */

  async listSessions(userId: number) {
    const rows = await this.refreshTokenRepository.find({
      where: { user_id: userId, revoked: false },
      order: { created_at: 'DESC' },
    })
    const now = Date.now()
    const active = rows.filter((r) => r.expires_at.getTime() > now)
    return {
      sessions: active.map((r, index) => ({
        id: r.public_id,
        device: 'Web session',
        createdAt: r.created_at,
        lastActiveAt: r.created_at,
        current: index === 0,
      })),
    }
  }

  async revokeSession(userId: number, sessionPublicId: string) {
    const row = await this.refreshTokenRepository.findOne({
      where: { public_id: sessionPublicId, user_id: userId },
    })
    if (!row) throw new NotFoundException('Session not found')
    if (!row.revoked) {
      row.revoked = true
      await this.refreshTokenRepository.save(row)
    }
    return { ok: true }
  }

  async logoutAll(userId: number) {
    const result = await this.refreshTokenRepository.update(
      { user_id: userId, revoked: false },
      { revoked: true },
    )
    return { ok: true, revokedCount: result.affected ?? 0 }
  }

  /* ------------------------------------------------------------------ */
  /* Password reset                                                    */
  /* ------------------------------------------------------------------ */

  async forgotPassword(email: string) {
    const user = await this.userRepository.findOne({ where: { email: email.toLowerCase(), deleted_at: IsNull() } })
    if (!user) {
      // Don't reveal whether email exists
      return { success: true, message: 'If the email exists, a reset link has been sent.' }
    }
    const token = crypto.randomBytes(32).toString('hex')
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    await this.redis.set(`auth:reset:${tokenHash}`, String(user.id), 'EX', 3600)
    // In production, send email with token. Here we return token only in dev.
    const isDev = process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_OTP === 'true'
    return {
      success: true,
      message: 'If the email exists, a reset link has been sent.',
      ...(isDev ? { resetToken: token } : {}),
    }
  }

  async resetPassword(token: string, newPassword: string) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
    const userId = await this.redis.get(`auth:reset:${tokenHash}`)
    if (!userId) throw new BadRequestException('Invalid or expired reset token')
    const user = await this.userRepository.findOne({ where: { id: parseInt(userId, 10), deleted_at: IsNull() } })
    if (!user) throw new NotFoundException('User not found')
    user.password = await bcrypt.hash(newPassword, 12)
    await this.userRepository.save(user)
    await this.redis.del(`auth:reset:${tokenHash}`)
    // Revoke all refresh tokens
    await this.refreshTokenRepository.update({ user_id: user.id }, { revoked: true })
    return { success: true, message: 'Password reset successful.' }
  }

  /* ------------------------------------------------------------------ */
  /* Email verification                                                */
  /* ------------------------------------------------------------------ */

  async sendEmailVerification(email: string) {
    const user = await this.userRepository.findOne({
      where: { email: String(email ?? '').trim().toLowerCase(), deleted_at: IsNull() },
    })
    if (!user || !user.email) {
      return { success: true, message: 'If the account exists, a verification code was sent.' }
    }
    // Throttle: max 3 per 10 minutes
    const throttleKey = `auth:emailverify:throttle:${user.id}`
    const count = await this.redis.incr(throttleKey)
    if (count === 1) await this.redis.expire(throttleKey, 600)
    if (count > 3) throw new BadRequestException('Too many verification requests. Try again later.')
    const code = String(Math.floor(100000 + Math.random() * 900000))
    await this.redis.set(`auth:emailverify:${user.id}`, code, 'EX', 600)
    const dev = process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_OTP === 'true'
    return { success: true, message: 'Verification code sent.', ...(dev ? { code } : {}) }
  }

  async verifyEmail(email: string, code: string) {
    const user = await this.userRepository.findOne({
      where: { email: String(email ?? '').trim().toLowerCase(), deleted_at: IsNull() },
    })
    if (!user) throw new BadRequestException('Invalid or expired code')
    const attemptKey = `auth:emailverify:attempts:${user.id}`
    const attempts = await this.redis.incr(attemptKey)
    if (attempts === 1) await this.redis.expire(attemptKey, 600)
    if (attempts > 5) throw new BadRequestException('Too many attempts. Try again later.')
    const stored = await this.redis.get(`auth:emailverify:${user.id}`)
    if (!stored || stored !== code) throw new BadRequestException('Invalid or expired code')
    await this.redis.del(`auth:emailverify:${user.id}`)
    await this.redis.del(attemptKey)
    await this.userRepository.update({ id: user.id }, { email_verified_at: new Date(), is_verified: true })
    return { success: true, message: 'Email verified.' }
  }

  /* ------------------------------------------------------------------ */
  /* Phone verification (OTP)                                          */
  /* ------------------------------------------------------------------ */

  async sendPhoneOtp(phoneNumber: string) {
    const throttleKey = `auth:phoneotp:throttle:${phoneNumber}`
    const count = await this.redis.incr(throttleKey)
    if (count === 1) await this.redis.expire(throttleKey, 60)
    if (count > 3) throw new BadRequestException('Too many OTP requests. Try again later.')
    const code = String(Math.floor(100000 + Math.random() * 900000))
    await this.redis.set(`auth:phoneotp:${phoneNumber}`, code, 'EX', 300)
    const dev = process.env.NODE_ENV === 'development' && process.env.ALLOW_DEV_OTP === 'true'
    return { success: true, message: 'OTP sent.', ...(dev ? { otp: code } : {}) }
  }

  async verifyPhoneOtp(phoneNumber: string, code: string) {
    const attemptKey = `auth:phoneotp:attempts:${phoneNumber}`
    const attempts = await this.redis.incr(attemptKey)
    if (attempts === 1) await this.redis.expire(attemptKey, 300)
    if (attempts > 5) throw new BadRequestException('Too many attempts. Try again later.')
    const stored = await this.redis.get(`auth:phoneotp:${phoneNumber}`)
    if (!stored || stored !== code) throw new BadRequestException('Invalid or expired OTP')
    await this.redis.del(`auth:phoneotp:${phoneNumber}`)
    await this.redis.del(attemptKey)
    const user = await this.userRepository.findOne({ where: { phone_number: phoneNumber, deleted_at: IsNull() } })
    if (user) {
      user.phone_verified_at = new Date()
      await this.userRepository.save(user)
    }
    return { success: true, message: 'Phone verified.' }
  }

  /* ------------------------------------------------------------------ */
  /* OAuth                                                              */
  /* ------------------------------------------------------------------ */

  async oauthLogin(provider: 'google' | 'facebook', data: { token?: string }) {
    if (!data.token) throw new BadRequestException('Provider token is required')
    const profile = provider === 'google'
      ? await this.verifyGoogleToken(data.token)
      : await this.verifyFacebookToken(data.token)

    const identities = this.dataSource.getRepository(OAuthIdentity)
    const identity = await identities.findOne({
      where: { provider, provider_user_id: profile.id },
      relations: { user: true },
    })
    if (identity?.user) {
      this.assertActiveAccount(identity.user)
      const tokens = await this.generateTokens(identity.user)
      return { user: this.toSafeUser(identity.user), ...tokens }
    }

    if (profile.email && await this.userRepository.findOne({ where: { email: profile.email.toLowerCase(), deleted_at: IsNull() } })) {
      throw new ConflictException('An account already uses this email. Sign in and link the provider explicitly.')
    }

    const user = await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User)
      const baseUsername = (profile.email?.split('@')[0] ?? `${provider}_${profile.id}`).toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24)
      const candidate = baseUsername.length < 3 ? `${provider}_${baseUsername}` : baseUsername || `${provider}_${profile.id}`
      let username = candidate
      let suffix = 1
      while (await users.findOne({ where: { username } })) username = `${candidate.slice(0, 24 - String(suffix).length)}${suffix++}`
      const saved = await users.save(users.create({
        full_name: profile.name ?? null,
        username,
        email: profile.email ? profile.email.toLowerCase() : null,
        password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
        account_status: 'active',
        auth_provider: provider,
        is_verified: provider === 'google',
        email_verified_at: provider === 'google' && profile.email ? new Date() : null,
      }))
      await manager.getRepository(OAuthIdentity).save(manager.getRepository(OAuthIdentity).create({
        user_id: saved.id,
        provider,
        provider_user_id: profile.id,
      }))
      return saved
    })

    const tokens = await this.generateTokens(user)
    return { user: this.toSafeUser(user), ...tokens }
  }

  private async verifyGoogleToken(token: string): Promise<{ id: string; email?: string; name?: string; avatarUrl?: string }> {
    const clientIds = String(this.configService.get('auth.googleClientId') ?? '').split(',').map((value) => value.trim()).filter(Boolean)
    if (!clientIds.length) throw new ServiceUnavailableException('Google sign-in is not configured')
    try {
      const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token)}`, {
        signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) throw new Error('invalid response')
      const data = await res.json()
      const audiences = Array.isArray(data.aud) ? data.aud : [data.aud]
      if (
        typeof data.sub !== 'string' || !data.sub
        || !['accounts.google.com', 'https://accounts.google.com'].includes(data.iss)
        || !audiences.some((audience: unknown) => typeof audience === 'string' && clientIds.includes(audience))
        || !Number.isFinite(Number(data.exp)) || Number(data.exp) * 1000 <= Date.now()
        || (data.email_verified !== 'true' && data.email_verified !== true)
        || (data.email !== undefined && typeof data.email !== 'string')
      ) throw new Error('invalid claims')
      return { id: data.sub, email: data.email, name: data.name, avatarUrl: data.picture }
    } catch {
      throw new UnauthorizedException('Invalid Google token')
    }
  }

  private async verifyFacebookToken(token: string): Promise<{ id: string; email?: string; name?: string; avatarUrl?: string }> {
    const appId = String(this.configService.get('auth.facebookAppId') ?? '').trim()
    const appSecret = String(this.configService.get('auth.facebookAppSecret') ?? '').trim()
    const version = String(this.configService.get('auth.facebookGraphVersion') ?? 'v22.0')
    if (!appId || !appSecret || !/^v\d+\.\d+$/.test(version)) {
      throw new ServiceUnavailableException('Facebook sign-in is not configured')
    }
    try {
      const debugUrl = new URL(`https://graph.facebook.com/${version}/debug_token`)
      debugUrl.searchParams.set('input_token', token)
      debugUrl.searchParams.set('access_token', `${appId}|${appSecret}`)
      const debugResponse = await fetch(debugUrl, { signal: AbortSignal.timeout(5000) })
      if (!debugResponse.ok) throw new Error('invalid debug response')
      const debug = await debugResponse.json()
      const metadata = debug?.data
      if (
        !metadata || metadata.is_valid !== true || metadata.app_id !== appId
        || typeof metadata.user_id !== 'string' || !metadata.user_id
        || !Number.isFinite(Number(metadata.expires_at)) || Number(metadata.expires_at) * 1000 <= Date.now()
      ) throw new Error('invalid token metadata')

      const profileUrl = new URL(`https://graph.facebook.com/${version}/me`)
      profileUrl.searchParams.set('fields', 'id,name,email,picture')
      profileUrl.searchParams.set('access_token', token)
      const profileResponse = await fetch(profileUrl, { signal: AbortSignal.timeout(5000) })
      if (!profileResponse.ok) throw new Error('invalid profile response')
      const data = await profileResponse.json()
      if (data.id !== metadata.user_id) throw new Error('identity mismatch')
      return { id: data.id, email: data.email, name: data.name, avatarUrl: data.picture?.data?.url }
    } catch {
      throw new UnauthorizedException('Invalid Facebook token')
    }
  }

  /* ------------------------------------------------------------------ */
  /* Helpers                                                           */
  /* ------------------------------------------------------------------ */

  private async recordFailedAttempt(key: string): Promise<void> {
    try {
      await this.redis.eval(
        'local n = redis.call("INCR", KEYS[1]); if n == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end; return n',
        1,
        key,
        '60',
      )
    } catch (err) {
      this.logger.error('Failed to record login attempt; rejecting request', (err as Error)?.message ?? err)
      throw new ServiceUnavailableException('Authentication is temporarily unavailable')
    }
  }

  private assertActiveAccount(user: User): void {
    if (user.deleted_at || !['active', 'deactivated'].includes(user.account_status)) {
      throw new UnauthorizedException('Account is not active')
    }
  }

  private toSafeUser(user: User) {
    const { password, ...rest } = user
    return rest
  }

  private parseExpiry(exp: string): number {
    const m = exp.match(/^(\d+)([smhd])$/)
    if (!m) throw new Error('JWT expiry must use seconds, minutes, hours, or days')
    const n = parseInt(m[1], 10)
    if (!Number.isSafeInteger(n) || n < 1) throw new Error('JWT expiry must be positive')
    const unit = m[2]
    const mult: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 }
    return n * (mult[unit] ?? 86400000)
  }
}
