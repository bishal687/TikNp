import { MigrationInterface, QueryRunner } from 'typeorm'

export class AddFollowStatusIndex1700000000019 implements MigrationInterface {
  name = 'AddFollowStatusIndex1700000000019'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if index already exists before creating
    const indexExists = await queryRunner.query(
      `SELECT 1 FROM pg_indexes WHERE indexname = 'IDX_follows_follower_id_status'`
    )
    if (!indexExists.length) {
      await queryRunner.query(
        `CREATE INDEX "IDX_follows_follower_id_status" ON "follows" ("follower_id", "status")`
      )
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_follows_follower_id_status"`
    )
  }
}
