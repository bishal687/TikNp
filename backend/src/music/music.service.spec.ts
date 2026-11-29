import { HttpException, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { MusicMood } from './music.types'
import { MusicService } from './music.service'
import { MAX_ORIGINAL_SIZE_BYTES } from './music.constants'

const MP3_URL = 'https://upload.wikimedia.org/wikipedia/commons/transcoded/a/ab/Track.ogg/Track.ogg.mp3'
const ORIGINAL_URL = 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Track.ogg'
const TEST_USER_AGENT = 'TikNP tests (music catalog integration)'

interface PageOptions {
  pageid?: number
  title?: string
  license?: string
  usageTerms?: string
  description?: string
  duration?: number
  size?: number
  derivatives?: Array<{ src: string; type: string; bandwidth?: number }> | null
  mediaUrl?: string
  mime?: string
}

function buildPage(options: PageOptions = {}) {
  return {
    pageid: options.pageid ?? 90117862,
    ns: 6,
    title: options.title ?? 'File:Track.ogg',
    index: 1,
    imageinfo: [
      {
        size: options.size ?? 660128,
        mime: options.mime ?? 'application/ogg',
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Track.ogg',
        extmetadata: {
          Artist: {
            value: '<a href="https://example.invalid">Example Artist</a>',
          },
          Credit: { value: 'Example credit' },
          LicenseShortName: { value: options.license ?? 'CC0' },
          UsageTerms: {
            value: options.usageTerms ?? 'Creative Commons Zero, Public Domain Dedication',
          },
          LicenseUrl: {
            value: 'http://creativecommons.org/publicdomain/zero/1.0/deed.en',
          },
          ImageDescription: {
            value: options.description ?? 'An instrumental recording',
          },
        },
      },
    ],
    videoinfo: [
      {
        duration: options.duration ?? 30.428934,
        size: options.size ?? 660128,
        mime: options.mime ?? 'application/ogg',
        url: options.mediaUrl ?? ORIGINAL_URL,
        descriptionurl: 'https://commons.wikimedia.org/wiki/File:Track.ogg',
        derivatives:
          options.derivatives === null
            ? []
            : (options.derivatives ?? [{ src: MP3_URL, type: 'audio/mpeg', bandwidth: 163920 }]),
      },
    ],
  }
}

function apiResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function searchPayload(pages: Record<string, unknown>[]): Response {
  return apiResponse({
    query: {
      pages: Object.fromEntries(pages.map((page, index) => [String(page.pageid), { ...page, index: index + 1 }])),
    },
  })
}

function videoPayload(pages: Record<string, unknown>[]): Response {
  return apiResponse({
    query: {
      pages: Object.fromEntries(pages.map((page) => [String(page.pageid), page])),
    },
  })
}

function audioResponse(
  status: number,
  headers: Record<string, string>,
  body: BodyInit | null = new Uint8Array([1, 2, 3]),
): Response {
  return new Response(body, { status, headers })
}

function buildService(
  settings: Partial<{
    enabled: boolean
    requestTimeoutMs: number
    cacheTtlSeconds: number
    userAgent: string
  }> = {},
) {
  const music = {
    enabled: true,
    requestTimeoutMs: 8000,
    cacheTtlSeconds: 600,
    userAgent: TEST_USER_AGENT,
    ...settings,
  }
  const configService = {
    get: vi.fn((key: string) => (key === 'music' ? music : key === 'app.apiPrefix' ? 'custom/v2' : undefined)),
  }
  return {
    service: new MusicService(configService as unknown as ConfigService),
    configService,
  }
}

async function readBody(service: Awaited<ReturnType<MusicService['getAudioStream']>>): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of service.body) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

async function expectHttpStatus(promise: Promise<unknown>, status: number): Promise<void> {
  try {
    await promise
    throw new Error(`Expected HTTP ${status}`)
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException)
    expect((error as HttpException).getStatus()).toBe(status)
  }
}

