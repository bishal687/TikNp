import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class AddCommentsSavesSharesViewsReports1700000000002 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // comments table (one-level replies via parent_id)
    await queryRunner.createTable(
      new Table({
        name: 'comments',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'public_id',
            type: 'uuid',
            isUnique: true,
            isNullable: false,
            default: 'gen_random_uuid()',
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'user_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'parent_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'content',
            type: 'varchar',
            length: '500',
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
          {
            name: 'deleted_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
      true,
    )

    await queryRunner.createForeignKey(
      'comments',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'comments',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'comments',
      new TableForeignKey({
        columnNames: ['parent_id'],
        referencedTableName: 'comments',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'comments',
      new TableIndex({ name: 'IDX_comments_post_id', columnNames: ['post_id'] }),
    )
    await queryRunner.createIndex(
      'comments',
      new TableIndex({ name: 'IDX_comments_parent_id', columnNames: ['parent_id'] }),
    )
    await queryRunner.createIndex(
      'comments',
      new TableIndex({ name: 'IDX_comments_user_id', columnNames: ['user_id'] }),
    )

    // saves table
    await queryRunner.createTable(
      new Table({
        name: 'saves',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'user_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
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
      'saves',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'saves',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'saves',
      new TableIndex({
        name: 'IDX_saves_user_id_post_id',
        columnNames: ['user_id', 'post_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'saves',
      new TableIndex({ name: 'IDX_saves_post_id', columnNames: ['post_id'] }),
    )

    // shares table
    await queryRunner.createTable(
      new Table({
        name: 'shares',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'user_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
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
      'shares',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    )
    await queryRunner.createForeignKey(
      'shares',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'shares',
      new TableIndex({ name: 'IDX_shares_post_id', columnNames: ['post_id'] }),
    )

    // post_views table
    await queryRunner.createTable(
      new Table({
        name: 'post_views',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'user_id',
            type: 'bigint',
            isNullable: true,
          },
          {
            name: 'viewed_at',
            type: 'timestamptz',
            isNullable: false,
            default: 'now()',
          },
          {
            name: 'watch_duration_seconds',
            type: 'numeric',
            precision: 10,
            scale: 3,
            isNullable: true,
          },
          {
            name: 'completion_percentage',
            type: 'numeric',
            precision: 5,
            scale: 2,
            isNullable: true,
          },
        ],
      }),
      true,
    )

    await queryRunner.createForeignKey(
      'post_views',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'post_views',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    )
    await queryRunner.createIndex(
      'post_views',
      new TableIndex({ name: 'IDX_post_views_post_id', columnNames: ['post_id'] }),
    )
    await queryRunner.createIndex(
      'post_views',
      new TableIndex({ name: 'IDX_post_views_user_id', columnNames: ['user_id'] }),
    )

    // reports table
    await queryRunner.createTable(
      new Table({
        name: 'reports',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'reporter_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'reason',
            type: 'varchar',
            length: '100',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'pending'",
            isNullable: false,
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
      'reports',
      new TableForeignKey({
        columnNames: ['reporter_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'reports',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'reports',
      new TableIndex({
        name: 'IDX_reports_reporter_id_post_id',
        columnNames: ['reporter_id', 'post_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'reports',
      new TableIndex({ name: 'IDX_reports_post_id', columnNames: ['post_id'] }),
    )
    await queryRunner.createIndex(
      'reports',
      new TableIndex({ name: 'IDX_reports_status', columnNames: ['status'] }),
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('reports')
    await queryRunner.dropTable('post_views')
    await queryRunner.dropTable('shares')
    await queryRunner.dropTable('saves')
    await queryRunner.dropTable('comments')
  }
}
