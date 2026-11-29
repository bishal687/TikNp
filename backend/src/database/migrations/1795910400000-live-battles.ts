import { MigrationInterface, QueryRunner } from 'typeorm'

export class LiveBattles1795910400000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS live_battles (
        id BIGSERIAL PRIMARY KEY,
        public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
        live_session_id BIGINT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
        side_a_user_id BIGINT NOT NULL,
        side_b_user_id BIGINT NOT NULL,
        side_a_score BIGINT NOT NULL DEFAULT 0,
        side_b_score BIGINT NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        duration_seconds INT NOT NULL DEFAULT 300,
        ends_at TIMESTAMPTZ NULL,
        winner_side VARCHAR(1) NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battles_session ON live_battles (live_session_id, status)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battles_users ON live_battles (side_a_user_id, side_b_user_id)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS live_battles`)
  }
}
