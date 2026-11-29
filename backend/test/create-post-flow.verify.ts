import { test } from 'node:test'
import assert from 'node:assert'
import { PostStatus, Visibility } from '../src/common/dto/enums.dto'
import { PostsService } from '../src/posts/services/posts.service'
import { Post } from '../src/posts/entities/post.entity'
import { PostMedia } from '../src/posts/entities/post-media.entity'
import { Hashtag } from '../src/posts/entities/hashtag.entity'
import { PostHashtag } from '../src/posts/entities/post-hashtag.entity'
import { Mention } from '../src/posts/entities/mention.entity'
import { User } from '../src/users/entities/user.entity'

function repo<T>() {
  const store: any[] = []
  return {
    find: async () => [...store],
    findOne: async (opts: any) => {
      if (!opts || !opts.where) return undefined
      const { where } = opts
      if (where.public_id !== undefined) return store.find((e) => e.public_id === where.public_id) ?? undefined
      if (where.id !== undefined) return store.find((e) => e.id === where.id) ?? undefined
      if (where.user_id !== undefined && where.status !== undefined && where.deleted_at !== undefined) {
        return store.find((e) => e.user_id === where.user_id && e.status === where.status && e.deleted_at === where.deleted_at) ?? undefined
      }
      if (where.user_id !== undefined && where.status !== undefined) {
        return store.find((e) => e.user_id === where.user_id && e.status === where.status) ?? undefined
      }
      return undefined
    },
    save: async (e: any) => { if (!e.id) e.id = store.length + 1; if (!e.public_id) e.public_id = 'pub-' + store.length; store.push(e); return e },
    update: async () => ({ affected: 1 }),
    remove: async (e: any) => { const i = store.indexOf(e); if (i >= 0) store.splice(i, 1) },
    create: (dto: any) => dto,
    insert: async () => ({ identifiers: [{ id: 1 }] }),
    increment: async () => ({ affected: 1 }),
    count: async () => 0,
    delete: async () => ({ affected: 1 }),
    [Symbol.for('store')]: store,
  } as any
}

function draftPostObj(overrides: any = {}) {
  return { id: 1, public_id: 'pub-1', user_id: 100, status: PostStatus.DRAFT, caption: null, visibility: Visibility.PUBLIC, deleted_at: null, ...overrides } as any
}

