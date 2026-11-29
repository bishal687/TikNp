import { StaffRoleName } from './entities/staff-role.entity'

export type StaffPermission =
  | 'withdrawals:read'
  | 'withdrawals:approve'
  | 'withdrawals:audit'
  | 'live:force-terminate'

export const STAFF_PERMISSIONS: Record<StaffRoleName, readonly StaffPermission[]> = {
  SUPER_ADMIN: ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit', 'live:force-terminate'],
  WITHDRAWAL_ADMIN: ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit'],
  MODERATOR: ['live:force-terminate'],
}

export function permissionsForRole(role: StaffRoleName): readonly StaffPermission[] {
  return STAFF_PERMISSIONS[role] ?? []
}
