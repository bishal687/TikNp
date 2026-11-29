import { MigrationInterface, QueryRunner, TableColumn, Table } from 'typeorm'

export class GiftsAndGiftSends1700000000016 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'gifts',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', default: 'gen_random_uuid()', isUnique: true },
        { name: 'name', type: 'varchar', length: '80' },
        { name: 'description', type: 'text', isNullable: true },
        { name: 'coin_price', type: 'bigint' },
        { name: 'image_url', type: 'varchar', length: '500', isNullable: true },
        { name: 'animation_url', type: 'varchar', length: '500', isNullable: true },
        { name: 'category', type: 'varchar', length: '40', default: "'general'" },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'sort_order', type: 'int', default: 0 },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
    }))
    await queryRunner.createTable(new Table({
      name: 'gift_sends',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', default: 'gen_random_uuid()', isUnique: true },
        { name: 'session_id', type: 'bigint' },
        { name: 'sender_id', type: 'bigint' },
        { name: 'creator_id', type: 'bigint' },
        { name: 'gift_id', type: 'bigint' },
        { name: 'coin_amount', type: 'bigint' },
        { name: 'idempotency_key', type: 'varchar', length: '64', isNullable: true, isUnique: true },
        { name: 'transaction_reference', type: 'varchar', length: '64', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
      ],
      foreignKeys: [
        { columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' },
        { columnNames: ['sender_id'], referencedTableName: 'users', referencedColumnNames: ['id'] },
        { columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'] },
        { columnNames: ['gift_id'], referencedTableName: 'gifts', referencedColumnNames: ['id'] },
      ],
    }))
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('gift_sends')
    await queryRunner.dropTable('gifts')
  }
}
