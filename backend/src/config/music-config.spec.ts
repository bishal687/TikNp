import { musicConfig } from './index'

const MUSIC_ENV_KEYS = [
  'MUSIC_ENABLED',
  'MUSIC_REQUEST_TIMEOUT_MS',
  'MUSIC_CACHE_TTL_SECONDS',
  'MUSIC_USER_AGENT',
] as const
const originalEnv = Object.fromEntries(MUSIC_ENV_KEYS.map((key) => [key, process.env[key]]))

describe('musicConfig', () => {
  beforeEach(() => {
    for (const key of MUSIC_ENV_KEYS) delete process.env[key]
  })

  afterEach(() => {
    for (const key of MUSIC_ENV_KEYS) {
      const value = originalEnv[key]
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  it('provides safe defaults without credentials', () => {
    expect(musicConfig()).toEqual({
      enabled: true,
      requestTimeoutMs: 8000,
      cacheTtlSeconds: 600,
      userAgent: 'TikNP/1.0 (Wikimedia Commons music catalog; self-hosted application)',
    })
  })

  it('clamps provider timeouts and cache TTLs', () => {
    process.env.MUSIC_REQUEST_TIMEOUT_MS = '10'
    process.env.MUSIC_CACHE_TTL_SECONDS = '0'
    expect(musicConfig()).toMatchObject({
      requestTimeoutMs: 1000,
      cacheTtlSeconds: 1,
    })

    process.env.MUSIC_REQUEST_TIMEOUT_MS = '999999'
    process.env.MUSIC_CACHE_TTL_SECONDS = '999999'
    expect(musicConfig()).toMatchObject({
      requestTimeoutMs: 20_000,
      cacheTtlSeconds: 86_400,
    })
  })

  it('falls back from invalid numbers and supports explicit configuration', () => {
    process.env.MUSIC_REQUEST_TIMEOUT_MS = 'invalid'
    process.env.MUSIC_CACHE_TTL_SECONDS = 'invalid'
    process.env.MUSIC_ENABLED = 'false'
    process.env.MUSIC_USER_AGENT = '  Custom descriptive agent  '
    expect(musicConfig()).toEqual({
      enabled: false,
      requestTimeoutMs: 8000,
      cacheTtlSeconds: 600,
      userAgent: 'Custom descriptive agent',
    })
  })
})
