import { afterEach, describe, it, mock } from 'node:test'
import assert from 'node:assert/strict'
import { S3Client, CopyObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'
import { StorageService } from '../src/storage/storage.service'

function makeService(overrides: Record<string, unknown> = {}) {
  const config = {
    get: (key: string) => key === 'storage' ? {
      endpoint: 'https://storage.test',
      bucket: 'chat-bucket',
      accessKey: 'unit-test-access',
      secretKey: 'unit-test-secret',
      region: 'us-east-1',
      ...overrides,
    } : undefined,
  } as any
  return new StorageService(config)
}

afterEach(() => mock.restoreAll())

describe('browser-facing storage URLs', () => {
  it('signs browser URLs with the public endpoint while backend requests use the internal endpoint', async () => {
    const requestEndpoints: string[] = []
    mock.method(S3Client.prototype, 'send', async function (this: S3Client) {
      const endpoint = await this.config.endpoint() as any
      requestEndpoints.push(typeof endpoint === 'string'
        ? endpoint
        : `${endpoint.protocol}//${endpoint.hostname}${endpoint.port ? `:${endpoint.port}` : ''}`)
      return {}
    })
    const service = makeService({
      endpoint: 'http://minio:9000',
      publicEndpoint: 'http://localhost:9000',
    })

    const upload = await service.presignUpload('uploads/1/post/video.mp4', 'video/mp4', 900, true)
    const download = await service.presignGet('uploads/1/post/video.mp4', 3600)

    assert.equal(new URL(upload.url).origin, 'http://localhost:9000')
    assert.equal(new URL(upload.url).pathname, '/chat-bucket/uploads/1/post/video.mp4')
    assert.deepEqual(upload.requiredHeaders, { 'If-None-Match': '*' })
    assert.equal(new URL(download.url).origin, 'http://localhost:9000')
    assert.ok(requestEndpoints.length >= 2)
    assert.ok(requestEndpoints.every(endpoint => endpoint.startsWith('http://minio:9000')))
  })

  it('falls back to the storage endpoint when no public endpoint is configured', async () => {
    mock.method(S3Client.prototype, 'send', async () => ({}))
    const upload = await makeService().presignUpload('uploads/1/post/video.mp4', 'video/mp4', 900)
    assert.equal(new URL(upload.url).origin, 'https://storage.test')
  })
})

describe('immutable chat attachment storage', () => {
  it('preserves zero content length and ETag metadata', async () => {
    const send = mock.method(S3Client.prototype, 'send', async () => ({
      ContentLength: 0,
      ContentType: 'image/jpeg',
      ETag: '"source-etag"',
    }))
    const head = await makeService().headObject('chat/1/empty.jpg')
    assert.deepEqual(head, { exists: true, contentLength: 0, contentType: 'image/jpeg', etag: '"source-etag"' })
    assert.ok(send.mock.calls[0].arguments[0] instanceof HeadObjectCommand)
  })

  it('copies with the source ETag and verifies the immutable object without deleting the source', async () => {
    const commands: any[] = []
    mock.method(S3Client.prototype, 'send', async (command: any) => {
      commands.push(command)
      if (command instanceof HeadObjectCommand) {
        return { ContentLength: 12, ContentType: 'image/jpeg', ETag: command.input.Key.startsWith('chat-media/') ? '"copy-etag"' : '"source-etag"' }
      }
      return {}
    })
    const result = await makeService().promoteAttachment('chat/1/source.jpg', 1)
    assert.match(result.storageKey, /^chat-media\/1\/[0-9a-f-]{36}$/)
    assert.equal(result.etag, '"copy-etag"')

    const copy = commands.find((command) => command instanceof CopyObjectCommand)
    assert.equal(copy.input.Bucket, 'chat-bucket')
    assert.equal(copy.input.Key, result.storageKey)
    assert.equal(copy.input.CopySource, 'chat-bucket/chat/1/source.jpg')
    assert.equal(copy.input.CopySourceIfMatch, '"source-etag"')
    assert.equal(copy.input.ContentType, 'image/jpeg')
    assert.deepEqual(commands.filter((command) => command instanceof DeleteObjectCommand), [])
  })

  it('deletes an unverifiable promoted object without deleting the source', async () => {
    const deleted: string[] = []
    mock.method(S3Client.prototype, 'send', async (command: any) => {
      if (command instanceof HeadObjectCommand) {
        return {
          ContentLength: command.input.Key.startsWith('chat-media/') ? 99 : 12,
          ContentType: 'image/jpeg',
          ETag: '"etag"',
        }
      }
      if (command instanceof DeleteObjectCommand) deleted.push(command.input.Key)
      return {}
    })
    await assert.rejects(() => makeService().promoteAttachment('chat/1/source.jpg', 1), /promotion could not be verified/)
    assert.equal(deleted.length, 1)
    assert.match(deleted[0], /^chat-media\/1\//)
    assert.ok(!deleted.includes('chat/1/source.jpg'))
  })

  it('rejects missing source versions before attempting a copy', async () => {
    let copies = 0
    mock.method(S3Client.prototype, 'send', async (command: any) => {
      if (command instanceof CopyObjectCommand) copies++
      throw Object.assign(new Error('missing'), { name: 'NotFound' })
    })
    await assert.rejects(() => makeService().promoteAttachment('chat/1/missing.jpg', 1), /version could not be verified/)
    assert.equal(copies, 0)
  })
})
