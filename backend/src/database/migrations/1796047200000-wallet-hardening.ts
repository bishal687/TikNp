import { MigrationInterface, QueryRunner } from 'typeorm'

export class WalletHardening1796047200000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Defense-in-depth: ledger idempotency keys must be unique when present.
    // Partial index tolerates legacy NULL rows.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_wallet_ledger_idempotency_key
      ON wallet_ledger (idempotency_key) WHERE idempotency_key IS NOT NULL
    `)
    // Database-level negative-balance protection.
    // Fails loudly if existing data violates — no silent repair.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM wallets WHERE balance < 0) THEN
          RAISE EXCEPTION 'wallets contains negative balances; manual remediation required before CHECK constraint';
        END IF;
      END $$
    `)
    await queryRunner.query(`
      ALTER TABLE wallets
      ADD CONSTRAINT chk_wallets_balance_nonneg CHECK (balance >= 0)
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE wallets DROP CONSTRAINT IF EXISTS chk_wallets_balance_nonneg`)
    await queryRunner.query(`DROP INDEX IF EXISTS uq_wallet_ledger_idempotency_key`)
  }
}