describe('MusicService', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('searches sanitized terms, enriches metadata and prefers MP3 derivatives', async () => {
    const page = buildPage()
    fetchMock.mockResolvedValueOnce(searchPayload([page])).mockResolvedValueOnce(videoPayload([page]))
    const { service } = buildService()

    const result = await service.getTracks('OR intitle:"lo-fi"', MusicMood.AMBIENT, 3)

    const searchUrl = new URL(String(fetchMock.mock.calls[0][0]))
    expect(searchUrl.searchParams.get('gsrsearch')).toBe('filetype:audio incategory:"CC-Zero" ambient lo fi')
    expect(searchUrl.searchParams.get('gsrnamespace')).toBe('6')
    expect(searchUrl.searchParams.get('iiextmetadatafilter')).toBe(
      'Artist|Credit|LicenseShortName|LicenseUrl|UsageTerms|ImageDescription',
    )
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'error' })
    expect(fetchMock.mock.calls[0][1]?.headers).toMatchObject({
      'User-Agent': TEST_USER_AGENT,
    })

    const videoUrl = new URL(String(fetchMock.mock.calls[1][0]))
    expect(videoUrl.searchParams.get('titles')).toBe('File:Track.ogg')
    expect(videoUrl.searchParams.get('viprop')).toBe('url|size|mime|derivatives')
    expect(result.provider).toBe('wikimedia-commons')
    expect(result.items).toHaveLength(1)
    expect(result.items[0]).toMatchObject({
      id: '90117862',
      title: 'Track',
      artist: 'Example Artist',
      audioUrl: '/custom/v2/music/tracks/90117862/audio',
      mood: MusicMood.AMBIENT,
      provider: 'Wikimedia Commons',
    })
  })

  it('caches identical catalog requests within the TTL', async () => {
    const page = buildPage()
    fetchMock.mockResolvedValueOnce(searchPayload([page])).mockResolvedValueOnce(videoPayload([page]))
    const { service } = buildService()

    const first = await service.getTracks('ambient', MusicMood.AMBIENT, 5)
    const second = await service.getTracks('ambient', MusicMood.AMBIENT, 5)

    expect(second).toBe(first)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('falls back to a general CC0 search when a mood returns no tracks', async () => {
    const page = buildPage()
    fetchMock
      .mockResolvedValueOnce(searchPayload([]))
      .mockResolvedValueOnce(searchPayload([page]))
      .mockResolvedValueOnce(videoPayload([page]))
    const { service } = buildService()

    const result = await service.getTracks('piano', MusicMood.CINEMATIC, 5)

    const first = new URL(String(fetchMock.mock.calls[0][0]))
    const fallback = new URL(String(fetchMock.mock.calls[1][0]))
    expect(first.searchParams.get('gsrsearch')).toContain('cinematic soundtrack piano')
    expect(fallback.searchParams.get('gsrsearch')).toBe('filetype:audio incategory:"CC-Zero" piano')
    expect(result.items).toHaveLength(1)
    expect(result.items[0].mood).toBe(MusicMood.CINEMATIC)
  })

  it('filters invalid licenses, durations, sizes and speech before returning results', async () => {
    const pages = [
      buildPage({ pageid: 1, license: 'CC BY-NC 4.0' }),
      buildPage({ pageid: 2, duration: 14 }),
      buildPage({ pageid: 3, size: MAX_ORIGINAL_SIZE_BYTES + 1 }),
      buildPage({ pageid: 4, description: 'Spoken word pronunciation' }),
    ]
    fetchMock.mockResolvedValueOnce(searchPayload(pages)).mockResolvedValueOnce(videoPayload(pages))
    const { service } = buildService()

    const result = await service.getTracks(undefined, MusicMood.ALL, 10)

    expect(result).toEqual({ items: [], provider: 'wikimedia-commons' })
  })

  it('returns an empty catalog with a generic warning on provider failure', async () => {
    fetchMock.mockRejectedValue(new Error('sensitive upstream response body'))
    const { service } = buildService()

    const result = await service.getTracks('ambient', MusicMood.ALL, 10)

    expect(result.items).toEqual([])
    expect(result.provider).toBe('wikimedia-commons')
    expect(result.warning).toBe('Music catalog is temporarily unavailable. Please try again.')
    expect(JSON.stringify(result)).not.toContain('sensitive upstream')
  })

  it('cleans up API request timeout handles', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValueOnce(searchPayload([]))
    const { service } = buildService()

    await service.getTracks(undefined, MusicMood.ALL, 5)

    expect(vi.getTimerCount()).toBe(0)
  })

  it('returns a disabled catalog without contacting the provider', async () => {
    const { service } = buildService({ enabled: false })
    const result = await service.getTracks()
    expect(result).toMatchObject({
      items: [],
      warning: 'Music catalog is disabled.',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('streams validated audio with safe headers and a descriptive User-Agent', async () => {
    const page = buildPage()
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(
      audioResponse(200, {
        'Content-Type': 'audio/mpeg',
        'Content-Length': '3',
      }),
    )
    const { service } = buildService()

    const audio = await service.getAudioStream('90117862')
    const body = await readBody(audio)

    expect(body).toEqual(Buffer.from([1, 2, 3]))
    const imageRequest = new URL(String(fetchMock.mock.calls[0][0]))
    const videoRequest = new URL(String(fetchMock.mock.calls[1][0]))
    expect(imageRequest.searchParams.get('pageids')).toBe('90117862')
    expect(imageRequest.searchParams.get('prop')).toBe('imageinfo')
    expect(imageRequest.searchParams.has('viprop')).toBe(false)
    expect(videoRequest.searchParams.get('titles')).toBe('File:Track.ogg')
    expect(videoRequest.searchParams.get('prop')).toBe('videoinfo')
    expect(fetchMock.mock.calls[2][0]).toBe(MP3_URL)
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ redirect: 'error' })
    expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({
      'User-Agent': TEST_USER_AGENT,
    })
    expect(audio.status).toBe(200)
    expect(audio.headers).toEqual({
      'Content-Type': 'audio/mpeg',
      'Content-Length': '3',
      'Accept-Ranges': 'bytes',
      'Cache-Control': 'private, max-age=600',
      'Content-Disposition': 'inline; filename="music-90117862.mp3"',
    })
  })

  it('forwards a single Range header and preserves a valid 206 response', async () => {
    const page = buildPage()
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(
      audioResponse(
        206,
        {
          'Content-Type': 'audio/mpeg',
          'Content-Length': '4',
          'Content-Range': 'bytes 10-13/100',
          'Accept-Ranges': 'bytes',
        },
        new Uint8Array([4, 3, 2, 1]),
      ),
    )
    const { service } = buildService()

    const audio = await service.getAudioStream('90117862', 'bytes=10-13')

    expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({
      Range: 'bytes=10-13',
    })
    expect(audio.status).toBe(206)
    expect(audio.headers['Content-Range']).toBe('bytes 10-13/100')
    expect(audio.headers['Content-Length']).toBe('4')
    expect(audio.headers['Accept-Ranges']).toBe('bytes')
    expect(await readBody(audio)).toEqual(Buffer.from([4, 3, 2, 1]))
  })

  it('caches audio metadata but resolves the media request for each playback', async () => {
    const page = buildPage()
    fetchMock
      .mockResolvedValueOnce(videoPayload([page]))
      .mockResolvedValueOnce(videoPayload([page]))
      .mockResolvedValueOnce(
        audioResponse(200, {
          'Content-Type': 'audio/mpeg',
          'Content-Length': '3',
        }),
      )
      .mockResolvedValueOnce(
        audioResponse(200, {
          'Content-Type': 'audio/mpeg',
          'Content-Length': '3',
        }),
      )
    const { service } = buildService()

    await readBody(await service.getAudioStream('90117862'))
    await readBody(await service.getAudioStream('90117862'))

    expect(fetchMock).toHaveBeenCalledTimes(4)
    const metadataCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/w/api.php'))
    expect(metadataCalls).toHaveLength(2)
  })

  it('rejects invalid ids and malformed ranges before provider requests', async () => {
    const { service } = buildService()
    await expectHttpStatus(service.getAudioStream('1abc'), 400)
    await expectHttpStatus(service.getAudioStream('0'), 400)
    await expectHttpStatus(service.getAudioStream('90117862', 'bytes=0-1,4-5'), 416)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns 404 without exposing or fetching an untrusted media URL', async () => {
    const page = buildPage({
      derivatives: null,
      mediaUrl: 'https://evil.invalid/track.ogg',
    })
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page]))
    const { service } = buildService()

    await expectHttpStatus(service.getAudioStream('90117862'), 404)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['non-audio', { 'Content-Type': 'text/html', 'Content-Length': '3' }],
    [
      'oversized',
      {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(MAX_ORIGINAL_SIZE_BYTES + 1),
      },
    ],
    ['missing length', { 'Content-Type': 'audio/mpeg' }],
    [
      'encoded body',
      {
        'Content-Type': 'audio/mpeg',
        'Content-Length': '3',
        'Content-Encoding': 'gzip',
      },
    ],
  ])('rejects and cancels a %s upstream response', async (_name, headers) => {
    const page = buildPage()
    const cancel = vi.fn().mockResolvedValue(undefined)
    const body = new ReadableStream({ cancel })
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(audioResponse(200, headers, body))
    const { service } = buildService()

    await expectHttpStatus(service.getAudioStream('90117862'), 502)
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('rejects mismatched partial responses and upstream error statuses', async () => {
    const page = buildPage()
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(
      audioResponse(206, {
        'Content-Type': 'audio/mpeg',
        'Content-Length': '4',
        'Content-Range': 'bytes 20-23/100',
      }),
    )
    const { service } = buildService()

    await expectHttpStatus(service.getAudioStream('90117862', 'bytes=10-13'), 502)

    const secondPage = buildPage({ pageid: 2 })
    fetchMock.mockResolvedValueOnce(videoPayload([secondPage])).mockResolvedValueOnce(videoPayload([secondPage])).mockResolvedValueOnce(
      audioResponse(404, {
        'Content-Type': 'text/html',
        'Content-Length': '3',
      }),
    )
    await expectHttpStatus(service.getAudioStream('2'), 502)
  })

  it('maps metadata and media transport failures to clear 503 responses', async () => {
    const { service } = buildService()
    fetchMock.mockRejectedValueOnce(new Error('upstream secret'))
    await expectHttpStatus(service.getAudioStream('90117862'), 503)

    const page = buildPage()
    fetchMock.mockResolvedValueOnce(videoPayload([page])).mockResolvedValueOnce(videoPayload([page])).mockRejectedValueOnce(new Error('upstream secret'))
    await expectHttpStatus(service.getAudioStream('90117862'), 503)
  })

  it('maps disabled streaming and client aborts without contacting media', async () => {
    const disabled = buildService({ enabled: false })
    await expectHttpStatus(disabled.service.getAudioStream('90117862'), 503)

    const controller = new AbortController()
    controller.abort()
    const { service } = buildService()
    await expectHttpStatus(service.getAudioStream('90117862', undefined, controller.signal), 499)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('aborts an in-flight metadata request when the client disconnects', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          const signal = init?.signal
          if (!signal) {
            reject(new Error('Missing abort signal'))
            return
          }
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true })
        }),
    )
    const { service } = buildService()

    const pending = service.getAudioStream('90117862', undefined, controller.signal)
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    controller.abort()

    await expectHttpStatus(pending, 499)
  })
})
