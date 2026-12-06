import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { User } from '../users/entities/user.entity'
import { RecordingsService } from './recordings.service'
import type { RecordingHighlight } from './entities/recording.entity'

@Controller('recordings')
@UseGuards(JwtAuthGuard)
export class RecordingsController {
  constructor(private readonly recordings: RecordingsService) {}

  @Get()
  async list(@CurrentUser() user: User, @Query('creator') creator?: string) {
    return this.recordings.listRecordings(user.id, creator)
  }

  @Post()
  async register(
    @CurrentUser() user: User,
    @Body()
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
    return this.recordings.registerRecording(user.id, body ?? {})
  }

  @Post(':recordingId/highlights')
  async addHighlight(
    @CurrentUser() user: User,
    @Param('recordingId') recordingId: string,
    @Body() body: { atSec?: number; label?: string },
  ) {
    return this.recordings.addHighlight(user.id, recordingId, Number(body?.atSec) || 0, String(body?.label ?? ''))
  }

  @Patch(':recordingId/trim')
  async trim(
    @CurrentUser() user: User,
    @Param('recordingId') recordingId: string,
    @Body() body: { clipStartSec?: number; clipEndSec?: number },
  ) {
    return this.recordings.updateTrim(
      user.id,
      recordingId,
      Number(body?.clipStartSec) || 0,
      Number(body?.clipEndSec) || 0,
    )
  }

  @Delete(':recordingId')
  async remove(@CurrentUser() user: User, @Param('recordingId') recordingId: string) {
    return this.recordings.deleteRecording(user.id, recordingId)
  }
}
