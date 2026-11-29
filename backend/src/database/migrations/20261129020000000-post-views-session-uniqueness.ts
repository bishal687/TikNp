import { MigrationInterface, QueryRunner } from 'typeorm'

export class PostViewsSessionUniqueness1793000100000 implements MigrationInterface {
  name = 'PostViewsSessionUniqueness1793000100000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Durable uniqueness for session-scoped view rows.
    // Postgres treats NULLs as distinct, so a single composite unique index
    // cannot cover anonymous (user_id IS NULL) rows — use two partial indexes.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_post_views_auth_session"
      ON "post_views" ("post_id", "user_id", "session_id")
      WHERE "user_id" IS NOT NULL AND "session_id" IS NOT NULL
    `)
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_post_views_anon_session"
      ON "post_views" ("post_id", "session_id")
      WHERE "user_id" IS NULL AND "session_id" IS NOT NULL
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_post_views_auth_session"`)
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_post_views_anon_session"`)
  }
}
