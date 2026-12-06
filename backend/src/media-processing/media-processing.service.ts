import {
  Injectable,
  Logger,
  InternalServerErrorException,
  BadRequestException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import Redis from 'ioredis'
import { PostMedia } from '../posts/entities/post-media.entity'
import { StorageService } from '../storage/storage.service'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { writeFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const execFileAsync = promisify(execFile)

export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed'

export interface MediaMetadata {
  width: number | null
  height: number | null
  durationSeconds: number | null
  thumbnailKey: string | null
  mimeType: string | null
}

export interface JobRecord {
  jobId: string
  mediaId: string
  postId: number
  mediaType: string
  status: ProcessingStatus
  progress: number
  error: string | null
  metadata: MediaMetadata | null
  updatedAt: string
}

const JOB_TTL_SECONDS = 7 * 24 * 60 * 60

interface ImageInspection {
  format: string
  width: number
  height: number
  mimeType: string
}

@Injectable()
export class MediaProcessingService {
  private readonly logger = new Logger(MediaProcessingService.name)
  private readonly redis: Redis
  private readonly ffprobePath: string
  private readonly ffmpegPath: string

  constructor(
    private readonly configService: ConfigService,
    private readonly storageService: StorageService,
    @InjectRepository(PostMedia)
    private readonly postMediaRepository: Repository<PostMedia>,
  ) {
    const redis = this.configService.get('redis') as { host: string; port: number; password?: string } | undefined
    if (!redis) {
      throw new InternalServerErrorException('Redis is not configured.')
    }
    this.redis = new Redis({
      host: redis.host,
      port: redis.port,
      password: redis.password,
      lazyConnect: true,
      maxRetriesPerRequest: 2,
    })
    this.ffprobePath = process.env.FFPROBE_PATH ?? 'ffprobe'
    this.ffmpegPath = process.env.FFMPEG_PATH ?? 'ffmpeg'
    void this.redis.connect()
  }

  private jobKey(mediaId: string): string {
    return `mp:job:${mediaId}`
  }

  private mediaJobKey(mediaId: string): string {
    return `mp:media:${mediaId}`
  }

  async createJob(mediaId: string, postId: number, mediaType: string): Promise<string> {
    const jobId = mediaId
    const record: JobRecord = {
      jobId,
      mediaId,
      postId,
      mediaType,
      status: 'pending',
      progress: 0,
      error: null,
      metadata: null,
      updatedAt: new Date().toISOString(),
    }
    await this.redis.set(this.jobKey(mediaId), JSON.stringify(record), 'EX', JOB_TTL_SECONDS)
    await this.redis.set(this.mediaJobKey(mediaId), jobId, 'EX', JOB_TTL_SECONDS)
    await this.postMediaRepository.update({ public_id: mediaId }, { processing_status: 'pending' })
    return jobId
  }

  async getJob(mediaId: string): Promise<JobRecord | null> {
    const raw = await this.redis.get(this.jobKey(mediaId))
    if (!raw) return null
    return JSON.parse(raw) as JobRecord
  }

  private async setJob(mediaId: string, patch: Partial<JobRecord>): Promise<void> {
    const existing = await this.getJob(mediaId)
    const record: JobRecord = {
      ...(existing ?? { jobId: mediaId, mediaId, postId: 0, mediaType: '', status: 'pending', progress: 0, error: null, metadata: null, updatedAt: new Date().toISOString() }),
      ...patch,
      updatedAt: new Date().toISOString(),
    }
    await this.redis.set(this.jobKey(mediaId), JSON.stringify(record), 'EX', JOB_TTL_SECONDS)
    const dbPatch: Partial<PostMedia> = {}
    if (patch.status !== undefined) dbPatch.processing_status = patch.status
    if (patch.metadata?.width !== undefined) dbPatch.width = patch.metadata.width
    if (patch.metadata?.height !== undefined) dbPatch.height = patch.metadata.height
    if (patch.metadata?.durationSeconds !== undefined) dbPatch.duration_seconds = patch.metadata.durationSeconds === null ? null : String(patch.metadata.durationSeconds)
    if (patch.metadata?.thumbnailKey) dbPatch.thumbnail_key = patch.metadata.thumbnailKey
    if (Object.keys(dbPatch).length > 0) {
      await this.postMediaRepository.update({ public_id: mediaId }, dbPatch)
    }
  }

  async markProcessing(mediaId: string): Promise<void> {
    await this.setJob(mediaId, { status: 'processing', progress: 10, error: null })
  }

  async markCompleted(mediaId: string, metadata: MediaMetadata): Promise<void> {
    await this.setJob(mediaId, { status: 'completed', progress: 100, error: null, metadata })
  }

  async markFailed(mediaId: string, error: string): Promise<void> {
    await this.setJob(mediaId, { status: 'failed', progress: 0, error, metadata: null })
  }

  /**
   * Inspect an uploaded object from storage: validate actual content against the
   * declared MIME type, extract dimensions/duration, and persist metadata.
   */
  async processMediaFromStorage(mediaId: string, postId: number, mediaType: string, objectKey: string, declaredMimeType: string): Promise<MediaMetadata> {
    await this.markProcessing(mediaId)

    let buffer: Buffer
    try {
      const stream = await this.storageService.getObjectStream(objectKey)
      const chunks: Buffer[] = []
      for await (const chunk of stream as any) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      }
      buffer = Buffer.concat(chunks)
    } catch (err: any) {
      const msg = err?.message ?? 'Failed to download object from storage'
      await this.markFailed(mediaId, msg)
      throw new BadRequestException(msg)
    }

    // Validate actual file content (magic bytes), not client-provided MIME alone.
    const detected = detectMimeFromBuffer(buffer)
    if (detected && !mimeTypeMatches(declaredMimeType, detected)) {
      await this.markFailed(mediaId, `File content (${detected}) does not match declared type (${declaredMimeType})`)
      throw new BadRequestException(`File content does not match declared type. Expected ${declaredMimeType}, detected ${detected}.`)
    }

    let metadata: MediaMetadata = { width: null, height: null, durationSeconds: null, thumbnailKey: null, mimeType: detected ?? declaredMimeType }

    if (mediaType === 'image') {
      const image = inspectImage(buffer)
      if (image) {
        metadata.width = image.width
        metadata.height = image.height
        metadata.mimeType = image.mimeType
      }
      // Thumbnail generation requires an image-processing library (e.g. sharp) or
      // ffmpeg; left null here and documented as an unresolved dependency.
      await this.markCompleted(mediaId, metadata)
      return metadata
    }

    // Video: extract duration/dimensions via ffprobe when available.
    const ffprobe = await probeVideo(buffer)
    if (ffprobe) {
      metadata.durationSeconds = ffprobe.durationSeconds
      metadata.width = ffprobe.width
      metadata.height = ffprobe.height
      await this.markCompleted(mediaId, metadata)
      return metadata
    }

    const requireVideoProbe = this.configService.get<{ requireVideoProbe?: boolean }>('post')?.requireVideoProbe === true
    if (!requireVideoProbe) {
      const media = await this.postMediaRepository.findOne({ where: { public_id: mediaId, post_id: postId } })
      metadata.width = media?.width ?? null
      metadata.height = media?.height ?? null
      metadata.durationSeconds = media?.duration_seconds ? Number(media.duration_seconds) : null
      await this.markCompleted(mediaId, metadata)
      return metadata
    }

    await this.markFailed(mediaId, 'Video processing requires ffmpeg/ffprobe, which is not installed in this environment.')
    throw new BadRequestException('Video processing requires ffmpeg/ffprobe, which is not installed.')
  }

  async cleanupAbandoned(olderThanSeconds: number): Promise<number> {
    // Best-effort scan of Redis job keys for failed/stale pending jobs.
    const keys = await this.redis.keys('mp:job:*')
    let cleaned = 0
    const cutoff = Date.now() - olderThanSeconds * 1000
    for (const key of keys) {
      const raw = await this.redis.get(key)
      if (!raw) continue
      let record: JobRecord
      try { record = JSON.parse(raw) } catch { continue }
      const updated = new Date(record.updatedAt).getTime()
      if ((record.status === 'failed' || record.status === 'pending') && updated < cutoff) {
        await this.redis.del(key)
        await this.redis.del(this.mediaJobKey(record.mediaId))
        cleaned += 1
      }
    }
    return cleaned
  }

  async onModuleDestroy(): Promise<void> {
    try { this.redis.disconnect() } catch {}
  }
}

function mimeTypeMatches(declared: string, detected: string): boolean {
  const d = declared.toLowerCase()
  const t = detected.toLowerCase()
  if (d === t) return true
  const imageMap: Record<string, string[]> = {
    'image/jpeg': ['image/jpeg', 'image/jpg'],
    'image/png': ['image/png'],
    'image/webp': ['image/webp'],
    'image/gif': ['image/gif'],
  }
  const videoMap: Record<string, string[]> = {
    'video/mp4': ['video/mp4'],
    'video/quicktime': ['video/quicktime', 'video/x-matroska', 'video/webm'],
    'video/webm': ['video/webm'],
  }
  const all = { ...imageMap, ...videoMap }
  const allowed = all[d]
  return !!allowed && allowed.includes(t)
}

/* ------------------------------------------------------------------ */
/* Magic-byte content inspection (no external image/video libraries)   */
/* ------------------------------------------------------------------ */

function detectMimeFromBuffer(buffer: Buffer): string | null {
  if (buffer.length < 16) return null
  // PNG
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47
    && buffer[4] === 0x0D && buffer[5] === 0x0A && buffer[6] === 0x1A && buffer[7] === 0x0A) {
    return 'image/png'
  }
  // JPEG
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) return 'image/jpeg'
  // GIF
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46
    && buffer[3] === 0x38 && (buffer[4] === 0x37 || buffer[4] === 0x39) && buffer[5] === 0x61) {
    return 'image/gif'
  }
  // WEBP
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46
    && buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50) {
    return 'image/webp'
  }
  // WebM / Matroska (EBML)
  if (buffer[0] === 0x1A && buffer[1] === 0x45 && buffer[2] === 0xDF && buffer[3] === 0xA3) {
    return 'video/webm'
  }
  // MP4 / QuickTime: ftyp box at offset 4
  if (buffer.length > 8 && buffer[4] === 0x66 && buffer[5] === 0x74 && buffer[6] === 0x79 && buffer[7] === 0x70) {
    const brand = buffer.slice(8, 12).toString('latin1')
    if (brand === 'qt  ' || brand === 'QT  ') return 'video/quicktime'
    return 'video/mp4'
  }
  return null
}

