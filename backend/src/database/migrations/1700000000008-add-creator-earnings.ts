import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class AddCreatorEarnings1700000000008 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'creator_earnings_sources',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'creator_id', type: 'bigint', isNullable: false },
        { name: 'source_type', type: 'varchar', length: '30', isNullable: false },
        { name: 'source_reference', type: 'varchar', length: '120', isNullable: false },
        { name: 'live_session_id', type: 'bigint', isNullable: true },
        { name: 'gift_id', type: 'bigint', isNullable: true },
        { name: 'gift_coins', type: 'bigint', isNullable: false },
        { name: 'source_timestamp', type: 'timestamptz', isNullable: false },
        { name: 'processed', type: 'boolean', default: false, isNullable: false },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('creator_earnings_sources', new TableForeignKey({ columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('creator_earnings_sources', new TableForeignKey({ columnNames: ['live_session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('creator_earnings_sources', new TableIndex({ name: 'IDX_ces_creator', columnNames: ['creator_id'] }))
    await queryRunner.createIndex('creator_earnings_sources', new TableIndex({ name: 'IDX_ces_source_ref', columnNames: ['source_reference'], isUnique: true }))

    await queryRunner.createTable(new Table({
      name: 'creator_earnings',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'creator_id', type: 'bigint', isNullable: false },
        { name: 'source_id', type: 'bigint', isNullable: false },
        { name: 'allocation_type', type: 'varchar', length: '30', isNullable: false },
        { name: 'status', type: 'varchar', length: '30', default: "'pending_policy'", isNullable: false },
        { name: 'allocated_coins', type: 'bigint', default: 0, isNullable: false },
        { name: 'allocated_npr_minor', type: 'bigint', isNullable: true },
        { name: 'policy_version', type: 'varchar', length: '40', isNullable: true },
        { name: 'notes', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('creator_earnings', new TableForeignKey({ columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('creator_earnings', new TableForeignKey({ columnNames: ['source_id'], referencedTableName: 'creator_earnings_sources', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('creator_earnings', new TableIndex({ name: 'IDX_ce_creator_created', columnNames: ['creator_id', 'created_at'] }))
    await queryRunner.createIndex('creator_earnings', new TableIndex({ name: 'IDX_ce_source', columnNames: ['source_id'], isUnique: true }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('creator_earnings')
    await queryRunner.dropTable('creator_earnings_sources')
  }
}
