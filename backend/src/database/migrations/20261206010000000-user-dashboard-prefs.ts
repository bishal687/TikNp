import { MigrationInterface, QueryRunner } from 'typeorm'

export class UserDashboardPrefs20261206010000000 implements MigrationInterface {
  name = 'UserDashboardPrefs20261206010000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_dashboard_prefs" (
        "user_id" bigint PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
        "widget_order" jsonb,
        "hidden_widgets" jsonb,
        "layout" character varying(20),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "user_dashboard_prefs"`)
  }
}
