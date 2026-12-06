import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Body,
  Res,
  UseGuards,
} from '@nestjs/common'
import { Response } from 'express'
import { randomUUID } from 'node:crypto'
import { StorageService } from './storage.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime'])
const MEDIA_MAX_BYTES = 120 * 1024 * 1024

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
}

@Controller('media')
export class MediaController {
  constructor(private readonly storage: StorageService) {}

  /** Base64 upload used by the user app for avatars, covers, stories, and post media. */
  @Post('upload')
  @UseGuards(JwtAuthGuard)
  async upload(
    @CurrentUser() user: User,
    @Body() body: { filename?: string; contentType?: string; dataBase64?: string },
  ) {
    const contentType = String(body?.contentType ?? '')
      .toLowerCase()
      .split(';')[0]
      .trim()
    if (!IMAGE_TYPES.has(contentType) && !VIDEO_TYPES.has(contentType)) {
      throw new BadRequestException('Unsupported media type')
    }
    const raw = String(body?.dataBase64 ?? '')
    const base64 = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw
    if (!base64) throw new BadRequestException('dataBase64 is required')
    const buffer = Buffer.from(base64, 'base64')
    if (!buffer.length) throw new BadRequestException('Invalid media payload')
    if (buffer.length > MEDIA_MAX_BYTES) {
      throw new BadRequestException('Media exceeds the 120MB limit')
    }

    const key = `uploads/${user.id}/${randomUUID()}${EXT_BY_MIME[contentType] ?? ''}`
    await this.storage.putObject(key, buffer, contentType)
    return {
      success: true,
      message: 'Media uploaded',
      data: { ok: true, url: `/api/v1/media/${key}`, key },
    }
  }

  /** Streams stored media so relative /api/v1/media/<key> URLs work everywhere. */
  @Get('*key')
  async serve(@Param('key') keyParam: string | string[], @Res() res: Response) {
    const key = (Array.isArray(keyParam) ? keyParam.join('/') : String(keyParam ?? '')).replace(/^\/+/, '')
    if (!key || key.includes('..')) throw new BadRequestException('Invalid media key')

    const head = await this.storage.headObject(key)
    if (!head.exists) throw new NotFoundException('Media not found')

    const body = await this.storage.getObjectStream(key)
    res.setHeader('Content-Type', head.contentType ?? 'application/octet-stream')
    if (head.contentLength !== undefined) res.setHeader('Content-Length', String(head.contentLength))
    if (head.etag) res.setHeader('ETag', head.etag)
    res.setHeader('Cache-Control', 'public, max-age=86400')
    ;(body as any).on('error', () => res.destroy())
    ;(body as any).pipe(res)
  }
}
