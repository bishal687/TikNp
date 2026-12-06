import React from 'react';
import { motion } from 'framer-motion';
import type { GiftCelebrationEvent } from '../types/AVYRA';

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
  | 'festival_glow';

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

/**
 * Custom crisp SVG Gift Artwork Emblems so every gift card and screen badge
 * renders a sharp vector illustration alongside Three.js stage playback.
 */
export const GiftVectorEmblem: React.FC<{
  giftId?: string;
  emoji?: string;
  size?: number;
  className?: string;
}> = ({ giftId, emoji = '🎁', size = 40, className = '' }) => {
  const s = size;

  switch (giftId) {
    case 'g_superbike':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <defs>
            <linearGradient id="bikeBody" x1="12" y1="20" x2="54" y2="44" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#25F4EE" />
              <stop offset="55%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#F23868" />
            </linearGradient>
          </defs>
          {/* Speed streaks */}
          <path d="M5 47H18M2 41H13" stroke="#25F4EE" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
          {/* Rear & Front spoked wheels */}
          <circle cx="17" cy="44" r="9.5" fill="#0B0F1A" stroke="#25F4EE" strokeWidth="2.8" />
          <circle cx="17" cy="44" r="3.6" fill="#FFD166" />
          <circle cx="48" cy="44" r="9.5" fill="#0B0F1A" stroke="#F23868" strokeWidth="2.8" />
          <circle cx="48" cy="44" r="3.6" fill="#FFD166" />
          {/* Exhaust flame */}
          <path d="M7 39L14 37L12 41Z" fill="#FFD166" />
          {/* Superbike chassis & fairing */}
          <path
            d="M15 36L26 27H39L50 34L44 40H24L15 36Z"
            fill="url(#bikeBody)"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          {/* Tinted windshield & handlebar */}
          <path d="M36 27L43 21L48 27Z" fill="#38BDF8" opacity="0.9" />
          <path d="M44 29L48 44" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
          {/* Xenon headlight */}
          <ellipse cx="52.5" cy="31.5" rx="3" ry="2" fill="#E0F7FF" />
        </svg>
      );

    case 'g_scooter':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <circle cx="18" cy="45" r="8" fill="#0B111E" stroke="#FF7B54" strokeWidth="2.6" />
          <circle cx="46" cy="45" r="8" fill="#0B111E" stroke="#25F4EE" strokeWidth="2.6" />
          <path
            d="M14 38C14 33 21 31 28 33L37 35L40 22H45L47 36C49 38 49 42 46 43H16C13 42 13 40 14 38Z"
            fill="#FF7B54"
          />
          <rect x="20" y="29" width="12" height="4" rx="2" fill="#1E293B" />
          <circle cx="45" cy="24" r="3.2" fill="#FFD166" />
          <path d="M5 45H11" stroke="#25F4EE" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'g_helicopter':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          {/* Overhead rotor */}
          <line x1="8" y1="16" x2="54" y2="16" stroke="#25F4EE" strokeWidth="3" strokeLinecap="round" />
          <rect x="29" y="16" width="4" height="7" rx="1.5" fill="#FFD166" />
          {/* Fuselage */}
          <path d="M18 33C18 25 25 22 35 22C43 22 49 27 49 33C49 38 44 41 34 41H22C19 41 18 37 18 33Z" fill="#38BDF8" />
          <path d="M35 24C42 24 46 28 46 33H33V24H35Z" fill="#0F172A" stroke="#BAE6FD" strokeWidth="1.2" />
          {/* Tail boom */}
          <path d="M19 32L7 29V34L19 36Z" fill="#0284C7" />
          <circle cx="7" cy="31" r="4" stroke="#FFD166" strokeWidth="2" />
          {/* Landing skids */}
          <path d="M23 41L21 47M39 41L41 47M17 47H45" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
          {/* Searchlight beam */}
          <path d="M40 41L32 58H50L44 41Z" fill="#FFD166" opacity="0.28" />
        </svg>
      );

    case 'g_phoenix':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <defs>
            <linearGradient id="phxGrad" x1="10" y1="12" x2="54" y2="54" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFD166" />
              <stop offset="55%" stopColor="#FF7B54" />
              <stop offset="100%" stopColor="#F23868" />
            </linearGradient>
          </defs>
          <path
            d="M32 10L36 22C44 17 53 15 57 19C52 27 45 33 38 35C44 41 43 49 32 56C21 49 20 41 26 35C19 33 12 27 7 19C11 15 20 17 28 22L32 10Z"
            fill="url(#phxGrad)"
          />
          <circle cx="32" cy="24" r="3" fill="#FFF8E7" />
          <circle cx="20" cy="48" r="2" fill="#FFD166" />
          <circle cx="45" cy="46" r="2.2" fill="#FFD166" />
        </svg>
      );

    case 'g_supercar':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M7 40L13 30L25 23H42L53 31L57 38V42H7V40Z" fill="#9333EA" stroke="#E9D5FF" strokeWidth="1.2" />
          <path d="M23 25H40L47 31H18L23 25Z" fill="#0F172A" />
          <circle cx="19" cy="43" r="6.5" fill="#090D16" stroke="#25F4EE" strokeWidth="2.4" />
          <circle cx="46" cy="43" r="6.5" fill="#090D16" stroke="#F23868" strokeWidth="2.4" />
          <rect x="49" y="34" width="6" height="3" rx="1.5" fill="#25F4EE" />
          <path d="M4 47H60" stroke="#25F4EE" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
        </svg>
      );

    case 'g_yacht':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M10 37H54L47 46H16L10 37Z" fill="#F8FAFC" />
          <path d="M12 40H51" stroke="#25F4EE" strokeWidth="2.5" />
          <path d="M20 37L24 27H42L45 37H20Z" fill="#0F172A" stroke="#BAE6FD" strokeWidth="1.2" />
          <path d="M28 27V15M28 16L41 25H28Z" stroke="#FFD166" strokeWidth="2" fill="#25F4EE" fillOpacity="0.45" />
          <path d="M6 50C12 47 18 53 24 50C30 47 36 53 42 50C48 47 54 53 58 50" stroke="#25F4EE" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    case 'g_dj_booth':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <rect x="7" y="24" width="50" height="26" rx="6" fill="#131026" stroke="#25F4EE" strokeWidth="2" />
          <circle cx="20" cy="37" r="8" fill="#090612" stroke="#F23868" strokeWidth="2.2" />
          <circle cx="20" cy="37" r="2.2" fill="#FFD166" />
          <circle cx="44" cy="37" r="8" fill="#090612" stroke="#25F4EE" strokeWidth="2.2" />
          <circle cx="44" cy="37" r="2.2" fill="#FFD166" />
          <path d="M29 18V12M32 18V9M35 18V14" stroke="#B388FF" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="30" y="30" width="4" height="14" rx="2" fill="#FFD166" />
        </svg>
      );

    case 'g_trophy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M20 14H44V26C44 33 39 38 32 38C25 38 20 33 20 26V14Z" fill="#FFD166" />
          <path d="M20 17H13C13 24 16 28 20 28M44 17H51C51 24 48 28 44 28" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <rect x="29" y="38" width="6" height="8" fill="#F59E0B" />
          <rect x="21" y="46" width="22" height="6" rx="2" fill="#B45309" stroke="#FFD166" strokeWidth="1.4" />
          <path d="M32 19L34 23L38 23.5L35 26.5L35.8 30.5L32 28.5L28.2 30.5L29 26.5L26 23.5L30 23L32 19Z" fill="#FFF8E7" />
        </svg>
      );

    case 'g_shooting_star':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M10 50L38 24M16 54L41 31M6 42L32 19" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          <path d="M44 11L47.5 19.5L56.5 20.5L49.5 26.5L51.5 35.5L44 30.8L36.5 35.5L38.5 26.5L31.5 20.5L40.5 19.5L44 11Z" fill="#FFD166" />
        </svg>
      );

    case 'g_paper_plane':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M8 50C14 45 20 43 24 39" stroke="#25F4EE" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
          <path d="M54 12L10 29L27 36L54 12Z" fill="#38BDF8" />
          <path d="M54 12L27 36L34 52L54 12Z" fill="#25F4EE" />
          <path d="M27 36L31 46L36 40L27 36Z" fill="#0284C7" />
        </svg>
      );

    case 'g_bouquet':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M20 30L32 54L44 30H20Z" fill="#9D174D" stroke="#FFD166" strokeWidth="1.5" />
          <circle cx="24" cy="24" r="7" fill="#F23868" />
          <circle cx="40" cy="24" r="7" fill="#FB7185" />
          <circle cx="32" cy="18" r="8" fill="#FF3B7F" stroke="#FFF1F2" strokeWidth="1.2" />
          <circle cx="32" cy="28" r="5" fill="#F43F5E" />
        </svg>
      );

    case 'g_boba':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <line x1="36" y1="8" x2="32" y2="30" stroke="#F23868" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M20 22H44L41 52H23L20 22Z" fill="#A7F3D0" stroke="#FFFFFF" strokeWidth="1.6" />
          <path d="M18 22C18 16 24 13 32 13C40 13 46 16 46 22H18Z" fill="#ECFDF5" opacity="0.88" />
          <circle cx="27" cy="46" r="2.6" fill="#1E1B4B" />
          <circle cx="33" cy="47" r="2.6" fill="#1E1B4B" />
          <circle cx="37" cy="43" r="2.6" fill="#1E1B4B" />
          <circle cx="29" cy="41" r="2.2" fill="#1E1B4B" />
        </svg>
      );

    case 'g_love_heart':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path
            d="M32 53C32 53 11 40 11 23.5C11 16.5 16.5 11.5 23 11.5C27.2 11.5 30.5 13.7 32 16.8C33.5 13.7 36.8 11.5 41 11.5C47.5 11.5 53 16.5 53 23.5C53 40 32 53 32 53Z"
            fill="#F23868"
            stroke="#FF9EBB"
            strokeWidth="2"
          />
          <circle cx="22" cy="21" r="2.5" fill="#FFF1F5" opacity="0.85" />
        </svg>
      );

    case 'g_galaxy':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <ellipse cx="32" cy="32" rx="24" ry="9" transform="rotate(-22 32 32)" stroke="#25F4EE" strokeWidth="2.4" />
          <circle cx="32" cy="32" r="11" fill="#A855F7" />
          <circle cx="32" cy="32" r="5" fill="#FFD166" />
          <circle cx="15" cy="18" r="2" fill="#FFFFFF" />
          <circle cx="50" cy="44" r="2.2" fill="#FFD166" />
        </svg>
      );

    case 'g_everest':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M7 49L26 17L37 35L45 23L57 49H7Z" fill="#0EA5E9" />
          <path d="M26 17L32 28L26 26L21 29L26 17Z" fill="#F8FAFC" />
          <path d="M45 23L49 32L44 30L40 33L45 23Z" fill="#F8FAFC" />
          <path d="M22 14L26 9L30 14H22Z" fill="#FFD166" />
        </svg>
      );

    case 'g_palace':
      return (
        <svg width={s} height={s} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={className}>
          <path d="M12 50H52V54H12V50Z" fill="#FFD166" />
          <rect x="18" y="37" width="28" height="13" fill="#9F1239" />
          <path d="M13 37L32 28L51 37H13Z" fill="#FFD166" />
          <rect x="22" y="23" width="20" height="8" fill="#BE123C" />
          <path d="M18 23L32 13L46 23H18Z" fill="#FFD166" />
          <line x1="32" y1="8" x2="32" y2="14" stroke="#FFFBEB" strokeWidth="2.2" />
        </svg>
      );

    default:
      return (
        <span
          className={`inline-flex items-center justify-center leading-none select-none ${className}`}
          style={{ fontSize: `${Math.round(size * 0.72)}px` }}
        >
          {emoji}
        </span>
      );
  }
};

