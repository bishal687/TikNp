import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class AddNotifications1700000000004 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'notifications',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
            isNullable: false,
          },
          {
            name: 'public_id',
            type: 'uuid',
            isUnique: true,
            isNullable: false,
            default: 'gen_random_uuid()',
          },
          {
            name: 'recipient_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'actor_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'type',
            type: 'varchar',
            length: '30',
            isNullable: false,
          },
          {
            name: 'target_type',
            type: 'varchar',
            length: '20',
            isNullable: true,
          },
          {
            name: 'target_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'comment_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'follow_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'read',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'metadata',
            type: 'jsonb',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
        ],
      }),
      true,
    )

    await queryRunner.createForeignKey(
      'notifications',
      new TableForeignKey({
        columnNames: ['recipient_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'notifications',
      new TableForeignKey({
        columnNames: ['actor_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    )
    await queryRunner.createForeignKey(
      'notifications',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'notifications',
      new TableForeignKey({
        columnNames: ['comment_id'],
        referencedTableName: 'comments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_recipient_read_created',
        columnNames: ['recipient_id', 'read', 'created_at'],
      }),
    )
    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_recipient_created',
        columnNames: ['recipient_id', 'created_at'],
      }),
    )
    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_actor',
        columnNames: ['actor_id'],
      }),
    )
    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_post',
        columnNames: ['post_id'],
      }),
    )
    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_comment',
        columnNames: ['comment_id'],
      }),
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('notifications')
  }
}
