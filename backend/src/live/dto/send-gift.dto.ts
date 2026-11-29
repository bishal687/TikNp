import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'
import { BattleGiftDto } from './battle.dto'

export class SendGiftDto extends BattleGiftDto {
  @IsString()
  @MaxLength(64)
  giftId: string

  @IsOptional()
  @IsString()
  @MaxLength(80)
  idempotencyKey?: string
}
