import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class Phase5Reactions1700000000014 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'message_reactions',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'message_id', type: 'bigint', isNullable: false },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'reaction', type: 'varchar', length: '32', isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('message_reactions', new TableForeignKey({ columnNames: ['message_id'], referencedTableName: 'messages', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('message_reactions', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('message_reactions', new TableIndex({ name: 'IDX_mr_message_user', columnNames: ['message_id', 'user_id'], isUnique: true }))
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('message_reactions')
  }
}
