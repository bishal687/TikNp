import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class InitialSchema1700000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`)

    await queryRunner.createTable(
      new Table({
        name: 'users',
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
            name: 'full_name',
            type: 'varchar',
            length: '120',
            isNullable: true,
          },
          {
            name: 'username',
            type: 'varchar',
            length: '30',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'email',
            type: 'varchar',
            length: '255',
            isUnique: true,
            isNullable: true,
          },
          {
            name: 'phone_number',
            type: 'varchar',
            length: '20',
            isUnique: true,
            isNullable: true,
          },
          {
            name: 'password',
            type: 'varchar',
            length: '255',
            isNullable: false,
          },
          {
            name: 'date_of_birth',
            type: 'date',
            isNullable: true,
          },
          {
            name: 'account_status',
            type: 'varchar',
            length: '30',
            default: "'active'",
            isNullable: false,
          },
          {
            name: 'is_verified',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'is_private',
            type: 'boolean',
            default: false,
            isNullable: false,
          },
          {
            name: 'email_verified_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'phone_verified_at',
            type: 'timestamptz',
            isNullable: true,
          },
          {
            name: 'last_login_at',
            type: 'timestamptz',
            isNullable: true,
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

    await queryRunner.createTable(
      new Table({
        name: 'follows',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'follower_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'following_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '30',
            default: "'accepted'",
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
      'follows',
      new TableForeignKey({
        columnNames: ['follower_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'follows',
      new TableForeignKey({
        columnNames: ['following_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'follows',
      new TableIndex({
        name: 'IDX_follows_follower_following',
        columnNames: ['follower_id', 'following_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'follows',
      new TableIndex({ name: 'IDX_follows_following_id', columnNames: ['following_id'] }),
    )
    await queryRunner.createIndex(
      'follows',
      new TableIndex({ name: 'IDX_follows_follower_id', columnNames: ['follower_id'] }),
    )

    await queryRunner.createTable(
      new Table({
        name: 'posts',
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
            name: 'user_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'caption',
            type: 'varchar',
            length: '4000',
            isNullable: true,
          },
          {
            name: 'visibility',
            type: 'varchar',
            length: '20',
            default: "'public'",
            isNullable: false,
          },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'draft'",
            isNullable: false,
          },
          {
            name: 'comments_enabled',
            type: 'boolean',
            default: true,
            isNullable: false,
          },
          {
            name: 'likes_count',
            type: 'bigint',
            default: 0,
            isNullable: false,
          },
          {
            name: 'comments_count',
            type: 'bigint',
            default: 0,
            isNullable: false,
          },
          {
            name: 'views_count',
            type: 'bigint',
            default: 0,
            isNullable: false,
          },
          {
            name: 'published_at',
            type: 'timestamptz',
            isNullable: true,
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
      'posts',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'posts',
      new TableIndex({ name: 'IDX_posts_user_id', columnNames: ['user_id'] }),
    )
    await queryRunner.createIndex(
      'posts',
      new TableIndex({ name: 'IDX_posts_status', columnNames: ['status'] }),
    )
    await queryRunner.createIndex(
      'posts',
      new TableIndex({ name: 'IDX_posts_visibility', columnNames: ['visibility'] }),
    )
    await queryRunner.createIndex(
      'posts',
      new TableIndex({ name: 'IDX_posts_published_at', columnNames: ['published_at'] }),
    )

    await queryRunner.createTable(
      new Table({
        name: 'post_media',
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
            name: 'media_type',
            type: 'varchar',
            length: '20',
            isNullable: false,
          },
          {
            name: 'storage_disk',
            type: 'varchar',
            length: '50',
            isNullable: false,
          },
          {
            name: 'storage_key',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'thumbnail_key',
            type: 'text',
            isNullable: true,
          },
          {
            name: 'mime_type',
            type: 'varchar',
            length: '120',
            isNullable: false,
          },
          {
            name: 'file_size_bytes',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'duration_seconds',
            type: 'numeric',
            precision: 10,
            scale: 3,
            isNullable: true,
          },
          {
            name: 'width',
            type: 'integer',
            isNullable: true,
          },
          {
            name: 'height',
            type: 'integer',
            isNullable: true,
          },
          {
            name: 'display_order',
            type: 'smallint',
            isNullable: false,
          },
          {
            name: 'processing_status',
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
      'post_media',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'post_media',
      new TableIndex({ name: 'IDX_post_media_post_id', columnNames: ['post_id'] }),
    )
    await queryRunner.createIndex(
      'post_media',
      new TableIndex({
        name: 'IDX_post_media_post_id_display_order',
        columnNames: ['post_id', 'display_order'],
        isUnique: true,
      }),
    )

    await queryRunner.createTable(
      new Table({
        name: 'blocks',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'blocker_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'blocked_id',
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
      'blocks',
      new TableForeignKey({
        columnNames: ['blocker_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'blocks',
      new TableForeignKey({
        columnNames: ['blocked_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )

    await queryRunner.createIndex(
      'blocks',
      new TableIndex({
        name: 'IDX_blocks_blocker_blocked',
        columnNames: ['blocker_id', 'blocked_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'blocks',
      new TableIndex({ name: 'IDX_blocks_blocked_id', columnNames: ['blocked_id'] }),
    )
    await queryRunner.createIndex(
      'blocks',
      new TableIndex({ name: 'IDX_blocks_blocker_id', columnNames: ['blocker_id'] }),
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('blocks')
    await queryRunner.dropTable('post_media')
    await queryRunner.dropTable('posts')
    await queryRunner.dropTable('follows')
    await queryRunner.dropTable('users')
    await queryRunner.query(`DROP EXTENSION IF EXISTS "pgcrypto"`)
  }
}
