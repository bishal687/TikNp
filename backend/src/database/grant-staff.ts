import 'reflect-metadata'
import { DataSource, IsNull } from 'typeorm'
import { User } from '../users/entities/user.entity'
import { StaffRole, StaffRoleName } from '../auth/entities/staff-role.entity'
import { STAFF_PERMISSIONS } from '../auth/staff-permissions'

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  const userId = Number(process.env.STAFF_USER_ID)
  const action = process.env.STAFF_ACTION ?? 'grant'
  const role = process.env.STAFF_ROLE as StaffRoleName | undefined

  if (!databaseUrl) throw new Error('DATABASE_URL is required')
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error('STAFF_USER_ID must be a positive numeric user ID')
  if (action !== 'grant' && action !== 'revoke') throw new Error('STAFF_ACTION must be grant or revoke')
  if (action === 'grant' && (!role || !Object.hasOwn(STAFF_PERMISSIONS, role))) {
    throw new Error('STAFF_ROLE must be SUPER_ADMIN, WITHDRAWAL_ADMIN, or MODERATOR')
  }

  const dataSource = new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [User, StaffRole],
    synchronize: false,
  })
  await dataSource.initialize()
  try {
    const user = await dataSource.getRepository(User).findOne({ where: { id: userId, deleted_at: IsNull() } })
    if (!user || user.account_status !== 'active') throw new Error('Staff user must exist and be active')

    const repository = dataSource.getRepository(StaffRole)
    if (action === 'grant') {
      await repository.upsert({ user_id: userId, role: role! } as StaffRole, ['user_id'])
      console.log(`Staff role ${role} assigned to user ${userId}`)
    } else {
      await repository.delete({ user_id: userId })
      console.log(`Staff role revoked for user ${userId}`)
    }
  } finally {
    await dataSource.destroy()
  }
}

main().catch((error: Error) => {
  console.error(error.message)
  process.exitCode = 1
})
