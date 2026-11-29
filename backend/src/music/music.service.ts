import {
  BadGatewayException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Readable } from 'node:stream'
import type { ReadableStream as NodeReadableStream } from 'node:stream/web'
import {
  AUDIO_EXTENSIONS,
  COMMONS_API_URL,
  DEFAULT_USER_AGENT,
  EXTMETADATA_FILTER,
  MAX_CACHE_ENTRIES,
  MAX_ORIGINAL_SIZE_BYTES,
  MOOD_SEARCH_TERMS,
} from './music.constants'
import { AudioStreamResult, MusicCatalogResult, MusicMood } from './music.types'
import {
  asRecord,
  isWikimediaMediaUrl,
  normalizeApiPrefix,
  normalizeAudioMime,
  normalizeCommonsPage,
  parseByteRange,
  parseContentRange,
  parsePositiveInteger,
  resolveByteRange,
  sanitizeSearchQuery,
} from './music.utils'

interface MusicSettings {
  enabled: boolean
  requestTimeoutMs: number
  cacheTtlSeconds: number
  userAgent: string
}

interface CacheEntry<T> {
  value: T
  expiresAt: number
}

interface ValidatedAudioResponse {
  status: 200 | 206
  headers: Record<string, string>
  contentLength: number
}

@Injectable()
export class MusicService implements OnModuleDestroy {
  private readonly logger = new Logger(MusicService.name)
  private readonly enabled: boolean
  private readonly requestTimeoutMs: number
  private readonly cacheTtlSeconds: number
  private readonly userAgent: string
  private readonly apiPrefix: string
  private readonly cache = new Map<string, CacheEntry<unknown>>()

  constructor(configService: ConfigService) {
    const config = configService.get<MusicSettings>('music')
    this.enabled = config?.enabled ?? true
    this.requestTimeoutMs = config?.requestTimeoutMs ?? 8000
    this.cacheTtlSeconds = config?.cacheTtlSeconds ?? 600
    this.userAgent = config?.userAgent?.trim() || DEFAULT_USER_AGENT
    this.apiPrefix = normalizeApiPrefix(configService.get('app.apiPrefix'))
  }

  onModuleDestroy(): void {
    this.cache.clear()
  }

  async getTracks(q: string | undefined, mood: MusicMood = MusicMood.ALL, limit = 20): Promise<MusicCatalogResult> {
    if (!this.enabled) {
      return {
        items: [],
        provider: 'wikimedia-commons',
        warning: 'Music catalog is disabled.',
      }
    }

    const normalizedMood = Object.values(MusicMood).includes(mood) ? mood : MusicMood.ALL
    const normalizedLimit = Number.isFinite(limit) ? Math.min(Math.max(Math.trunc(limit), 1), 50) : 20
    const query = sanitizeSearchQuery(q)
    const cacheKey = `catalog:${normalizedMood}:${normalizedLimit}:${query}`
    const cached = this.readCache<MusicCatalogResult>(cacheKey)
    if (cached !== undefined) return cached

    try {
      const searchLimit = Math.min(50, Math.max(normalizedLimit * 2, 20))
      const moodTerms = MOOD_SEARCH_TERMS[normalizedMood]
      const searchTerms = [moodTerms, query].filter(Boolean).join(' ')
      let items = await this.searchAndNormalize(searchTerms, normalizedMood, searchLimit, normalizedLimit)

      if (items.length === 0 && normalizedMood !== MusicMood.ALL) {
        items = await this.searchAndNormalize(query, normalizedMood, searchLimit, normalizedLimit)
      }

      const result: MusicCatalogResult = {
        items,
        provider: 'wikimedia-commons',
      }
      this.writeCache(cacheKey, result)
      return result
    } catch {
      this.logger.warn('Wikimedia Commons music catalog is temporarily unavailable')
      return {
        items: [],
        provider: 'wikimedia-commons',
        warning: 'Music catalog is temporarily unavailable. Please try again.',
      }
    }
  }

  async getAudioStream(id: string, rangeHeader?: string, clientSignal?: AbortSignal): Promise<AudioStreamResult> {
    const pageId = parsePositiveInteger(id)
    if (!pageId) throw new HttpException('Track id must be a positive integer', 400)
    if (!this.enabled) throw new ServiceUnavailableException('Audio streaming is temporarily unavailable')
    if (clientSignal?.aborted) throw this.clientClosed()
    if (rangeHeader !== undefined && parseByteRange(rangeHeader) === null) {
      throw this.rangeNotSatisfiable()
    }

    const page = await this.getPageById(pageId, clientSignal)
    const normalized = normalizeCommonsPage(page, MusicMood.ALL, this.apiPrefix, pageId)
    if (!normalized || !isWikimediaMediaUrl(normalized.mediaUrl)) {
      throw new NotFoundException('Audio track not found')
    }

    let response: Response
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs)
    timeout.unref()
    const signal = clientSignal ? AbortSignal.any([controller.signal, clientSignal]) : controller.signal
    const headers: Record<string, string> = {
      Accept: 'audio/*',
      'User-Agent': this.userAgent,
    }
    if (rangeHeader !== undefined) headers.Range = rangeHeader

