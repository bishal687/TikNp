import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { STAFF_PERMISSION_KEY } from '../decorators/staff-permission.decorator'
import { StaffAccessService } from '../services/staff-access.service'
import { StaffPermission } from '../staff-permissions'

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly staffAccess: StaffAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest()
    const user = request.user
    if (!user) throw new ForbiddenException('Authentication required')

    const permission = this.reflector.getAllAndOverride<StaffPermission>(STAFF_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!permission) throw new ForbiddenException('Staff permission is not configured')

    if (!await this.staffAccess.hasPermission(Number(user.id), permission)) {
      throw new ForbiddenException('Staff permission required')
    }
    request.staffPermission = permission
    return true
  }
}
