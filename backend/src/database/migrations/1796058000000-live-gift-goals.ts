import { MigrationInterface, QueryRunner } from 'typeorm'

export class LiveGiftGoals1796058000000 implements MigrationInterface {
  public async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE IF NOT EXISTS live_gift_goals (
      id BIGSERIAL PRIMARY KEY,
      public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
      live_session_id BIGINT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
      creator_id BIGINT NOT NULL REFERENCES users(id),
      goal_type VARCHAR(20) NOT NULL,
      target BIGINT NOT NULL,
      progress BIGINT NOT NULL DEFAULT 0,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      expires_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ,
      version INT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`)
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_live_gift_goal_active ON live_gift_goals (live_session_id) WHERE status = 'active'`)
    await q.query(`CREATE INDEX IF NOT EXISTS idx_live_gift_goals_session ON live_gift_goals (live_session_id, status)`)
    await q.query(`CREATE TABLE IF NOT EXISTS live_gift_goal_contributions (
      id BIGSERIAL PRIMARY KEY,
      public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
      goal_id BIGINT NOT NULL REFERENCES live_gift_goals(id) ON DELETE CASCADE,
      gift_send_id BIGINT NOT NULL REFERENCES gift_sends(id) ON DELETE CASCADE,
      amount BIGINT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`)
    await q.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_goal_contribution_gift ON live_gift_goal_contributions (gift_send_id)`)
    await q.query(`CREATE INDEX IF NOT EXISTS idx_goal_contributions_goal ON live_gift_goal_contributions (goal_id, created_at)`)
  }
  public async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE IF EXISTS live_gift_goal_contributions`)
    await q.query(`DROP TABLE IF EXISTS live_gift_goals`)
  }
}
