import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { ConfigModule } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { LiveSession } from './entities/live-session.entity'
import { LiveStreamNode } from './entities/live-stream-node.entity'
import { LiveStreamAssignment } from './entities/live-stream-assignment.entity'
import { LiveStreamEndpoint } from './entities/live-stream-endpoint.entity'
import { LiveViewerSession } from './entities/live-viewer-session.entity'
import { LiveParticipant } from './entities/live-participant.entity'
import { LiveChatMessage } from './entities/live-chat-message.entity'
import { LiveReaction } from './entities/live-reaction.entity'
import { LiveReport } from './entities/live-report.entity'
import { LiveModerationAction } from './entities/live-moderation-action.entity'
import { LiveViewerRestriction } from './entities/live-viewer-restriction.entity'
import { LiveSessionAnalytics } from './entities/live-session-analytics.entity'
import { LiveScalingEvent } from './entities/live-scaling-event.entity'
import { LiveSessionsService } from './services/live-sessions.service'
import { LiveEngagementService } from './services/live-engagement.service'
import { LiveParticipantService } from './services/live-participant.service'
import { StreamingNodesService } from './services/streaming-nodes.service'
import { StreamAssignmentService } from './services/stream-assignment.service'
import { LiveController } from './controllers/live.controller'
import { LiveInternalController } from './controllers/live-internal.controller'
import { PlatformCompatController } from './controllers/platform-compat.controller'
import { LiveGateway } from './live.gateway'
import { LiveRedisModule } from './live-redis.module'
import { MediaMtxModule } from '../mediamtx/mediamtx.module'
import { AuthModule } from '../auth/auth.module'
import { User } from '../users/entities/user.entity'
import { Follow } from '../follows/entities/follow.entity'
import { Block } from '../users/entities/block.entity'
import { NotificationsModule } from '../notifications/notifications.module'
import { EarningsModule } from '../earnings/earnings.module'
import { Gift } from '../gifts/entities/gift.entity'
import { GiftSend } from '../gifts/entities/gift-send.entity'
import { Wallet } from '../wallet/entities/wallet.entity'
import { WalletLedger } from '../wallet/entities/wallet-ledger.entity'
import { LiveGiftsService } from './services/live-gifts.service'
import { LiveBattlesService } from './services/live-battles.service'
import { LiveBattle } from './entities/live-battle.entity'
import { LiveBattleClaim } from './entities/live-battle-claim.entity'
import { LiveBattleGiftCredit } from './entities/live-battle-gift-credit.entity'
import { LiveGiftGoal, LiveGiftGoalContribution, LiveGoalOutbox } from './entities/live-gift-goal.entity'
import { LiveGiftGoalsService } from './services/live-gift-goals.service'
import { LiveLeaderboardService } from './services/live-leaderboard.service'
import { LiveNotificationService } from './services/live-notification.service'
import { LiveModerationService } from './services/live-moderation.service'

@Module({
  imports: [
    ConfigModule,
    AuthModule,
    JwtModule.register({}),
    MediaMtxModule,
    LiveRedisModule,
    NotificationsModule,
    EarningsModule,
    TypeOrmModule.forFeature([
      LiveSession,
      LiveStreamNode,
      LiveStreamAssignment,
      LiveStreamEndpoint,
      LiveViewerSession,
      LiveParticipant,
      LiveChatMessage,
      LiveReaction,
      LiveReport,
      LiveModerationAction,
      LiveViewerRestriction,
      LiveSessionAnalytics,
      LiveScalingEvent,
      User,
      Follow,
      Block,
      Gift,
      GiftSend,
      Wallet,
      WalletLedger,
      LiveBattle,
      LiveBattleClaim,
      LiveBattleGiftCredit,
      LiveGiftGoal,
      LiveGiftGoalContribution,
      LiveGoalOutbox,
    ]),
  ],
  controllers: [LiveController, LiveInternalController, PlatformCompatController],
  providers: [LiveSessionsService, LiveEngagementService, LiveNotificationService, LiveModerationService, LiveParticipantService, StreamingNodesService, StreamAssignmentService, LiveGiftsService, LiveBattlesService, LiveGateway, LiveGiftGoalsService, LiveLeaderboardService],
  exports: [LiveSessionsService, LiveEngagementService, LiveParticipantService, StreamingNodesService, StreamAssignmentService],
})
export class LiveModule {}
