import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { MediaMtxConfigurationException } from './exceptions/mediamtx.exception'
import { StreamingEndpointConfig } from './mediamtx.types'

export interface ResolvedMediaMtxConfig {
  enabled: boolean
  apiBaseUrl: string
  apiUsername?: string
  apiPassword?: string
  metricsUrl: string
  publicWebrtcBaseUrl: string
  publicHlsBaseUrl: string
  publicPlaybackBaseUrl: string
  publishBaseUrl: string
  requestTimeoutMs: number
  externalAuthEnabled: boolean
}

@Injectable()
export class MediaMtxConfigService {
  constructor(private readonly configService: ConfigService) {}

  isEnabled(): boolean {
    return this.configService.get<boolean>('mediamtx.enabled') ?? true
  }

  getRequestTimeoutMs(): number {
    const raw = this.configService.get<number>('mediamtx.requestTimeoutMs')
    if (!raw || Number.isNaN(raw)) return 5000
    return Math.min(Math.max(raw, 500), 30000)
  }

  getApiBaseUrl(): string {
    return (this.configService.get<string>('mediamtx.apiBaseUrl') ?? '').trim().replace(/\/+$/, '')
  }

  getMetricsUrl(): string {
    return (this.configService.get<string>('mediamtx.metricsUrl') ?? '').trim()
  }

  getExternalAuthUrl(): string {
    return (this.configService.get<string>('mediamtx.externalAuthUrl') ?? '').trim()
  }

  getHookSecret(): string {
    return (this.configService.get<string>('mediamtx.hookSecret') ?? '').trim()
  }

  hasAuthCredentials(): boolean {
    const user = (this.configService.get<string>('mediamtx.apiUsername') ?? '').trim()
    const pass = this.configService.get<string>('mediamtx.apiPassword') ?? ''
    return !!user || !!pass
  }

  getAuthHeader(): string | undefined {
    const user = (this.configService.get<string>('mediamtx.apiUsername') ?? '').trim()
    const pass = this.configService.get<string>('mediamtx.apiPassword') ?? ''
    if (!user && !pass) return undefined
    const token = Buffer.from(`${user}:${pass}`).toString('base64')
    return `Basic ${token}`
  }