/**
 * TikTok-style on-screen motion choreography layer rendered inside GiftAnimationStage.
 * Gives every gift type its own unmistakable dynamic screen entrance, particle trails,
 * speed beams, spotlights, or acoustic waves synced with the Three.js stage.
 */
export const GiftScreenMotionChoreography: React.FC<{
  celebration: GiftCelebrationEvent;
}> = ({ celebration }) => {
  const meta = getGiftAnimationMeta(celebration.giftId);

  switch (meta.archetype) {
    case 'bike_wheelie':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          {/* Neon speed lane */}
          <motion.div
            initial={{ opacity: 0, scaleX: 0.4 }}
            animate={{ opacity: [0, 0.85, 0.65], scaleX: [0.4, 1.05, 1] }}
            transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-x-4 bottom-6 h-1 rounded-full"
            style={{
              background: 'linear-gradient(90deg, transparent, #25F4EE, #F23868, transparent)',
            }}
          />
          {/* Sweeping speed streaks */}
          {[0, 1, 2, 3, 4].map((idx) => (
            <motion.div
              key={idx}
              initial={{ x: '110%', opacity: 0 }}
              animate={{ x: '-120%', opacity: [0, 0.9, 0] }}
              transition={{
                duration: 0.85,
                delay: idx * 0.14,
                repeat: 2,
                ease: 'linear',
              }}
              className="absolute h-[2px] rounded-full"
              style={{
                width: `${68 + idx * 18}px`,
                top: `${26 + idx * 13}%`,
                background: idx % 2 === 0 ? '#25F4EE' : '#F23868',
              }}
            />
          ))}
          {/* Superbike wheelie pass across lower stage */}
          <motion.div
            initial={{ x: '-35%', y: 24, rotate: 0, scale: 0.72, opacity: 0 }}
            animate={{
              x: ['-35%', '6%', '10%'],
              y: [24, -4, 0],
              rotate: [0, -24, -14],
              scale: [0.72, 1.08, 1],
              opacity: [0, 1, 0.25],
            }}
            transition={{ duration: 1.7, ease: [0.16, 1, 0.3, 1] }}
            className="absolute bottom-7 left-6 flex items-center gap-2"
          >
            <GiftVectorEmblem giftId="g_superbike" size={56} />
          </motion.div>
        </div>
      );

    case 'moto_cruise':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          {[0, 1, 2].map((idx) => (
            <motion.div
              key={idx}
              initial={{ x: '-40%', opacity: 0 }}
              animate={{ x: '130%', opacity: [0, 0.85, 0] }}
              transition={{ duration: 1.2, delay: idx * 0.22, repeat: 1, ease: 'easeOut' }}
              className="absolute h-[2px] w-28 rounded-full"
              style={{
                bottom: `${20 + idx * 9}%`,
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
            <GiftVectorEmblem giftId="g_scooter" size={48} />
          </motion.div>
        </div>
      );

    case 'chopper_flyover':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          {/* Sweeping searchlight beam */}
          <motion.div
            initial={{ rotate: -22, opacity: 0 }}
            animate={{ rotate: [-22, 18, -14], opacity: [0, 0.35, 0.12] }}
            transition={{ duration: 2.6, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
            className="absolute top-6 left-1/2 -translate-x-1/2 w-36 h-56 origin-top"
            style={{
              clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
              background: 'linear-gradient(180deg, rgba(56,189,248,0.45), rgba(255,209,102,0.04))',
            }}
          />
          <motion.div
            initial={{ x: '110%', y: -30, scale: 0.7, opacity: 0 }}
            animate={{ x: ['110%', '8%', '4%'], y: [-30, 8, 2], scale: [0.7, 1.05, 1], opacity: [0, 1, 0.3] }}
            transition={{ duration: 2.0, ease: [0.16, 1, 0.3, 1] }}
            className="absolute top-5 right-6"
          >
            <GiftVectorEmblem giftId="g_helicopter" size={56} />
          </motion.div>
        </div>
      );

    case 'phoenix_soar':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.5, 1.25, 1.45], opacity: [0, 0.55, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 rounded-full border-2 border-[#FFD166]/60"
          />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.span
              key={i}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: -150, opacity: [0, 1, 0], x: (i - 2.5) * 26 }}
              transition={{ duration: 1.5, delay: i * 0.16, repeat: Infinity, ease: 'easeOut' }}
              className="absolute bottom-6 left-1/2 w-2 h-2 rounded-full"
              style={{ backgroundColor: i % 2 === 0 ? '#FFD166' : '#F23868' }}
            />
          ))}
        </div>
      );

    case 'dj_drop':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 bottom-2 h-20 flex items-end justify-between gap-1 z-[var(--z-stage)]"
        >
          {Array.from({ length: 14 }).map((_, idx) => (
            <motion.div
              key={idx}
              animate={{
                height: ['18%', `${45 + ((idx * 19) % 50)}%`, '22%'],
                opacity: [0.45, 0.9, 0.45],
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
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          {[-20, 0, 20].map((deg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.15, 0.45, 0.15] }}
              transition={{ duration: 1.4, delay: idx * 0.2, repeat: Infinity }}
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-full origin-bottom"
              style={{
                transform: `translateX(-50%) rotate(${deg}deg)`,
                clipPath: 'polygon(35% 100%, 65% 100%, 100% 0%, 0% 0%)',
                background: 'linear-gradient(0deg, rgba(255,209,102,0.34), transparent)',
              }}
            />
          ))}
        </div>
      );

    case 'comet_arc':
    case 'paper_glider':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          <motion.div
            initial={{ x: '-20%', y: '75%', opacity: 0, scale: 0.7 }}
            animate={{
              x: ['-20%', '45%', '110%'],
              y: ['75%', '22%', '-15%'],
              opacity: [0, 1, 0],
              scale: [0.7, 1.08, 0.85],
            }}
            transition={{ duration: 1.9, repeat: 1, ease: [0.22, 1, 0.36, 1] }}
            className="absolute"
          >
            <GiftVectorEmblem giftId={celebration.giftId} size={46} />
          </motion.div>
        </div>
      );

    case 'bouquet_bloom':
    case 'love_aura':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          <motion.div
            initial={{ scale: 0.45, opacity: 0.7 }}
            animate={{ scale: 1.65, opacity: 0 }}
            transition={{ duration: 1.35, repeat: Infinity, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border-2"
            style={{ borderColor: meta.accentHex }}
          />
          {Array.from({ length: 6 }).map((_, idx) => (
            <motion.span
              key={idx}
              initial={{ y: -20, opacity: 0, x: `${14 + idx * 14}%` }}
              animate={{ y: 240, opacity: [0, 0.95, 0], rotate: 180 + idx * 45 }}
              transition={{ duration: 2.2, delay: idx * 0.25, repeat: Infinity, ease: 'linear' }}
              className="absolute top-0 w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: idx % 2 === 0 ? meta.accentHex : meta.secondaryHex }}
            />
          ))}
        </div>
      );

    case 'sarangi_wave':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-[var(--z-stage)]"
        >
          {[0, 1, 2].map((ring) => (
            <motion.div
              key={ring}
              initial={{ scale: 0.35, opacity: 0.7 }}
              animate={{ scale: 1.85, opacity: 0 }}
              transition={{ duration: 1.8, delay: ring * 0.55, repeat: Infinity, ease: 'easeOut' }}
              className="absolute w-32 h-32 rounded-full border"
              style={{ borderColor: meta.accentHex }}
            />
          ))}
        </div>
      );

    default:
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-[var(--z-stage)]"
        >
          <motion.div
            initial={{ scale: 0.55, opacity: 0.55 }}
            animate={{ scale: 1.5, opacity: 0 }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border"
            style={{ borderColor: `${meta.accentHex}AA` }}
          />
        </div>
      );
  }
};
