import { Module } from '@nestjs/common'
import { APP_GUARD } from '@nestjs/core'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AuthModule } from './auth/auth.module'
import { FollowsModule } from './follows/follows.module'
import { PostsModule } from './posts/posts.module'
import { FeedModule } from './feed/feed.module'
import { HealthModule } from './health/health.module'
import { ExploreModule } from './explore/explore.module'
import { HashtagModule } from './hashtags/hashtags.module'
import { UsersModule } from './users/users.module'
import { NotificationsModule } from './notifications/notifications.module'
import { MessagingModule } from './messaging/messaging.module'
import { WalletModule } from './wallet/wallet.module'
import { EarningsModule } from './earnings/earnings.module'
import { GiftsModule } from './gifts/gifts.module'
import { SearchModule } from './search/search.module'
import { WithdrawalsModule } from './withdrawals/withdrawals.module'
import { SidebarModule } from './sidebar/sidebar.module'
import { MediaMtxModule } from './mediamtx/mediamtx.module'
import { LiveModule } from './live/live.module'
import { MusicModule } from './music/music.module'
import { MetricsModule } from './observability/metrics.module'
import { AdminCatalogModule } from './admin/admin-catalog.module'
import { AdminOverviewModule } from './admin/admin-overview.module'
import { StorageModule } from './storage/storage.module'
import { StoriesModule } from './stories/stories.module'
import { ChallengesModule } from './challenges/challenges.module'
import { RecordingsModule } from './recordings/recordings.module'
import { RedisRateLimitGuard } from './common/guards/redis-rate-limit.guard'
import { appConfig, adminConfig, databaseConfig, redisConfig, authConfig, storageConfig, postConfig, walletConfig, withdrawalConfig, mediamtxConfig, musicConfig } from './config/index'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
      load: [appConfig, adminConfig, databaseConfig, redisConfig, authConfig, storageConfig, postConfig, walletConfig, withdrawalConfig, mediamtxConfig, musicConfig],
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const config = configService.get('database')
        const nodeEnv = configService.get('app.nodeEnv')
        return {
          type: 'postgres',
          url: config.url,
          entities: [__dirname + '/**/*.entity{.ts,.js}'],
          synchronize: false,
          logging: nodeEnv === 'development' ? ['error', 'warn', 'migration'] : ['error'],
          migrations: [__dirname + '/database/migrations/*{.ts,.js}'],
          migrationsRun: true,
          poolSize: Math.max(2, parseInt(process.env.DB_POOL_MAX || '10', 10) || 10),
          extra: {
            max: Math.max(2, parseInt(process.env.DB_POOL_MAX || '10', 10) || 10),
            connectionTimeoutMillis: parseInt(process.env.DB_CONNECT_TIMEOUT_MS || '5000', 10),
            idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT_MS || '30000', 10),
          },
        }
      },
      inject: [ConfigService],
    }),
    MetricsModule,
    StorageModule,
    AuthModule,
    FollowsModule,
    PostsModule,
    FeedModule,
    HealthModule,
    MediaMtxModule,
    LiveModule,
    ExploreModule,
    HashtagModule,
    UsersModule,
    NotificationsModule,
    MessagingModule,
    StoriesModule,
    ChallengesModule,
    RecordingsModule,
    WalletModule,
    EarningsModule,
    GiftsModule,
    SearchModule,
    WithdrawalsModule,
    SidebarModule,
    MusicModule,
    AdminCatalogModule,
    AdminOverviewModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: RedisRateLimitGuard },
  ],
})
export class AppModule {}
