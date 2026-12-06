import { IsInt, IsIn, IsOptional, IsString, Max, Min } from 'class-validator'

export class CreateBattleDto {
  @IsString()
  opponentUserId: string

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(3600)
  durationSeconds?: number
}

export class CreateCrossRoomBattleDto {
  @IsString()
  challengerSessionId: string

  @IsString()
  opponentSessionId: string

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(3600)
  durationSeconds?: number
}

export class BattleGiftDto {
  @IsOptional()
  @IsString()
  battleId?: string

  @IsOptional()
  @IsIn(['a', 'b', 'host', 'opponent'])
  battleSide?: 'a' | 'b' | 'host' | 'opponent'
}
