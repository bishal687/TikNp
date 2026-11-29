import { ConfigService } from '@nestjs/config'

const FORBIDDEN_SECRETS = new Set([
  'change-in-production',
  'fallback-secret',
  'fallback-refresh-secret',
])

export function getAuthSecrets(config: ConfigService): { access: string; refresh: string } {
  const access = String(config.get('auth.jwtAccessSecret') ?? '').trim()
  const refresh = String(config.get('auth.jwtRefreshSecret') ?? '').trim()

  for (const [name, secret] of [['JWT_ACCESS_SECRET', access], ['JWT_REFRESH_SECRET', refresh]] as const) {
    if (secret.length < 32 || FORBIDDEN_SECRETS.has(secret) || /^(?:change-me|your-super-secret)/i.test(secret)) {
      throw new Error(`${name} must be a unique, unpredictable secret of at least 32 characters`)
    }
  }
  if (access === refresh) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different')
  }

  return { access, refresh }
}
