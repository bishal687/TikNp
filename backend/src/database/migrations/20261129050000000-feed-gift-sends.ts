import { MigrationInterface, QueryRunner } from 'typeorm'

export class FeedGiftSends20261129050000000 implements MigrationInterface {
  name = 'FeedGiftSends20261129050000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "gift_sends" ADD COLUMN IF NOT EXISTS "post_id" bigint`)
    await queryRunner.query(`ALTER TABLE "gift_sends" ALTER COLUMN "session_id" DROP NOT NULL`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_gift_sends_post_id" ON "gift_sends" ("post_id")`)
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_gift_sends_post'
        ) THEN
          ALTER TABLE "gift_sends"
            ADD CONSTRAINT "FK_gift_sends_post"
            FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE SET NULL;
        END IF;
      END;
      $$
    `)
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'CHK_gift_sends_target'
        ) THEN
          ALTER TABLE "gift_sends"
            ADD CONSTRAINT "CHK_gift_sends_target"
            CHECK (("session_id" IS NOT NULL) <> ("post_id" IS NOT NULL));
        END IF;
      END;
      $$
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM "gift_sends" WHERE "post_id" IS NOT NULL) THEN
          RAISE EXCEPTION 'Cannot remove feed gift targets while feed gift sends exist';
        END IF;
      END;
      $$
    `)
    await queryRunner.query(`ALTER TABLE "gift_sends" DROP CONSTRAINT IF EXISTS "CHK_gift_sends_target"`)
    await queryRunner.query(`ALTER TABLE "gift_sends" DROP CONSTRAINT IF EXISTS "FK_gift_sends_post"`)
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_gift_sends_post_id"`)
    await queryRunner.query(`ALTER TABLE "gift_sends" DROP COLUMN IF EXISTS "post_id"`)
    await queryRunner.query(`ALTER TABLE "gift_sends" ALTER COLUMN "session_id" SET NOT NULL`)
  }
}