function makeService(overrides: any = {}) {
  const postRepository = repo<Post>()
  const postMediaRepository = repo<PostMedia>()
  const userRepository = repo<User>()
  const hashtagRepository = repo<any>()
  const postHashtagRepository = repo<any>()
  const mentionRepository = repo<any>()

  const storageService = {
    buildObjectKey: (u: number, p: string, f: string) => `uploads/${u}/${p}/${f}`,
    presignUpload: async () => ({ url: 'http://presign/upload', method: 'PUT', expiresIn: 900 }),
    presignGet: async () => ({ url: 'http://presign/get', expiresIn: 3600 }),
    headObject: async () => ({ exists: false }),
    deleteObject: async () => undefined,
  }
  const mediaProcessingService = {
    createJob: async () => 'job-1',
    getJob: async () => null,
    processMediaFromStorage: async () => ({ width: 100, height: 100, durationSeconds: null, thumbnailKey: null, mimeType: 'image/png' }),
  }
  const hashtagService = {
    normalizeHashtag: (input: string) => ({ normalized: input.toLowerCase().replace(/^#+/, ''), valid: true, error: null }),
    getOrCreateHashtag: (name: string) => ({ id: 1, name, usage_count: 0 }),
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
    getRepository: (token: any) => repoMap.get(token) ?? repo(),
  }
  const dataSource = { transaction: async (cb: any) => cb(manager) } as any

  const configGet = (key: string) => {
    if (key === 'post') return { maxMediaPerPost: 10, minMediaPerPost: 1, maxCaptionLength: 4000, maxMentions: 50, maxHashtags: 30, maxFileSizeBytes: 100 * 1024 * 1024, uploadExpiresInSeconds: 900, allowedImageMimeTypes: ['image/jpeg','image/png','image/webp','image/gif'], allowedVideoMimeTypes: ['video/mp4','video/quicktime','video/webm'] }
    if (key === 'storage') return { endpoint: 'http://localhost:9000', bucket: 'tiknp', accessKey: 'k', secretKey: 's', region: 'us-east-1' }
    if (key === 'redis') return { host: 'localhost', port: 6379 }
    return undefined
  }
  const configService = { get: configGet }

  const service = new PostsService(
    postRepository, postMediaRepository, repo(), hashtagRepository, postHashtagRepository, mentionRepository,
    repo(), repo(), repo(), repo(), userRepository, repo(), repo(),
    dataSource, storageService, mediaProcessingService, hashtagService, configService,
  )
  return { service, postRepository, postMediaRepository, userRepository, hashtagRepository, postHashtagRepository, mentionRepository, storageService, mediaProcessingService, hashtagService }
}

test('createDraft returns draft with public id', async () => {
  const { service, postRepository } = makeService()
  const res = await service.createDraft(100, { caption: 'hi' })
  assert.strictEqual(res.status, PostStatus.DRAFT)
  assert.ok(typeof res.postId === 'string' && res.postId.length > 0)
  const saved = postRepository[Symbol.for('store')][0]
  assert.strictEqual(saved.status, PostStatus.DRAFT)
})

test('initMediaUpload rejects unsupported mime', async () => {
  const { service, postRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  await assert.rejects(() => service.initMediaUpload(100, 'pub-1', { fileName: 'x.txt', mimeType: 'text/plain', size: 100, mediaType: 'image' }), /Unsupported/)
})

test('initMediaUpload rejects oversized file', async () => {
  const { service, postRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  await assert.rejects(() => service.initMediaUpload(100, 'pub-1', { fileName: 'x.mp4', mimeType: 'video/mp4', size: 999999999, mediaType: 'video' }), /maximum size/)
})

test('initMediaUpload rejects more than 10 media', async () => {
  const { service, postRepository, postMediaRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => Array(10).fill({})
  await assert.rejects(() => service.initMediaUpload(100, 'pub-1', { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 100, mediaType: 'image' }), /Maximum 10/)
})

test('initMediaUpload returns presigned url', async () => {
  const { service, postRepository, postMediaRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => []
  service.postMediaRepository.save = async (e: any) => { e.public_id = 'media-1'; e.storage_key = 'uploads/100/pub-1/x.jpg'; e.display_order = 0; return e }
  const res = await service.initMediaUpload(100, 'pub-1', { fileName: 'x.jpg', mimeType: 'image/jpeg', size: 5000, mediaType: 'image' })
  assert.strictEqual(res.uploadUrl, 'http://presign/upload')
  assert.strictEqual(res.mediaId, 'media-1')
})

test('publish rejects draft with no media', async () => {
  const { service, postRepository, postMediaRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => []
  await assert.rejects(() => service.publishPost(100, 'pub-1', {}), /Minimum 1/)
})

test('publish rejects media not uploaded', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: false })
  await assert.rejects(() => service.publishPost(100, 'pub-1', {}), /not fully uploaded/)
})

test('publish rejects media not processed', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'pending' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  await assert.rejects(() => service.publishPost(100, 'pub-1', {}), /not processed/)
})

test('publish rejects caption over 4000 chars', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  await assert.rejects(() => service.publishPost(100, 'pub-1', { caption: 'a'.repeat(4001) }), /exceeds/)
})

test('publish rejects more than 50 mentions', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  const caps = Array(51).fill(0).map((_, i) => `@u${i}`).join(' ')
  await assert.rejects(() => service.publishPost(100, 'pub-1', { caption: caps }), /Maximum 50 unique mentions/)
})

test('publish rejects unknown mentioned user', async () => {
  const { service, postRepository, postMediaRepository, storageService, userRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  service.userRepository.find = async () => []
  await assert.rejects(() => service.publishPost(100, 'pub-1', { caption: '@ghost hi' }), /not found/)
})

test('publish rejects invalid hashtag', async () => {
  const { service, postRepository, postMediaRepository, storageService, hashtagService } = makeService()
  service.postRepository.findOne = async () => draftPostObj()
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  service.hashtagService.normalizeHashtag = () => ({ normalized: '', valid: false, error: 'bad' })
  await assert.rejects(() => service.publishPost(100, 'pub-1', { caption: '#bad!' }), /bad/)
})

test('publish succeeds and blocks duplicate publication', async () => {
  const { service, postRepository, postMediaRepository, storageService, userRepository } = makeService()
  const draft: Post = draftPostObj()
  service.postRepository.findOne = async () => draft
  service.postMediaRepository.find = async () => [{ post_id: 1, public_id: 'media-1', storage_key: 'k', processing_status: 'completed' } as any]
  service.storageService.headObject = async () => ({ exists: true })
  service.userRepository.find = async () => []
  service.postRepository.update = async () => ({ affected: 1 })
  let published = false
  service.postRepository.findOne = async () => {
    if (!published) { published = true; return draft }
    return { ...draft, status: PostStatus.PUBLISHED, published_at: new Date(), deleted_at: null } as any
  }
  const res = await service.publishPost(100, 'pub-1', {})
  assert.strictEqual(res.status, PostStatus.PUBLISHED)
  assert.ok(res.publishedAt)
  service.postRepository.update = async () => ({ affected: 0 })
  await assert.rejects(() => service.publishPost(100, 'pub-1', {}), /drafts?|already published/)
})

test('getDrafts returns only owner drafts', async () => {
  const { service, postRepository } = makeService()
  const d = draftPostObj()
  service.postRepository.find = async () => [d]
  service.postRepository.findOne = async () => d
  const drafts = await service.getDrafts(100)
  assert.strictEqual(drafts.length, 1)
  assert.strictEqual(drafts[0].status, PostStatus.DRAFT)
})

test('deleteDraft rejects non-draft', async () => {
  const { service, postRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj({ status: PostStatus.PUBLISHED })
  await assert.rejects(() => service.deleteDraft(100, 'pub-1'), /not a draft/)
})

test('deleteDraft removes post and deletes storage objects', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  const post = draftPostObj()
  service.postRepository.findOne = async () => post
  service.postMediaRepository.find = async () => [{ post_id: 1, storage_key: 'k1', thumbnail_key: 't1' } as any]
  const calls: string[] = []
  service.storageService.deleteObject = async (k: string) => { calls.push(k) }
  const res = await service.deleteDraft(100, 'pub-1')
  assert.strictEqual(res.success, true)
  assert.ok(calls.includes('k1') && calls.includes('t1'))
})

test('deletePublishedPost rejects non-owner and non-published', async () => {
  const { service, postRepository } = makeService()
  service.postRepository.findOne = async () => draftPostObj({ user_id: 999, status: PostStatus.PUBLISHED })
  await assert.rejects(() => service.deletePublishedPost(100, 'pub-1'), /do not own/)
  service.postRepository.findOne = async () => draftPostObj({ status: PostStatus.DRAFT })
  await assert.rejects(() => service.deletePublishedPost(100, 'pub-1'), /Only published/)
})

test('deletePublishedPost soft deletes and cleans storage', async () => {
  const { service, postRepository, postMediaRepository, storageService } = makeService()
  const post = draftPostObj({ status: PostStatus.PUBLISHED })
  service.postRepository.findOne = async () => post
  service.postMediaRepository.find = async () => [{ post_id: 1, storage_key: 'k1', thumbnail_key: null } as any]
  service.postRepository.save = async (e: any) => e
  const calls: string[] = []
  service.storageService.deleteObject = async (k: string) => { calls.push(k) }
  const res = await service.deletePublishedPost(100, 'pub-1')
  assert.strictEqual(res.success, true)
  assert.strictEqual(post.status, PostStatus.DELETED)
  assert.ok(post.deleted_at)
  assert.ok(calls.includes('k1'))
})
