import { Injectable, Logger } from '@nestjs/common'
import { MediaMtxClient } from './mediamtx.client'
import { MediaMtxConfigService } from './mediamtx.config'
import { IceServerConfig, MediaMtxHealthCheck, StreamingEndpointConfig, StreamingIssue } from './mediamtx.types'
import {
  MediaMtxAuthenticationException,
  MediaMtxConfigurationException,
  MediaMtxTimeoutException,
} from './exceptions/mediamtx.exception'

@Injectable()
export class MediaMtxService {
  private readonly logger = new Logger(MediaMtxService.name)

  constructor(
    private readonly config: MediaMtxConfigService,
    private readonly client: MediaMtxClient,
  ) {}

  getEndpointConfiguration(): StreamingEndpointConfig {
    return {
      ...this.config.getPublicEndpointConfig(),
      iceServers: this.config.getIceServers(),
    }
  }

  getIceServers(): IceServerConfig[] {
    return this.config.getIceServers()
  }

  async checkHealth(): Promise<MediaMtxHealthCheck> {
    const checkedAt = new Date().toISOString()

    if (!this.config.isEnabled()) {
      return this.result('disabled', 'disabled', false, 'MediaMTX integration is disabled', checkedAt)
    }

    let cfg
    try {
      cfg = this.config.validateForUse()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'MediaMTX configuration is invalid'
      this.logger.warn(`MediaMTX configuration error: ${message}`)
      return this.result('degraded', 'configuration_error', false, message, checkedAt)
    }

    try {
      const probe = await this.client.probe('/v3/config/global/get')
      if (probe.status === 401 || probe.status === 403) {
        return this.result('degraded', 'authentication_failure', false, 'MediaMTX authentication failed', checkedAt, probe.latencyMs, cfg.apiBaseUrl)
      }
      if (!probe.ok) {
        return this.result('unhealthy', 'unavailable', false, `MediaMTX API returned status ${probe.status ?? 'unknown'}`, checkedAt, probe.latencyMs, cfg.apiBaseUrl)
      }
      return this.result('healthy', 'reachable', true, 'MediaMTX API reachable', checkedAt, probe.latencyMs, cfg.apiBaseUrl)
    } catch (error) {
      if (error instanceof MediaMtxAuthenticationException) {
        return this.result('degraded', 'authentication_failure', false, 'MediaMTX authentication failed', checkedAt, undefined, cfg.apiBaseUrl)
      }
      if (error instanceof MediaMtxTimeoutException) {
        return this.result('unhealthy', 'network_timeout', false, 'MediaMTX request timed out', checkedAt, undefined, cfg.apiBaseUrl)
      }
      if (error instanceof MediaMtxConfigurationException) {
        return this.result('degraded', 'configuration_error', false, error.message, checkedAt, undefined, cfg.apiBaseUrl)
      }
      return this.result('unhealthy', 'unavailable', false, 'MediaMTX unavailable', checkedAt, undefined, cfg.apiBaseUrl)
    }
  }

  async getServiceInfo(): Promise<Record<string, unknown> | null> {
    const health = await this.checkHealth()
    if (!health.reachable) return null
    try {
      const res = await this.client.get<Record<string, unknown>>('/v3/config/global/get')
      return res.data ?? {}
    } catch {
      return null
    }
  }

  async probeMediaServer(): Promise<{
    reachable: boolean
    provider: 'mediamtx'
    apiUrl: string
    activePathsCount: number
    activePathNames: string[]
    latencyMs: number | null
    checkedAt: string
    detail: string
  }> {
    const endpoints = this.getEndpointConfiguration()
    const health = await this.checkHealth()
    let activePathNames: string[] = []
    if (health.reachable) {
      try {
        const list = await this.client.getPathsList()
        const items = Array.isArray(list?.items) ? list.items : []
        activePathNames = items
          .map((p: any) => String(p?.name ?? ''))
          .filter((name: string) => name.length > 0)
          .slice(0, 100)
      } catch {
        activePathNames = []
      }
    }
    return {
      reachable: health.reachable,
      provider: 'mediamtx',
      apiUrl: endpoints.internalApiUrl ?? '',
      activePathsCount: activePathNames.length,
      activePathNames,
      latencyMs: health.latencyMs ?? null,
      checkedAt: health.checkedAt,
      detail: health.message,
    }
  }

async isPathPublishing(path: string): Promise<{ known: boolean; publishing: boolean; detail?: string }> {
    if (!this.config.isEnabled()) return { known: false, publishing: false, detail: 'disabled' }
    try {
      const direct = await this.client.get<any>(`/v3/paths/get/${encodeURIComponent(path)}`).catch(() => null)
      if (direct?.ok && direct.data) {
        const p = direct.data
        const ready = !!(p.ready || p.sourceReady || p.source)
        return { known: true, publishing: ready }
      }
      const list = await this.client.getPathsList().catch(() => null)
      const items = list?.items || list?.item || []
      if (Array.isArray(items)) {
        const found = items.find((p: any) => p?.name === path)
        if (found) return { known: true, publishing: !!(found.ready || found.sourceReady || found.source) }
      }
      return { known: true, publishing: false }
    } catch (e: any) {
      return { known: false, publishing: false, detail: e?.message || 'unavailable' }
    }
  }

  async deletePath(path: string): Promise<{ success: boolean; detail?: string }> {
    if (!this.config.isEnabled()) return { success: false, detail: 'disabled' }
    try {
      await this.client.deletePath(path)
      return { success: true }
    } catch (e: any) {
      this.logger.warn(`Failed to delete MediaMTX path ${path}: ${e?.message || e}`)
      return { success: false, detail: e?.message || 'unavailable' }
    }
  }

  async getWebRTCSessions(): Promise<any[]> {
    if (!this.config.isEnabled()) return []
    try {
      return await this.client.getWebRTCSessions()
    } catch (e: any) {
      this.logger.warn(`Failed to get WebRTC sessions: ${e?.message || e}`)
      return []
    }
  }

  async kickWebRTCSession(sessionId: string): Promise<{ success: boolean; detail?: string }> {
    if (!this.config.isEnabled()) return { success: false, detail: 'disabled' }
    try {
      await this.client.kickWebRTCSession(sessionId)
      return { success: true }
    } catch (e: any) {
      this.logger.warn(`Failed to kick WebRTC session ${sessionId}: ${e?.message || e}`)
      return { success: false, detail: e?.message || 'unavailable' }
    }
  }

  private result(
    status: 'healthy' | 'degraded' | 'unhealthy' | 'disabled',
    issue: StreamingIssue,
    reachable: boolean,
    message: string,
    checkedAt: string,
    latencyMs?: number,
    apiBaseUrl?: string,
  ): MediaMtxHealthCheck {
    return {
      status,
      issue,
      reachable,
      message,
      checkedAt,
      ...(typeof latencyMs === 'number' ? { latencyMs } : {}),
      ...(apiBaseUrl ? { api: { endpoint: apiBaseUrl } } : {}),
    }
  }
}