function inspectImage(buffer: Buffer): ImageInspection | null {
  const len = buffer.length
  if (len < 24) return null
  // PNG: IHDR width/height at 16/23 (big-endian)
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47
    && buffer[12] === 0x49 && buffer[13] === 0x48 && buffer[14] === 0x44 && buffer[15] === 0x52) {
    const width = buffer.readUInt32BE(16)
    const height = buffer.readUInt32BE(20)
    if (width > 0 && height > 0) return { format: 'png', width, height, mimeType: 'image/png' }
  }
  // JPEG: scan for SOF marker
  if (buffer[0] === 0xFF && buffer[1] === 0xD8 && buffer[2] === 0xFF) {
    let i = 2
    while (i + 8 < len) {
      if (buffer[i] !== 0xFF) { i += 1; continue }
      const marker = buffer[i + 1]
      if (marker === 0xD8 || marker === 0xD9 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue }
      if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4) {
        const segLen = buffer.readUInt16BE(i + 2)
        if (segLen >= 8 && i + 2 + segLen <= len) {
          const height = buffer.readUInt16BE(i + 5)
          const width = buffer.readUInt16BE(i + 7)
          if (width > 0 && height > 0) return { format: 'jpeg', width, height, mimeType: 'image/jpeg' }
        }
      }
      const segLen = buffer.readUInt16BE(i + 2)
      if (segLen < 2) break
      i += 2 + segLen
    }
  }
  // GIF: width at 6, height at 8 (little-endian)
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46 && len >= 10) {
    const width = buffer.readUInt16LE(6)
    const height = buffer.readUInt16LE(8)
    if (width > 0 && height > 0) return { format: 'gif', width, height, mimeType: 'image/gif' }
  }
  // WEBP VP8: width/height at 14/16 (little-endian, value minus 1, masked 0x3FFF)
  if (buffer[0] === 0x52 && buffer[1] === 0x49 && buffer[2] === 0x46 && buffer[3] === 0x46
    && buffer[8] === 0x57 && buffer[9] === 0x45 && buffer[10] === 0x42 && buffer[11] === 0x50
    && len >= 18 && buffer[12] === 0x56 && buffer[13] === 0x50 && buffer[14] === 0x08) {
    const width = (buffer.readUInt16LE(14) & 0x3FFF) + 1
    const height = (buffer.readUInt16LE(16) & 0x3FFF) + 1
    if (width > 0 && height > 0) return { format: 'webp', width, height, mimeType: 'image/webp' }
  }
  return null
}

interface VideoProbe {
  durationSeconds: number
  width: number
  height: number
}

async function probeVideo(buffer: Buffer): Promise<VideoProbe | null> {
  let tmpPath: string | null = null
  try {
    tmpPath = join(tmpdir(), `AVYRA-probe-${Date.now()}-${Math.random().toString(36).slice(2)}`)
    await writeFile(tmpPath, buffer)
    const stdout = await execFileAsync('ffprobe', [
      '-v', 'error',
      '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,duration',
      '-of', 'csv=p=0',
      tmpPath,
    ], { timeout: 20000 })
    const line = String(stdout).trim().split('\n')[0]
    const parts = line.split(',')
    if (parts.length < 3) return null
    const width = Number(parts[0])
    const height = Number(parts[1])
    const duration = Number(parts[2])
    if (!width || !height || !duration) return null
    return { durationSeconds: duration, width, height }
  } catch {
    return null
  } finally {
    if (tmpPath) {
      try { await unlink(tmpPath) } catch {}
    }
  }
}

