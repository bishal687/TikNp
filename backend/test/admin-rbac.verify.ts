import { test, describe } from 'node:test'
import assert from 'node:assert'
import { ForbiddenException, RequestMethod } from '@nestjs/common'
import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants'
import { Reflector } from '@nestjs/core'
import { AdminGuard } from '../src/auth/guards/admin.guard'
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard'
import { StaffAccessService } from '../src/auth/services/staff-access.service'
import { STAFF_PERMISSION_KEY } from '../src/auth/decorators/staff-permission.decorator'
import { WithdrawalsController } from '../src/withdrawals/withdrawals.controller'

function staffRepo(roles: any[]) {
  return {
    findOne: async ({ where }: any) => roles.find((role) => role.user_id === where.user_id) ?? null,
  } as any
}

function makeStaffAccess() {
  return new StaffAccessService(staffRepo([
    { user_id: 1, role: 'MODERATOR' },
    { user_id: 2, role: 'WITHDRAWAL_ADMIN' },
    { user_id: 3, role: 'SUPER_ADMIN' },
  ]))
}

function httpContext(userId: number | undefined, handler: any, controller: any) {
  const request: any = userId === undefined ? {} : { user: { id: userId } }
  return {
    request,
    context: {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => handler,
      getClass: () => controller,
    } as any,
  }
}

describe('Admin Financial RBAC', () => {
  test('StaffAccessService exposes only permissions assigned to the staff role', async () => {
    const staff = makeStaffAccess()
    assert.deepStrictEqual(await staff.getPermissions(1), ['live:force-terminate'])
    assert.deepStrictEqual(await staff.getPermissions(2), ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit'])
    assert.deepStrictEqual(await staff.getPermissions(3), ['withdrawals:read', 'withdrawals:approve', 'withdrawals:audit', 'live:force-terminate'])
    assert.deepStrictEqual(await staff.getPermissions(4), [])
    assert.strictEqual(await staff.hasPermission(2, 'withdrawals:approve'), true)
    assert.strictEqual(await staff.hasPermission(2, 'live:force-terminate'), false)
    assert.strictEqual(await staff.hasPermission(1, 'withdrawals:read'), false)
  })

  test('AdminGuard enforces controller permission metadata using real staff roles', async () => {
    const guard = new AdminGuard(new Reflector(), makeStaffAccess())
    const handler = WithdrawalsController.prototype.adminList
    const allowed = httpContext(2, handler, WithdrawalsController)
    assert.strictEqual(await guard.canActivate(allowed.context), true)
    assert.strictEqual(allowed.request.staffPermission, 'withdrawals:read')

    const moderator = httpContext(1, handler, WithdrawalsController)
    await assert.rejects(() => guard.canActivate(moderator.context), ForbiddenException)
    assert.strictEqual(moderator.request.staffPermission, undefined)
  })

  test('AdminGuard fails closed for anonymous requests and missing permission metadata', async () => {
    const guard = new AdminGuard(new Reflector(), makeStaffAccess())
    const anonymous = httpContext(undefined, WithdrawalsController.prototype.adminList, WithdrawalsController)
    await assert.rejects(() => guard.canActivate(anonymous.context), ForbiddenException)

    const unconfigured = httpContext(3, function unprotectedHandler() {}, WithdrawalsController)
    await assert.rejects(() => guard.canActivate(unconfigured.context), /not configured/)
  })

  test('admin withdrawal routes declare their permission, HTTP verb, path, and guards', () => {
    const routes = [
      { name: 'adminList', path: 'admin/withdrawals', method: RequestMethod.GET, permission: 'withdrawals:read' },
      { name: 'approve', path: 'admin/withdrawals/:id/approve', method: RequestMethod.POST, permission: 'withdrawals:approve' },
      { name: 'reject', path: 'admin/withdrawals/:id/reject', method: RequestMethod.POST, permission: 'withdrawals:approve' },
      { name: 'audit', path: 'admin/withdrawals/:id/audit', method: RequestMethod.GET, permission: 'withdrawals:audit' },
    ] as const

    for (const route of routes) {
      const handler = (WithdrawalsController.prototype as any)[route.name]
      assert.strictEqual(Reflect.getMetadata(PATH_METADATA, handler), route.path)
      assert.strictEqual(Reflect.getMetadata(METHOD_METADATA, handler), route.method)
      assert.strictEqual(Reflect.getMetadata(STAFF_PERMISSION_KEY, handler), route.permission)
      assert.deepStrictEqual(Reflect.getMetadata(GUARDS_METADATA, handler), [JwtAuthGuard, AdminGuard])
    }
  })

  test('creator withdrawal routes require JWT authentication but not staff authorization', () => {
    const handlers = [
      WithdrawalsController.prototype.eligibility,
      WithdrawalsController.prototype.list,
      WithdrawalsController.prototype.create,
      WithdrawalsController.prototype.get,
      WithdrawalsController.prototype.cancel,
      WithdrawalsController.prototype.listMethods,
      WithdrawalsController.prototype.addMethod,
      WithdrawalsController.prototype.deleteMethod,
    ]
    for (const handler of handlers) {
      assert.deepStrictEqual(Reflect.getMetadata(GUARDS_METADATA, handler), [JwtAuthGuard])
      assert.strictEqual(Reflect.getMetadata(STAFF_PERMISSION_KEY, handler), undefined)
    }
  })
})
