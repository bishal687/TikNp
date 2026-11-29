import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator'
import { MusicMood } from '../music.types'

export class MusicTracksQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  q?: string

  @IsOptional()
  @IsEnum(MusicMood)
  mood: MusicMood = MusicMood.ALL

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  limit: number = 20
}
