import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class Phase1ChatFoundation1700000000012 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Extend messages with lifecycle/idempotency fields
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_message_id uuid`)
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS edited_at timestamptz`)
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS unsent_at timestamptz`)
    await queryRunner.query(`ALTER TABLE messages ADD COLUMN IF NOT EXISTS status varchar(20) NOT NULL DEFAULT 'active'`)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS IDX_messages_sender_client_msg ON messages(sender_id, client_message_id) WHERE client_message_id IS NOT NULL`)

    // user_chat_settings
    await queryRunner.createTable(new Table({
      name: 'user_chat_settings',
      columns: [
        { name: 'user_id', type: 'bigint', isPrimary: true },
        { name: 'who_can_message', type: 'varchar', length: '30', default: "'everyone'", isNullable: false },
        { name: 'read_receipts_enabled', type: 'boolean', default: true, isNullable: false },
        { name: 'activity_status_enabled', type: 'boolean', default: true, isNullable: false },
        { name: 'message_preview_enabled', type: 'boolean', default: true, isNullable: false },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('user_chat_settings', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))

    // conversation_user_settings
    await queryRunner.createTable(new Table({
      name: 'conversation_user_settings',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'conversation_id', type: 'bigint', isNullable: false },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'pinned_at', type: 'timestamptz', isNullable: true },
        { name: 'muted_until', type: 'timestamptz', isNullable: true },
        { name: 'archived_at', type: 'timestamptz', isNullable: true },
        { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('conversation_user_settings', new TableForeignKey({ columnNames: ['conversation_id'], referencedTableName: 'conversations', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('conversation_user_settings', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('conversation_user_settings', new TableIndex({ name: 'IDX_cus_conv_user', columnNames: ['conversation_id', 'user_id'], isUnique: true }))

    // message_requests
    await queryRunner.createTable(new Table({
      name: 'message_requests',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'conversation_id', type: 'bigint', isNullable: false },
        { name: 'sender_id', type: 'bigint', isNullable: false },
        { name: 'recipient_id', type: 'bigint', isNullable: false },
        { name: 'status', type: 'varchar', length: '20', default: "'pending'", isNullable: false },
        { name: 'first_message_id', type: 'bigint', isNullable: true },
        { name: 'decided_at', type: 'timestamptz', isNullable: true },
        { name: 'expires_at', type: 'timestamptz', isNullable: false, default: "now() + interval '30 days'" },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('message_requests', new TableForeignKey({ columnNames: ['conversation_id'], referencedTableName: 'conversations', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('message_requests', new TableForeignKey({ columnNames: ['sender_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('message_requests', new TableForeignKey({ columnNames: ['recipient_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('message_requests', new TableIndex({ name: 'IDX_mr_recipient_status', columnNames: ['recipient_id', 'status', 'created_at'] }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('message_requests')
    await queryRunner.dropTable('conversation_user_settings')
    await queryRunner.dropTable('user_chat_settings')
    await queryRunner.query(`DROP INDEX IF EXISTS IDX_messages_sender_client_msg`)
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS status`)
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS unsent_at`)
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS edited_at`)
    await queryRunner.query(`ALTER TABLE messages DROP COLUMN IF EXISTS client_message_id`)
  }
}
