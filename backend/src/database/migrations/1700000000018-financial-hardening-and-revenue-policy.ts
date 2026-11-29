import { MigrationInterface, QueryRunner } from 'typeorm'

export class FinancialHardeningAndRevenuePolicy1700000000018 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Prevent negative wallet balances at DB level
    await queryRunner.query(`ALTER TABLE wallets ADD CONSTRAINT CHK_wallets_balance_nonnegative CHECK (balance >= 0)`)
    // Unique idempotency key on wallet ledger (allow multiple NULL)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS UQ_wallet_ledger_idempotency_key ON wallet_ledger (idempotency_key) WHERE idempotency_key IS NOT NULL`)
    // Creator revenue policy versions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS creator_revenue_policies (
        id BIGSERIAL PRIMARY KEY,
        public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
        version INTEGER NOT NULL,
        revenue_share_percent NUMERIC(5,2) NOT NULL,
        effective_from TIMESTAMPTZ NOT NULL,
        approved_by BIGINT NULL,
        approved_at TIMESTAMPTZ NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        notes TEXT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS UQ_creator_revenue_policies_version ON creator_revenue_policies (version)`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS creator_revenue_policies`)
    await queryRunner.query(`DROP INDEX IF EXISTS UQ_wallet_ledger_idempotency_key`)
    await queryRunner.query(`ALTER TABLE wallets DROP CONSTRAINT IF EXISTS CHK_wallets_balance_nonnegative`)
  }
}
