import { MigrationInterface, QueryRunner } from 'typeorm'

export class LiveBattleCrossRoom1795996800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Cross-room battle columns — all nullable for backward compatibility
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS challenger_session_id BIGINT NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS opponent_session_id BIGINT NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS invited_by_user_id BIGINT NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS invite_expires_at TIMESTAMPTZ NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ADD COLUMN IF NOT EXISTS ended_reason VARCHAR(30) NULL`)

    // Existing same-room rows: pair the session with itself so both columns are populated
    await queryRunner.query(`UPDATE live_battles SET challenger_session_id = live_session_id WHERE challenger_session_id IS NULL`)
    await queryRunner.query(`UPDATE live_battles SET opponent_session_id = live_session_id WHERE opponent_session_id IS NULL`)

    await queryRunner.query(`ALTER TABLE live_battles ALTER COLUMN challenger_session_id SET NOT NULL`)
    await queryRunner.query(`ALTER TABLE live_battles ALTER COLUMN opponent_session_id SET NOT NULL`)

    await queryRunner.query(`DO $$ BEGIN
      ALTER TABLE live_battles ADD CONSTRAINT fk_live_battles_challenger_session
        FOREIGN KEY (challenger_session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`)
    await queryRunner.query(`DO $$ BEGIN
      ALTER TABLE live_battles ADD CONSTRAINT fk_live_battles_opponent_session
        FOREIGN KEY (opponent_session_id) REFERENCES live_sessions(id) ON DELETE CASCADE;
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`)

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battles_challenger_session ON live_battles (challenger_session_id, status)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battles_opponent_session ON live_battles (opponent_session_id, status)`)

    // Battle participant claims — DB-authoritative exclusivity across both roles.
    // A user or session may hold at most one unreleased claim at a time.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS live_battle_claims (
        id BIGSERIAL PRIMARY KEY,
        battle_id BIGINT NOT NULL REFERENCES live_battles(id) ON DELETE CASCADE,
        user_id BIGINT NOT NULL,
        session_id BIGINT NOT NULL,
        side VARCHAR(1) NOT NULL CHECK (side IN ('a','b')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        released_at TIMESTAMPTZ NULL
      )
    `)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_live_battle_claims_user ON live_battle_claims (user_id) WHERE released_at IS NULL`)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_live_battle_claims_session ON live_battle_claims (session_id) WHERE released_at IS NULL`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_live_battle_claims_battle ON live_battle_claims (battle_id)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS live_battle_claims`)
    await queryRunner.query(`ALTER TABLE live_battles DROP CONSTRAINT IF EXISTS fk_live_battles_opponent_session`)
    await queryRunner.query(`ALTER TABLE live_battles DROP CONSTRAINT IF EXISTS fk_live_battles_challenger_session`)
    await queryRunner.query(`DROP INDEX IF EXISTS idx_live_battles_opponent_session`)
    await queryRunner.query(`DROP INDEX IF EXISTS idx_live_battles_challenger_session`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS ended_reason`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS ended_at`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS started_at`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS invite_expires_at`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS invited_by_user_id`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS opponent_session_id`)
    await queryRunner.query(`ALTER TABLE live_battles DROP COLUMN IF EXISTS challenger_session_id`)
  }
}
