import { StaffRoleName } from './entities/staff-role.entity'

export type StaffPermission =
  | 'overview:read'
  | 'withdrawals:read'
  | 'withdrawals:approve'
  | 'withdrawals:audit'
  | 'live:force-terminate'
  | 'catalog:read'
  | 'catalog:manage'
  | 'finance:read'

export const STAFF_PERMISSIONS: Record<StaffRoleName, readonly StaffPermission[]> = {
  SUPER_ADMIN: ['overview:read', 'withdrawals:read', 'withdrawals:approve', 'withdrawals:audit', 'live:force-terminate', 'catalog:read', 'catalog:manage', 'finance:read'],
  WITHDRAWAL_ADMIN: ['overview:read', 'withdrawals:read', 'withdrawals:approve', 'withdrawals:audit', 'finance:read'],
  MODERATOR: ['overview:read', 'live:force-terminate'],
}

export function permissionsForRole(role: StaffRoleName): readonly StaffPermission[] {
  return STAFF_PERMISSIONS[role] ?? []
}
