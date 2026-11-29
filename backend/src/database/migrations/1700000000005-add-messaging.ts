import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class AddMessaging1700000000005 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'conversations',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
          { name: 'participant_one_id', type: 'bigint', isNullable: false },
          { name: 'participant_two_id', type: 'bigint', isNullable: false },
          { name: 'last_message_id', type: 'bigint', isNullable: true },
          { name: 'last_message_at', type: 'timestamptz', isNullable: true },
          { name: 'status', type: 'varchar', length: '20', default: "'active'", isNullable: false },
          { name: 'archived_by_one', type: 'boolean', default: false, isNullable: false },
          { name: 'archived_by_two', type: 'boolean', default: false, isNullable: false },
          { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        ],
      }),
      true,
    )
    await queryRunner.createForeignKey('conversations', new TableForeignKey({ columnNames: ['participant_one_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('conversations', new TableForeignKey({ columnNames: ['participant_two_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('conversations', new TableIndex({ name: 'IDX_conversations_participants', columnNames: ['participant_one_id', 'participant_two_id'], isUnique: true }))
    await queryRunner.createIndex('conversations', new TableIndex({ name: 'IDX_conversations_p1', columnNames: ['participant_one_id'] }))
    await queryRunner.createIndex('conversations', new TableIndex({ name: 'IDX_conversations_p2', columnNames: ['participant_two_id'] }))
    await queryRunner.createIndex('conversations', new TableIndex({ name: 'IDX_conversations_last_msg_at', columnNames: ['last_message_at'] }))

    await queryRunner.createTable(
      new Table({
        name: 'messages',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
          { name: 'conversation_id', type: 'bigint', isNullable: false },
          { name: 'sender_id', type: 'bigint', isNullable: false },
          { name: 'type', type: 'varchar', length: '20', isNullable: false },
          { name: 'content', type: 'text', isNullable: true },
          { name: 'shared_post_id', type: 'bigint', isNullable: true },
          { name: 'delivery_status', type: 'varchar', length: '10', default: "'SENT'", isNullable: false },
          { name: 'delivered_at', type: 'timestamptz', isNullable: true },
          { name: 'read_at', type: 'timestamptz', isNullable: true },
          { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
          { name: 'deleted_at', type: 'timestamptz', isNullable: true },
        ],
      }),
      true,
    )
    await queryRunner.createForeignKey('messages', new TableForeignKey({ columnNames: ['conversation_id'], referencedTableName: 'conversations', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('messages', new TableForeignKey({ columnNames: ['sender_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('messages', new TableForeignKey({ columnNames: ['shared_post_id'], referencedTableName: 'posts', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('messages', new TableIndex({ name: 'IDX_messages_conv_created', columnNames: ['conversation_id', 'created_at'] }))
    await queryRunner.createIndex('messages', new TableIndex({ name: 'IDX_messages_sender', columnNames: ['sender_id'] }))

    await queryRunner.createTable(
      new Table({
        name: 'message_attachments',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
          { name: 'message_id', type: 'bigint', isNullable: false },
          { name: 'media_type', type: 'varchar', length: '20', isNullable: false },
          { name: 'storage_key', type: 'text', isNullable: false },
          { name: 'mime_type', type: 'varchar', length: '120', isNullable: true },
          { name: 'file_size_bytes', type: 'bigint', isNullable: true },
          { name: 'width', type: 'int', isNullable: true },
          { name: 'height', type: 'int', isNullable: true },
          { name: 'duration_seconds', type: 'numeric', precision: 10, scale: 2, isNullable: true },
          { name: 'thumbnail_key', type: 'text', isNullable: true },
          { name: 'display_order', type: 'int', default: 0, isNullable: false },
          { name: 'processing_status', type: 'varchar', length: '20', default: "'pending'", isNullable: false },
          { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        ],
      }),
      true,
    )
    await queryRunner.createForeignKey('message_attachments', new TableForeignKey({ columnNames: ['message_id'], referencedTableName: 'messages', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('message_attachments', new TableIndex({ name: 'IDX_msg_attach_message', columnNames: ['message_id'] }))

    await queryRunner.createTable(
      new Table({
        name: 'conversation_reads',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'conversation_id', type: 'bigint', isNullable: false },
          { name: 'user_id', type: 'bigint', isNullable: false },
          { name: 'last_read_message_id', type: 'bigint', isNullable: true },
          { name: 'last_read_at', type: 'timestamptz', isNullable: true },
          { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
          { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        ],
      }),
      true,
    )
    await queryRunner.createForeignKey('conversation_reads', new TableForeignKey({ columnNames: ['conversation_id'], referencedTableName: 'conversations', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('conversation_reads', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('conversation_reads', new TableIndex({ name: 'IDX_conv_reads_conv_user', columnNames: ['conversation_id', 'user_id'], isUnique: true }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('conversation_reads')
    await queryRunner.dropTable('message_attachments')
    await queryRunner.dropTable('messages')
    await queryRunner.dropTable('conversations')
  }
}
