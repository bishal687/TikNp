import { Test, TestingModule } from '@nestjs/testing'
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common'
import { DataSource, Repository } from 'typeorm'
import { plainToInstance } from 'class-transformer'
import { validate } from 'class-validator'
import { Post } from '../entities/post.entity'
import { PostMedia } from '../entities/post-media.entity'
import { Hashtag } from '../entities/hashtag.entity'
import { PostHashtag } from '../entities/post-hashtag.entity'
import { Mention } from '../entities/mention.entity'
import { User } from '../../users/entities/user.entity'
import { PostStatus, Visibility } from '../../common/dto/enums.dto'
import { PostsService } from './posts.service'
import { UploadMediaDto } from '../dto/create-post.dto'
import { StorageService } from '../../storage/storage.service'
import { MediaProcessingService } from '../../media-processing/media-processing.service'
import { HashtagService } from '../../hashtags/services/hashtag.service'

type MockRepo<T = any> = Partial<Repository<T>> & { [key: string]: any }

function buildMockRepo<T>(): MockRepo<T> {
  const entities: any[] = []
  return {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    save: vi.fn().mockImplementation((entity: any) => {
      if (!entity.id) entity.id = entities.length + 1
      if (!entity.public_id) entity.public_id = `pub-${entities.length + 1}`
      entities.push(entity)
      return entity
    }),
    update: vi.fn().mockResolvedValue({ affected: 1 }),
    remove: vi.fn().mockResolvedValue(undefined),
    create: vi.fn().mockImplementation((dto: any) => dto),
    insert: vi.fn().mockResolvedValue({ identifiers: [{ id: 1 }] }),
    increment: vi.fn().mockResolvedValue({ affected: 1 }),
    delete: vi.fn().mockResolvedValue({ affected: 1 }),
    count: vi.fn().mockResolvedValue(0),
    [Symbol.for('entities')]: entities,
  } as any
}

