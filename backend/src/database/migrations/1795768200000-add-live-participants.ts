import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey, TableIndex } from 'typeorm'

export class AddLiveParticipants1795768200000 implements MigrationInterface {
  name = 'AddLiveParticipants1795768200000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions && !sessions.findColumnByName('max_video_participants')) {
      await queryRunner.addColumn(
        'live_sessions',
        new TableColumn({ name: 'max_video_participants', type: 'int', isNullable: false, default: 16 }),
      )
    }
    if (sessions && !sessions.findColumnByName('sfu_room_id')) {
      await queryRunner.addColumn(
        'live_sessions',
        new TableColumn({ name: 'sfu_room_id', type: 'varchar', length: '128', isNullable: true }),
      )
    }

    const users = await queryRunner.getTable('users')
    if (!users) throw new Error('users table not found; cannot create live_participants FK')

    await queryRunner.createTable(new Table({
      name: 'live_participants',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'live_session_id', type: 'bigint' },
        { name: 'user_id', type: 'bigint' },
        { name: 'role', type: 'varchar', length: '20', default: "'guest'" },
        { name: 'media_state', type: 'jsonb', isNullable: true },
        { name: 'state', type: 'varchar', length: '20', default: "'active'" },
        { name: 'joined_at', type: 'timestamptz', isNullable: true },
        { name: 'left_at', type: 'timestamptz', isNullable: true },
        { name: 'sfu_identity_at', type: 'timestamptz', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
        { name: 'version', type: 'int' },
      ],
    }), true)

    await queryRunner.createForeignKey('live_participants', new TableForeignKey({
      columnNames: ['live_session_id'],
      referencedTableName: 'live_sessions',
      referencedColumnNames: ['id'],
      onDelete: 'CASCADE',
    }))
    await queryRunner.createForeignKey('live_participants', new TableForeignKey({
      columnNames: ['user_id'],
      referencedTableName: 'users',
      referencedColumnNames: ['id'],
      onDelete: 'CASCADE',
    }))
    await queryRunner.createIndex('live_participants', new TableIndex({ name: 'IDX_lp_session_state', columnNames: ['live_session_id', 'state'] }))
    await queryRunner.createIndex('live_participants', new TableIndex({ name: 'IDX_lp_user_session', columnNames: ['user_id', 'live_session_id'] }))

    // Add CHECK constraint on max_video_participants (1..16)
    await queryRunner.query(
      `ALTER TABLE live_sessions ADD CONSTRAINT chk_live_sessions_max_video_participants CHECK (max_video_participants >= 1 AND max_video_participants <= 16)`,
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Additive-only: do not drop tables or columns in down to preserve data safety.
    // If reversal is required, it must be done via a separate approved migration.
    await queryRunner.query(`ALTER TABLE live_sessions DROP CONSTRAINT IF EXISTS chk_live_sessions_max_video_participants`).catch(() => {})
  }
}
