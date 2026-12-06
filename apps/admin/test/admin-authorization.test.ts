import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  isAdminAuthorizationDenied,
  parseAdminAuthorization,
} from '../src/services/adminAuthorization.ts'

function accountResponse(staffPermissions: unknown, accountStatus: unknown = 'active') {
  return {
    success: true,
    message: 'Current user',
    data: { account_status: accountStatus, staffPermissions },
  }
}

describe('parseAdminAuthorization', () => {
  it('authorizes active staff using the server-derived permission claim', () => {
    const staffPermissionSets = [
      ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit', 'live:force-terminate'],
      ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit'],
      ['live:force-terminate'],
    ]
    for (const staffPermissions of staffPermissionSets) {
      assert.deepStrictEqual(parseAdminAuthorization(accountResponse(staffPermissions)), { status: 'authorized' })
    }
  })

  it('denies ordinary active accounts with no staff permissions', () => {
    assert.deepStrictEqual(parseAdminAuthorization(accountResponse([])), {
      status: 'unauthorized',
      reason: 'not_staff',
    })
  })

  it('does not trust a role-shaped client field without staff permissions', () => {
    assert.deepStrictEqual(parseAdminAuthorization({
      success: true,
      data: { role: 'admin', account_status: 'active', staffPermissions: [] },
    }), {
      status: 'unauthorized',
      reason: 'not_staff',
    })
  })

  it('denies suspended, inactive, and deleted staff accounts', () => {
    for (const accountStatus of ['suspended', 'inactive', 'deleted']) {
      assert.deepStrictEqual(parseAdminAuthorization(accountResponse(['live:force-terminate'], accountStatus)), {
        status: 'unauthorized',
        reason: 'inactive_account',
      })
    }
  })

  it('fails closed when the server omits staff permissions', () => {
    assert.deepStrictEqual(parseAdminAuthorization({ success: true, data: { account_status: 'active' } }), {
      status: 'error',
      reason: 'missing_staff_permissions',
    })
  })

  it('rejects malformed envelopes, account payloads, and unknown permissions', () => {
    const malformed = [
      null,
      [],
      {},
      { success: false, data: { account_status: 'active', staffPermissions: ['live:force-terminate'] } },
      { success: true, data: null },
      { success: true, data: [] },
      { success: true, data: { staffPermissions: ['live:force-terminate'] } },
      accountResponse('live:force-terminate'),
      accountResponse([1]),
      accountResponse(['unknown:permission']),
    ]
    for (const response of malformed) {
      assert.strictEqual(parseAdminAuthorization(response).status, 'error')
    }
  })
})

describe('isAdminAuthorizationDenied', () => {
  it('treats 401 and 403 responses as unauthorized', () => {
    assert.strictEqual(isAdminAuthorizationDenied({ status: 401 }), true)
    assert.strictEqual(isAdminAuthorizationDenied({ statusCode: 403 }), true)
  })

  it('does not treat transport or server failures as proof of non-staff access', () => {
    assert.strictEqual(isAdminAuthorizationDenied(new Error('Network unavailable')), false)
    assert.strictEqual(isAdminAuthorizationDenied({ status: 500 }), false)
    assert.strictEqual(isAdminAuthorizationDenied({ statusCode: 404 }), false)
    assert.strictEqual(isAdminAuthorizationDenied(null), false)
  })
})
