import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from 'typeorm'

export class AddLikesHashtagsMentions1700000000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // likes table
    await queryRunner.createTable(
      new Table({
        name: 'likes',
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
      'likes',
      new TableForeignKey({
        columnNames: ['user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'likes',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'likes',
      new TableIndex({
        name: 'IDX_likes_user_id_post_id',
        columnNames: ['user_id', 'post_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'likes',
      new TableIndex({ name: 'IDX_likes_post_id', columnNames: ['post_id'] }),
    )
    await queryRunner.createIndex(
      'likes',
      new TableIndex({ name: 'IDX_likes_user_id', columnNames: ['user_id'] }),
    )

    // hashtags table
    await queryRunner.createTable(
      new Table({
        name: 'hashtags',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'identity',
          },
          {
            name: 'name',
            type: 'varchar',
            length: '100',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'usage_count',
            type: 'bigint',
            default: 0,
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

    await queryRunner.createIndex(
      'hashtags',
      new TableIndex({ name: 'IDX_hashtags_name', columnNames: ['name'], isUnique: true }),
    )

    // post_hashtags junction table
    await queryRunner.createTable(
      new Table({
        name: 'post_hashtags',
        columns: [
          {
            name: 'post_id',
            type: 'bigint',
            isNullable: false,
          },
          {
            name: 'hashtag_id',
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
      'post_hashtags',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'post_hashtags',
      new TableForeignKey({
        columnNames: ['hashtag_id'],
        referencedTableName: 'hashtags',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'post_hashtags',
      new TableIndex({
        name: 'IDX_post_hashtags_post_id_hashtag_id',
        columnNames: ['post_id', 'hashtag_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'post_hashtags',
      new TableIndex({ name: 'IDX_post_hashtags_hashtag_id', columnNames: ['hashtag_id'] }),
    )

    // mentions table
    await queryRunner.createTable(
      new Table({
        name: 'mentions',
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
            name: 'mentioned_user_id',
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
      'mentions',
      new TableForeignKey({
        columnNames: ['post_id'],
        referencedTableName: 'posts',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createForeignKey(
      'mentions',
      new TableForeignKey({
        columnNames: ['mentioned_user_id'],
        referencedTableName: 'users',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    )
    await queryRunner.createIndex(
      'mentions',
      new TableIndex({
        name: 'IDX_mentions_post_id_mentioned_user_id',
        columnNames: ['post_id', 'mentioned_user_id'],
        isUnique: true,
      }),
    )
    await queryRunner.createIndex(
      'mentions',
      new TableIndex({ name: 'IDX_mentions_mentioned_user_id', columnNames: ['mentioned_user_id'] }),
    )
    await queryRunner.createIndex(
      'mentions',
      new TableIndex({ name: 'IDX_mentions_post_id', columnNames: ['post_id'] }),
    )
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('mentions')
    await queryRunner.dropTable('post_hashtags')
    await queryRunner.dropTable('hashtags')
    await queryRunner.dropTable('likes')
  }
}