    try {
      if (clientSignal?.aborted) throw this.clientClosed()
      response = await fetch(normalized.mediaUrl, {
        headers,
        signal,
        redirect: 'error',
      })
    } catch (error) {
      if (error instanceof HttpException) throw error
      if (clientSignal?.aborted) throw this.clientClosed()
      if (controller.signal.aborted) {
        throw new ServiceUnavailableException('Audio source is temporarily unavailable')
      }
      this.logger.warn('Wikimedia Commons audio source request failed')
      throw new ServiceUnavailableException('Audio source is temporarily unavailable')
    } finally {
      clearTimeout(timeout)
    }

    try {
      if (response.status === 416) throw this.rangeNotSatisfiable()
      const validated = this.validateAudioResponse(response, rangeHeader, pageId)
      if (!response.body) throw new BadGatewayException('Audio source returned an invalid response')

      const body = Readable.fromWeb(response.body as unknown as NodeReadableStream<Uint8Array>)
      body.on('error', () => {
        if (!clientSignal?.aborted) {
          this.logger.warn('Wikimedia Commons audio stream ended unexpectedly')
        }
        body.destroy()
      })
      return {
        status: validated.status,
        headers: validated.headers,
        body,
        contentLength: validated.contentLength,
      }
    } catch (error) {
      await this.cancelBody(response)
      if (error instanceof HttpException) throw error
      this.logger.warn('Wikimedia Commons audio source returned an invalid response')
      throw new BadGatewayException('Audio source returned an invalid response')
    }
  }

  private async searchAndNormalize(
    terms: string,
    mood: MusicMood,
    searchLimit: number,
    resultLimit: number,
  ): Promise<MusicCatalogResult['items']> {
    const searchPages = await this.searchPages(terms, searchLimit)
    if (searchPages.length === 0) return []
    const pages = await this.attachVideoInfo(searchPages)

    for (const page of pages) {
      const pageId = parsePositiveInteger(page.pageid)
      if (pageId) this.writeCache(`page:${pageId}`, page)
    }

    const items: MusicCatalogResult['items'] = []
    for (const page of pages) {
      const normalized = normalizeCommonsPage(page, mood, this.apiPrefix)
      if (!normalized) continue
      items.push(normalized.track)
      if (items.length >= resultLimit) break
    }
    return items
  }

  private async searchPages(terms: string, limit: number): Promise<Record<string, unknown>[]> {
    const params = this.baseApiParams()
    params.set('generator', 'search')
    params.set('gsrnamespace', '6')
    params.set('gsrsearch', `filetype:audio incategory:"CC-Zero"${terms ? ` ${terms}` : ''}`)
    params.set('gsrlimit', String(limit))
    params.set('prop', 'imageinfo')
    params.set('iiprop', 'url|mime|size|extmetadata')
    params.set('iiextmetadatafilter', EXTMETADATA_FILTER)

    const payload = await this.requestJson(params)
    const pages = asRecord(asRecord(payload)?.query)
    const records = Object.values(asRecord(pages?.pages) ?? {})
      .map(asRecord)
      .filter((page): page is Record<string, unknown> => page !== null)
      .filter((page) => parsePositiveInteger(page.pageid) !== null)
      .filter((page) => page.ns === 6 && typeof page.title === 'string' && /^file\s*:/i.test(page.title))
      .sort((left, right) => {
        const leftIndex = typeof left.index === 'number' ? left.index : Number.MAX_SAFE_INTEGER
        const rightIndex = typeof right.index === 'number' ? right.index : Number.MAX_SAFE_INTEGER
        return leftIndex - rightIndex
      })
    return records
  }

  private async attachVideoInfo(
    searchPages: Record<string, unknown>[],
    clientSignal?: AbortSignal,
  ): Promise<Record<string, unknown>[]> {
    const enriched: Record<string, unknown>[] = []
    for (let offset = 0; offset < searchPages.length; offset += 20) {
      const chunk = searchPages.slice(offset, offset + 20)
      const params = this.baseApiParams()
      params.set('titles', chunk.map((page) => String(page.title)).join('|'))
      params.set('prop', 'videoinfo')
      params.set('viprop', 'url|size|mime|derivatives')

      const payload = await this.requestJson(params, clientSignal)
      const pages = asRecord(asRecord(payload)?.query)
      const videoPages = Object.values(asRecord(pages?.pages) ?? {})
        .map(asRecord)
        .filter((page): page is Record<string, unknown> => page !== null)
      for (const searchPage of chunk) {
        const videoPage = videoPages.find((candidate) => candidate.pageid === searchPage.pageid)
        enriched.push(videoPage ? { ...searchPage, videoinfo: videoPage.videoinfo } : searchPage)
      }
    }
    return enriched
  }

  private async getPageById(pageId: number, clientSignal?: AbortSignal): Promise<Record<string, unknown> | null> {
    const cacheKey = `page:${pageId}`
    const cached = this.readCache<Record<string, unknown> | null>(cacheKey)
    if (cached !== undefined) return cached

    const params = this.baseApiParams()
    params.set('pageids', String(pageId))
    params.set('prop', 'imageinfo')
    params.set('iiprop', 'url|mime|size|extmetadata')
    params.set('iiextmetadatafilter', EXTMETADATA_FILTER)

    try {
      const payload = await this.requestJson(params, clientSignal)
      const pages = asRecord(asRecord(payload)?.query)
      const imagePage = asRecord(asRecord(pages?.pages)?.[String(pageId)])
      if (!imagePage) {
        this.writeCache(cacheKey, null)
        return null
      }
      const [page] = await this.attachVideoInfo([imagePage], clientSignal)
      this.writeCache(cacheKey, page)
      return page
    } catch (error) {
      if (error instanceof HttpException) throw error
      if (clientSignal?.aborted) throw this.clientClosed()
      this.logger.warn('Wikimedia Commons audio metadata request failed')
      throw new ServiceUnavailableException('Audio source is temporarily unavailable')
    }
  }

  private baseApiParams(): URLSearchParams {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
    })
    return params
  }

  private async requestJson(params: URLSearchParams, clientSignal?: AbortSignal): Promise<unknown> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs)
    timeout.unref()
    const signal = clientSignal ? AbortSignal.any([controller.signal, clientSignal]) : controller.signal
    try {
      const response = await fetch(`${COMMONS_API_URL}?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': this.userAgent,
        },
        signal,
        redirect: 'error',
      })
      if (response.status !== 200) {
        await this.cancelBody(response)
        throw new Error('Wikimedia Commons API request failed')
      }
      return await response.json()
    } finally {
      clearTimeout(timeout)
    }
  }

  private validateAudioResponse(
    response: Response,
    rangeHeader: string | undefined,
    pageId: number,
  ): ValidatedAudioResponse {
    if (response.status !== 200 && response.status !== 206) {
      throw new BadGatewayException('Audio source returned an invalid response')
    }
    if (response.url && !isWikimediaMediaUrl(response.url)) {
      throw new BadGatewayException('Audio source returned an invalid response')
    }

    const mimeType = normalizeAudioMime(response.headers.get('content-type'))
    if (!mimeType) throw new BadGatewayException('Audio source returned an invalid response')

    const contentEncoding = response.headers.get('content-encoding')
    if (contentEncoding && contentEncoding.toLowerCase() !== 'identity') {
      throw new BadGatewayException('Audio source returned an invalid response')
    }

    const lengthHeader = response.headers.get('content-length')
    if (!lengthHeader || !/^\d+$/.test(lengthHeader)) {
      throw new BadGatewayException('Audio source returned an invalid response')
    }
    const contentLength = Number(lengthHeader)
    if (!Number.isSafeInteger(contentLength) || contentLength <= 0 || contentLength > MAX_ORIGINAL_SIZE_BYTES) {
      throw new BadGatewayException('Audio source returned an invalid response')
    }

    const headers: Record<string, string> = {
      'Content-Type': mimeType,
      'Content-Length': String(contentLength),
      'Accept-Ranges': 'bytes',
      'Cache-Control': `private, max-age=${Math.min(this.cacheTtlSeconds, 3600)}`,
      'Content-Disposition': `inline; filename="music-${pageId}.${AUDIO_EXTENSIONS[mimeType]}"`,
    }

    if (response.status === 206) {
      if (rangeHeader === undefined) throw new BadGatewayException('Audio source returned an invalid response')
      const contentRange = parseContentRange(response.headers.get('content-range'))
      if (
        !contentRange ||
        contentRange.total > MAX_ORIGINAL_SIZE_BYTES ||
        contentLength !== contentRange.end - contentRange.start + 1
      ) {
        throw new BadGatewayException('Audio source returned an invalid response')
      }
      const requestedRange = parseByteRange(rangeHeader, contentRange.total)
      const resolved = requestedRange ? resolveByteRange(requestedRange, contentRange.total) : null
      if (!resolved || resolved.start !== contentRange.start || resolved.end !== contentRange.end) {
        throw new BadGatewayException('Audio source returned an invalid response')
      }
      headers['Content-Range'] = `bytes ${contentRange.start}-${contentRange.end}/${contentRange.total}`
    }

    return { status: response.status, headers, contentLength }
  }

  private readCache<T>(key: string): T | undefined {
    const entry = this.cache.get(key)
    if (!entry) return undefined
    if (entry.expiresAt <= Date.now()) {
      this.cache.delete(key)
      return undefined
    }
    this.cache.delete(key)
    this.cache.set(key, entry)
    return entry.value as T
  }

  private writeCache(key: string, value: unknown): void {
    this.cache.delete(key)
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + this.cacheTtlSeconds * 1000,
    })
    while (this.cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.cache.keys().next().value
      if (oldestKey === undefined) break
      this.cache.delete(oldestKey)
    }
  }

  private async cancelBody(response: Response): Promise<void> {
    try {
      await response.body?.cancel()
    } catch {
      // The upstream connection may already be closed.
    }
  }

  private rangeNotSatisfiable(): HttpException {
    return new HttpException('Requested audio range is not satisfiable', 416)
  }

  private clientClosed(): HttpException {
    return new HttpException('', 499)
  }
}
