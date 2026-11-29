import { MigrationInterface, QueryRunner, Table, TableColumn, TableForeignKey, TableIndex } from 'typeorm'

export class AddLivePhase1DiscoverySocialSafety1795827600000 implements MigrationInterface {
  name = 'AddLivePhase1DiscoverySocialSafety1795827600000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions && !sessions.findColumnByName('scheduled_at')) {
      await queryRunner.addColumn('live_sessions', new TableColumn({ name: 'scheduled_at', type: 'timestamptz', isNullable: true }))
    }
    if (sessions && !sessions.findColumnByName('total_hearts')) {
      await queryRunner.addColumn('live_sessions', new TableColumn({ name: 'total_hearts', type: 'int', default: '0', isNullable: false }))
    }
    const refreshedSessions = await queryRunner.getTable('live_sessions')
    if (refreshedSessions && !refreshedSessions.indices.some(i => i.name === 'IDX_live_sessions_scheduled')) {
      await queryRunner.createIndex('live_sessions', new TableIndex({
        name: 'IDX_live_sessions_scheduled',
        columnNames: ['status', 'scheduled_at'],
      }))
    }

    if (!(await queryRunner.hasTable('live_reactions'))) {
      await queryRunner.createTable(new Table({
        name: 'live_reactions',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
          { name: 'live_session_id', type: 'bigint', isNullable: false },
          { name: 'user_id', type: 'bigint', isNullable: false },
          { name: 'reaction', type: 'varchar', length: '20', default: "'heart'", isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()', isNullable: false },
        ],
      }))
      await queryRunner.createForeignKey('live_reactions', new TableForeignKey({
        columnNames: ['live_session_id'],
        referencedTableName: 'live_sessions',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }))
      await queryRunner.createForeignKey('live_reactions', new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }))
      await queryRunner.createIndex('live_reactions', new TableIndex({
        name: 'UQ_live_reactions_session_user_type',
        columnNames: ['live_session_id', 'user_id', 'reaction'],
        isUnique: true,
      }))
      await queryRunner.createIndex('live_reactions', new TableIndex({
        name: 'IDX_live_reactions_session',
        columnNames: ['live_session_id'],
      }))
    }

    const notifications = await queryRunner.getTable('notifications')
    if (notifications && !notifications.findColumnByName('live_session_id')) {
      await queryRunner.addColumn('notifications', new TableColumn({ name: 'live_session_id', type: 'bigint', isNullable: true }))
      await queryRunner.createForeignKey('notifications', new TableForeignKey({
        name: 'FK_notifications_live_session',
        columnNames: ['live_session_id'],
        referencedTableName: 'live_sessions',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }))
    }
    const refreshedNotifications = await queryRunner.getTable('notifications')
    if (refreshedNotifications && !refreshedNotifications.indices.some(i => i.name === 'UQ_notifications_live_started_session')) {
      await queryRunner.createIndex('notifications', new TableIndex({
        name: 'UQ_notifications_live_started_session',
        columnNames: ['recipient_id', 'target_id'],
        isUnique: true,
        where: "target_type = 'live' AND type = 'live_started' AND actor_id IS NOT NULL",
      }))
    }

    await this.addChatMessageColumn(queryRunner, 'pinned_at', 'timestamptz', { isNullable: true })
    await this.addChatMessageColumn(queryRunner, 'pinned_by_user_id', 'bigint', { isNullable: true })
    const chat = await queryRunner.getTable('live_chat_messages')
    if (chat && !chat.indices.some(i => i.name === 'UQ_live_chat_one_pin_per_session')) {
      await queryRunner.createIndex('live_chat_messages', new TableIndex({
        name: 'UQ_live_chat_one_pin_per_session',
        columnNames: ['session_id'],
        isUnique: true,
        where: 'pinned_at IS NOT NULL',
      }))
    }

    await this.addModerationChatColumn(queryRunner, 'live_reports')
    await this.addModerationChatColumn(queryRunner, 'live_moderation_actions')
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const tableName of ['live_moderation_actions', 'live_reports']) {
      const table = await queryRunner.getTable(tableName)
      const foreignKey = table?.foreignKeys.find(fk => fk.columnNames.includes('chat_message_id'))
      if (foreignKey) await queryRunner.dropForeignKey(tableName, foreignKey)
      if (table?.findColumnByName('chat_message_id')) await queryRunner.dropColumn(tableName, 'chat_message_id')
    }

    const chat = await queryRunner.getTable('live_chat_messages')
    if (chat?.indices.some(i => i.name === 'UQ_live_chat_one_pin_per_session')) {
      await queryRunner.dropIndex('live_chat_messages', 'UQ_live_chat_one_pin_per_session')
    }
    if (chat?.findColumnByName('pinned_by_user_id')) await queryRunner.dropColumn('live_chat_messages', 'pinned_by_user_id')
    if (chat?.findColumnByName('pinned_at')) await queryRunner.dropColumn('live_chat_messages', 'pinned_at')

    const notifications = await queryRunner.getTable('notifications')
    if (notifications?.indices.some(i => i.name === 'UQ_notifications_live_started_session')) {
      await queryRunner.dropIndex('notifications', 'UQ_notifications_live_started_session')
    }
    const notificationForeignKey = notifications?.foreignKeys.find(fk => fk.name === 'FK_notifications_live_session')
    if (notificationForeignKey) await queryRunner.dropForeignKey('notifications', notificationForeignKey)
    if (notifications?.findColumnByName('live_session_id')) await queryRunner.dropColumn('notifications', 'live_session_id')

    if (await queryRunner.hasTable('live_reactions')) await queryRunner.dropTable('live_reactions')

    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions?.indices.some(i => i.name === 'IDX_live_sessions_scheduled')) {
      await queryRunner.dropIndex('live_sessions', 'IDX_live_sessions_scheduled')
    }
    if (sessions?.findColumnByName('total_hearts')) await queryRunner.dropColumn('live_sessions', 'total_hearts')
    if (sessions?.findColumnByName('scheduled_at')) await queryRunner.dropColumn('live_sessions', 'scheduled_at')
  }

  private async addChatMessageColumn(
    queryRunner: QueryRunner,
    name: string,
    type: string,
    options: { isNullable: true },
  ) {
    const table = await queryRunner.getTable('live_chat_messages')
    if (table && !table.findColumnByName(name)) {
      await queryRunner.addColumn('live_chat_messages', new TableColumn({ name, type, ...options }))
    }
  }

  private async addModerationChatColumn(queryRunner: QueryRunner, tableName: string) {
    const table = await queryRunner.getTable(tableName)
    if (table && !table.findColumnByName('chat_message_id')) {
      await queryRunner.addColumn(tableName, new TableColumn({ name: 'chat_message_id', type: 'bigint', isNullable: true }))
      await queryRunner.createForeignKey(tableName, new TableForeignKey({
        name: `FK_${tableName}_chat_message`,
        columnNames: ['chat_message_id'],
        referencedTableName: 'live_chat_messages',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }))
    }
  }
}
