import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { randomUUID } from 'node:crypto'
import { Recording, RecordingHighlight } from './entities/recording.entity'
import { User } from '../users/entities/user.entity'

const CAPTURE_SOURCES = new Set(['browser_display', 'browser_camera', 'obs_local'])

@Injectable()
export class RecordingsService {
  constructor(
    @InjectRepository(Recording)
    private readonly recordingRepository: Repository<Recording>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async listRecordings(userId: number, creatorUsername?: string) {
    const me = await this.getUser(userId)
    if (creatorUsername && creatorUsername !== me.username) {
      const other = await this.userRepository.findOne({ where: { username: creatorUsername } })
      if (!other) return { recordings: [] }
      const rows = await this.recordingRepository.find({
        where: { creator_id: other.id },
        order: { created_at: 'DESC' },
        take: 100,
      })
      return { recordings: rows.map((r) => this.toDto(r, other)) }
    }
    const rows = await this.recordingRepository.find({
      where: { creator_id: userId },
      order: { created_at: 'DESC' },
      take: 100,
    })
    return { recordings: rows.map((r) => this.toDto(r, me)) }
  }

  async registerRecording(
    userId: number,
    body: {
      roomId?: string | null
      title?: string
      gameCategory?: string
      captureSource?: string
      mimeType?: string
      durationSec?: number
      sizeBytes?: number
      localBlobKey?: string
      highlights?: RecordingHighlight[]
    },
  ) {
    const title = String(body?.title ?? '').trim()
    if (!title) throw new BadRequestException('A recording title is required')
    const localBlobKey = String(body?.localBlobKey ?? '').trim()
    if (!localBlobKey) throw new BadRequestException('localBlobKey is required')
    const captureSource = CAPTURE_SOURCES.has(String(body?.captureSource))
      ? String(body?.captureSource)
      : 'browser_camera'
    const durationSec = Math.max(0, Math.floor(Number(body?.durationSec) || 0))
    const user = await this.getUser(userId)

    const recording = this.recordingRepository.create({
      creator_id: userId,
      room_public_id: body?.roomId ? String(body.roomId).replace(/^room_/, '') : null,
      title: title.slice(0, 160),
      game_category: String(body?.gameCategory ?? '').slice(0, 80),
      capture_source: captureSource,
      mime_type: String(body?.mimeType ?? 'video/webm').slice(0, 100),
      duration_sec: durationSec,
      size_bytes: String(Math.max(0, Math.floor(Number(body?.sizeBytes) || 0))),
      local_blob_key: localBlobKey.slice(0, 255),
      highlights: this.sanitizeHighlights(body?.highlights, durationSec),
      clip_start_sec: 0,
      clip_end_sec: durationSec,
    })
    const saved = await this.recordingRepository.save(recording)
    return { ok: true, recording: this.toDto(saved, user) }
  }

  async addHighlight(userId: number, recordingPublicId: string, atSec: number, label: string) {
    const { recording, user } = await this.getOwned(userId, recordingPublicId)
    const at = Math.max(0, Math.min(recording.duration_sec, Math.floor(Number(atSec) || 0)))
    const highlights = Array.isArray(recording.highlights) ? [...recording.highlights] : []
    highlights.push({
      id: randomUUID(),
      atSec: at,
      label: String(label ?? '').trim().slice(0, 120) || `Highlight at ${at}s`,
      createdAt: new Date().toISOString(),
    })
    recording.highlights = highlights
    const saved = await this.recordingRepository.save(recording)
    return { ok: true, recording: this.toDto(saved, user) }
  }

  async updateTrim(userId: number, recordingPublicId: string, clipStartSec: number, clipEndSec: number) {
    const { recording, user } = await this.getOwned(userId, recordingPublicId)
    const start = Math.max(0, Math.min(recording.duration_sec, Math.floor(Number(clipStartSec) || 0)))
    const end = Math.max(0, Math.min(recording.duration_sec, Math.floor(Number(clipEndSec) || 0)))
    if (end <= start) throw new BadRequestException('clipEndSec must be greater than clipStartSec')
    recording.clip_start_sec = start
    recording.clip_end_sec = end
    const saved = await this.recordingRepository.save(recording)
    return { ok: true, recording: this.toDto(saved, user) }
  }

  async deleteRecording(userId: number, recordingPublicId: string) {
    const { recording } = await this.getOwned(userId, recordingPublicId)
    await this.recordingRepository.delete({ id: recording.id })
    return { ok: true }
  }

  private async getOwned(userId: number, recordingPublicId: string) {
    const recording = await this.recordingRepository.findOne({ where: { public_id: recordingPublicId } })
    if (!recording) throw new NotFoundException('Recording not found')
    if (Number(recording.creator_id) !== userId) throw new NotFoundException('Recording not found')
    const user = await this.getUser(userId)
    return { recording, user }
  }

  private async getUser(userId: number): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id: userId } })
    if (!user) throw new NotFoundException('User not found')
    return user
  }

  private sanitizeHighlights(highlights: RecordingHighlight[] | undefined, durationSec: number): RecordingHighlight[] {
    if (!Array.isArray(highlights)) return []
    return highlights.slice(0, 100).map((h) => ({
      id: h?.id ? String(h.id) : randomUUID(),
      atSec: Math.max(0, Math.min(durationSec, Math.floor(Number(h?.atSec) || 0))),
      label: String(h?.label ?? '').slice(0, 120),
      createdAt: h?.createdAt ? String(h.createdAt) : new Date().toISOString(),
    }))
  }

  private toDto(r: Recording, creator: User) {
    return {
      id: r.public_id,
      creatorUsername: creator.username,
      roomId: r.room_public_id ? `room_${r.room_public_id}` : null,
      title: r.title,
      gameCategory: r.game_category,
      captureSource: r.capture_source,
      mimeType: r.mime_type,
      durationSec: r.duration_sec,
      sizeBytes: Number(r.size_bytes ?? 0),
      localBlobKey: r.local_blob_key,
      verified: r.verified,
      retentionDays: r.retention_days,
      highlights: Array.isArray(r.highlights) ? r.highlights : [],
      clipStartSec: r.clip_start_sec,
      clipEndSec: r.clip_end_sec,
      publishedPostId: r.published_post_id,
      createdAt: r.created_at.toISOString(),
    }
  }
}
