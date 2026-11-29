import { MigrationInterface, QueryRunner } from 'typeorm'

export class LiveBattleGiftCredits1796040000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS live_battle_gift_credits (
        id BIGSERIAL PRIMARY KEY,
        battle_id BIGINT NOT NULL REFERENCES live_battles(id) ON DELETE CASCADE,
        gift_send_public_id VARCHAR(64) NOT NULL,
        session_id BIGINT NOT NULL,
        side VARCHAR(1) NOT NULL CHECK (side IN ('a','b')),
        coins BIGINT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
    // One battle score credit per successful gift transaction — DB-enforced idempotency.
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_live_battle_gift_credits_gift_send ON live_battle_gift_credits (gift_send_public_id)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battle_gift_credits_battle ON live_battle_gift_credits (battle_id)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS live_battle_gift_credits`)
  }
}
