import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class AddWithdrawals1700000000009 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'payout_methods',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'creator_id', type: 'bigint', isNullable: false },
        { name: 'method', type: 'varchar', length: '20', isNullable: false },
        { name: 'account_identifier', type: 'varchar', length: '120', isNullable: false },
        { name: 'account_name', type: 'varchar', length: '120', isNullable: true },
        { name: 'is_verified', type: 'boolean', default: false, isNullable: false },
        { name: 'is_active', type: 'boolean', default: true, isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('payout_methods', new TableForeignKey({ columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))

    await queryRunner.createTable(new Table({
      name: 'withdrawal_requests',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'creator_id', type: 'bigint', isNullable: false },
        { name: 'amount_minor', type: 'bigint', isNullable: false },
        { name: 'currency', type: 'varchar', length: '10', default: "'NPR'", isNullable: false },
        { name: 'method', type: 'varchar', length: '20', isNullable: false },
        { name: 'payout_method_id', type: 'bigint', isNullable: true },
        { name: 'status', type: 'varchar', length: '20', default: "'REQUESTED'", isNullable: false },
        { name: 'idempotency_key', type: 'varchar', length: '80', isNullable: true },
        { name: 'review_reason', type: 'text', isNullable: true },
        { name: 'reviewer_id', type: 'bigint', isNullable: true },
        { name: 'reviewed_at', type: 'timestamptz', isNullable: true },
        { name: 'provider_reference', type: 'varchar', length: '120', isNullable: true },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('withdrawal_requests', new TableForeignKey({ columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('withdrawal_requests', new TableForeignKey({ columnNames: ['payout_method_id'], referencedTableName: 'payout_methods', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('withdrawal_requests', new TableIndex({ name: 'IDX_wr_creator_created', columnNames: ['creator_id', 'created_at'] }))
    await queryRunner.createIndex('withdrawal_requests', new TableIndex({ name: 'IDX_wr_status', columnNames: ['status'] }))

    await queryRunner.createTable(new Table({
      name: 'withdrawal_status_history',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'withdrawal_id', type: 'bigint', isNullable: false },
        { name: 'from_status', type: 'varchar', length: '20', isNullable: false },
        { name: 'to_status', type: 'varchar', length: '20', isNullable: false },
        { name: 'actor_id', type: 'bigint', isNullable: true },
        { name: 'reason', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('withdrawal_status_history', new TableForeignKey({ columnNames: ['withdrawal_id'], referencedTableName: 'withdrawal_requests', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('withdrawal_status_history', new TableForeignKey({ columnNames: ['actor_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('withdrawal_status_history')
    await queryRunner.dropTable('withdrawal_requests')
    await queryRunner.dropTable('payout_methods')
  }
}
