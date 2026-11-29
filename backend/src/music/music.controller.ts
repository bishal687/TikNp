import { Controller, Get, Headers, Param, Query, Res, StreamableFile, UseGuards } from '@nestjs/common'
import { Response } from 'express'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { MusicTracksQueryDto } from './dto/music-query.dto'
import { MusicService } from './music.service'
import { MusicMood } from './music.types'

@Controller('music')
@UseGuards(OptionalJwtAuthGuard)
export class MusicController {
  constructor(private readonly musicService: MusicService) {}

  @Get('tracks')
  async getTracks(@Query() query: MusicTracksQueryDto) {
    const data = await this.musicService.getTracks(query.q, query.mood ?? MusicMood.ALL, query.limit ?? 20)
    return { success: true, message: 'Music tracks', data }
  }

  @Get('tracks/:id/audio')
  async streamAudio(
    @Param('id') id: string,
    @Headers('range') range: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const abortController = new AbortController()
    const onClose = () => {
      if (!response.writableEnded) abortController.abort()
    }
    response.once('close', onClose)

    try {
      const audio = await this.musicService.getAudioStream(id, range, abortController.signal)
      audio.body.once('close', () => response.off('close', onClose))
      response.status(audio.status)
      for (const [name, value] of Object.entries(audio.headers)) {
        response.setHeader(name, value)
      }
      return new StreamableFile(audio.body, {
        type: audio.headers['Content-Type'],
        length: audio.contentLength,
      })
    } catch (error) {
      response.off('close', onClose)
      throw error
    }
  }
}
