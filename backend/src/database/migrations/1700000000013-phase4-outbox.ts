import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm'

export class Phase4Outbox1700000000013 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'conversation_outbox_events',
      columns: [
        { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
        { name: 'aggregate_type', type: 'varchar', length: '50', isNullable: false },
        { name: 'aggregate_id', type: 'bigint', isNullable: false },
        { name: 'event_type', type: 'varchar', length: '100', isNullable: false },
        { name: 'payload', type: 'jsonb', isNullable: false },
        { name: 'status', type: 'varchar', length: '20', default: "'pending'", isNullable: false },
        { name: 'attempts', type: 'int', default: 0, isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'published_at', type: 'timestamptz', isNullable: true },
      ],
    }), true)
    await queryRunner.createIndex('conversation_outbox_events', new TableIndex({ name: 'IDX_outbox_status_created', columnNames: ['status', 'created_at'] }))
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('conversation_outbox_events')
  }
}
