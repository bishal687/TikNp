import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class AddLive1700000000007 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'live_sessions',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'creator_id', type: 'bigint', isNullable: false },
        { name: 'title', type: 'varchar', length: '120', isNullable: false },
        { name: 'description', type: 'text', isNullable: true },
        { name: 'status', type: 'varchar', length: '20', default: "'CREATED'", isNullable: false },
        { name: 'stream_key', type: 'varchar', length: '120', isNullable: true },
        { name: 'stream_path', type: 'varchar', length: '120', isNullable: true },
        { name: 'started_at', type: 'timestamptz', isNullable: true },
        { name: 'ended_at', type: 'timestamptz', isNullable: true },
        { name: 'peak_viewers', type: 'int', default: 0, isNullable: false },
        { name: 'total_comments', type: 'int', default: 0, isNullable: false },
        { name: 'total_gifts', type: 'int', default: 0, isNullable: false },
        { name: 'failure_reason', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_sessions', new TableForeignKey({ columnNames: ['creator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_sessions', new TableIndex({ name: 'IDX_live_sessions_status', columnNames: ['status'] }))
    await queryRunner.createIndex('live_sessions', new TableIndex({ name: 'IDX_live_sessions_creator', columnNames: ['creator_id'] }))
    await queryRunner.createIndex('live_sessions', new TableIndex({ name: 'IDX_live_sessions_started', columnNames: ['started_at'] }))

    await queryRunner.createTable(new Table({
      name: 'live_viewers',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'joined_at', type: 'timestamptz', isNullable: true },
        { name: 'left_at', type: 'timestamptz', isNullable: true },
        { name: 'is_banned', type: 'boolean', default: false, isNullable: false },
        { name: 'is_muted', type: 'boolean', default: false, isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_viewers', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_viewers', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_viewers', new TableIndex({ name: 'IDX_live_viewers_session_user', columnNames: ['session_id', 'user_id'], isUnique: true }))

    await queryRunner.createTable(new Table({
      name: 'live_comments',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'content', type: 'text', isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_comments', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_comments', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_comments', new TableIndex({ name: 'IDX_live_comments_session_created', columnNames: ['session_id', 'created_at'] }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('live_comments')
    await queryRunner.dropTable('live_viewers')
    await queryRunner.dropTable('live_sessions')
  }
}
