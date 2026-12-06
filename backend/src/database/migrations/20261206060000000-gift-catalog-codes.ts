import { MigrationInterface, QueryRunner } from 'typeorm'

/** Stable per-gift codes so the client catalog (emoji/tier metadata) can resolve
 * the server-side gift UUID for a send. */
const CATALOG: Array<[code: string, name: string, description: string, coins: number, category: string, rarity: string]> = [
  ['g_love_heart', 'Heart Pulse', 'Glowing 3D crystal heart pulsing with warm sparkles.', 10, 'Love', 'common'],
  ['g_flying_kiss', 'Flying Kiss', 'Sculpted flying kiss with golden Cupid halo & rising hearts.', 50, 'Love', 'rare'],
  ['g_love_letter', 'Love Letter', 'Unsealing silk love letter releasing a rising ribbon of hearts.', 99, 'Love', 'epic'],
  ['g_promise_ring', 'Promise Ring', 'Velvet ring box opening to reveal a sparkling solitaire diamond.', 520, 'Love', 'legendary'],
  ['g_love_wings', 'Love Wings', 'Golden feathered angel wings soaring around a crystal heart crown.', 1314, 'Love', 'exclusive'],
  ['g_chiya', 'Himalayan Chiya', 'Steaming cup of spiced Nepali masala chiya for quick cheers.', 1, 'Nepali Snacks', 'common'],
  ['g_momo', 'Chicken Momo', 'Hot plate of Kathmandu steamed chicken momo with jhol achar.', 5, 'Nepali Snacks', 'common'],
  ['g_rose', 'Laligurans Rose', "Nepal's national rhododendron bloom to brighten any short clip.", 10, 'Floral & Love', 'common'],
  ['g_selroti', 'Sel Roti & Achar', 'Crispy festive Nepali ring bread bite for rising creators.', 15, 'Nepali Snacks', 'rare'],
  ['g_laphing', 'Boudha Laphing', 'Spicy Kathmandu street treat to fire up the comment section.', 20, 'Nepali Snacks', 'rare'],
  ['g_marigold', 'Marigold Garland', 'Golden Sayapatri garland honoring style, travel, and festive clips.', 25, 'Floral & Love', 'rare'],
  ['g_khukuri', 'Khukuri Charm', 'Heroic Gorkha crest salute for clutch reels and skills.', 30, 'Culture & Music', 'rare'],
  ['g_dhaka', 'Dhaka Topi Crown', 'Handwoven Palpali Dhaka royalty badge for LIVE hosts.', 50, 'Culture & Music', 'rare'],
  ['g_lantern', 'Swayambhu Lanterns', 'Glowing golden temple lanterns floating across the LIVE stage.', 75, 'Floral & Love', 'epic'],
  ['g_sarangi', 'Sarangi Encore', 'Golden Himalayan folk strings serenade across the stage.', 100, 'Culture & Music', 'epic'],
  ['g_yacht', 'Phewa Yacht', 'Luxury lakeside cruise animation across Pokhara.', 299, 'Luxury & Rides', 'epic'],
  ['g_supercar', 'Thamel Supercar', 'Neon purple supercar stage entrance with laser trail.', 500, 'Luxury & Rides', 'legendary'],
  ['g_palace', 'Patan Royal Palace', 'Golden heritage palace celebration with full-screen fireworks.', 1000, 'Culture & Music', 'legendary'],
  ['g_everest', 'Sagarmatha Summit', 'Summit of Everest golden crown storm for PK champions.', 2500, 'Himalayan VIP', 'exclusive'],
  ['g_galaxy', 'Annapurna Galaxy', 'Full-screen cosmic Himalayan nebula aurora drop.', 5000, 'Himalayan VIP', 'exclusive'],
  ['g_yomari', 'Steamed Yomari Platter', 'Steaming Newa Yomari with melted chaku & sesame in a brass Tapari.', 35, 'Nepali Snacks', 'rare'],
  ['g_teej_madal', 'Teej Crimson Madal', 'Rhythmic Dhaka-trimmed Madal drum with emerald & gold bangles.', 45, 'Culture & Music', 'rare'],
  ['g_holi_abir', 'Holi Pichkari & Abir', 'Brass pichkari cannon bursting with seven vibrant abir pigments.', 65, 'Culture & Music', 'rare'],
  ['g_tihar_diyo', 'Tihar Diyo & Rangoli', 'Glowing clay diyo lamp centered over an illuminated mandala Rangoli.', 88, 'Floral & Love', 'epic'],
  ['g_tika_jamara', 'Dashain Tika & Jamara', 'Sacred brass Puja Thali with crimson Tika, sprouted Jamara & Kalash.', 108, 'Culture & Music', 'epic'],
  ['g_chhath_arghya', 'Chhath Surya Arghya', 'Woven bamboo Soop with golden Thekuwa & sugarcane offering.', 125, 'Himalayan VIP', 'epic'],
  ['g_damaru_trishul', 'Pashupati Sacred Damaru', 'Golden Trishul, resonating Damaru & Rudraksha orbit.', 150, 'Culture & Music', 'legendary'],
]

export class GiftCatalogCodes20261206060000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE gifts ADD COLUMN IF NOT EXISTS code VARCHAR(80)`)
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS uq_gifts_code ON gifts (code)`)

    // Legacy demo rows (Rose/Heart/Star/Crown) are superseded by the coded catalog.
    await queryRunner.query(`UPDATE gifts SET is_active = false WHERE code IS NULL AND name IN ('Rose','Heart','Star','Crown')`)

    for (let i = 0; i < CATALOG.length; i++) {
      const [code, name, description, coins, category, rarity] = CATALOG[i]
      await queryRunner.query(
        `INSERT INTO gifts (name, description, coin_price, category, rarity, code, sort_order, is_active)
         SELECT $1::varchar, $2::text, $3::bigint, $4::varchar, $5::varchar, $6::varchar, $7::int, true
         WHERE NOT EXISTS (SELECT 1 FROM gifts WHERE code = $6::varchar)`,
        [name, description, coins, category, rarity, code, i + 1],
      )
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM gifts WHERE code IS NOT NULL`)
    await queryRunner.query(`UPDATE gifts SET is_active = true WHERE code IS NULL AND name IN ('Rose','Heart','Star','Crown')`)
    await queryRunner.query(`DROP INDEX IF EXISTS uq_gifts_code`)
    await queryRunner.query(`ALTER TABLE gifts DROP COLUMN IF EXISTS code`)
  }
}
