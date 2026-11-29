import { Injectable, Logger } from '@nestjs/common'
import { MediaMtxConfigService } from './mediamtx.config'
import {
  MediaMtxAuthenticationException,
  MediaMtxTimeoutException,
  MediaMtxUnavailableException,
} from './exceptions/mediamtx.exception'

export interface MediaMtxResponse<T = unknown> {
  status: number
  ok: boolean
  data?: T
}

@Injectable()
export class MediaMtxClient {
  private readonly logger = new Logger(MediaMtxClient.name)

  constructor(private readonly config: MediaMtxConfigService) {}

  async get<T = unknown>(path: string): Promise<MediaMtxResponse<T>> {
    const cfg = this.config.validateForUse()
    const url = this.buildUrl(cfg.apiBaseUrl, path)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), cfg.requestTimeoutMs)
    const started = Date.now()

    try {
      const headers: Record<string, string> = { accept: 'application/json' }
      const auth = this.config.getAuthHeader()
      if (auth) headers.authorization = auth

      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: controller.signal,
      })

      const latencyMs = Date.now() - started
      if (response.status === 401 || response.status === 403) {
        this.logger.warn(`MediaMTX authentication/authorization failure (status=${response.status}, latencyMs=${latencyMs})`)
        throw new MediaMtxAuthenticationException('MediaMTX API authentication failed')
      }
      if (!response.ok) {
        this.logger.warn(`MediaMTX API returned non-OK status=${response.status} latencyMs=${latencyMs}`)
        throw new MediaMtxUnavailableException(`MediaMTX API returned status ${response.status}`)
      }

      let data: T | undefined
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        data = (await response.json()) as T
      }
      return { status: response.status, ok: true, data }
    } catch (error) {
      if (error instanceof MediaMtxAuthenticationException || error instanceof MediaMtxUnavailableException) {
        throw error
      }
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(`MediaMTX request timed out after ${cfg.requestTimeoutMs}ms`)
        throw new MediaMtxTimeoutException('MediaMTX API request timed out')
      }
      const message = error instanceof Error ? error.message : 'unknown error'
      this.logger.warn(`MediaMTX request failed: ${message}`)
      throw new MediaMtxUnavailableException('Unable to reach MediaMTX API')
    } finally {
      clearTimeout(timeout)
    }
  }

  async probe(path: string): Promise<{ ok: boolean; status?: number; latencyMs: number }> {
    const cfg = this.config.validateForUse()
    const url = this.buildUrl(cfg.apiBaseUrl, path)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), cfg.requestTimeoutMs)
    const started = Date.now()
    try {
      const headers: Record<string, string> = { accept: 'application/json' }
      const auth = this.config.getAuthHeader()
      if (auth) headers.authorization = auth
      const response = await fetch(url, { method: 'GET', headers, signal: controller.signal })
      return { ok: response.ok, status: response.status, latencyMs: Date.now() - started }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new MediaMtxTimeoutException('MediaMTX API request timed out')
      }
      throw new MediaMtxUnavailableException('Unable to reach MediaMTX API')
    } finally {
      clearTimeout(timeout)
    }
  }

  async getPathsList(): Promise<any> {
    const res = await this.get<any>('/v3/paths/list')
    return res.data ?? null
  }

async getPath(name: string): Promise<any> {
    const encoded = encodeURIComponent(name)
    const res = await this.get<any>(`/v3/paths/get/${encoded}`)
    return res.data ?? null
  }

  async deletePath(name: string): Promise<MediaMtxResponse<any>> {
    const encoded = encodeURIComponent(name)
    const cfg = this.config.validateForUse()
    const url = this.buildUrl(cfg.apiBaseUrl, `/v3/paths/delete/${encoded}`)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), cfg.requestTimeoutMs)
    const started = Date.now()

    try {
      const headers: Record<string, string> = { accept: 'application/json' }
      const auth = this.config.getAuthHeader()
      if (auth) headers.authorization = auth

      const response = await fetch(url, {
        method: 'DELETE',
        headers,
        signal: controller.signal,
      })

      const latencyMs = Date.now() - started
      if (response.status === 401 || response.status === 403) {
        this.logger.warn(`MediaMTX authentication/authorization failure (status=${response.status}, latencyMs=${latencyMs})`)
        throw new MediaMtxAuthenticationException('MediaMTX API authentication failed')
      }
      if (!response.ok) {
        this.logger.warn(`MediaMTX API returned non-OK status=${response.status} latencyMs=${latencyMs}`)
        throw new MediaMtxUnavailableException(`MediaMTX API returned status ${response.status}`)
      }

      let data: any
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        data = (await response.json()) as any
      }
      return { status: response.status, ok: true, data }
    } catch (error) {
      if (error instanceof MediaMtxAuthenticationException || error instanceof MediaMtxUnavailableException) {
        throw error
      }
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(`MediaMTX request timed out after ${cfg.requestTimeoutMs}ms`)
        throw new MediaMtxTimeoutException('MediaMTX API request timed out')
      }
      const message = error instanceof Error ? error.message : 'unknown error'
      this.logger.warn(`MediaMTX request failed: ${message}`)
      throw new MediaMtxUnavailableException('Unable to reach MediaMTX API')
    } finally {
      clearTimeout(timeout)
    }
  }

private buildUrl(baseUrl: string, path: string): string {
    const normalized = path.startsWith('/') ? path : `/${path}`
    return `${baseUrl}${normalized}`
  }

  async getWebRTCSessions(): Promise<any[]> {
    const res = await this.get<any>('/v3/webrtc/sessions/list')
    return res.data?.items || []
  }

  async kickWebRTCSession(sessionId: string): Promise<MediaMtxResponse<any>> {
    const cfg = this.config.validateForUse()
    const url = this.buildUrl(cfg.apiBaseUrl, `/v3/webrtc/sessions/kick/${encodeURIComponent(sessionId)}`)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), cfg.requestTimeoutMs)
    const started = Date.now()

    try {
      const headers: Record<string, string> = { accept: 'application/json' }
      const auth = this.config.getAuthHeader()
      if (auth) headers.authorization = auth

      const response = await fetch(url, {
        method: 'POST',
        headers,
        signal: controller.signal,
      })

      const latencyMs = Date.now() - started
      if (response.status === 401 || response.status === 403) {
        this.logger.warn(`MediaMTX authentication/authorization failure (status=${response.status}, latencyMs=${latencyMs})`)
        throw new MediaMtxAuthenticationException('MediaMTX API authentication failed')
      }
      if (!response.ok) {
        this.logger.warn(`MediaMTX API returned non-OK status=${response.status} latencyMs=${latencyMs}`)
        throw new MediaMtxUnavailableException(`MediaMTX API returned status ${response.status}`)
      }

      let data: any
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        data = (await response.json()) as any
      }
      return { status: response.status, ok: true, data }
    } catch (error) {
      if (error instanceof MediaMtxAuthenticationException || error instanceof MediaMtxUnavailableException) {
        throw error
      }
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.warn(`MediaMTX request timed out after ${cfg.requestTimeoutMs}ms`)
        throw new MediaMtxTimeoutException('MediaMTX API request timed out')
      }
      const message = error instanceof Error ? error.message : 'unknown error'
      this.logger.warn(`MediaMTX request failed: ${message}`)
      throw new MediaMtxUnavailableException('Unable to reach MediaMTX API')
    } finally {
      clearTimeout(timeout)
    }
  }
}
