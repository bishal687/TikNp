import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { StaffRole } from '../entities/staff-role.entity'
import { permissionsForRole, STAFF_PERMISSIONS, StaffPermission } from '../staff-permissions'

@Injectable()
export class StaffAccessService {
  constructor(
    @InjectRepository(StaffRole)
    private readonly staffRoles: Repository<StaffRole>,
    private readonly configService: ConfigService,
  ) {}

  async getPermissions(userId: number): Promise<StaffPermission[]> {
    const configuredAdmins = this.configService.get<string[]>('admin.userIds') ?? []
    if (configuredAdmins.includes(String(userId))) {
      return [...STAFF_PERMISSIONS.SUPER_ADMIN]
    }
    const assignment = await this.staffRoles.findOne({ where: { user_id: userId } })
    return assignment ? [...permissionsForRole(assignment.role)] : []
  }

  async hasPermission(userId: number, permission: StaffPermission): Promise<boolean> {
    return (await this.getPermissions(userId)).includes(permission)
  }
}
