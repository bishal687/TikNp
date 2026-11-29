import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm'

export class AddStaffRbacAndRefreshUniqueness1795770000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!await queryRunner.hasTable('staff_roles')) {
      await queryRunner.createTable(new Table({
        name: 'staff_roles',
        columns: [
          { name: 'user_id', type: 'bigint', isPrimary: true },
          { name: 'role', type: 'varchar', length: '30', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        ],
      }))
    }
    await queryRunner.query(`DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_staff_roles_user_id') THEN
          ALTER TABLE staff_roles ADD CONSTRAINT FK_staff_roles_user_id
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_staff_roles_role') THEN
          ALTER TABLE staff_roles ADD CONSTRAINT chk_staff_roles_role
          CHECK (role IN ('SUPER_ADMIN', 'WITHDRAWAL_ADMIN', 'MODERATOR'));
        END IF;
      END
    $$;`)
    await queryRunner.query(`DO $$
      BEGIN
        IF EXISTS (
          SELECT token_hash
          FROM refresh_tokens
          GROUP BY token_hash
          HAVING count(*) > 1 AND count(DISTINCT user_id) > 1
        ) THEN
          RAISE EXCEPTION 'Cannot deduplicate refresh tokens assigned to different users';
        END IF;
      END
    $$;`)
    await queryRunner.query(`WITH ranked AS (
      SELECT id,
             bool_or(revoked) OVER (PARTITION BY token_hash) AS revoked,
             row_number() OVER (PARTITION BY token_hash ORDER BY id) AS duplicate_rank
      FROM refresh_tokens
    )
    UPDATE refresh_tokens AS token
    SET revoked = ranked.revoked
    FROM ranked
    WHERE token.id = ranked.id
      AND ranked.duplicate_rank = 1
      AND token.revoked IS DISTINCT FROM ranked.revoked`)
    await queryRunner.query(`WITH ranked AS (
      SELECT id,
             row_number() OVER (PARTITION BY token_hash ORDER BY id) AS duplicate_rank
      FROM refresh_tokens
    )
    DELETE FROM refresh_tokens AS token
    USING ranked
    WHERE token.id = ranked.id
      AND ranked.duplicate_rank > 1`)
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_refresh_tokens_hash_unique" ON refresh_tokens (token_hash)',
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_refresh_tokens_hash_unique"')
    await queryRunner.dropTable('staff_roles')
  }
}
