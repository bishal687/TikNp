import { MigrationInterface, QueryRunner } from 'typeorm'

export class LiveBattleVersion1796043600000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS version INT NOT NULL DEFAULT 0`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS version`)
  }
}