  getIceServers(): Array<{ urls: string | string[]; username?: string; credential?: string }> {
    const raw = (this.configService.get<string>('mediamtx.webrtcIceServersJson') ?? '').trim()
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) return parsed.filter(Boolean)
      } catch { /* fall through */ }
    }
    const servers: Array<{ urls: string | string[]; username?: string; credential?: string }> = []
    const stun = (this.configService.get<string>('mediamtx.stunUrls') ?? '').split(',').map(s => s.trim()).filter(Boolean)
    for (const u of stun) servers.push({ urls: u })
    const turn = (this.configService.get<string>('mediamtx.turnUrls') ?? '').split(',').map(s => s.trim()).filter(Boolean)
    if (turn.length) {
      const username = (this.configService.get<string>('mediamtx.turnUsername') ?? '').trim() || undefined
      const credential = (this.configService.get<string>('mediamtx.turnCredential') ?? '').trim() || undefined
      servers.push({ urls: turn.length === 1 ? turn[0] : turn, ...(username ? { username } : {}), ...(credential ? { credential } : {}) })
    }
    return servers
  }

  getPublicEndpointConfig(): StreamingEndpointConfig {
    const apiBaseUrl = this.getApiBaseUrl()
    return {
      internalApiUrl: apiBaseUrl || null,
      publicWebrtcBaseUrl: this.nonEmpty('mediamtx.publicWebrtcBaseUrl'),
      publicHlsBaseUrl: this.nonEmpty('mediamtx.publicHlsBaseUrl'),
      publicPlaybackBaseUrl: this.nonEmpty('mediamtx.publicPlaybackBaseUrl'),
      publishBaseUrl: this.nonEmpty('mediamtx.publishBaseUrl'),
      metricsConfigured: !!this.getMetricsUrl(),
      externalAuthEnabled: !!this.configService.get<boolean>('mediamtx.externalAuthEnabled'),
    }
  }

  validateForUse(): ResolvedMediaMtxConfig {
    if (!this.isEnabled()) {
      throw new MediaMtxConfigurationException('MediaMTX integration is disabled')
    }
    const apiBaseUrl = this.getApiBaseUrl()
    if (!apiBaseUrl) {
      throw new MediaMtxConfigurationException('MEDIAMTX_API_URL is not configured')
    }
    if (!/^https?:\/\//i.test(apiBaseUrl)) {
      throw new MediaMtxConfigurationException('MEDIAMTX_API_URL must be an HTTP(S) URL')
    }
    const user = (this.configService.get<string>('mediamtx.apiUsername') ?? '').trim()
    const pass = this.configService.get<string>('mediamtx.apiPassword') ?? ''
    if ((user && !pass) || (!user && pass)) {
      throw new MediaMtxConfigurationException('MEDIAMTX_API_USERNAME and MEDIAMTX_API_PASSWORD must be set together')
    }
    const nodeEnv = (this.configService.get<string>('app.nodeEnv') || process.env.NODE_ENV || 'development').toLowerCase()
    const isSecureEnv = nodeEnv === 'production' || nodeEnv === 'staging'
    const externalAuthEnabled = !!this.configService.get<boolean>('mediamtx.externalAuthEnabled')
    const externalAuthUrl = this.getExternalAuthUrl()
    const hookSecret = this.getHookSecret()
    const corsOrigins = this.configService.get<string[]>('app.corsOrigins') ?? []

    if (isSecureEnv) {
      if (!externalAuthEnabled) throw new MediaMtxConfigurationException('MEDIAMTX_EXTERNAL_AUTH_ENABLED must be true in secure environments')
      if (!externalAuthUrl || !/^https?:\/\//i.test(externalAuthUrl)) throw new MediaMtxConfigurationException('MEDIAMTX_EXTERNAL_AUTH_URL must be a valid HTTP(S) URL in secure environments')
      if (!hookSecret) throw new MediaMtxConfigurationException('MEDIAMTX_HOOK_SECRET is required in secure environments')
      if (!this.nonEmpty('mediamtx.publicWebrtcBaseUrl')) throw new MediaMtxConfigurationException('MEDIAMTX_PUBLIC_WEBRTC_BASE_URL is required in secure environments')
      if (!this.nonEmpty('mediamtx.publicHlsBaseUrl')) throw new MediaMtxConfigurationException('MEDIAMTX_PUBLIC_HLS_BASE_URL is required in secure environments')
      if (!Array.isArray(corsOrigins) || !corsOrigins.filter(Boolean).length) throw new MediaMtxConfigurationException('CORS_ORIGINS must be configured in secure environments')
    } else if (externalAuthEnabled && !externalAuthUrl) {
      throw new MediaMtxConfigurationException('MEDIAMTX_EXTERNAL_AUTH_URL is required when MEDIAMTX_EXTERNAL_AUTH_ENABLED is true')
    }

    return {
      enabled: true,
      apiBaseUrl,
      apiUsername: user || undefined,
      apiPassword: pass || undefined,
      metricsUrl: this.getMetricsUrl(),
      publicWebrtcBaseUrl: this.nonEmpty('mediamtx.publicWebrtcBaseUrl') ?? '',
      publicHlsBaseUrl: this.nonEmpty('mediamtx.publicHlsBaseUrl') ?? '',
      publicPlaybackBaseUrl: this.nonEmpty('mediamtx.publicPlaybackBaseUrl') ?? '',
      publishBaseUrl: this.nonEmpty('mediamtx.publishBaseUrl') ?? '',
      requestTimeoutMs: this.getRequestTimeoutMs(),
      externalAuthEnabled,
    }
  }

  private nonEmpty(key: string): string | null {
    const value = (this.configService.get<string>(key) ?? '').trim()
    return value || null
  }
}
