import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumn,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class AddProfileAndPrivacySettings1700000000003 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add profile fields to users table
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'bio',
        type: 'varchar',
        length: '500',
        isNullable: true,
      }),
    )
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'website',
        type: 'varchar',
        length: '2048',
        isNullable: true,
      }),
    )
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'location',
        type: 'varchar',
        length: '255',
        isNullable: true,
      }),
    )
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'avatar_storage_key',
        type: 'text',
        isNullable: true,
      }),
    )
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'cover_storage_key',
        type: 'text',
        isNullable: true,
      }),
    )

    // Create user_privacy_settings table
    await queryRunner.createTable(
      new Table({
        name: 'user_privacy_settings',
        columns: [
          {
            name: 'user_id',
            type: 'bigint',
            isPrimary: true,
            isNullable: false,
          },
          {
            name: 'is_private',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'who_can_message',
            type: 'varchar',
            length: '30',
            default: "'everyone'",
            isNullable: false,
          },
          {
            name: 'who_can_comment',
            type: 'varchar',
            length: '30',
            default: "'everyone'",
            isNullable: false,
          },
          {
            name: 'who_can_mention',
            type: 'varchar',
            length: '30',
            default: "'everyone'",
            isNullable: false,
          },
          {
            name: 'show_activity_status',
            type: 'boolean',
            default: true,
            isNullable: false,
          },
          {
            name: 'show_following_list',
            type: 'boolean',
            default: true,
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
        ],
      }),
      true,
    )

    await queryRunner.createForeignKey(
      'user_privacy_settings',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'user_privacy_settings',
      new TableIndex({
        name: 'IDX_user_privacy_settings_user_id',
        columnNames: ['user_id'],
        isUnique: true,
      }),
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('user_privacy_settings')
    await queryRunner.dropColumn('users', 'cover_storage_key')
    await queryRunner.dropColumn('users', 'avatar_storage_key')
    await queryRunner.dropColumn('users', 'location')
    await queryRunner.dropColumn('users', 'website')
    await queryRunner.dropColumn('users', 'bio')
  }
}
