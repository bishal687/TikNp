import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm'

export class AddWallet1700000000006 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(new Table({
      name: 'wallets',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'balance', type: 'bigint', default: 0, isNullable: false },
        { name: 'status', type: 'varchar', length: '20', default: "'active'", isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('wallets', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createIndex('wallets', new TableIndex({ name: 'IDX_wallets_user', columnNames: ['user_id'], isUnique: true }))

    await queryRunner.createTable(new Table({
      name: 'coin_packages',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'name', type: 'varchar', length: '80', isNullable: false },
        { name: 'coins', type: 'bigint', isNullable: false },
        { name: 'bonus_coins', type: 'bigint', default: 0, isNullable: false },
        { name: 'price_npr', type: 'bigint', isNullable: false },
        { name: 'description', type: 'text', isNullable: true },
        { name: 'is_active', type: 'boolean', default: true, isNullable: false },
        { name: 'sort_order', type: 'int', default: 0, isNullable: false },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)

    await queryRunner.createTable(new Table({
      name: 'payment_orders',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'user_id', type: 'bigint', isNullable: false },
        { name: 'wallet_id', type: 'bigint', isNullable: false },
        { name: 'package_id', type: 'bigint', isNullable: false },
        { name: 'provider', type: 'varchar', length: '20', isNullable: false },
        { name: 'status', type: 'varchar', length: '20', default: "'CREATED'", isNullable: false },
        { name: 'amount_npr', type: 'bigint', isNullable: false },
        { name: 'fee_npr', type: 'bigint', default: 0, isNullable: false },
        { name: 'net_npr', type: 'bigint', isNullable: false },
        { name: 'coins_to_grant', type: 'bigint', isNullable: false },
        { name: 'idempotency_key', type: 'varchar', length: '80', isNullable: false },
        { name: 'provider_reference', type: 'varchar', length: '120', isNullable: true },
        { name: 'provider_transaction_id', type: 'varchar', length: '120', isNullable: true },
        { name: 'redirect_url', type: 'text', isNullable: true },
        { name: 'verified_at', type: 'timestamptz', isNullable: true },
        { name: 'metadata', type: 'jsonb', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
        { name: 'updated_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('payment_orders', new TableForeignKey({ columnNames: ['user_id'], referencedTableName: 'users', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('payment_orders', new TableForeignKey({ columnNames: ['wallet_id'], referencedTableName: 'wallets', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('payment_orders', new TableForeignKey({ columnNames: ['package_id'], referencedTableName: 'coin_packages', referencedColumnNames: ['id'], onDelete: 'RESTRICT' }))
    await queryRunner.createIndex('payment_orders', new TableIndex({ name: 'IDX_payment_orders_user', columnNames: ['user_id'] }))
    await queryRunner.createIndex('payment_orders', new TableIndex({ name: 'IDX_payment_orders_idempotency', columnNames: ['idempotency_key'], isUnique: true }))
    await queryRunner.createIndex('payment_orders', new TableIndex({ name: 'IDX_payment_orders_provider_ref', columnNames: ['provider_reference'], isUnique: true, where: 'provider_reference IS NOT NULL' }))

    await queryRunner.createTable(new Table({
      name: 'wallet_ledger',
      columns: [
        { name: 'id', type: 'bigint', isPrimary: true, isGenerated: true, generationStrategy: 'identity', isNullable: false },
        { name: 'public_id', type: 'uuid', isUnique: true, isNullable: false, default: 'gen_random_uuid()' },
        { name: 'wallet_id', type: 'bigint', isNullable: false },
        { name: 'transaction_type', type: 'varchar', length: '30', isNullable: false },
        { name: 'direction', type: 'varchar', length: '10', isNullable: false },
        { name: 'coin_amount', type: 'bigint', isNullable: false },
        { name: 'gross_amount_npr', type: 'bigint', isNullable: true },
        { name: 'fee_amount_npr', type: 'bigint', isNullable: true },
        { name: 'net_amount_npr', type: 'bigint', isNullable: true },
        { name: 'payment_order_id', type: 'bigint', isNullable: true },
        { name: 'provider_reference', type: 'varchar', length: '40', isNullable: true },
        { name: 'idempotency_key', type: 'varchar', length: '40', isNullable: true },
        { name: 'status', type: 'varchar', length: '20', default: "'completed'", isNullable: false },
        { name: 'description', type: 'text', isNullable: true },
        { name: 'created_at', type: 'timestamptz', isNullable: false, default: 'now()' },
      ],
    }), true)
    await queryRunner.createForeignKey('wallet_ledger', new TableForeignKey({ columnNames: ['wallet_id'], referencedTableName: 'wallets', referencedColumnNames: ['id'], onDelete: 'CASCADE' }))
    await queryRunner.createForeignKey('wallet_ledger', new TableForeignKey({ columnNames: ['payment_order_id'], referencedTableName: 'payment_orders', referencedColumnNames: ['id'], onDelete: 'SET NULL' }))
    await queryRunner.createIndex('wallet_ledger', new TableIndex({ name: 'IDX_wallet_ledger_wallet', columnNames: ['wallet_id', 'created_at'] }))
    await queryRunner.createIndex('wallet_ledger', new TableIndex({ name: 'IDX_wallet_ledger_payment_order', columnNames: ['payment_order_id'] }))

    await queryRunner.query(`
      INSERT INTO coin_packages (name, coins, bonus_coins, price_npr, description, is_active, sort_order)
      VALUES
        ('Starter', 100, 0, 100, '100 AVYRA coins', true, 1),
        ('Popular', 500, 50, 500, '500 coins + 50 bonus', true, 2),
        ('Value', 1000, 150, 1000, '1000 coins + 150 bonus', true, 3),
        ('Premium', 5000, 1000, 5000, '5000 coins + 1000 bonus', true, 4)
    `)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('wallet_ledger')
    await queryRunner.dropTable('payment_orders')
    await queryRunner.dropTable('coin_packages')
    await queryRunner.dropTable('wallets')
  }
}

