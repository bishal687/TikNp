import { IsArray, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator'

export class CreateLiveReportDto {
  @IsOptional()
  @IsUUID()
  targetUserId?: string

  @IsOptional()
  @IsUUID()
  messageId?: string

  @IsEnum(['spam', 'harassment', 'hate', 'violence', 'sexual', 'self_harm', 'misinformation', 'other'])
  category: string

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string
}

export class UpdateLiveChatSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  slowModeSeconds?: number

  @IsOptional()
  @IsArray()
  @Max(50)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  keywordFilters?: string[]
}

export class RestrictLiveViewerBodyDto {
  @IsEnum(['muted', 'banned'])
  type: 'muted' | 'banned'

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(86400)
  durationSeconds?: number

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string
}

export class RestrictLiveViewerDto extends RestrictLiveViewerBodyDto {
  @IsUUID()
  userId: string
}
