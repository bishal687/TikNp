import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { User } from '../users/entities/user.entity'
import { RefreshToken } from './entities/refresh-token.entity'
import { OAuthIdentity } from './entities/oauth-identity.entity'
import { AuthService } from './services/auth.service'
import { JwtStrategy } from './strategies/jwt.strategy'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { AdminGuard } from './guards/admin.guard'
import { StaffRole } from './entities/staff-role.entity'
import { StaffAccessService } from './services/staff-access.service'
import { AuthController } from './auth.controller'
import { getAuthSecrets } from './auth-secrets'

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => {
        const { access } = getAuthSecrets(configService)
        return {
          secret: access,
          signOptions: {
            expiresIn: configService.get('auth.jwtAccessExpiresIn'),
          },
        }
      },
      inject: [ConfigService],
    }),
    TypeOrmModule.forFeature([User, RefreshToken, StaffRole, OAuthIdentity]),
  ],
  providers: [AuthService, JwtStrategy, JwtAuthGuard, AdminGuard, StaffAccessService],
  controllers: [AuthController],
  exports: [AuthService, JwtAuthGuard, AdminGuard, StaffAccessService, JwtModule],
})
export class AuthModule {}
