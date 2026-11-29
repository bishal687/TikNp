import { MigrationInterface, QueryRunner } from 'typeorm'
export class LiveGoalOutbox1796061600000 implements MigrationInterface {
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS live_goal_outbox (
      id BIGSERIAL PRIMARY KEY,
      public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
      live_session_id BIGINT NOT NULL,
      gift_send_id BIGINT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      attempts INT NOT NULL DEFAULT 0,
      last_error TEXT,
      processed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`)
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_goal_outbox_gift ON live_goal_outbox (gift_send_id)`)
    await q.query(`CREATE INDEX IF NOT EXISTS idx_goal_outbox_status ON live_goal_outbox (status, id)`)
  }
  public async down(q: QueryRunner): Promise<void> { await q.query(`DROP TABLE IF EXISTS live_goal_outbox`) }
}