function buildModule(overrides: any = {}) {
  const postRepository = buildMockRepo<Post>()
  const postMediaRepository = buildMockRepo<PostMedia>()
  const hashtagRepository = buildMockRepo<Hashtag>()
  const postHashtagRepository = buildMockRepo<PostHashtag>()
  const mentionRepository = buildMockRepo<Mention>()
  const userRepository = buildMockRepo<User>()

  const storageService = {
    buildObjectKey: vi.fn((u, p, f) => `uploads/${u}/${p}/${f}`),
    buildThumbnailKey: vi.fn((objectKey) => objectKey.replace(/^uploads\//, 'thumbnails/')),
    presignUpload: vi.fn(async (_key: string, _mimeType: string, _expiresIn: number, ifNoneMatch?: boolean) => ({
      url: 'http://presign/upload',
      method: 'PUT',
      expiresIn: 900,
      requiredHeaders: ifNoneMatch ? { 'If-None-Match': '*' } : undefined,
    })),
    presignGet: vi.fn().mockResolvedValue({ url: 'http://presign/get', expiresIn: 3600 }),
    headObject: vi.fn().mockResolvedValue({ exists: false }),
    deleteObject: vi.fn().mockResolvedValue(undefined),
  }
  const mediaProcessingService = {
    createJob: vi.fn().mockResolvedValue('job-1'),
    getJob: vi.fn().mockResolvedValue(null),
    processMediaFromStorage: vi.fn().mockResolvedValue({ width: 100, height: 100, durationSeconds: null, thumbnailKey: null, mimeType: 'image/png' }),
    markCompleted: vi.fn(),
    markFailed: vi.fn(),
    markProcessing: vi.fn(),
  }
  const hashtagService = {
    normalizeHashtag: vi.fn().mockImplementation((input: string) => ({ normalized: input.toLowerCase().replace(/^#+/, ''), valid: true, error: null })),
    getOrCreateHashtag: vi.fn().mockImplementation((name: string) => ({ id: 1, name, usage_count: 0 })),
  }
  const notificationsService = {
    createNotification: vi.fn(),
    deleteNotificationByTarget: vi.fn(),
  }

  const repoMap = new Map([
    [Post, postRepository],
    [PostMedia, postMediaRepository],
    [Hashtag, hashtagRepository],
    [PostHashtag, postHashtagRepository],
    [Mention, mentionRepository],
    [User, userRepository],
  ])
  const manager = {
    getRepository: (token: any) => repoMap.get(token) ?? buildMockRepo(),
  }
  const dataSource = {
    transaction: vi.fn(async (cb: any) => cb(manager)),
  }

  const service = new PostsService(
    postRepository as any,
    postMediaRepository as any,
    buildMockRepo() as any,
    hashtagRepository as any,
    postHashtagRepository as any,
    mentionRepository as any,
    buildMockRepo() as any,
    buildMockRepo() as any,
    buildMockRepo() as any,
    buildMockRepo() as any,
    userRepository as any,
    buildMockRepo() as any,
    buildMockRepo() as any,
    dataSource as any,
    storageService as any,
    mediaProcessingService as any,
    hashtagService as any,
    {
      get: vi.fn((key: string) => {
        if (key === 'post') return {
          maxMediaPerPost: 10, minMediaPerPost: 1, maxCaptionLength: 4000, maxMentions: 50, maxHashtags: 30,
          maxFileSizeBytes: 100 * 1024 * 1024, uploadExpiresInSeconds: 900,
          allowedImageMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
          allowedVideoMimeTypes: ['video/mp4', 'video/quicktime', 'video/webm'],
        }
        if (key === 'storage') return { endpoint: 'http://localhost:9000', bucket: 'tiknp', accessKey: 'k', secretKey: 's', region: 'us-east-1' }
        if (key === 'redis') return { host: 'localhost', port: 6379 }
        return undefined
      }),
    } as any,
    notificationsService as any,
  )

  return { service, postRepository, postMediaRepository, userRepository, hashtagRepository, postHashtagRepository, mentionRepository, storageService, mediaProcessingService, hashtagService, manager, dataSource }
}

const userId = 100

describe('PostsService create post', () => {
  let module: TestingModule

  beforeEach(async () => {
    module = await Test.createTestingModule({ providers: [] }).compile()
  })

  afterEach(async () => { await module.close() })

  it('createDraft creates a draft and returns public id', async () => {
    const { service, postRepository } = buildModule()
    const created: Post = { public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT } as any
    vi.mocked(postRepository.save).mockResolvedValue(created as any)
    const result = await service.createDraft(userId, { caption: 'hi', visibility: Visibility.PUBLIC })
    expect(result.status).toBe(PostStatus.DRAFT)
    expect(result.postId).toBe('pub-1')
    expect(vi.mocked(postRepository.save).mock.calls[0][0].status).toBe(PostStatus.DRAFT)
  })

  it('initMediaUpload rejects unsupported mime type', async () => {
    const { service, postRepository, postMediaRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    await expect(service.initMediaUpload(userId, 'pub-1', { fileName: 'x.txt', mimeType: 'text/plain', size: 100, mediaType: 'image' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('initMediaUpload rejects oversized file', async () => {
    const { service, postRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    await expect(service.initMediaUpload(userId, 'pub-1', { fileName: 'x.mp4', mimeType: 'video/mp4', size: 999999999, mediaType: 'video' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('initMediaUpload rejects more than 10 media', async () => {
    const { service, postRepository, postMediaRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue(Array(10).fill({} as any))
    await expect(service.initMediaUpload(userId, 'pub-1', { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 100, mediaType: 'image' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('initMediaUpload returns presigned upload url for valid image', async () => {
    const { service, postRepository, postMediaRepository, storageService, mediaProcessingService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([])
    const savedMedia: PostMedia = { public_id: 'media-1', post_id: 1, storage_key: 'uploads/100/pub-1/x.jpg', display_order: 0 } as any
    vi.mocked(postMediaRepository.save).mockResolvedValue(savedMedia as any)
    const result = await service.initMediaUpload(userId, 'pub-1', { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 5000, mediaType: 'image' })
    expect(result.uploadUrl).toBe('http://presign/upload')
    expect(result.headers).toEqual({ 'If-None-Match': '*' })
    expect(vi.mocked(mediaProcessingService.createJob).mock.calls[0][0]).toBe('media-1')
    expect(vi.mocked(postRepository.findOne).mock.calls[0][0]).toMatchObject({ lock: { mode: 'pessimistic_write' } })
    expect(vi.mocked(storageService.presignUpload)).toHaveBeenCalledWith('uploads/100/pub-1/x.jpg', 'image/jpeg', 900, true)
  })

  it('initMediaUpload persists declared video metadata', async () => {
    const { service, postRepository, postMediaRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([])
    vi.mocked(postMediaRepository.save).mockResolvedValue({ public_id: 'media-1', storage_key: 'uploads/100/pub-1/x.mp4', display_order: 0 } as any)

    await service.initMediaUpload(userId, 'pub-1', {
      fileName: 'x.mp4',
      mimeType: 'video/mp4',
      size: 5000,
      mediaType: 'video',
      durationSeconds: 12.5,
      width: 1080,
      height: 1920,
    })

    expect(vi.mocked(postMediaRepository.create).mock.calls[0][0]).toMatchObject({
      width: 1080,
      height: 1920,
      duration_seconds: '12.5',
    })
  })

  it('publish rejects draft with no media', async () => {
    const { service, postRepository, postMediaRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([])
    await expect(service.publishPost(userId, 'pub-1', {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects when media not uploaded', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: false })
    await expect(service.publishPost(userId, 'pub-1', {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects when media not processed', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'pending' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    await expect(service.publishPost(userId, 'pub-1', {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects caption over 4000 chars', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    await expect(service.publishPost(userId, 'pub-1', { caption: 'a'.repeat(4001) })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects more than 50 unique mentions', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    const mentions = Array(51).fill(0).map((_, i) => `@user${i}`).join(' ')
    await expect(service.publishPost(userId, 'pub-1', { caption: mentions })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects unknown mentioned user', async () => {
    const { service, postRepository, postMediaRepository, storageService, userRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    vi.mocked(userRepository.find).mockResolvedValue([])
    await expect(service.publishPost(userId, 'pub-1', { caption: '@nonexistent hello' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish rejects invalid hashtag', async () => {
    const { service, postRepository, postMediaRepository, storageService, hashtagService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    vi.mocked(hashtagService.normalizeHashtag).mockReturnValue({ normalized: '', valid: false, error: 'bad tag' })
    await expect(service.publishPost(userId, 'pub-1', { caption: '#bad tag!' })).rejects.toBeInstanceOf(BadRequestException)
  })

  it('publish succeeds and prevents duplicate publication', async () => {
    const { service, postRepository, postMediaRepository, storageService, userRepository } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })
    vi.mocked(userRepository.find).mockResolvedValue([])
    vi.mocked(postRepository.update).mockResolvedValueOnce({ affected: 1 }).mockResolvedValueOnce({ affected: 0 })
    vi.mocked(postRepository.findOne).mockResolvedValueOnce(post as any).mockResolvedValueOnce({ ...post, status: PostStatus.PUBLISHED, deleted_at: null } as any)
    const result = await service.publishPost(userId, 'pub-1', {})
    expect(result.status).toBe(PostStatus.PUBLISHED)
    expect(vi.mocked(postRepository.findOne).mock.calls[0][0]).toMatchObject({ lock: { mode: 'pessimistic_write' } })
    // duplicate publish blocked (status no longer draft -> affected 0)
    await expect(service.publishPost(userId, 'pub-1', {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('getDrafts returns only drafts for the owner', async () => {
    const { service, postRepository } = buildModule()
    vi.mocked(postRepository.find).mockResolvedValue([{ public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any])
    vi.mocked(postRepository.findOne).mockResolvedValue({ public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any)
    const drafts = await service.getDrafts(userId)
    expect(drafts.length).toBe(1)
    expect(drafts[0].status).toBe(PostStatus.DRAFT)
  })

  it('deleteDraft rejects non-draft', async () => {
    const { service, postRepository } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue({ public_id: 'pub-1', user_id: userId, status: PostStatus.PUBLISHED, deleted_at: null } as any)
    await expect(service.deleteDraft(userId, 'pub-1')).rejects.toBeInstanceOf(BadRequestException)
  })

  it('deleteDraft removes post and cleans storage objects', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, storage_key: 'k1', thumbnail_key: 't1' } as any])
    const result = await service.deleteDraft(userId, 'pub-1')
    expect(result.success).toBe(true)
    expect(vi.mocked(storageService.deleteObject).mock.calls.map((c) => c[0])).toContain('k1')
    expect(vi.mocked(storageService.deleteObject).mock.calls.map((c) => c[0])).toContain('t1')
    expect(vi.mocked(postRepository.remove).mock.calls[0][0]).toBe(post)
  })

  it('deleteDraft keeps the database record when storage deletion fails', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, storage_key: 'k1', thumbnail_key: 't1' } as any])
    vi.mocked(storageService.deleteObject).mockRejectedValue(new Error('storage unavailable'))

    await expect(service.deleteDraft(userId, 'pub-1')).rejects.toThrow('storage unavailable')
    expect(vi.mocked(storageService.deleteObject).mock.calls[0][1]).toEqual({ strict: true })
    expect(vi.mocked(postRepository.remove)).not.toHaveBeenCalled()
  })

  it('deletePublishedPost rejects non-owner and non-published', async () => {
    const { service, postRepository } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue({ public_id: 'pub-1', user_id: 999, status: PostStatus.PUBLISHED, deleted_at: null } as any)
    await expect(service.deletePublishedPost(userId, 'pub-1')).rejects.toBeInstanceOf(ForbiddenException)
    vi.mocked(postRepository.findOne).mockResolvedValue({ public_id: 'pub-1', user_id: userId, status: PostStatus.DRAFT, deleted_at: null } as any)
    await expect(service.deletePublishedPost(userId, 'pub-1')).rejects.toBeInstanceOf(BadRequestException)
  })

  it('deletePublishedPost soft deletes and cleans storage', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    const post: Post = { id: 1, public_id: 'pub-1', user_id: userId, status: PostStatus.PUBLISHED, deleted_at: null } as any
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ post_id: 1, storage_key: 'k1', thumbnail_key: null } as any])
    vi.mocked(postRepository.save).mockResolvedValue(post as any)
    const result = await service.deletePublishedPost(userId, 'pub-1')
    expect(result.success).toBe(true)
    expect(post.status).toBe(PostStatus.DELETED)
    expect(post.deleted_at).not.toBeNull()
    expect(vi.mocked(storageService.deleteObject).mock.calls.map((c) => c[0])).toContain('k1')
  })
})

describe('PostsService custom covers', () => {
  const post: Post = {
    id: 1,
    public_id: 'pub-1',
    user_id: userId,
    status: PostStatus.DRAFT,
    caption: null,
    visibility: Visibility.PUBLIC,
    deleted_at: null,
    updated_at: new Date('2026-01-01T00:00:00Z'),
  } as any
  const media: PostMedia = {
    id: 10,
    public_id: 'media-1',
    post_id: post.id,
    media_type: 'video',
    storage_key: 'uploads/100/pub-1/clip.mp4',
    thumbnail_key: null,
    mime_type: 'video/mp4',
    file_size_bytes: 5000,
    duration_seconds: '12.500',
    width: 1080,
    height: 1920,
    display_order: 0,
    processing_status: 'completed',
  } as any
  const coverKey = 'thumbnails/100/pub-1/clip.mp4'

  for (const operation of ['initMediaCoverUpload', 'confirmMediaCoverUpload'] as const) {
    it(`${operation} rejects a non-owner`, async () => {
      const { service, postRepository, postMediaRepository, storageService } = buildModule()
      vi.mocked(postRepository.findOne).mockResolvedValue({ ...post, user_id: 999 } as any)

      await expect(service[operation](userId, 'pub-1', 'media-1')).rejects.toBeInstanceOf(ForbiddenException)
      expect(postMediaRepository.findOne).not.toHaveBeenCalled()
      expect(storageService.buildThumbnailKey).not.toHaveBeenCalled()
      expect(storageService.presignUpload).not.toHaveBeenCalled()
      expect(storageService.headObject).not.toHaveBeenCalled()
    })

    it(`${operation} rejects a non-draft`, async () => {
      const { service, postRepository, postMediaRepository, storageService } = buildModule()
      vi.mocked(postRepository.findOne).mockResolvedValue({ ...post, status: PostStatus.PUBLISHED } as any)

      await expect(service[operation](userId, 'pub-1', 'media-1')).rejects.toBeInstanceOf(BadRequestException)
      expect(postMediaRepository.findOne).not.toHaveBeenCalled()
      expect(storageService.buildThumbnailKey).not.toHaveBeenCalled()
      expect(storageService.presignUpload).not.toHaveBeenCalled()
      expect(storageService.headObject).not.toHaveBeenCalled()
    })
  }

  it('initMediaCoverUpload returns a presigned PUT without persisting an unconfirmed key', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.findOne).mockResolvedValue(media as any)

    const result = await service.initMediaCoverUpload(userId, 'pub-1', 'media-1')

    expect(storageService.buildThumbnailKey).toHaveBeenCalledWith(media.storage_key)
    expect(storageService.presignUpload).toHaveBeenCalledWith(coverKey, 'image/jpeg', 900)
    expect(result).toEqual({
      mediaId: 'media-1',
      objectKey: coverKey,
      uploadUrl: 'http://presign/upload',
      method: 'PUT',
      expiresIn: 900,
    })
    expect(postMediaRepository.update).not.toHaveBeenCalled()
    expect(media.thumbnail_key).toBeNull()
  })

  it('rejects media belonging to another post', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.findOne).mockResolvedValue({ ...media, post_id: 2 } as any)

    await expect(service.initMediaCoverUpload(userId, 'pub-1', 'media-1')).rejects.toBeInstanceOf(NotFoundException)
    expect(postMediaRepository.findOne).toHaveBeenCalledWith({ where: { public_id: 'media-1', post_id: post.id } })
    expect(storageService.presignUpload).not.toHaveBeenCalled()
  })

  it('rejects cover uploads for image media', async () => {
    const { service, postRepository, postMediaRepository, storageService } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.findOne).mockResolvedValue({ ...media, media_type: 'image' } as any)

    await expect(service.initMediaCoverUpload(userId, 'pub-1', 'media-1')).rejects.toBeInstanceOf(BadRequestException)
    expect(storageService.presignUpload).not.toHaveBeenCalled()
  })

  it('confirmMediaCoverUpload rejects a missing object without changing media or jobs', async () => {
    const { service, postRepository, postMediaRepository, storageService, mediaProcessingService } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.findOne).mockResolvedValue(media as any)
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: false })

    await expect(service.confirmMediaCoverUpload(userId, 'pub-1', 'media-1')).rejects.toThrow('Cover image not fully uploaded')
    expect(storageService.headObject).toHaveBeenCalledWith(coverKey)
    expect(postMediaRepository.update).not.toHaveBeenCalled()
    expect(mediaProcessingService.createJob).not.toHaveBeenCalled()
    expect(mediaProcessingService.processMediaFromStorage).not.toHaveBeenCalled()
    expect(mediaProcessingService.getJob).not.toHaveBeenCalled()
  })

  it('confirmMediaCoverUpload persists the key and returns the draft without processing media', async () => {
    const { service, postRepository, postMediaRepository, storageService, mediaProcessingService } = buildModule()
    vi.mocked(postRepository.findOne).mockResolvedValue(post as any)
    vi.mocked(postMediaRepository.findOne).mockResolvedValue(media as any)
    vi.mocked(postMediaRepository.find).mockResolvedValue([{ ...media, thumbnail_key: coverKey } as any])
    vi.mocked(storageService.headObject).mockResolvedValue({ exists: true })

    const result = await service.confirmMediaCoverUpload(userId, 'pub-1', 'media-1')

    expect(postMediaRepository.update).toHaveBeenCalledWith(
      { public_id: 'media-1', post_id: post.id },
      { thumbnail_key: coverKey },
    )
    expect(result.postId).toBe('pub-1')
    expect(result.media[0].thumbnailUrl).toBe('http://presign/get')
    expect(storageService.presignUpload).not.toHaveBeenCalled()
    expect(mediaProcessingService.createJob).not.toHaveBeenCalled()
    expect(mediaProcessingService.processMediaFromStorage).not.toHaveBeenCalled()
    expect(mediaProcessingService.markCompleted).not.toHaveBeenCalled()
    expect(mediaProcessingService.markFailed).not.toHaveBeenCalled()
  })
})

describe('UploadMediaDto metadata validation', () => {
  const base = { fileName: 'clip.mp4', mimeType: 'video/mp4', size: 100, mediaType: 'video' }

  function metadataErrors(metadata: Record<string, unknown>) {
    return validate(plainToInstance(UploadMediaDto, { ...base, ...metadata }))
  }

  it('accepts positive metadata at the configured limits', async () => {
    expect(await metadataErrors({ durationSeconds: 3600, width: 4096, height: 1 })).toEqual([])
  })

  it.each([0, -1, 3600.1, Infinity, NaN, 'invalid'])('rejects invalid durationSeconds %s', async (durationSeconds) => {
    expect(await metadataErrors({ durationSeconds })).not.toEqual([])
  })

  it.each(['width', 'height'] as const)('rejects invalid %s values', async (field) => {
    for (const value of [0, -1, 1.5, 4097, Infinity, NaN]) {
      expect(await metadataErrors({ [field]: value })).not.toEqual([])
    }
  })
})
