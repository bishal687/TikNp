import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator'
import { Type } from 'class-transformer'

export class ParticipantMediaStateDto {
  @IsOptional()
  @IsBoolean()
  video?: boolean

  @IsOptional()
  @IsBoolean()
  audio?: boolean
}

export class AddParticipantDto {
  @IsString()
  @MaxLength(64)
  userId: string

  @IsOptional()
  @IsString()
  @IsIn(['guest', 'co-host', 'moderator'])
  role?: 'guest' | 'co-host' | 'moderator'
}

export class UpdateParticipantDto {
  @IsOptional()
  @IsString()
  @IsIn(['host', 'guest', 'co-host', 'moderator'])
  role?: 'host' | 'guest' | 'co-host' | 'moderator'

  @IsOptional()
  @ValidateNested()
  @Type(() => ParticipantMediaStateDto)
  mediaState?: ParticipantMediaStateDto
}

export class UpdateCapacityDto {
  @IsInt()
  @Min(1)
  @Max(16)
  maxVideoParticipants: number
}

export class RespondParticipationDto {
  @IsBoolean()
  accept: boolean
}

export class ReviewParticipationDto {
  @IsBoolean()
  approve: boolean
}

export class ParticipantResponse {
  id: string
  publicId: string
  userId: string
  userPublicId: string | null
  user: {
    id: string
    username: string
    displayName: string
    avatarUrl: string | null
    isVerified: boolean
  } | null
  role: string
  mediaState: { video: boolean; audio: boolean } | null
  state: string
  joinedAt: Date | null
  leftAt: Date | null
  isHost: boolean
  newlyCreated: boolean
  activated?: boolean
  previousMediaState: { video: boolean; audio: boolean } | null
  previousRole: string | null
}

export class ParticipantListResponse {
  participants: ParticipantResponse[]
  count: number
  capacity: number
}

export class ParticipantSnapshotResponse {
  sessionId: string
  participants: {
    publicId: string
    userId: string
    userPublicId: string | null
    user: {
      id: string
      username: string
      displayName: string
      avatarUrl: string | null
      isVerified: boolean
    } | null
    role: string
    mediaState: { video: boolean; audio: boolean } | null
    state: string
    joinedAt: Date | null
    isHost: boolean
  }[]
  activeParticipantCount: number
  maxVideoParticipants: number
  serverTime: string
}

export class MediaTokenResponse {
  participantId: string
  token: string
  expiresAt: Date | null
  streamPath?: string | null
  whipUrl?: string | null
}
