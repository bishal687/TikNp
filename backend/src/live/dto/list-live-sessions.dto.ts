import { Transform, Type } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'

function toBoolean(value: unknown) {
  if (value === true || value === 'true') return true
  if (value === false || value === 'false') return false
  return value
}

export class ListLiveSessionsDto {
  @IsOptional()
  @IsIn(['LIVE'])
  status?: 'LIVE'

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string

  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  following?: boolean

  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  scheduled?: boolean
}
