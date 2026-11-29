import { MigrationInterface, QueryRunner } from 'typeorm'

export class SeedGifts1700000000017 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`INSERT INTO gifts (name, description, coin_price, category, sort_order) VALUES
      ('Rose', 'Send a rose', 10, 'Basic', 1),
      ('Heart', 'Send a heart', 50, 'Popular', 2),
      ('Star', 'Send a star', 200, 'Popular', 3),
      ('Crown', 'Send a crown', 500, 'Premium', 4)
      ON CONFLICT DO NOTHING`)
  }
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM gifts WHERE name IN ('Rose','Heart','Star','Crown')`)
  }
}
