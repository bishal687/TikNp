import { MigrationInterface, QueryRunner, Table, TableColumn, TableIndex } from 'typeorm'

export class AddOAuthIdentitiesAndAttachmentIntegrity1795824000001 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    if (!await queryRunner.hasTable('oauth_identities')) {
      await queryRunner.createTable(new Table({
        name: 'oauth_identities',
        columns: [
          { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
          { name: 'user_id', type: 'bigint', isNullable: false },
          { name: 'provider', type: 'varchar', length: '20', isNullable: false },
          { name: 'provider_user_id', type: 'varchar', length: '191', isNullable: false },
          { name: 'created_at', type: 'timestamptz', default: 'now()', isNullable: false },
        ],
      }))
    }
    await queryRunner.query(`DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_oauth_identities_user_id') THEN
          ALTER TABLE oauth_identities ADD CONSTRAINT FK_oauth_identities_user_id
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_oauth_identities_provider') THEN
          ALTER TABLE oauth_identities ADD CONSTRAINT chk_oauth_identities_provider
          CHECK (provider IN ('google', 'facebook'));
        END IF;
      END
    $$;`)
    await queryRunner.createIndex('oauth_identities', new TableIndex({
      name: 'IDX_oauth_identities_provider_subject',
      columnNames: ['provider', 'provider_user_id'],
      isUnique: true,
    }))
    await queryRunner.createIndex('oauth_identities', new TableIndex({
      name: 'IDX_oauth_identities_user_provider',
      columnNames: ['user_id', 'provider'],
      isUnique: true,
    }))

    await queryRunner.query(`DO $$
      BEGIN
        IF EXISTS (
          SELECT storage_key FROM message_attachments
          GROUP BY storage_key HAVING count(*) > 1
        ) THEN
          RAISE EXCEPTION 'Duplicate message attachment storage keys require manual remediation';
        END IF;
      END
    $$;`)
    const attachments = await queryRunner.getTable('message_attachments')
    if (attachments && !attachments.findColumnByName('source_storage_key')) {
      await queryRunner.addColumn('message_attachments', new TableColumn({
        name: 'source_storage_key',
        type: 'text',
        isNullable: true,
      }))
    }
    await queryRunner.query('UPDATE message_attachments SET source_storage_key = storage_key WHERE source_storage_key IS NULL')
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "IDX_message_attachments_storage_key_unique" ON message_attachments (storage_key)')
    await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "IDX_message_attachments_source_key_unique" ON message_attachments (source_storage_key) WHERE source_storage_key IS NOT NULL')
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_message_attachments_source_key_unique"')
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_message_attachments_storage_key_unique"')
    const attachments = await queryRunner.getTable('message_attachments')
    if (attachments?.findColumnByName('source_storage_key')) {
      await queryRunner.dropColumn('message_attachments', 'source_storage_key')
    }
    await queryRunner.dropTable('oauth_identities')
  }
}
