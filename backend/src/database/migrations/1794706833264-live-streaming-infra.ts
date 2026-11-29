import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey, TableIndex } from 'typeorm'

export class LiveStreamingInfra1794706833264 implements MigrationInterface {
  name = 'LiveStreamingInfra1794706833264'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Reconcile/additive extensions to existing live_sessions (historical schema preserved)
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions && !sessions.findColumnByName('visibility')) {
      await queryRunner.addColumn('live_sessions', new TableColumn({ name: 'visibility', type: 'varchar', length: '30', isNullable: true, default: "'public'" }))
    }
    if (sessions && !sessions.findColumnByName('config')) {
      await queryRunner.addColumn('live_sessions', new TableColumn({ name: 'config', type: 'jsonb', isNullable: true }))
    }

    await queryRunner.createTable(new Table({
      name: 'live_stream_nodes',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'name', type: 'varchar', length: '120' },
        { name: 'region', type: 'varchar', length: '60', isNullable: true },
        { name: 'provider', type: 'varchar', length: '60', isNullable: true },
        { name: 'role', type: 'varchar', length: '30', default: "'mixed'" },
        { name: 'base_url_internal', type: 'varchar', length: '255', isNullable: true },
        { name: 'public_urls', type: 'jsonb', isNullable: true },
        { name: 'capabilities', type: 'jsonb', isNullable: true },
        { name: 'status', type: 'varchar', length: '30', default: "'PROVISIONING'" },
        { name: 'capacity', type: 'jsonb', isNullable: true },
        { name: 'last_heartbeat_at', type: 'timestamptz', isNullable: true },
        { name: 'version', type: 'varchar', length: '60', isNullable: true },
        { name: 'config_hash', type: 'varchar', length: '120', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createIndex('live_stream_nodes', new TableIndex({ name: 'IDX_lsn_status_region_role', columnNames: ['status', 'region', 'role'] }))

    await queryRunner.createTable(new Table({
      name: 'live_stream_assignments',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint' },
        { name: 'node_id', type: 'bigint' },
        { name: 'role', type: 'varchar', length: '30', default: "'ingest_origin'" },
        { name: 'status', type: 'varchar', length: '20', default: "'active'" },
        { name: 'assigned_at', type: 'timestamptz', default: 'now()' },
        { name: 'released_at', type: 'timestamptz', isNullable: true },
        { name: 'reason', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_stream_assignments', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_stream_assignments', new TableForeignKey({ columnNames: ['node_id'], referencedTableName: 'live_stream_nodes', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_stream_assignments', new TableIndex({ name: 'IDX_lsa_session_status', columnNames: ['session_id', 'status'] }))
    await queryRunner.createIndex('live_stream_assignments', new TableIndex({ name: 'IDX_lsa_node_status', columnNames: ['node_id', 'status'] }))

    await queryRunner.createTable(new Table({
      name: 'live_stream_endpoints',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint' },
        { name: 'node_id', type: 'bigint', isNullable: true },
        { name: 'type', type: 'varchar', length: '40' },
        { name: 'url_ref', type: 'varchar', length: '500', isNullable: true },
        { name: 'protocol_details', type: 'jsonb', isNullable: true },
        { name: 'expires_at', type: 'timestamptz', isNullable: true },
        { name: 'is_active', type: 'boolean', default: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_stream_endpoints', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_stream_endpoints', new TableForeignKey({ columnNames: ['node_id'], referencedTableName: 'live_stream_nodes', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('live_stream_endpoints', new TableIndex({ name: 'IDX_lse_session_type_active', columnNames: ['session_id', 'type', 'is_active'] }))

    await queryRunner.createTable(new Table({
      name: 'live_viewer_sessions',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'live_session_id', type: 'bigint' },
        { name: 'user_id', type: 'bigint', isNullable: true },
        { name: 'joined_at', type: 'timestamptz', isNullable: true },
        { name: 'left_at', type: 'timestamptz', isNullable: true },
        { name: 'last_seen_at', type: 'timestamptz', isNullable: true },
        { name: 'playback_mode', type: 'varchar', length: '20', isNullable: true },
        { name: 'node_id', type: 'bigint', isNullable: true },
        { name: 'client_meta', type: 'jsonb', isNullable: true },
        { name: 'state', type: 'varchar', length: '20', default: "'active'" },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_viewer_sessions', new TableForeignKey({ columnNames: ['live_session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_viewer_sessions', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createForeignKey('live_viewer_sessions', new TableForeignKey({ columnNames: ['node_id'], referencedTableName: 'live_stream_nodes', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('live_viewer_sessions', new TableIndex({ name: 'IDX_lvs_session_state_seen', columnNames: ['live_session_id', 'state', 'last_seen_at'] }))
    await queryRunner.createIndex('live_viewer_sessions', new TableIndex({ name: 'IDX_lvs_user_session', columnNames: ['user_id', 'live_session_id'] }))

    await queryRunner.createTable(new Table({
      name: 'live_session_analytics',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'session_id', type: 'bigint' },
        { name: 'bucket_start', type: 'timestamptz' },
        { name: 'bucket_granularity', type: 'varchar', length: '20', default: "'minute'" },
        { name: 'concurrent_viewers', type: 'int', default: 0 },
        { name: 'peak_viewers', type: 'int', default: 0 },
        { name: 'joins', type: 'int', default: 0 },
        { name: 'leaves', type: 'int', default: 0 },
        { name: 'chat_count', type: 'int', default: 0 },
        { name: 'gift_count', type: 'int', default: 0 },
        { name: 'gift_coin_total', type: 'bigint', default: 0 },
        { name: 'error_counts', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_session_analytics', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_session_analytics', new TableIndex({ name: 'IDX_lsa2_session_bucket', columnNames: ['session_id', 'bucket_start', 'bucket_granularity'], isUnique: true }))

    await queryRunner.createTable(new Table({
      name: 'live_scaling_events',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'trigger', type: 'varchar', length: '20', default: "'manual'" },
        { name: 'direction', type: 'varchar', length: '20', default: "'none'" },
        { name: 'pool', type: 'varchar', length: '60', isNullable: true },
        { name: 'region', type: 'varchar', length: '60', isNullable: true },
        { name: 'from_count', type: 'int', isNullable: true },
        { name: 'to_count', type: 'int', isNullable: true },
        { name: 'status', type: 'varchar', length: '30', default: "'planned'" },
        { name: 'reason', type: 'text', isNullable: true },
        { name: 'metrics_snapshot', type: 'jsonb', isNullable: true },
        { name: 'actor', type: 'varchar', length: '120', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)

    await queryRunner.createTable(new Table({
      name: 'live_chat_messages',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity' },
        { name: 'public_id', type: 'uuid', isUnique: true, default: 'gen_random_uuid()' },
        { name: 'session_id', type: 'bigint' },
        { name: 'user_id', type: 'bigint' },
        { name: 'content', type: 'text' },
        { name: 'type', type: 'varchar', length: '20', default: "'text'" },
        { name: 'status', type: 'varchar', length: '20', default: "'visible'" },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('live_chat_messages', new TableForeignKey({ columnNames: ['session_id'], referencedTableName: 'live_sessions', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('live_chat_messages', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('live_chat_messages', new TableIndex({ name: 'IDX_lcm_session_created', columnNames: ['session_id', 'created_at'] }))
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('live_chat_messages', true)
    await queryRunner.dropTable('live_scaling_events', true)
    await queryRunner.dropTable('live_session_analytics', true)
    await queryRunner.dropTable('live_viewer_sessions', true)
    await queryRunner.dropTable('live_stream_endpoints', true)
    await queryRunner.dropTable('live_stream_assignments', true)
    await queryRunner.dropTable('live_stream_nodes', true)
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions?.findColumnByName('config')) await queryRunner.dropColumn('live_sessions', 'config')
    if (sessions?.findColumnByName('visibility')) await queryRunner.dropColumn('live_sessions', 'visibility')
  }
}
