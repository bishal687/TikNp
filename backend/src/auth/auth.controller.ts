import { Controller, Post, Get, Delete, Param, Body, UseGuards, Res, Req } from '@nestjs/common'
import { Response, Request } from 'express'
import { AuthService } from './services/auth.service'
import { JwtAuthGuard } from './guards/jwt-auth.guard'
import { CurrentUser } from './decorators/current-user.decorator'
import { User } from '../users/entities/user.entity'
import { StaffAccessService } from './services/staff-access.service'

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly staffAccess: StaffAccessService,
  ) {}

  private setRefreshCookie(res: Response, refreshToken: string) {
    const isProd = process.env.NODE_ENV === 'production'
    res.cookie('refresh_token', refreshToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'strict' : 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie('refresh_token', { httpOnly: true, path: '/api/v1/auth' })
  }

  @Post('register')
  async register(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.register({
      fullName: body.fullName,
      username: body.username,
      email: body.email,
      phoneNumber: body.phoneNumber,
      password: body.password,
      dateOfBirth: body.dateOfBirth,
    })
    if (data.refresh_token) this.setRefreshCookie(res, data.refresh_token)
    return { success: true, message: 'Registered', data }
  }

  @Post('login')
  async login(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.login(body.identifier ?? body.username ?? body.email, body.password)
    if (data.refresh_token) this.setRefreshCookie(res, data.refresh_token)
    return { success: true, message: 'Logged in', data }
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Body() body: any, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refresh_token ?? body?.refreshToken ?? body?.refresh_token
    if (!refreshToken) throw new (require('@nestjs/common').UnauthorizedException)('No refresh token')
    const data = await this.authService.refresh(refreshToken)
    if (data.refresh_token) this.setRefreshCookie(res, data.refresh_token)
    return { success: true, message: 'Token refreshed', data }
  }

  @Post('logout')
  async logout(@Req() req: Request, @Body() body: any, @Res({ passthrough: true }) res: Response) {
    const refreshToken = req.cookies?.refresh_token ?? body?.refreshToken ?? body?.refresh_token
    const data = await this.authService.logout(refreshToken)
    this.clearRefreshCookie(res)
    return { success: true, message: 'Logged out', data }
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: User) {
    const data = await this.authService.me(user.id)
    const staffPermissions = await this.staffAccess.getPermissions(user.id)
    return { success: true, message: 'Current user', data: { ...data, staffPermissions } }
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async sessions(@CurrentUser() user: User) {
    const data = await this.authService.listSessions(user.id)
    return { success: true, message: 'Sessions retrieved', data }
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  async revokeSession(@CurrentUser() user: User, @Param('sessionId') sessionId: string) {
    const data = await this.authService.revokeSession(user.id, sessionId)
    return { success: true, message: 'Session revoked', data }
  }

  @Post('logout-all')
  @UseGuards(JwtAuthGuard)
  async logoutAll(@CurrentUser() user: User, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.logoutAll(user.id)
    this.clearRefreshCookie(res)
    return { success: true, message: 'All sessions revoked', data }
  }

  @Post('forgot-password')
  async forgotPassword(@Body() body: any) {
    const data = await this.authService.forgotPassword(body.email)
    return { success: true, message: 'Password reset requested', data }
  }

  @Post('reset-password')
  async resetPassword(@Body() body: any) {
    const data = await this.authService.resetPassword(body.token, body.newPassword)
    return { success: true, message: 'Password reset', data }
  }

  @Post('send-email-verification')
  async sendEmailVerification(@Body() body: any) {
    const data = await this.authService.sendEmailVerification(body.email)
    return { success: true, message: 'Verification sent', data }
  }

  @Post('verify-email')
  async verifyEmail(@Body() body: any) {
    const data = await this.authService.verifyEmail(body.email, body.code)
    return { success: true, message: 'Email verification', data }
  }

  @Post('send-phone-otp')
  async sendPhoneOtp(@Body() body: any) {
    const data = await this.authService.sendPhoneOtp(body.phoneNumber)
    return { success: true, message: 'OTP sent', data }
  }

  @Post('verify-phone-otp')
  async verifyPhoneOtp(@Body() body: any) {
    const data = await this.authService.verifyPhoneOtp(body.phoneNumber, body.code)
    return { success: true, message: 'Phone verified', data }
  }

  @Post('oauth/google')
  async oauthGoogle(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.oauthLogin('google', { token: body.token })
    if (data.refresh_token) this.setRefreshCookie(res, data.refresh_token)
    return { success: true, message: 'OAuth login', data }
  }

  @Post('oauth/facebook')
  async oauthFacebook(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const data = await this.authService.oauthLogin('facebook', { token: body.token })
    if (data.refresh_token) this.setRefreshCookie(res, data.refresh_token)
    return { success: true, message: 'OAuth login', data }
  }
}
