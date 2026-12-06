import { MigrationInterface, QueryRunner } from 'typeorm'

export class PostEditMetadata20261206050000000 implements MigrationInterface {
  name = 'PostEditMetadata20261206050000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "filter_preset" character varying(64) NULL`)
    await queryRunner.query(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "text_overlay" character varying(280) NULL`)
    await queryRunner.query(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "speed" numeric(4,2) NULL`)
    await queryRunner.query(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "trim_start_sec" numeric(8,2) NULL`)
    await queryRunner.query(`ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "trim_end_sec" numeric(8,2) NULL`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN IF EXISTS "trim_end_sec"`)
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN IF EXISTS "trim_start_sec"`)
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN IF EXISTS "speed"`)
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN IF EXISTS "text_overlay"`)
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN IF EXISTS "filter_preset"`)
  }
}
