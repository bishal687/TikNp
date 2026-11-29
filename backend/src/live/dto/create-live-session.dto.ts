import { IsOptional, IsString, MaxLength, IsIn, IsDateString } from 'class-validator'

export class CreateLiveSessionDto {
  @IsString()
  @MaxLength(120)
  title: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @IsOptional()
  @IsString()
  @IsIn(['public', 'followers_only', 'private'])
  visibility?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string

  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null
}

export class UpdateLiveSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string

  @IsOptional()
  @IsString()
  @IsIn(['public', 'followers_only', 'private'])
  visibility?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string

  @IsOptional()
  @IsDateString()
  scheduledAt?: string | null
}
