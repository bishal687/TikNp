import {
  Injectable,
  Logger,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import {
  S3Client,
  PutObjectCommand,
  CopyObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectCommand,
  CreateBucketCommand,
  PutBucketCorsCommand,
  GetObjectCommandOutput,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { v4 as uuidv4 } from 'uuid'

export type StorageMimeCategory = 'image' | 'video'

export interface StorageConfig {
  endpoint: string
  publicEndpoint?: string
  bucket: string
  accessKey: string
  secretKey: string
  region: string
}

export interface PresignedUpload {
  url: string
  method: string
  objectKey: string
  expiresIn: number
  requiredHeaders?: Record<string, string>
}

export interface PresignedGet {
  url: string
  expiresIn: number
}

export interface ObjectHead {
  exists: boolean
  contentLength?: number
  contentType?: string
  etag?: string
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name)
  private readonly s3: S3Client
  private readonly signingS3: S3Client
  private readonly bucket: string
  private bucketEnsured = false

  constructor(private readonly configService: ConfigService) {
    const storage = this.configService.get('storage') as StorageConfig | undefined
    if (!storage?.endpoint || !storage?.bucket || !storage?.accessKey || !storage?.secretKey) {
      throw new InternalServerErrorException('Storage is not configured. Set STORAGE_ENDPOINT, STORAGE_BUCKET, STORAGE_ACCESS_KEY and STORAGE_SECRET_KEY.')
    }
    this.bucket = storage.bucket
    const clientConfig = {
      region: storage.region,
      credentials: { accessKeyId: storage.accessKey, secretAccessKey: storage.secretKey },
      forcePathStyle: true,
      // S3-compatible stores (RustFS/MinIO) reject the SDK's default CRC32
      // checksum headers on presigned PUTs — only send checksums when required.
      requestChecksumCalculation: 'WHEN_REQUIRED' as const,
      responseChecksumValidation: 'WHEN_REQUIRED' as const,
    }
    this.s3 = new S3Client({ ...clientConfig, endpoint: storage.endpoint })
    // Browser-facing URLs must use a reachable host; backend requests stay on the internal endpoint.
    const publicEndpoint = storage.publicEndpoint?.trim() || storage.endpoint
    this.signingS3 = publicEndpoint === storage.endpoint
      ? this.s3
      : new S3Client({ ...clientConfig, endpoint: publicEndpoint })
  }

  async ensureBucket(): Promise<void> {
    if (this.bucketEnsured) return
    try {
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }))
      this.logger.log(`Ensured storage bucket exists: ${this.bucket}`)
    } catch (err: any) {
      if (err.name === 'BucketAlreadyExists' || err.name === 'BucketAlreadyOwnedByYou' || err.$metadata?.httpStatusCode === 409) {
        // Bucket already exists and is owned by us.
      } else {
        this.logger.warn(`Could not ensure bucket ${this.bucket}: ${err?.message ?? err}`)
      }
    }
    try {
      await this.s3.send(new PutBucketCorsCommand({
        Bucket: this.bucket,
        CORSConfiguration: {
          CORSRules: [{
            AllowedOrigins: ['*'],
            AllowedMethods: ['PUT', 'GET', 'HEAD'],
            AllowedHeaders: ['*'],
            ExposeHeaders: ['ETag'],
            MaxAgeSeconds: 3000,
          }],
        },
      }))
    } catch (err: any) {
      this.logger.warn(`Could not configure CORS on bucket ${this.bucket}: ${err?.message ?? err}`)
    }
    this.bucketEnsured = true
  }

  /**
   * Object key isolation by user and post. No client-supplied path segments are
   * embedded verbatim; the file name is sanitized and a UUID prefix is used.
   */
  buildObjectKey(userId: number, postId: string | number, fileName: string): string {
    const safeName = String(fileName)
      .replace(/\\/g, '_')
      .replace(/\/\.+/g, '_')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/\.+/g, '.')
      .slice(0, 120)
    return `uploads/${userId}/${postId}/${uuidv4()}-${safeName}`
  }

  buildThumbnailKey(objectKey: string): string {
    return objectKey.replace(/^uploads\//, 'thumbnails/')
  }

  async presignUpload(objectKey: string, contentType: string, expiresInSeconds: number, ifNoneMatch = false): Promise<PresignedUpload> {
    await this.ensureBucket()
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: contentType,
      ...(ifNoneMatch ? { IfNoneMatch: '*' } : {}),
    })
    const url = await getSignedUrl(this.signingS3, command, { expiresIn: expiresInSeconds })
    return {
      url,
      method: 'PUT',
      objectKey,
      expiresIn: expiresInSeconds,
      requiredHeaders: ifNoneMatch ? { 'If-None-Match': '*' } : undefined,
    }
  }

  async promoteAttachment(sourceKey: string, userId: number): Promise<{ storageKey: string; etag: string }> {
    const source = await this.headObject(sourceKey)
    if (!source.exists || !source.etag || source.contentType === undefined) {
      throw new BadRequestException('Attachment version could not be verified')
    }
    const storageKey = `chat-media/${userId}/${uuidv4()}`
    await this.s3.send(new CopyObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      CopySource: `${this.bucket}/${sourceKey}`,
      CopySourceIfMatch: source.etag,
      ContentType: source.contentType,
    }))
    const promoted = await this.headObject(storageKey)
    if (!promoted.exists || !promoted.etag || promoted.contentLength !== source.contentLength || promoted.contentType !== source.contentType) {
      await this.deleteObject(storageKey)
      throw new BadRequestException('Attachment promotion could not be verified')
    }
    return { storageKey, etag: promoted.etag }
  }

  async presignGet(objectKey: string, expiresInSeconds = 3600): Promise<PresignedGet> {
    await this.ensureBucket()
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: objectKey })
    const url = await getSignedUrl(this.signingS3, command, { expiresIn: expiresInSeconds })
    return { url, expiresIn: expiresInSeconds }
  }

  async headObject(objectKey: string): Promise<ObjectHead> {
    try {
      const res = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: objectKey }))
      return {
        exists: true,
        contentLength: res.ContentLength !== undefined ? Number(res.ContentLength) : undefined,
        contentType: res.ContentType ?? undefined,
        etag: res.ETag,
      }
    } catch (err: any) {
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        return { exists: false }
      }
      throw err
    }
  }

  async deleteObject(objectKey: string, options: { strict?: boolean } = {}): Promise<void> {
    try {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: objectKey }))
    } catch (err) {
      this.logger.warn(`Failed to delete object ${objectKey}: ${err}`)
      if (options.strict) throw err
    }
  }

  async getObjectStream(objectKey: string): Promise<GetObjectCommandOutput['Body']> {
    await this.ensureBucket()
    const res = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: objectKey }))
    if (!res.Body) {
      throw new NotFoundException(`Object not found: ${objectKey}`)
    }
    return res.Body
  }

  async uploadStream(objectKey: string, stream: any, contentType: string): Promise<void> {
    await this.ensureBucket()
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, Body: stream, ContentType: contentType }))
  }

  async putObject(objectKey: string, body: Buffer, contentType: string): Promise<void> {
    await this.ensureBucket()
    await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, Body: body, ContentType: contentType }))
  }
}
