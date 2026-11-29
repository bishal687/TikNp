import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator'

export class JoinLiveSessionDto {
  @IsOptional()
  @IsIn(['webrtc', 'hls'])
  mode?: 'webrtc' | 'hls'
}

export class LeaveLiveSessionDto {
  @IsOptional()
  @IsString()
  viewerSessionId?: string
}

export class MediaMtxAuthHookDto {
  @IsOptional() @IsString() user?: string
  @IsOptional() @IsString() pass?: string
  @IsOptional() @IsString() password?: string
  @IsOptional() @IsString() token?: string
  @IsOptional() @IsString() ip?: string
  @IsOptional() @IsString() action?: string
  @IsOptional() @IsString() path?: string
  @IsOptional() @IsString() protocol?: string
  @IsOptional() @IsString() id?: string
  @IsOptional() @IsString() query?: string
  @IsOptional() @IsString() userAgent?: string
  @IsOptional() @IsString() referer?: string
  @IsOptional() @IsString() origin?: string
  @IsOptional() @IsString() forward?: string
  @IsOptional() @IsString() host?: string
  @IsOptional() @IsString() xForwardedFor?: string
  @IsOptional() @IsString() xForwardedProto?: string
  @IsOptional() @IsString() xForwardedHost?: string
  @IsOptional() @IsString() xForwardedPort?: string
  @IsOptional() @IsString() xRealIp?: string
  @IsOptional() @IsString() method?: string
  @IsOptional() @IsString() uri?: string
  @IsOptional() @IsString() version?: string
  @IsOptional() @IsString() headers?: string
  @IsOptional() @IsString() body?: string
}

export class RegisterNodeDto {
  @IsString() @MaxLength(120) name: string
  @IsOptional() @IsString() @MaxLength(60) region?: string
  @IsOptional() @IsString() @MaxLength(60) provider?: string
  @IsOptional() @IsString() role?: string
  @IsOptional() @IsString() baseUrlInternal?: string
  @IsOptional() @IsObject() publicUrls?: Record<string, any>
  @IsOptional() @IsObject() capabilities?: Record<string, any>
  @IsOptional() @IsObject() capacity?: Record<string, any>
  @IsOptional() @IsString() version?: string
}

export class NodeHeartbeatDto {
  @IsOptional() @IsString() status?: string
  @IsOptional() @IsObject() capacity?: Record<string, any>
  @IsOptional() @IsObject() metrics?: Record<string, any>
}

export class SendLiveChatDto {
  @IsString()
  @MaxLength(1000)
  content: string
}
