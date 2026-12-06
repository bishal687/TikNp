import React from 'react';
import { motion } from 'framer-motion';
import type { GiftCelebrationEvent } from '../types/AVYRA';
import { getGiftPriceDesignSpec } from '../engine/businessRules';
import { GiftVectorEmblem } from './GiftArtworkEmblems';

export type GiftAnimationArchetype =
  | 'bike_wheelie'
  | 'moto_cruise'
  | 'chopper_flyover'
  | 'phoenix_soar'
  | 'supercar_drift'
  | 'yacht_cruise'
  | 'dj_drop'
  | 'trophy_victory'
  | 'comet_arc'
  | 'paper_glider'
  | 'bouquet_bloom'
  | 'love_aura'
  | 'steaming_snack'
  | 'boba_fizz'
  | 'khukuri_clash'
  | 'sarangi_wave'
  | 'royal_palace'
  | 'everest_summit'
  | 'cosmic_galaxy'
  | 'festival_glow'
  | 'money_rain'
  | 'rocket_launch'
  | 'ar_glasses'
  | 'lion_roar'
  | 'universe_takeover';

export interface GiftAnimationMeta {
  archetype: GiftAnimationArchetype;
  choreographyTitle: string;
  screenPathLabel: string;
  fxTags: string[];
  accentHex: string;
  secondaryHex: string;
}

