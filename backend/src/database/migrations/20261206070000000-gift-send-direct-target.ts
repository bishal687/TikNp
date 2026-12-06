import { MigrationInterface, QueryRunner } from 'typeorm'

/**
 * Direct (profile) gifts have neither a LIVE session nor a post target.
 * The previous constraint required exactly one, which made direct sends fail.
 * Relax it to "at most one target".
 */
export class GiftSendDirectTarget20261206070000000 implements MigrationInterface {
  name = 'GiftSendDirectTarget20261206070000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "gift_sends" DROP CONSTRAINT IF EXISTS "CHK_gift_sends_target"`)
    await queryRunner.query(`
      ALTER TABLE "gift_sends"
        ADD CONSTRAINT "CHK_gift_sends_target"
        CHECK (NOT ("session_id" IS NOT NULL AND "post_id" IS NOT NULL))
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "gift_sends" DROP CONSTRAINT IF EXISTS "CHK_gift_sends_target"`)
    await queryRunner.query(`
      ALTER TABLE "gift_sends"
        ADD CONSTRAINT "CHK_gift_sends_target"
        CHECK (("session_id" IS NOT NULL) <> ("post_id" IS NOT NULL))
    `)
  }
}
