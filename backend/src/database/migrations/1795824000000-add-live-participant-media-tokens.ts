import { MigrationInterface, QueryRunner, TableColumn, TableIndex } from 'typeorm'

export class AddLiveParticipantMediaTokens1795824000000 implements MigrationInterface {
  name = 'AddLiveParticipantMediaTokens1795824000000'

  public async up(queryRunner: QueryRunner): Promise<void> {
    const table = await queryRunner.getTable('live_participants')
    if (!table) return

    if (!table.findColumnByName('media_token_hash')) {
      await queryRunner.addColumn('live_participants', new TableColumn({
        name: 'media_token_hash',
        type: 'varchar',
        length: '64',
        isNullable: true,
      }))
    }
    if (!table.findColumnByName('media_token_expires_at')) {
      await queryRunner.addColumn('live_participants', new TableColumn({
        name: 'media_token_expires_at',
        type: 'timestamptz',
        isNullable: true,
      }))
    }
    if (!table.findColumnByName('media_token_revoked_at')) {
      await queryRunner.addColumn('live_participants', new TableColumn({
        name: 'media_token_revoked_at',
        type: 'timestamptz',
        isNullable: true,
      }))
    }

    await queryRunner.createIndex('live_participants', new TableIndex({
      name: 'UQ_live_participants_media_token_hash',
      columnNames: ['media_token_hash'],
      isUnique: true,
      where: 'media_token_hash IS NOT NULL',
    }))
  }

  public async down(): Promise<void> {}
}