const GIFT_ANIMATION_META_MAP: Record<string, GiftAnimationMeta> = {
  g_superbike: {
    archetype: 'bike_wheelie',
    choreographyTitle: 'Superbike Wheelie Entrance',
    screenPathLabel: 'Bottom-left diagonal sprint + 28° wheelie lock',
    fxTags: ['Xenon Cone', 'Exhaust Jets', 'Speed Streaks'],
    accentHex: '#25F4EE',
    secondaryHex: '#F23868',
  },
  g_scooter: {
    archetype: 'moto_cruise',
    choreographyTitle: 'Street Moto Neon Cruise',
    screenPathLabel: 'S-curve weave across neon street lane',
    fxTags: ['Headlight Beam', 'City Trails', 'Horn Pulse'],
    accentHex: '#FF7B54',
    secondaryHex: '#25F4EE',
  },
  g_helicopter: {
    archetype: 'chopper_flyover',
    choreographyTitle: 'Everest Heli Searchlight Drop',
    screenPathLabel: 'Upper-right banking descent + center hover',
    fxTags: ['Spinning Rotor', 'Searchlight Sweep', 'Wind Rings'],
    accentHex: '#38BDF8',
    secondaryHex: '#FFD166',
  },
  g_phoenix: {
    archetype: 'phoenix_soar',
    choreographyTitle: 'Golden Phoenix Ascent',
    screenPathLabel: 'Rising full-screen solar arc + wing flare',
    fxTags: ['Molten Embers', 'Solar Halo', 'Feather Trail'],
    accentHex: '#FF9E00',
    secondaryHex: '#F23868',
  },
  g_supercar: {
    archetype: 'supercar_drift',
    choreographyTitle: 'Thamel Supercar Drift',
    screenPathLabel: 'High-speed lateral power-slide across stage',
    fxTags: ['Laser Skid', 'Neon Underglow', 'Turbo Flare'],
    accentHex: '#C084FC',
    secondaryHex: '#25F4EE',
  },
  g_yacht: {
    archetype: 'yacht_cruise',
    choreographyTitle: 'Phewa Lakeside Wave Cruise',
    screenPathLabel: 'Forward bow surge riding 3D wave crests',
    fxTags: ['Teal Ripples', 'Sea Spray', 'Cabin Glow'],
    accentHex: '#25F4EE',
    secondaryHex: '#38BDF8',
  },
  g_dj_booth: {
    archetype: 'dj_drop',
    choreographyTitle: 'Neon DJ Bass Drop',
    screenPathLabel: 'Center stage turntable lock + beat pulse',
    fxTags: ['14-Bar EQ', 'Vinyl Spin', 'Bass Shockwave'],
    accentHex: '#25F4EE',
    secondaryHex: '#B388FF',
  },
  g_trophy: {
    archetype: 'trophy_victory',
    choreographyTitle: 'Clutch MVP Spotlight',
    screenPathLabel: 'Vertical podium rise + rotating chalice',
    fxTags: ['Gold Spotlights', 'Victory Confetti', 'Halo Ring'],
    accentHex: '#FFD166',
    secondaryHex: '#F59E0B',
  },
  g_shooting_star: {
    archetype: 'comet_arc',
    choreographyTitle: 'Himalayan Meteor Streak',
    screenPathLabel: 'Diagonal sky-arc crossing upper viewport',
    fxTags: ['Comet Tail', 'Stardust', 'Twilight Glow'],
    accentHex: '#FFD166',
    secondaryHex: '#38BDF8',
  },
  g_paper_plane: {
    archetype: 'paper_glider',
    choreographyTitle: 'Origami Jet Figure-8',
    screenPathLabel: 'Looping flight swoop with ribbon trail',
    fxTags: ['Cyan Contrail', 'Bank Turn', 'Sparkle Dust'],
    accentHex: '#25F4EE',
    secondaryHex: '#A78BFA',
  },
  g_bouquet: {
    archetype: 'bouquet_bloom',
    choreographyTitle: 'Velvet Bouquet Unfurl',
    screenPathLabel: 'Center bloom burst + cascading petal rain',
    fxTags: ['Rose Petals', 'Velvet Glow', 'Pearl Spark'],
    accentHex: '#F23868',
    secondaryHex: '#FF8FB1',
  },
  g_rose: {
    archetype: 'bouquet_bloom',
    choreographyTitle: 'Laligurans Petal Cascade',
    screenPathLabel: 'Unfolding crimson bloom + floating petals',
    fxTags: ['Petal Shower', 'Dew Shimmer'],
    accentHex: '#F23868',
    secondaryHex: '#FB7185',
  },
  g_marigold: {
    archetype: 'bouquet_bloom',
    choreographyTitle: 'Sayapatri Garland Sway',
    screenPathLabel: 'Gentle pendulum arc with golden blooms',
    fxTags: ['Marigold Petals', 'Warm Aura'],
    accentHex: '#FBBF24',
    secondaryHex: '#F59E0B',
  },
  g_boba: {
    archetype: 'boba_fizz',
    choreographyTitle: 'Matcha Boba Pearl Pop',
    screenPathLabel: 'Bouncy tilt + rising tapioca pearls',
    fxTags: ['Pearl Pop', 'Ice Shimmer', 'Chill Mist'],
    accentHex: '#34D399',
    secondaryHex: '#25F4EE',
  },
  g_chiya: {
    archetype: 'steaming_snack',
    choreographyTitle: 'Spiced Chiya Steam Rise',
    screenPathLabel: 'Porcelain tilt + swirling cardamom steam',
    fxTags: ['Aroma Steam', 'Gold Rim Glow'],
    accentHex: '#F59E0B',
    secondaryHex: '#FFD166',
  },
  g_momo: {
    archetype: 'steaming_snack',
    choreographyTitle: 'Bamboo Steamer Jhol Pop',
    screenPathLabel: 'Steamer lid lift + warm shockwave',
    fxTags: ['Steam Clouds', 'Jhol Ring'],
    accentHex: '#FF7B54',
    secondaryHex: '#FFD166',
  },
  g_selroti: {
    archetype: 'steaming_snack',
    choreographyTitle: 'Golden Sel Roti Spin',
    screenPathLabel: 'Brass thal spin + festive sparkle burst',
    fxTags: ['Brass Gleam', 'Warm Sparks'],
    accentHex: '#FFD166',
    secondaryHex: '#F59E0B',
  },
  g_laphing: {
    archetype: 'steaming_snack',
    choreographyTitle: 'Fiery Laphing Ember Quake',
    screenPathLabel: 'Spice bowl shake + red chili shockwave',
    fxTags: ['Chili Sparks', 'Heat Ripple'],
    accentHex: '#EF4444',
    secondaryHex: '#FF7B54',
  },
  g_yomari: {
    archetype: 'steaming_snack',
    choreographyTitle: 'Steamed Yomari Tapari Glow',
    screenPathLabel: 'Warm steam rise + golden chaku shimmer',
    fxTags: ['Tapari Steam', 'Chaku Glow'],
    accentHex: '#F59E0B',
    secondaryHex: '#FFD166',
  },
  g_love_heart: {
    archetype: 'love_aura',
    choreographyTitle: 'Crystal Heartbeat Pulse',
    screenPathLabel: 'Twin pulse shockwave + orbiting sparkles',
    fxTags: ['Heart Shockwave', 'Pink Crystal'],
    accentHex: '#FF2E6E',
    secondaryHex: '#FF8FB1',
  },
  g_flying_kiss: {
    archetype: 'love_aura',
    choreographyTitle: 'Flying Kiss & Cupid Halo',
    screenPathLabel: 'Forward kiss glide + golden ring burst',
    fxTags: ['Cupid Halo', 'Floating Hearts'],
    accentHex: '#F23868',
    secondaryHex: '#FFD166',
  },
  g_love_letter: {
    archetype: 'love_aura',
    choreographyTitle: 'Silk Love Letter Unseal',
    screenPathLabel: 'Wax seal open + rising heart ribbon',
    fxTags: ['Wax Seal Pop', 'Ribbon Trail'],
    accentHex: '#FF4D88',
    secondaryHex: '#FFD166',
  },
  g_promise_ring: {
    archetype: 'love_aura',
    choreographyTitle: 'Solitaire Velvet Reveal',
    screenPathLabel: 'Velvet lid open + levitating diamond glint',
    fxTags: ['Diamond Glints', 'Platinum Orbit'],
    accentHex: '#38BDF8',
    secondaryHex: '#F43F5E',
  },
  g_love_wings: {
    archetype: 'love_aura',
    choreographyTitle: 'Angel Wings Sovereign Halo',
    screenPathLabel: 'Full-width golden wingbeat + crystal crown',
    fxTags: ['Wingbeat Arc', 'Gold Feathers', 'Halo Ring'],
    accentHex: '#FFD166',
    secondaryHex: '#F23868',
  },
  g_khukuri: {
    archetype: 'khukuri_clash',
    choreographyTitle: 'Twin Khukuri Cross-Slash',
    screenPathLabel: 'Dual diagonal steel strike + spark flash',
    fxTags: ['Steel Slash', 'Spark Shockwave'],
    accentHex: '#38BDF8',
    secondaryHex: '#E2E8F0',
  },
  g_sarangi: {
    archetype: 'sarangi_wave',
    choreographyTitle: 'Sarangi Acoustic Wave',
    screenPathLabel: 'Bow sweep + concentric harmonic ripples',
    fxTags: ['Sound Waves', 'Floating Notes'],
    accentHex: '#A78BFA',
    secondaryHex: '#FFD166',
  },
  g_teej_madal: {
    archetype: 'sarangi_wave',
    choreographyTitle: 'Teej Madal Rhythm Ring',
    screenPathLabel: 'Drum pulse + emerald bangle shimmer',
    fxTags: ['Madal Pulse', 'Festive Notes'],
    accentHex: '#EF4444',
    secondaryHex: '#34D399',
  },
  g_dhaka: {
    archetype: 'royal_palace',
    choreographyTitle: 'Dhaka Crown Spotlight',
    screenPathLabel: 'Royal crown descent + gold halo flash',
    fxTags: ['Crown Drop', 'Dhaka Spark'],
    accentHex: '#FFD166',
    secondaryHex: '#B388FF',
  },
  g_palace: {
    archetype: 'royal_palace',
    choreographyTitle: 'Patan Pagoda Fireworks',
    screenPathLabel: 'Golden pagoda rise + sky firework burst',
    fxTags: ['3D Fireworks', 'Pagoda Spotlight'],
    accentHex: '#FFD166',
    secondaryHex: '#F23868',
  },
  g_everest: {
    archetype: 'everest_summit',
    choreographyTitle: 'Sagarmatha Summit Storm',
    screenPathLabel: 'Peak rise + alpine blizzard + summit crown',
    fxTags: ['Snow Blizzard', 'Summit Crown', 'Aurora'],
    accentHex: '#38BDF8',
    secondaryHex: '#FFD166',
  },
  g_galaxy: {
    archetype: 'cosmic_galaxy',
    choreographyTitle: 'Annapurna Nebula Aurora',
    screenPathLabel: 'Orbital planetary vortex + starfield warp',
    fxTags: ['Nebula Vortex', 'Orbit Rings', 'Star Warp'],
    accentHex: '#A855F7',
    secondaryHex: '#25F4EE',
  },
  g_lantern: {
    archetype: 'festival_glow',
    choreographyTitle: 'Swayambhu Sky Lanterns',
    screenPathLabel: 'Floating lantern ascent + ember glow',
    fxTags: ['Rising Lanterns', 'Warm Embers'],
    accentHex: '#FB923C',
    secondaryHex: '#FFD166',
  },
  g_tihar_diyo: {
    archetype: 'festival_glow',
    choreographyTitle: 'Tihar Diyo & Rangoli Mandala',
    screenPathLabel: 'Spinning Rangoli glow + warm lamp sparks',
    fxTags: ['Mandala Spin', 'Diyo Flame'],
    accentHex: '#FFD166',
    secondaryHex: '#F23868',
  },
  g_holi_abir: {
    archetype: 'festival_glow',
    choreographyTitle: 'Holi Seven-Color Abir Burst',
    screenPathLabel: 'Pichkari spray + rainbow pigment splash',
    fxTags: ['Abir Splash', 'Color Sparks'],
    accentHex: '#25F4EE',
    secondaryHex: '#F23868',
  },
  g_tika_jamara: {
    archetype: 'festival_glow',
    choreographyTitle: 'Dashain Tika & Jamara Blessing',
    screenPathLabel: 'Brass thali rise + crimson tika aura',
    fxTags: ['Puja Glow', 'Jamara Spark'],
    accentHex: '#F23868',
    secondaryHex: '#FFD166',
  },
  g_chhath_arghya: {
    archetype: 'festival_glow',
    choreographyTitle: 'Chhath Dawn Surya Arghya',
    screenPathLabel: 'Golden sunrise halo + river ripples',
    fxTags: ['Solar Rays', 'Water Shimmer'],
    accentHex: '#FBBF24',
    secondaryHex: '#FB923C',
  },
  g_damaru_trishul: {
    archetype: 'festival_glow',
    choreographyTitle: 'Pashupati Trishul & Damaru',
    screenPathLabel: 'Sacred spire rise + bell resonance wave',
    fxTags: ['Aarti Bell', 'Resonance Ring'],
    accentHex: '#A78BFA',
    secondaryHex: '#FFD166',
  },
  g_ice_cream: {
    archetype: 'boba_fizz',
    choreographyTitle: 'Himalayan Kulfi Combo Pop',
    screenPathLabel: 'Quick corner sticker pop + frost shimmer',
    fxTags: ['Combo xN', 'Frost Pop'],
    accentHex: '#FFD166',
    secondaryHex: '#34D399',
  },
  g_heart_me: {
    archetype: 'love_aura',
    choreographyTitle: 'Fan Club Heart Me Badge',
    screenPathLabel: 'Lower-left supporter pulse + team badge spark',
    fxTags: ['Team Badge', 'Combo Streak'],
    accentHex: '#FF2E6E',
    secondaryHex: '#25F4EE',
  },
  g_gg_pulse: {
    archetype: 'dj_drop',
    choreographyTitle: 'Pixel GG Neon Bolt',
    screenPathLabel: 'Electric PK hype bolt + cyan combo flash',
    fxTags: ['PK Surge', 'Neon Spark'],
    accentHex: '#25F4EE',
    secondaryHex: '#FFD166',
  },
  g_finger_heart: {
    archetype: 'love_aura',
    choreographyTitle: 'Snap Finger Heart Pop',
    screenPathLabel: 'Floating double-heart burst + shimmer ring',
    fxTags: ['Quick Combo', 'Heart Pop'],
    accentHex: '#FF4D88',
    secondaryHex: '#FFD166',
  },
  g_friendship_band: {
    archetype: 'festival_glow',
    choreographyTitle: 'Squad Rudraksha Bracelet',
    screenPathLabel: 'Golden cord loop + supporter aura flash',
    fxTags: ['Fan Club', 'Gold Aura'],
    accentHex: '#F59E0B',
    secondaryHex: '#25F4EE',
  },
  g_perfume: {
    archetype: 'bouquet_bloom',
    choreographyTitle: 'Himalayan Musk Starlight',
    screenPathLabel: 'Crystal mist spray + golden shimmer cloud',
    fxTags: ['Starlight Mist', 'Glass Glint'],
    accentHex: '#E879F9',
    secondaryHex: '#FFD166',
  },
  g_confetti_blast: {
    archetype: 'trophy_victory',
    choreographyTitle: 'LIVE Confetti Cannon',
    screenPathLabel: 'Full-width party streamer burst across chat',
    fxTags: ['Party Cannon', 'Gold Streamers'],
    accentHex: '#FFD166',
    secondaryHex: '#25F4EE',
  },
  g_sunglasses_ar: {
    archetype: 'ar_glasses',
    choreographyTitle: 'Neon Sunglasses AR Drop',
    screenPathLabel: 'Holographic visor glide + lens laser glint',
    fxTags: ['AR Face FX', 'Neon Glint'],
    accentHex: '#25F4EE',
    secondaryHex: '#F23868',
  },
  g_birthday_stage: {
    archetype: 'trophy_victory',
    choreographyTitle: 'Celebration Cake Stage',
    screenPathLabel: '3-tier sparkler rise + stage confetti halo',
    fxTags: ['3D Cake', 'Sparkler Halo'],
    accentHex: '#FF8FB1',
    secondaryHex: '#FFD166',
  },
  g_money_gun: {
    archetype: 'money_rain',
    choreographyTitle: 'Himalayan Money Gun Rain',
    screenPathLabel: 'Golden blaster recoil + fluttering rupee & coin shower',
    fxTags: ['Cash Shower', '3D Blaster', 'Coin Rain'],
    accentHex: '#22C55E',
    secondaryHex: '#FFD166',
  },
  g_rocket: {
    archetype: 'rocket_launch',
    choreographyTitle: 'Pokhara Neon Rocket Launch',
    screenPathLabel: 'Ignition countdown + supersonic vertical blastoff',
    fxTags: ['Booster Flame', 'Sonic Boom', 'Star Trail'],
    accentHex: '#FF7B54',
    secondaryHex: '#25F4EE',
  },
  g_diamond_gun: {
    archetype: 'money_rain',
    choreographyTitle: 'Diamond Khukuri Cannon',
    screenPathLabel: 'Prismatic crystal blaster + diamond storm takeover',
    fxTags: ['Diamond Storm', 'VIP Cannon', 'Laser Flash'],
    accentHex: '#38BDF8',
    secondaryHex: '#E879F9',
  },
  g_interstellar: {
    archetype: 'rocket_launch',
    choreographyTitle: 'Interstellar Mustang Warp',
    screenPathLabel: 'Hyper-drive warp tunnel + orbiting saucer sweep',
    fxTags: ['Warp Tunnel', 'Tractor Beam', 'VIP Takeover'],
    accentHex: '#25F4EE',
    secondaryHex: '#A855F7',
  },
  g_planet: {
    archetype: 'cosmic_galaxy',
    choreographyTitle: 'Himalayan Saturnian Planet',
    screenPathLabel: 'Cinematic planetary eclipse + golden ring sweep',
    fxTags: ['Twin Gold Rings', 'Orbiting Moons', 'VIP Aura'],
    accentHex: '#F59E0B',
    secondaryHex: '#38BDF8',
  },
  g_diamond_flight: {
    archetype: 'chopper_flyover',
    choreographyTitle: 'Diamond Jet Supersonic',
    screenPathLabel: 'Full-viewport supersonic flyby + aurora contrails',
    fxTags: ['Mach Trail', 'Diamond Wing', 'Gold Banner'],
    accentHex: '#38BDF8',
    secondaryHex: '#FFD166',
  },
  g_lion: {
    archetype: 'lion_roar',
    choreographyTitle: 'Royal Himalayan Lion Roar',
    screenPathLabel: 'Sovereign gold lion charge + full-screen roar shockwave',
    fxTags: ['Roar Shockwave', 'Gold Crown', 'VIP Takeover'],
    accentHex: '#FFD166',
    secondaryHex: '#F23868',
  },
  g_thunder_garuda: {
    archetype: 'phoenix_soar',
    choreographyTitle: 'Thunder Garuda Lightning',
    screenPathLabel: 'Mythic wing flare + electric gold lightning strikes',
    fxTags: ['Thunderbolts', 'Garuda Wings', 'VIP Takeover'],
    accentHex: '#FFD166',
    secondaryHex: '#38BDF8',
  },
  g_universe: {
    archetype: 'universe_takeover',
    choreographyTitle: 'AVYRA Cosmic Universe',
    screenPathLabel: '44,999-Coin full-viewport cosmic nebula + throne takeover',
    fxTags: ['44,999 Ultimate', 'Cosmic Orbit', 'Gold Banner'],
    accentHex: '#E879F9',
    secondaryHex: '#FFD166',
  },
};

