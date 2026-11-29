import { BadRequestException } from '@nestjs/common'
import { execFile } from 'node:child_process'
import { MediaProcessingService } from './media-processing.service'

const redisMock = vi.hoisted(() => ({
  connect: vi.fn(),
  disconnect: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  keys: vi.fn(),
  del: vi.fn(),
}))

vi.mock('ioredis', () => ({
  default: function Redis() {
    return redisMock
  },
}))
vi.mock('node:child_process', () => ({ execFile: vi.fn() }))

const videoBuffer = Buffer.concat([
  Buffer.alloc(4),
  Buffer.from('ftyp'),
  Buffer.from('isom'),
  Buffer.alloc(8),
])

function mockProbeResult(error: Error | null, stdout = '') {
  vi.mocked(execFile).mockImplementation(((...args: any[]) => {
    const callback = args.at(-1)
    callback(error, stdout, '')
  }) as any)
}

function buildService(requireVideoProbe?: boolean) {
  const configService = {
    get: vi.fn((key: string) => {
      if (key === 'redis') return { host: 'localhost', port: 6379 }
      if (key === 'post') return { requireVideoProbe }
      return undefined
    }),
  }
  const storageService = {
    getObjectStream: vi.fn().mockResolvedValue([videoBuffer]),
  }
  const postMediaRepository = {
    findOne: vi.fn().mockResolvedValue({
      public_id: 'media-1',
      post_id: 1,
      width: 1080,
      height: 1920,
      duration_seconds: '12.500',
      thumbnail_key: 'thumbnails/100/pub-1/clip.mp4',
    }),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
  }
  const service = new MediaProcessingService(configService as any, storageService as any, postMediaRepository as any)
  return { service, storageService, postMediaRepository }
}

describe('MediaProcessingService video probing', () => {
  let service: MediaProcessingService | undefined

  beforeEach(() => {
    vi.clearAllMocks()
    service = undefined
    const records = new Map<string, string>([
      ['mp:job:media-1', JSON.stringify({
        jobId: 'media-1',
        mediaId: 'media-1',
        postId: 1,
        mediaType: 'video',
        status: 'pending',
        progress: 0,
        error: null,
        metadata: null,
        updatedAt: new Date().toISOString(),
      })],
    ])
    redisMock.connect.mockResolvedValue(undefined)
    redisMock.get.mockImplementation(async (key: string) => records.get(key) ?? null)
    redisMock.set.mockImplementation(async (key: string, value: string) => {
      records.set(key, value)
      return 'OK'
    })
    mockProbeResult(new Error('ffprobe unavailable'))
  })

  afterEach(async () => {
    await service?.onModuleDestroy()
  })

  it('completes with declared metadata when probing is optional and unavailable', async () => {
    const context = buildService()
    service = context.service

    const metadata = await service.processMediaFromStorage('media-1', 1, 'video', 'uploads/100/pub-1/clip.mp4', 'video/mp4')

    expect(metadata).toEqual({
      width: 1080,
      height: 1920,
      durationSeconds: 12.5,
      thumbnailKey: null,
      mimeType: 'video/mp4',
    })
    expect(context.postMediaRepository.findOne).toHaveBeenCalledWith({ where: { public_id: 'media-1', post_id: 1 } })
    expect(context.postMediaRepository.update).toHaveBeenLastCalledWith(
      { public_id: 'media-1' },
      { processing_status: 'completed', width: 1080, height: 1920, duration_seconds: '12.5' },
    )
    expect(await service.getJob('media-1')).toMatchObject({ status: 'completed', progress: 100, error: null, metadata })
  })

  it('completes with null metadata when no declared values exist', async () => {
    const context = buildService(false)
    service = context.service
    context.postMediaRepository.findOne.mockResolvedValue({
      public_id: 'media-1',
      post_id: 1,
      width: null,
      height: null,
      duration_seconds: null,
    })

    const metadata = await service.processMediaFromStorage('media-1', 1, 'video', 'uploads/100/pub-1/clip.mp4', 'video/mp4')

    expect(metadata).toEqual({ width: null, height: null, durationSeconds: null, thumbnailKey: null, mimeType: 'video/mp4' })
    expect(await service.getJob('media-1')).toMatchObject({ status: 'completed', metadata })
  })

  it('fails when probing is required and unavailable', async () => {
    const context = buildService(true)
    service = context.service

    await expect(service.processMediaFromStorage('media-1', 1, 'video', 'uploads/100/pub-1/clip.mp4', 'video/mp4'))
      .rejects.toThrow('Video processing requires ffmpeg/ffprobe')
    expect(context.postMediaRepository.findOne).not.toHaveBeenCalled()
    expect(await service.getJob('media-1')).toMatchObject({
      status: 'failed',
      error: 'Video processing requires ffmpeg/ffprobe, which is not installed in this environment.',
    })
  })

  it('uses probed values instead of declared metadata', async () => {
    const context = buildService(false)
    service = context.service
    mockProbeResult(null, '640,360,9.25\n')

    const metadata = await service.processMediaFromStorage('media-1', 1, 'video', 'uploads/100/pub-1/clip.mp4', 'video/mp4')

    expect(metadata).toEqual({ width: 640, height: 360, durationSeconds: 9.25, thumbnailKey: null, mimeType: 'video/mp4' })
    expect(context.postMediaRepository.findOne).not.toHaveBeenCalled()
    expect(await service.getJob('media-1')).toMatchObject({ status: 'completed', metadata })
  })

  it('still rejects magic bytes that do not match the declared MIME type', async () => {
    const context = buildService(false)
    service = context.service
    context.storageService.getObjectStream.mockResolvedValue([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')])

    await expect(service.processMediaFromStorage('media-1', 1, 'video', 'uploads/100/pub-1/clip.mp4', 'video/mp4'))
      .rejects.toBeInstanceOf(BadRequestException)
    expect(execFile).not.toHaveBeenCalled()
    expect(await service.getJob('media-1')).toMatchObject({ status: 'failed' })
  })
})
