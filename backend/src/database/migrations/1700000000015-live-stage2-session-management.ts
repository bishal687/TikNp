import { MigrationInterface, QueryRunner, TableColumn, TableIndex } from 'typeorm'

export class LiveStage2SessionManagement1700000000015 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // LIVE sessions: lifecycle + activity + secure publish token metadata
    await queryRunner.addColumns('live_sessions', [
      new TableColumn({ name: 'last_activity_at', type: 'timestamptz', isNullable: true }),
      new TableColumn({ name: 'publish_token_hash', type: 'varchar', length: '128', isNullable: true }),
      new TableColumn({ name: 'publish_token_created_at', type: 'timestamptz', isNullable: true }),
      new TableColumn({ name: 'publish_token_expires_at', type: 'timestamptz', isNullable: true }),
      new TableColumn({ name: 'publish_token_revoked_at', type: 'timestamptz', isNullable: true }),
    ])

    // Partial unique index: one active session per creator
    await queryRunner.createIndex('live_sessions', new TableIndex({
      name: 'IDX_live_sessions_creator_active',
      columnNames: ['creator_id'],
      isUnique: true,
      where: "status IN ('CREATED', 'PREPARING', 'LIVE', 'ENDING')",
    }))

    // LIVE viewers: participant role + connection + heartbeat
    await queryRunner.addColumns('live_viewers', [
      new TableColumn({ name: 'role', type: 'varchar', length: '20', default: "'VIEWER'", isNullable: false }),
      new TableColumn({ name: 'audio_enabled', type: 'boolean', default: false, isNullable: false }),
      new TableColumn({ name: 'video_enabled', type: 'boolean', default: false, isNullable: false }),
      new TableColumn({ name: 'approved_by', type: 'bigint', isNullable: true }),
      new TableColumn({ name: 'connection_status', type: 'varchar', length: '20', default: "'CONNECTED'", isNullable: false }),
      new TableColumn({ name: 'last_heartbeat_at', type: 'timestamptz', isNullable: true }),
    ])
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumns('live_viewers', ['role', 'audio_enabled', 'video_enabled', 'approved_by', 'connection_status', 'last_heartbeat_at'])
    await queryRunner.dropIndex('live_sessions', 'IDX_live_sessions_creator_active')
    await queryRunner.dropColumns('live_sessions', ['last_activity_at', 'publish_token_hash', 'publish_token_created_at', 'publish_token_expires_at', 'publish_token_revoked_at'])
  }
}
