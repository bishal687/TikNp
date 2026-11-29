import { IsOptional, IsString, MaxLength } from 'class-validator'

export class PrepareLiveSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  idempotencyKey?: string
}

export class StartLiveSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  idempotencyKey?: string
}

export class StopLiveSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string
}

export class EndLiveSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string
}

export class HeartbeatDto {
  @IsOptional()
  @IsString()
  viewerSessionId?: string
}

export class ReportConnectionDto {
  @IsOptional() @IsString() role?: 'publisher' | 'viewer'
  @IsOptional() @IsString() state?: string
  @IsOptional() @IsString() detail?: string
  @IsOptional() @IsString() viewerSessionId?: string
}
