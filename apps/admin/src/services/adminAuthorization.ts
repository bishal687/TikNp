export type AdminAuthorizationResult =
  | { status: 'authorized' }
  | { status: 'unauthorized'; reason: 'not_staff' | 'inactive_account' }
  | { status: 'error'; reason: 'malformed_response' | 'missing_staff_permissions' }

/** Kept in sync with backend/src/auth/staff-permissions.ts. */
const STAFF_PERMISSIONS: ReadonlySet<string> = new Set([
  'overview:read',
  'withdrawals:read',
  'withdrawals:approve',
  'withdrawals:audit',
  'live:force-terminate',
  'catalog:read',
  'catalog:manage',
  'finance:read',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Validate the current-account response from GET /auth/me.
 *
 * This is a frontend route boundary, not a replacement for backend RBAC. The
 * backend derives `staffPermissions` from the authoritative staff_roles table.
 * Cached users, JWTs, missing claims, and ordinary accounts never grant access.
 */
export function parseAdminAuthorization(response: unknown): AdminAuthorizationResult {
  if (!isRecord(response) || response.success !== true || !isRecord(response.data)) {
    return { status: 'error', reason: 'malformed_response' }
  }

  const account = response.data
  if (typeof account.account_status !== 'string' || account.account_status.trim().length === 0) {
    return { status: 'error', reason: 'malformed_response' }
  }
  if (account.account_status !== 'active') {
    return { status: 'unauthorized', reason: 'inactive_account' }
  }
  if (!('staffPermissions' in account)) {
    return { status: 'error', reason: 'missing_staff_permissions' }
  }
  if (!Array.isArray(account.staffPermissions)) {
    return { status: 'error', reason: 'malformed_response' }
  }
  if (account.staffPermissions.length === 0) {
    return { status: 'unauthorized', reason: 'not_staff' }
  }
  if (!account.staffPermissions.every((permission) => typeof permission === 'string' && STAFF_PERMISSIONS.has(permission))) {
    return { status: 'error', reason: 'malformed_response' }
  }

  return { status: 'authorized' }
}

/** HTTP 401/403 are definitive denials; transport and server failures are not. */
export function isAdminAuthorizationDenied(error: unknown): boolean {
  if (!isRecord(error)) return false
  return error.status === 401 || error.status === 403 || error.statusCode === 401 || error.statusCode === 403
}
