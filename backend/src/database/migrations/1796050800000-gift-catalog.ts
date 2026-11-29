import { MigrationInterface, QueryRunner } from 'typeorm'

export class GiftCatalog1796050800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Normalized categories table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS gift_categories (
        id BIGSERIAL PRIMARY KEY,
        public_id UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
        name VARCHAR(80) NOT NULL,
        slug VARCHAR(80) NOT NULL UNIQUE,
        description TEXT,
        icon_url VARCHAR(500),
        sort_order INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT true,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `)

    // 2. Extend gifts with catalog metadata (all nullable/backward-compatible)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS category_id BIGINT REFERENCES gift_categories(id) ON DELETE SET NULL`)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS rarity VARCHAR(20) NOT NULL DEFAULT 'common'`)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS is_limited BOOLEAN NOT NULL DEFAULT false`)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS available_from TIMESTAMPTZ`)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS available_until TIMESTAMPTZ`)
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS collection VARCHAR(80)`)

    // 3. Backfill: create a category per distinct existing `category` value, link gifts.
    await queryRunner.query(`
      INSERT INTO gift_categories (name, slug, sort_order)
      SELECT DISTINCT COALESCE(NULLIF(TRIM(category), ''), 'general'),
             lower(regexp_replace(COALESCE(NULLIF(TRIM(category), ''), 'general'), '[^a-zA-Z0-9]+', '-', 'g')),
             0
      FROM gifts
      ON CONFLICT (slug) DO NOTHING
    `)
    await queryRunner.query(`
      UPDATE gifts g SET category_id = c.id
      FROM gift_categories c
      WHERE c.slug = lower(regexp_replace(COALESCE(NULLIF(TRIM(g.category), ''), 'general'), '[^a-zA-Z0-9]+', '-', 'g'))
        AND g.category_id IS NULL
    `)

    // 4. Indexes for catalog filtering
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_gifts_category ON gifts (category_id)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_gifts_rarity ON gifts (rarity)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_gifts_availability ON gifts (is_active, available_from, available_until)`)
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS idx_gifts_limited ON gifts (is_limited) WHERE is_limited = true`)
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_gifts_limited`)
    await queryRunner.query(`DROP INDEX IF EXISTS idx_gifts_availability`)
    await queryRunner.query(`DROP INDEX IF EXISTS idx_gifts_rarity`)
    await queryRunner.query(`DROP INDEX IF EXISTS idx_gifts_category`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS collection`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS available_until`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS available_from`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS is_limited`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS rarity`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS category_id`)
    await queryRunner.query(`DROP TABLE IF EXISTS gift_categories`)
  }
}
