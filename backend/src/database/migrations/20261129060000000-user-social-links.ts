import { MigrationInterface, QueryRunner } from 'typeorm'

export class UserSocialLinks20261129060000000 implements MigrationInterface {
  name = 'UserSocialLinks20261129060000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "facebook_url" character varying(2048)`)
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "youtube_url" character varying(2048)`)
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "instagram_url" character varying(2048)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "instagram_url"`)
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "youtube_url"`)
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "facebook_url"`)
  }
}
