import { Injectable } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { StaffRole } from '../entities/staff-role.entity'
import { permissionsForRole, StaffPermission } from '../staff-permissions'

@Injectable()
export class StaffAccessService {
  constructor(
    @InjectRepository(StaffRole)
    private readonly staffRoles: Repository<StaffRole>,
  ) {}

  async getPermissions(userId: number): Promise<StaffPermission[]> {
    const assignment = await this.staffRoles.findOne({ where: { user_id: userId } })
    return assignment ? [...permissionsForRole(assignment.role)] : []
  }

  async hasPermission(userId: number, permission: StaffPermission): Promise<boolean> {
    return (await this.getPermissions(userId)).includes(permission)
  }
}
