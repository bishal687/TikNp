import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class AddLiveModeration1700000000010 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'live_reports',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'reporter_id', type: 'bigint', isNullable: false },
        { name: 'target_user_id', type: 'bigint', isNullable: true },
        { name: 'comment_id', type: 'bigint', isNullable: true },
        { name: 'category', type: 'varchar', length: '30', isNullable: false },
        { name: 'description', type: 'text', isNullable: true },
        { name: 'status', type: 'varchar', length: '20', default: "'OPEN'", isNullable: false },
        { name: 'assigned_moderator_id', type: 'bigint', isNullable: true },
        { name: 'resolution_reason', type: 'text', isNullable: true },
        { name: 'resolved_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_reports', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_reports', new TableForeignKey({ columnNames: ['reporter_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_reports', new TableForeignKey({ columnNames: ['target_user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createForeignKey('live_reports', new TableForeignKey({ columnNames: ['comment_id'], referencedTableName: 'live_comments', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createForeignKey('live_reports', new TableForeignKey({ columnNames: ['assigned_moderator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('live_reports', new TableIndex({ name: 'IDX_lr_session_status', columnNames: ['session_id', 'status'] }))
    await queryRunner.createIndex('live_reports', new TableIndex({ name: 'IDX_lr_reporter', columnNames: ['reporter_id'] }))

    await queryRunner.createTable(new Table({
      name: 'live_moderation_actions',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'actor_id', type: 'bigint', isNullable: false },
        { name: 'target_user_id', type: 'bigint', isNullable: true },
        { name: 'comment_id', type: 'bigint', isNullable: true },
        { name: 'action_type', type: 'varchar', length: '30', isNullable: false },
        { name: 'reason', type: 'text', isNullable: true },
        { name: 'duration_seconds', type: 'int', isNullable: true },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_moderation_actions', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_moderation_actions', new TableForeignKey({ columnNames: ['actor_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_moderation_actions', new TableForeignKey({ columnNames: ['target_user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createForeignKey('live_moderation_actions', new TableForeignKey({ columnNames: ['comment_id'], referencedTableName: 'live_comments', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('live_moderation_actions', new TableIndex({ name: 'IDX_lma_session_created', columnNames: ['session_id', 'created_at'] }))

    await queryRunner.createTable(new Table({
      name: 'live_moderator_assignments',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'moderator_id', type: 'bigint', isNullable: false },
        { name: 'assigned_by', type: 'bigint', isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_moderator_assignments', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_moderator_assignments', new TableForeignKey({ columnNames: ['moderator_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_moderator_assignments', new TableForeignKey({ columnNames: ['assigned_by'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_moderator_assignments', new TableIndex({ name: 'IDX_lma_session_mod', columnNames: ['session_id', 'moderator_id'], isUnique: true }))

    await queryRunner.createTable(new Table({
      name: 'live_viewer_restrictions',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'session_id', type: 'bigint', isNullable: false },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'restriction_type', type: 'varchar', length: '20', isNullable: false },
        { name: 'expires_at', type: 'timestamptz', isNullable: true },
        { name: 'is_active', type: 'boolean', default: true, isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_viewer_restrictions', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_viewer_restrictions', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_viewer_restrictions', new TableIndex({ name: 'IDX_lvr_session_user', columnNames: ['session_id', 'user_id', 'restriction_type'] }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('live_viewer_restrictions')
    await queryRunner.dropTable('live_moderator_assignments')
    await queryRunner.dropTable('live_moderation_actions')
    await queryRunner.dropTable('live_reports')
  }
}