export function getGiftAnimationMeta(giftId?: string): GiftAnimationMeta {
  if (giftId && GIFT_ANIMATION_META_MAP[giftId]) {
    return GIFT_ANIMATION_META_MAP[giftId];
  }
  return {
    archetype: 'love_aura',
    choreographyTitle: '3D Stage Spotlight',
    screenPathLabel: 'Center reveal + sparkle aura',
    fxTags: ['Spotlight', 'Particle Halo'],
    accentHex: '#F23868',
    secondaryHex: '#25F4EE',
  };
}

export { GiftVectorEmblem } from './GiftArtworkEmblems';

/**
 * TikTok-style on-screen motion choreography layer rendered inside GiftAnimationStage.
 * Scales particle density, shockwaves, light-beams, and focal animations dynamically
 * from the gift's coin price while giving all 25 archetypes bespoke entrance paths.
 */
export const GiftScreenMotionChoreography: React.FC<{
  celebration: GiftCelebrationEvent;
}> = ({ celebration }) => {
  const meta = getGiftAnimationMeta(celebration.giftId);
  const priceSpec = getGiftPriceDesignSpec(celebration.totalCoins || 1);
  const particleCap = Math.min(24, Math.max(4, priceSpec.particleCount));
  const ringCap = Math.min(5, Math.max(1, priceSpec.shockwaveCount));

  const renderPrestigeTakeoverLayer = () => {
    if (!priceSpec.hasFullTakeoverBeams) return null;
    return (
      <>
        {/* Diagonal VIP/Mythic/Supreme God-Ray Sweeps */}
        {[-24, 0, 24].map((deg, idx) => (
          <motion.div
            key={`beam-${idx}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.08, 0.34, 0.08] }}
            transition={{ duration: 1.8, delay: idx * 0.25, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-8 left-1/2 -translate-x-1/2 w-24 h-[130%] origin-top"
            style={{
              transform: `translateX(-50%) rotate(${deg}deg)`,
              clipPath: 'polygon(36% 0%, 64% 0%, 100% 100%, 0% 100%)',
              background: `linear-gradient(180deg, ${priceSpec.accentHex}55 0%, ${priceSpec.secondaryHex}18 65%, transparent 100%)`,
            }}
          />
        ))}
        {/* Radiant Edge Halo */}
        <motion.div
          initial={{ opacity: 0.25 }}
          animate={{ opacity: [0.25, 0.7, 0.25] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-0 rounded-2xl"
          style={{
            boxShadow: `inset 0 0 36px ${priceSpec.glowRgba}`,
          }}
        />
      </>
    );
  };

  const renderArchetypeLayer = () => {
    switch (meta.archetype) {
      case 'bike_wheelie':
        return (
          <>
            <motion.div
              initial={{ opacity: 0, scaleX: 0.4 }}
              animate={{ opacity: [0, 0.9, 0.65], scaleX: [0.4, 1.05, 1] }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-x-4 bottom-6 h-1 rounded-full"
              style={{
                background: 'linear-gradient(90deg, transparent, #25F4EE, #F23868, transparent)',
              }}
            />
            {Array.from({ length: Math.min(9, Math.max(4, Math.floor(particleCap / 2))) }).map((_, idx) => (
              <motion.div
                key={idx}
                initial={{ x: '110%', opacity: 0 }}
                animate={{ x: '-120%', opacity: [0, 0.95, 0] }}
                transition={{ duration: 0.85, delay: idx * 0.12, repeat: 2, ease: 'linear' }}
                className="absolute h-[2px] rounded-full"
                style={{
                  width: `${68 + idx * 16}px`,
                  top: `${20 + ((idx * 11) % 62)}%`,
                  background: idx % 2 === 0 ? '#25F4EE' : '#F23868',
                }}
              />
            ))}
            <motion.div
              initial={{ x: '-35%', y: 24, rotate: 0, scale: 0.72, opacity: 0 }}
              animate={{
                x: ['-35%', '6%', '10%'],
                y: [24, -4, 0],
                rotate: [0, -24, -14],
                scale: [0.72, 1.1, 1],
                opacity: [0, 1, 0.25],
              }}
              transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
              className="absolute bottom-7 left-6"
            >
              <GiftVectorEmblem giftId="g_superbike" size={56} coinCost={celebration.totalCoins} showPrestigeHalo />
            </motion.div>
          </>
        );

      case 'moto_cruise':
        return (
          <>
            {Array.from({ length: Math.min(6, Math.max(3, Math.floor(particleCap / 3))) }).map((_, idx) => (
              <motion.div
                key={idx}
                initial={{ x: '-40%', opacity: 0 }}
                animate={{ x: '130%', opacity: [0, 0.85, 0] }}
                transition={{ duration: 1.15, delay: idx * 0.2, repeat: 1, ease: 'easeOut' }}
                className="absolute h-[2px] w-28 rounded-full"
                style={{
                  bottom: `${16 + idx * 8}%`,
                  background: idx % 2 === 0 ? '#FF7B54' : '#25F4EE',
                }}
              />
            ))}
            <motion.div
              initial={{ x: '-30%', y: 8, opacity: 0 }}
              animate={{ x: '115%', y: [8, -10, 6], opacity: [0, 1, 1, 0] }}
              transition={{ duration: 2.1, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-8 left-0"
            >
              <GiftVectorEmblem giftId="g_scooter" size={48} coinCost={celebration.totalCoins} />
            </motion.div>
          </>
        );

      case 'supercar_drift':
        return (
          <>
            {[0, 1].map((lane) => (
              <motion.div
                key={`skid-${lane}`}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: [0, 1, 0.9], opacity: [0, 0.85, 0.25] }}
                transition={{ duration: 1.2, delay: lane * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-x-5 h-1 rounded-full origin-left"
                style={{
                  bottom: `${22 + lane * 10}px`,
                  background:
                    lane === 0
                      ? 'linear-gradient(90deg, #C084FC, #25F4EE, transparent)'
                      : 'linear-gradient(90deg, #F23868, #FFD166, transparent)',
                }}
              />
            ))}
            {Array.from({ length: Math.min(10, particleCap) }).map((_, idx) => (
              <motion.span
                key={`spark-${idx}`}
                initial={{ x: '15%', y: '78%', opacity: 0, scale: 0.4 }}
                animate={{
                  x: `${28 + idx * 7}%`,
                  y: `${62 + ((idx * 9) % 24)}%`,
                  opacity: [0, 1, 0],
                  scale: [0.5, 1.3, 0.3],
                }}
                transition={{ duration: 0.9, delay: idx * 0.08, repeat: 2 }}
                className="absolute w-2 h-2 rounded-full"
                style={{ backgroundColor: idx % 2 === 0 ? '#25F4EE' : '#C084FC' }}
              />
            ))}
            <motion.div
              initial={{ x: '-35%', y: 14, rotate: -10, scale: 0.78, opacity: 0 }}
              animate={{
                x: ['-35%', '14%', '72%'],
                y: [14, -2, 8],
                rotate: [-10, 8, -4],
                scale: [0.78, 1.12, 0.95],
                opacity: [0, 1, 0.2],
              }}
              transition={{ duration: 1.85, ease: [0.16, 1, 0.3, 1] }}
              className="absolute bottom-6 left-4"
            >
              <GiftVectorEmblem giftId="g_supercar" size={58} coinCost={celebration.totalCoins} showPrestigeHalo />
            </motion.div>
          </>
        );

      case 'yacht_cruise':
        return (
          <>
            {[0, 1, 2].map((w) => (
              <motion.div
                key={`wave-${w}`}
                initial={{ x: '-15%', opacity: 0 }}
                animate={{ x: ['0%', '14%', '0%'], opacity: [0.25, 0.75, 0.3] }}
                transition={{ duration: 2.2, delay: w * 0.28, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-x-0 h-1.5 rounded-full"
                style={{
                  bottom: `${12 + w * 11}px`,
                  background: 'linear-gradient(90deg, transparent, #25F4EE, #38BDF8, transparent)',
                }}
              />
            ))}
            <motion.div
              initial={{ x: '-25%', y: 8, opacity: 0 }}
              animate={{ x: ['-25%', '12%', '24%'], y: [8, -4, 4], opacity: [0, 1, 0.3] }}
              transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
              className="absolute bottom-7 left-6"
            >
              <GiftVectorEmblem giftId="g_yacht" size={54} coinCost={celebration.totalCoins} showPrestigeHalo />
            </motion.div>
          </>
        );

      case 'chopper_flyover':
        return (
          <>
            <motion.div
              initial={{ rotate: -22, opacity: 0 }}
              animate={{ rotate: [-22, 18, -14], opacity: [0, 0.42, 0.14] }}
              transition={{ duration: 2.4, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
              className="absolute top-6 left-1/2 -translate-x-1/2 w-40 h-56 origin-top"
              style={{
                clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
                background: `linear-gradient(180deg, ${meta.accentHex}77, rgba(255,209,102,0.04))`,
              }}
            />
            <motion.div
              initial={{ x: '110%', y: -30, scale: 0.7, opacity: 0 }}
              animate={{ x: ['110%', '8%', '4%'], y: [-30, 8, 2], scale: [0.7, 1.12, 1], opacity: [0, 1, 0.3] }}
              transition={{ duration: 2.0, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-5 right-6"
            >
              <GiftVectorEmblem
                giftId={celebration.giftId}
                size={priceSpec.band >= 6 ? 64 : 56}
                coinCost={celebration.totalCoins}
                showPrestigeHalo={priceSpec.hasHaloFrame}
              />
            </motion.div>
          </>
        );

      case 'phoenix_soar':
        return (
          <>
            {Array.from({ length: Math.min(3, ringCap) }).map((__, r) => (
              <motion.div
                key={`phx-ring-${r}`}
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: [0.45, 1.35 + r * 0.25, 1.7 + r * 0.25], opacity: [0, 0.65, 0] }}
                transition={{ duration: 1.5, delay: r * 0.25, repeat: Infinity, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 rounded-full border-2"
                style={{ borderColor: r % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
            {Array.from({ length: Math.min(14, particleCap) }).map((_, i) => (
              <motion.span
                key={i}
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: -175, opacity: [0, 1, 0], x: (i - Math.min(14, particleCap) / 2) * 18 }}
                transition={{ duration: 1.45, delay: i * 0.1, repeat: Infinity, ease: 'easeOut' }}
                className="absolute bottom-6 left-1/2 w-2 h-2 rounded-full"
                style={{ backgroundColor: i % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </>
        );

      case 'dj_drop':
        return (
          <div className="absolute inset-x-4 bottom-2 h-20 flex items-end justify-between gap-1">
            {Array.from({ length: 14 }).map((_, idx) => (
              <motion.div
                key={idx}
                animate={{
                  height: ['18%', `${45 + ((idx * 19) % 50)}%`, '22%'],
                  opacity: [0.45, 0.92, 0.45],
                }}
                transition={{
                  duration: 0.42 + (idx % 4) * 0.12,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  delay: idx * 0.04,
                }}
                className="flex-1 rounded-t-full"
                style={{
                  background:
                    idx % 2 === 0
                      ? 'linear-gradient(180deg, #25F4EE, rgba(37,244,238,0.1))'
                      : 'linear-gradient(180deg, #B388FF, rgba(242,56,104,0.12))',
                }}
              />
            ))}
          </div>
        );

      case 'trophy_victory':
        return (
          <>
            {[-22, 0, 22].map((deg, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.15, 0.48, 0.15] }}
                transition={{ duration: 1.4, delay: idx * 0.2, repeat: Infinity }}
                className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-full origin-bottom"
                style={{
                  transform: `translateX(-50%) rotate(${deg}deg)`,
                  clipPath: 'polygon(35% 100%, 65% 100%, 100% 0%, 0% 0%)',
                  background: `linear-gradient(0deg, ${meta.accentHex}55, transparent)`,
                }}
              />
            ))}
            {Array.from({ length: Math.min(12, particleCap) }).map((_, idx) => (
              <motion.span
                key={`conf-${idx}`}
                initial={{ y: -15, x: `${10 + ((idx * 8) % 80)}%`, opacity: 0, rotate: 0 }}
                animate={{ y: 240, opacity: [0, 1, 0], rotate: idx % 2 === 0 ? 260 : -260 }}
                transition={{ duration: 1.8, delay: idx * 0.11, repeat: Infinity, ease: 'linear' }}
                className="absolute top-0 w-2.5 h-1.5 rounded-sm"
                style={{ backgroundColor: idx % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </>
        );

      case 'comet_arc':
      case 'paper_glider':
        return (
          <>
            <motion.div
              initial={{ x: '-20%', y: '75%', opacity: 0, scale: 0.7 }}
              animate={{
                x: ['-20%', '45%', '110%'],
                y: ['75%', '22%', '-15%'],
                opacity: [0, 1, 0],
                scale: [0.7, 1.12, 0.85],
              }}
              transition={{ duration: 1.9, repeat: 1, ease: [0.22, 1, 0.36, 1] }}
              className="absolute"
            >
              <GiftVectorEmblem giftId={celebration.giftId} size={48} coinCost={celebration.totalCoins} />
            </motion.div>
            {Array.from({ length: Math.min(10, particleCap) }).map((_, idx) => (
              <motion.span
                key={`trail-${idx}`}
                initial={{ opacity: 0, scale: 0.4, x: `${12 + idx * 8}%`, y: `${72 - idx * 6}%` }}
                animate={{ opacity: [0, 0.95, 0], scale: [0.5, 1.25, 0.3] }}
                transition={{ duration: 1.2, delay: idx * 0.09, repeat: 1 }}
                className="absolute w-2 h-2 rounded-full"
                style={{ backgroundColor: idx % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </>
        );

      case 'bouquet_bloom':
      case 'love_aura':
        return (
          <>
            {Array.from({ length: Math.min(3, ringCap) }).map((_, ring) => (
              <motion.div
                key={`aura-ring-${ring}`}
                initial={{ scale: 0.45, opacity: 0.72 }}
                animate={{ scale: 1.65 + ring * 0.25, opacity: 0 }}
                transition={{ duration: 1.35, delay: ring * 0.3, repeat: Infinity, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border-2"
                style={{ borderColor: ring % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
            {Array.from({ length: Math.min(12, particleCap) }).map((_, idx) => (
              <motion.span
                key={idx}
                initial={{ y: -20, opacity: 0, x: `${8 + ((idx * 9) % 84)}%` }}
                animate={{ y: 245, opacity: [0, 0.95, 0], rotate: 180 + idx * 45 }}
                transition={{ duration: 2.1, delay: idx * 0.16, repeat: Infinity, ease: 'linear' }}
                className="absolute top-0 w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: idx % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </>
        );

      case 'steaming_snack':
      case 'boba_fizz':
        return (
          <>
            {Array.from({ length: Math.min(10, Math.max(5, particleCap)) }).map((_, idx) => (
              <motion.span
                key={`steam-${idx}`}
                initial={{ y: '72%', x: `${34 + (idx % 5) * 8}%`, opacity: 0, scale: 0.5 }}
                animate={{
                  y: ['72%', '34%', '12%'],
                  opacity: [0, 0.78, 0],
                  scale: [0.5, 1.3, 1.6],
                }}
                transition={{ duration: 1.7, delay: idx * 0.18, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-3.5 h-3.5 rounded-full"
                style={{
                  backgroundColor:
                    meta.archetype === 'boba_fizz'
                      ? idx % 2 === 0
                        ? '#34D399'
                        : '#25F4EE'
                      : idx % 2 === 0
                        ? meta.accentHex
                        : '#FFFBEB',
                  opacity: 0.5,
                }}
              />
            ))}
          </>
        );

      case 'khukuri_clash':
        return (
          <>
            {[-28, 28].map((deg, idx) => (
              <motion.div
                key={`slash-${idx}`}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: [0, 1.2, 0.9], opacity: [0, 1, 0] }}
                transition={{ duration: 0.7, delay: idx * 0.14, repeat: 2, repeatDelay: 0.45 }}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-1.5 rounded-full"
                style={{
                  transform: `translate(-50%, -50%) rotate(${deg}deg)`,
                  background: 'linear-gradient(90deg, transparent, #E2E8F0, #38BDF8, transparent)',
                  boxShadow: '0 0 18px rgba(56,189,248,0.85)',
                }}
              />
            ))}
            <motion.div
              initial={{ scale: 0.3, opacity: 0.9 }}
              animate={{ scale: 2.0, opacity: 0 }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full border-2 border-[#38BDF8]"
            />
          </>
        );

      case 'sarangi_wave':
        return (
          <div className="absolute inset-0 flex items-center justify-center">
            {Array.from({ length: Math.min(4, Math.max(3, ringCap)) }).map((__, ring) => (
              <motion.div
                key={ring}
                initial={{ scale: 0.35, opacity: 0.72 }}
                animate={{ scale: 1.9, opacity: 0 }}
                transition={{ duration: 1.75, delay: ring * 0.45, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-32 h-32 rounded-full border-2"
                style={{ borderColor: ring % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </div>
        );

      case 'royal_palace':
      case 'festival_glow':
        return (
          <>
            {Array.from({ length: Math.min(3, ringCap) }).map((__, r) => (
              <motion.div
                key={`fest-ring-${r}`}
                initial={{ scale: 0.4, opacity: 0.7 }}
                animate={{ scale: 1.9 + r * 0.25, opacity: 0 }}
                transition={{ duration: 1.65, delay: r * 0.35, repeat: Infinity, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border"
                style={{ borderColor: r % 2 === 0 ? meta.accentHex : '#FFD166' }}
              />
            ))}
            {Array.from({ length: Math.min(12, particleCap) }).map((_, idx) => (
              <motion.span
                key={`lantern-${idx}`}
                initial={{ y: 210, x: `${10 + ((idx * 8.5) % 80)}%`, opacity: 0 }}
                animate={{ y: -20, opacity: [0, 0.95, 0] }}
                transition={{ duration: 2.2, delay: idx * 0.16, repeat: Infinity, ease: 'easeOut' }}
                className="absolute top-0 w-2.5 h-3 rounded-full"
                style={{
                  background: `radial-gradient(circle, #FFFBEB 0%, ${idx % 2 === 0 ? meta.accentHex : meta.secondaryHex} 75%)`,
                  boxShadow: `0 0 10px ${meta.accentHex}`,
                }}
              />
            ))}
          </>
        );

      case 'everest_summit':
        return (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.15, 0.5, 0.15] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-x-0 top-0 h-28"
              style={{
                background: 'linear-gradient(180deg, rgba(56,189,248,0.28), rgba(255,209,102,0.08), transparent)',
              }}
            />
            {Array.from({ length: Math.min(16, particleCap) }).map((_, idx) => (
              <motion.span
                key={`snow-${idx}`}
                initial={{ y: -15, x: `${6 + ((idx * 6.5) % 88)}%`, opacity: 0 }}
                animate={{ y: 245, x: `${12 + ((idx * 6.5) % 88)}%`, opacity: [0, 0.95, 0] }}
                transition={{ duration: 1.6 + (idx % 3) * 0.35, delay: idx * 0.11, repeat: Infinity, ease: 'linear' }}
                className="absolute top-0 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#BAE6FD]"
              />
            ))}
          </>
        );

      case 'cosmic_galaxy':
        return (
          <>
            {Array.from({ length: Math.min(4, Math.max(2, ringCap)) }).map((__, r) => (
              <motion.div
                key={`orbit-${r}`}
                animate={{ rotate: r % 2 === 0 ? 360 : -360 }}
                transition={{ duration: 4.5 + r * 1.4, repeat: Infinity, ease: 'linear' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
                style={{
                  width: `${118 + r * 38}px`,
                  height: `${44 + r * 16}px`,
                  borderColor: r % 2 === 0 ? meta.accentHex : meta.secondaryHex,
                  opacity: 0.72,
                }}
              />
            ))}
            {Array.from({ length: Math.min(14, particleCap) }).map((_, idx) => (
              <motion.span
                key={`star-${idx}`}
                initial={{ opacity: 0.15, scale: 0.6 }}
                animate={{ opacity: [0.15, 1, 0.15], scale: [0.6, 1.35, 0.6] }}
                transition={{ duration: 1.3, delay: idx * 0.12, repeat: Infinity }}
                className="absolute w-1.5 h-1.5 rounded-full"
                style={{
                  left: `${8 + ((idx * 17) % 84)}%`,
                  top: `${12 + ((idx * 23) % 74)}%`,
                  backgroundColor: idx % 2 === 0 ? '#FFD166' : '#25F4EE',
                }}
              />
            ))}
          </>
        );

      case 'money_rain':
        return (
          <>
            {Array.from({ length: Math.min(18, Math.max(10, particleCap)) }).map((_, idx) => (
              <motion.div
                key={idx}
                initial={{ y: -24, x: `${6 + ((idx * 7.5) % 88)}%`, opacity: 0, rotate: -20 }}
                animate={{
                  y: 300,
                  opacity: [0, 1, 1, 0],
                  rotate: idx % 2 === 0 ? 220 : -200,
                }}
                transition={{
                  duration: 1.7 + (idx % 3) * 0.22,
                  delay: idx * 0.09,
                  repeat: Infinity,
                  ease: 'linear',
                }}
                className="absolute top-0 w-7 h-4 rounded-sm border border-white/40 shadow-md"
                style={{
                  background: idx % 3 === 0 ? '#FFD166' : meta.accentHex,
                }}
              />
            ))}
          </>
        );

      case 'rocket_launch':
        return (
          <>
            <motion.div
              initial={{ y: '85%', scale: 0.7, opacity: 0 }}
              animate={{ y: ['85%', '15%', '-20%'], scale: [0.7, 1.18, 0.9], opacity: [0, 1, 0] }}
              transition={{ duration: 1.8, repeat: 1, ease: [0.16, 1, 0.3, 1] }}
              className="absolute left-1/2 -translate-x-1/2"
            >
              <GiftVectorEmblem
                giftId={celebration.giftId}
                size={58}
                coinCost={celebration.totalCoins}
                showPrestigeHalo={priceSpec.hasHaloFrame}
              />
            </motion.div>
            {Array.from({ length: Math.min(4, ringCap) }).map((__, i) => (
              <motion.div
                key={i}
                initial={{ scale: 0.3, opacity: 0.75 }}
                animate={{ scale: 2.3, opacity: 0 }}
                transition={{ duration: 1.1, delay: i * 0.25, repeat: Infinity }}
                className="absolute bottom-6 left-1/2 -translate-x-1/2 w-24 h-24 rounded-full border-2"
                style={{ borderColor: i % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
              />
            ))}
          </>
        );

      case 'ar_glasses':
        return (
          <>
            <motion.div
              initial={{ y: -60, scale: 0.65, opacity: 0 }}
              animate={{ y: 24, scale: 1.08, opacity: [0, 1, 0.4] }}
              transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
              className="absolute top-4 left-1/2 -translate-x-1/2"
            >
              <GiftVectorEmblem giftId="g_sunglasses_ar" size={64} coinCost={celebration.totalCoins} />
            </motion.div>
            <motion.div
              initial={{ x: '-100%', opacity: 0 }}
              animate={{ x: '130%', opacity: [0, 0.8, 0] }}
              transition={{ duration: 1.3, repeat: 1, ease: 'easeInOut' }}
              className="absolute top-12 inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#25F4EE] to-transparent"
            />
          </>
        );

      case 'lion_roar':
        return (
          <>
            {Array.from({ length: Math.min(5, Math.max(4, ringCap)) }).map((__, ring) => (
              <motion.div
                key={ring}
                initial={{ scale: 0.3, opacity: 0.9 }}
                animate={{ scale: 2.6 + ring * 0.2, opacity: 0 }}
                transition={{ duration: 1.35, delay: ring * 0.24, repeat: Infinity, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border-2"
                style={{ borderColor: ring % 2 === 0 ? '#FFD166' : '#F23868' }}
              />
            ))}
            {Array.from({ length: Math.min(16, particleCap) }).map((_, idx) => (
              <motion.span
                key={`roar-ember-${idx}`}
                initial={{ x: '50%', y: '50%', opacity: 0.95, scale: 0.6 }}
                animate={{
                  x: `${50 + Math.cos((idx / 16) * Math.PI * 2) * 44}%`,
                  y: `${50 + Math.sin((idx / 16) * Math.PI * 2) * 40}%`,
                  opacity: 0,
                  scale: 1.4,
                }}
                transition={{ duration: 1.25, delay: (idx % 4) * 0.12, repeat: Infinity, ease: 'easeOut' }}
                className="absolute w-2 h-2 rounded-full"
                style={{ backgroundColor: idx % 2 === 0 ? '#FFD166' : '#F23868' }}
              />
            ))}
          </>
        );

      case 'universe_takeover':
        return (
          <>
            {[0, 1, 2].map((orbitIdx) => (
              <motion.div
                key={`uni-orbit-${orbitIdx}`}
                animate={{ rotate: orbitIdx % 2 === 0 ? 360 : -360 }}
                transition={{ duration: 5 + orbitIdx * 1.8, repeat: Infinity, ease: 'linear' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{
                  width: `${130 + orbitIdx * 48}px`,
                  height: `${48 + orbitIdx * 20}px`,
                  borderColor:
                    orbitIdx === 0 ? '#FFD166' : orbitIdx === 1 ? '#E879F9' : '#25F4EE',
                  opacity: 0.78,
                }}
              />
            ))}
            {Array.from({ length: ringCap }).map((__, ring) => (
              <motion.div
                key={`uni-wave-${ring}`}
                initial={{ scale: 0.25, opacity: 0.85 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{ duration: 1.65, delay: ring * 0.3, repeat: Infinity, ease: 'easeOut' }}
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border-2"
                style={{ borderColor: ring % 2 === 0 ? '#E879F9' : '#FFD166' }}
              />
            ))}
            {Array.from({ length: Math.min(20, particleCap) }).map((_, idx) => (
              <motion.span
                key={`uni-star-${idx}`}
                initial={{ opacity: 0, scale: 0.4 }}
                animate={{ opacity: [0, 1, 0], scale: [0.4, 1.5, 0.5] }}
                transition={{ duration: 1.4, delay: idx * 0.08, repeat: Infinity }}
                className="absolute w-2 h-2 rounded-full"
                style={{
                  left: `${6 + ((idx * 13) % 88)}%`,
                  top: `${8 + ((idx * 19) % 82)}%`,
                  backgroundColor:
                    idx % 3 === 0 ? '#FFD166' : idx % 3 === 1 ? '#E879F9' : '#25F4EE',
                  boxShadow: '0 0 10px currentColor',
                }}
              />
            ))}
          </>
        );

      default:
        return (
          <motion.div
            initial={{ scale: 0.55, opacity: 0.55 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border"
            style={{ borderColor: `${meta.accentHex}AA` }}
          />
        );
    }
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
    >
      {renderPrestigeTakeoverLayer()}
      {renderArchetypeLayer()}
    </div>
  );
};
