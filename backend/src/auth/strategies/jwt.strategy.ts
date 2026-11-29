import {
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import { AuthService } from '../services/auth.service'
import { JwtPayload } from '../services/auth.service'
import { getAuthSecrets } from '../auth-secrets'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {
    const { access } = getAuthSecrets(configService)
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: access,
    })
  }

  async validate(payload: JwtPayload) {
    if (payload.purpose !== 'access') {
      throw new UnauthorizedException('Invalid token purpose')
    }
    const user = await this.authService.findUserById(payload.sub)
    if (!user) {
      throw new UnauthorizedException('User not found or account deleted')
    }
    return user
  }
}
