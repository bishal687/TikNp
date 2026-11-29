import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm'

export class AddVersionColumnToLiveSessions1700700000000 implements MigrationInterface {
  name = 'AddVersionColumnToLiveSessions1700700000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add optimistic locking version column to live_sessions
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions && !sessions.findColumnByName('version')) {
      await queryRunner.addColumn('live_sessions', new TableColumn({ 
        name: 'version', 
        type: 'int', 
        default: 1,
        isNullable: false 
      }))
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const sessions = await queryRunner.getTable('live_sessions')
    if (sessions?.findColumnByName('version')) {
      await queryRunner.dropColumn('live_sessions', 'version')
    }
  }
}