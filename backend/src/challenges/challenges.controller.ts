import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common'
import { CurrentUser } from '../auth/decorators/current-user.decorator'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { User } from '../users/entities/user.entity'
import { ChallengesService } from './challenges.service'

@Controller('challenges')
export class ChallengesController {
  constructor(private readonly challenges: ChallengesService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  async list(@CurrentUser() user: User | null) {
    return this.challenges.listChallenges(user?.id ?? null)
  }

  @Post(':challengeId/join')
  @UseGuards(JwtAuthGuard)
  async join(
    @CurrentUser() user: User,
    @Param('challengeId') challengeId: string,
    @Body() body: { postId?: string | null },
  ) {
    return this.challenges.joinChallenge(user.id, challengeId, body?.postId ?? null)
  }
}
