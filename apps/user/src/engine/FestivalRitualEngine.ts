import { AVYRAThemeMode } from '../types/AVYRA';
import { festivalGiftEngine, FestivalAmbientEffectKind } from './FestivalGiftEngine';
import {
  crossFadeFestivalSoundscape,
  FestivalSoundscapeId,
  triggerNepaliFolkHaptic,
} from '../services/AVYRAEffects';
import { applyDhakaSurfacePatterns } from '../utils/nepaliPatterns';

export interface RitualAnimationStage {
  index: number;
  startMs: number;
  endMs: number;
  labelEn: string;
  labelNe: string;
  effectClass: string;
  accentHex: string;
}

export interface FestivalRitualSequence {
  festivalId: string;
  totalDurationMs: number;
  soundscapeId: FestivalSoundscapeId;
  ambientKind: FestivalAmbientEffectKind;
  blessingTitleEn: string;
  blessingTitleNe: string;
  blessingSubtitleEn: string;
  blessingSubtitleNe: string;
  stages: RitualAnimationStage[];
}

export interface FestiveThemeVisualTokens {
  festivalId: string;
  dataTheme: AVYRAThemeMode;
  accent: string;
  secondaryAccent: string;
  themeColorMeta: string;
  dhakaMaroon: string;
  dhakaMustard: string;
  dhakaGreen: string;
}

export const FESTIVAL_RITUAL_SEQUENCES: Record<string, FestivalRitualSequence> = {
  dashain: {
    festivalId: 'dashain',
    totalDurationMs: 3600,
    soundscapeId: 'malashree_panche',
    ambientKind: 'dashain_kite_tails',
    blessingTitleEn: 'Vijaya Dashami Ashirwad Unlocked',
    blessingTitleNe: 'à¤µà¤¿à¤œà¤¯à¤¾à¤¦à¤¶à¤®à¥€ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦ à¤ªà¥à¤°à¤¾à¤ªà¥à¤¤ à¤­à¤¯à¥‹',
    blessingSubtitleEn: 'Sacred Tika, golden Jamara & soaring Changa blessing!',
    blessingSubtitleNe: 'à¤°à¤¾à¤¤à¥‹ à¤Ÿà¥€à¤•à¤¾, à¤ªà¤¹à¥‡à¤à¤²à¥‹ à¤œà¤®à¤°à¤¾ à¤° à¤šà¤™à¥à¤—à¤¾à¤•à¥‹ à¤ªà¤¾à¤µà¤¨ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1150,
        labelEn: 'Stage 1 Â· Soaring Changa Kites',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤†à¤•à¤¾à¤¶à¤®à¤¾ à¤šà¤™à¥à¤—à¤¾ à¤‰à¤¡à¤¾à¤¨',
        effectClass: 'gift-dashain-kite',
        accentHex: '#FF7B54',
      },
      {
        index: 1,
        startMs: 1150,
        endMs: 2350,
        labelEn: 'Stage 2 Â· Bamboo Linge Ping Swing',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤²à¤¿à¤™à¥à¤—à¥‡ à¤ªà¤¿à¤™à¤•à¥‹ à¤°à¤®à¤¾à¤‡à¤²à¥‹',
        effectClass: 'gift-dashain-lingo',
        accentHex: '#F23868',
      },
      {
        index: 2,
        startMs: 2350,
        endMs: 3600,
        labelEn: 'Stage 3 Â· Tika & Jamara Blessing',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤Ÿà¥€à¤•à¤¾ à¤° à¤œà¤®à¤°à¤¾ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
        effectClass: 'gift-crown-drop',
        accentHex: '#FFD166',
      },
    ],
  },
  tihar: {
    festivalId: 'tihar',
    totalDurationMs: 3600,
    soundscapeId: 'deusi_bhailo_diya',
    ambientKind: 'tihar_floating_diyas',
    blessingTitleEn: 'Deepawali Laxmi Blessing',
    blessingTitleNe: 'à¤¦à¥€à¤ªà¤¾à¤µà¤²à¥€ à¤²à¤•à¥à¤·à¥à¤®à¥€ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Golden clay diyas & Sayapatri garlands illuminate your gift!',
    blessingSubtitleNe: 'à¤¦à¤¿à¤¯à¥‹ à¤¬à¤¤à¥à¤¤à¥€ à¤° à¤¸à¤¯à¤ªà¤¤à¥à¤°à¥€ à¤®à¤¾à¤²à¤¾à¤²à¥‡ à¤‰à¤ªà¤¹à¤¾à¤° à¤‰à¤œà¥à¤¯à¤¾à¤²à¥‹ à¤¬à¤¨à¤¾à¤¯à¥‹!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1150,
        labelEn: 'Stage 1 Â· Lighting Sacred Clay Diyas',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤ªà¤¾à¤²à¤¾à¤®à¤¾ à¤¦à¤¿à¤¯à¥‹ à¤ªà¥à¤°à¤œà¥à¤µà¤²à¤¨',
        effectClass: 'gift-tihar-diya',
        accentHex: '#FFD166',
      },
      {
        index: 1,
        startMs: 1150,
        endMs: 2350,
        labelEn: 'Stage 2 Â· Sayapatri Garland & Rangoli',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤¸à¤¯à¤ªà¤¤à¥à¤°à¥€ à¤®à¤¾à¤²à¤¾ à¤° à¤°à¤™à¥à¤—à¥‹à¤²à¥€',
        effectClass: 'gift-tihar-marigold',
        accentHex: '#F59E0B',
      },
      {
        index: 2,
        startMs: 2350,
        endMs: 3600,
        labelEn: 'Stage 3 Â· Deusi-Bhailo Radiance',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤¦à¥‡à¤‰à¤¸à¥€-à¤­à¥ˆà¤²à¥‹ à¤à¤¿à¤²à¤¿à¤®à¤¿à¤²à¥€',
        effectClass: 'gift-rangoli-spin',
        accentHex: '#FEF6E4',
      },
    ],
  },
  fagu_purnima: {
    festivalId: 'fagu_purnima',
    totalDurationMs: 3400,
    soundscapeId: 'holi_damphu_abir',
    ambientKind: 'holi_abir_clouds',
    blessingTitleEn: 'Basantapur Rangotsav Blessing',
    blessingTitleNe: 'à¤¬à¤¸à¤¨à¥à¤¤à¤ªà¥à¤° à¤°à¤™à¥à¤—à¥‹à¤¤à¥à¤¸à¤µ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Seven-color Abir burst & joyful Spring Damphu!',
    blessingSubtitleNe: 'à¤¸à¤ªà¥à¤¤à¤°à¤™à¥à¤—à¥€ à¤…à¤¬à¤¿à¤° à¤° à¤¡à¤®à¥à¤«à¥à¤•à¥‹ à¤µà¤¸à¤¨à¥à¤¤ à¤‰à¤¤à¥à¤¸à¤µ!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 Â· Gathering Seven-Color Abir',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤¸à¤ªà¥à¤¤à¤°à¤™à¥à¤—à¥€ à¤…à¤¬à¤¿à¤° à¤¤à¤¯à¤¾à¤°à¥€',
        effectClass: 'gift-spice-shake',
        accentHex: '#FF3B7F',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2250,
        labelEn: 'Stage 2 Â· Pichkari Splash Cascade',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤ªà¤¿à¤šà¤•à¤¾à¤°à¥€ à¤°à¤™à¥à¤— à¤µà¤°à¥à¤·à¤¾',
        effectClass: 'gift-firework-burst',
        accentHex: '#25F4EE',
      },
      {
        index: 2,
        startMs: 2250,
        endMs: 3400,
        labelEn: 'Stage 3 Â· Holi Harmony Cloud',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤¹à¥‹à¤²à¥€ à¤¸à¤¦à¥à¤­à¤¾à¤µ à¤¤à¤°à¤™à¥à¤—',
        effectClass: 'gift-shockwave-ring',
        accentHex: '#FFD166',
      },
    ],
  },
  chhath: {
    festivalId: 'chhath',
    totalDurationMs: 3600,
    soundscapeId: 'surya_arghya_flute',
    ambientKind: 'chhath_sun_rays',
    blessingTitleEn: 'Surya Dev Arghya Blessing',
    blessingTitleNe: 'à¤¸à¥‚à¤°à¥à¤¯à¤¦à¥‡à¤µ à¤…à¤°à¥à¤˜à¥à¤¯ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Sacred Ghat diya float & dawn golden horizon!',
    blessingSubtitleNe: 'à¤—à¤™à¥à¤—à¤¾à¤¸à¤¾à¤—à¤° à¤¦à¥€à¤ª à¤° à¤‰à¤¦à¤¾à¤‰à¤à¤¦à¥‹ à¤¸à¥‚à¤°à¥à¤¯ à¤…à¤°à¥à¤˜à¥à¤¯!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 Â· Floating Ghat Diyas',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤˜à¤¾à¤Ÿà¤®à¤¾ à¤¦à¥€à¤ª à¤ªà¥à¤°à¤œà¥à¤µà¤²à¤¨',
        effectClass: 'gift-tihar-diya',
        accentHex: '#FBBF24',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 Â· Bamboo Soop Offering',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤¬à¤¾à¤à¤¸à¤•à¥‹ à¤¸à¥à¤ªà¤¾ à¤…à¤°à¥à¤ªà¤£',
        effectClass: 'gift-palace-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 Â· Rising Surya Radiance',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤‰à¤·à¤¾ à¤¸à¥‚à¤°à¥à¤¯ à¤¤à¥‡à¤œ',
        effectClass: 'gift-sarangi-wave',
        accentHex: '#FEF6E4',
      },
    ],
  },
  teej: {
    festivalId: 'teej',
    totalDurationMs: 3400,
    soundscapeId: 'teej_madal_chura',
    ambientKind: 'teej_crimson_petals',
    blessingTitleEn: 'Haritalika Teej Blessing',
    blessingTitleNe: 'à¤¹à¤°à¤¿à¤¤à¤¾à¤²à¤¿à¤•à¤¾ à¤¤à¥€à¤œ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Crimson petals, glass bangles & celebratory Madal!',
    blessingSubtitleNe: 'à¤°à¤¾à¤¤à¥‹ à¤«à¥‚à¤², à¤¹à¤°à¤¿à¤¯à¥‹ à¤šà¥à¤°à¤¾ à¤° à¤¤à¥€à¤œ à¤®à¤¾à¤¦à¤² à¤§à¥à¤¨!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 Â· Crimson Petal Shower',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤°à¤¾à¤¤à¥‹ à¤«à¥‚à¤² à¤µà¤°à¥à¤·à¤¾',
        effectClass: 'gift-petal-fall',
        accentHex: '#EF4444',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2250,
        labelEn: 'Stage 2 Â· Rhythm of Teej Madal',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤¤à¥€à¤œ à¤®à¤¾à¤¦à¤² à¤¤à¤¾à¤²',
        effectClass: 'gift-garland-sway',
        accentHex: '#22C55E',
      },
      {
        index: 2,
        startMs: 2250,
        endMs: 3400,
        labelEn: 'Stage 3 Â· Sisterhood Chura Chime',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤šà¥à¤°à¤¾ à¤à¤™à¥à¤•à¤¾à¤° à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
        effectClass: 'gift-note-float',
        accentHex: '#FFD166',
      },
    ],
  },
  maha_shivaratri: {
    festivalId: 'maha_shivaratri',
    totalDurationMs: 3600,
    soundscapeId: 'pashupati_shankha_bell',
    ambientKind: 'shivaratri_aarti_sparks',
    blessingTitleEn: 'Pashupatinath Aarti Blessing',
    blessingTitleNe: 'à¤ªà¤¶à¥à¤ªà¤¤à¤¿à¤¨à¤¾à¤¥ à¤†à¤°à¤¤à¥€ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Sacred Damaru beats & Bagmati evening Aarti glow!',
    blessingSubtitleNe: 'à¤¡à¤®à¤°à¥ à¤¨à¤¾à¤¦ à¤° à¤¬à¤¾à¤—à¤®à¤¤à¥€ à¤¸à¤¨à¥à¤§à¥à¤¯à¤¾ à¤†à¤°à¤¤à¥€!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 Â· Sacred Damaru Resonance',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤ªà¤¶à¥à¤ªà¤¤à¤¿ à¤¡à¤®à¤°à¥ à¤¨à¤¾à¤¦',
        effectClass: 'gift-palace-rise',
        accentHex: '#A78BFA',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 Â· Temple Bell & Dhuni Embers',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤˜à¤£à¥à¤Ÿ à¤§à¥à¤µà¤¨à¤¿ à¤° à¤§à¥‚à¤¨à¥€ à¤ªà¥à¤°à¤•à¤¾à¤¶',
        effectClass: 'gift-sarangi-wave',
        accentHex: '#C4B5FD',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 Â· Bagmati Aarti Blessing',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤¬à¤¾à¤—à¤®à¤¤à¥€ à¤†à¤°à¤¤à¥€ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
        effectClass: 'gift-shockwave-ring',
        accentHex: '#FFD166',
      },
    ],
  },
  nepali_new_year: {
    festivalId: 'nepali_new_year',
    totalDurationMs: 3600,
    soundscapeId: 'bisket_dhime_fanfare',
    ambientKind: 'new_year_lanterns',
    blessingTitleEn: 'Naya Barsha Prosperity Blessing',
    blessingTitleNe: 'à¤¨à¤¯à¤¾à¤ à¤µà¤°à¥à¤· à¤¸à¤®à¥ƒà¤¦à¥à¤§à¤¿ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Bhaktapur Dhime celebration & rising sky lanterns!',
    blessingSubtitleNe: 'à¤­à¤•à¥à¤¤à¤ªà¥à¤° à¤§à¤¿à¤®à¥‡ à¤¬à¤¾à¤œà¤¾ à¤° à¤†à¤•à¤¾à¤¶ à¤¦à¥€à¤ª à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 Â· Bisket Chariot Fanfare',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤¬à¤¿à¤¸à¥à¤•à¤¾à¤ƒ à¤°à¤¥ à¤¯à¤¾à¤¤à¥à¤°à¤¾',
        effectClass: 'gift-palace-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 Â· Swayambhu Sky Lanterns',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤†à¤•à¤¾à¤¶ à¤¦à¥€à¤ª à¤ªà¥à¤°à¤œà¥à¤µà¤²à¤¨',
        effectClass: 'gift-lantern-ascent',
        accentHex: '#F23868',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 Â· New Year Fireworks',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤¨à¤µà¤µà¤°à¥à¤· à¤†à¤¤à¤¿à¤¶à¤¬à¤¾à¤œà¥€',
        effectClass: 'gift-firework-burst',
        accentHex: '#25F4EE',
      },
    ],
  },
  maghe_sankranti: {
    festivalId: 'maghe_sankranti',
    totalDurationMs: 3200,
    soundscapeId: 'maghi_khyali_warmth',
    ambientKind: 'harvest_steam',
    blessingTitleEn: 'Maghi Warmth & Harvest Blessing',
    blessingTitleNe: 'à¤®à¤¾à¤˜à¥€ à¤¨à¥à¤¯à¤¾à¤¨à¥‹ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Chaku sweetness & Tharu Maghi celebration!',
    blessingSubtitleNe: 'à¤˜à¥à¤¯à¥‚-à¤šà¤¾à¤•à¥ à¤° à¤®à¤¾à¤˜à¥€ à¤®à¤¹à¥‹à¤¤à¥à¤¸à¤µà¤•à¥‹ à¤¨à¥à¤¯à¤¾à¤¨à¥‹à¤ªà¤¨!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 Â· Spiced Chiya Steam',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤¤à¤¾à¤¤à¥‹ à¤šà¤¿à¤¯à¤¾à¤•à¥‹ à¤µà¤¾à¤«',
        effectClass: 'gift-steam-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2150,
        labelEn: 'Stage 2 Â· Winter Sun Til-Chaku',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤¤à¤¿à¤²-à¤šà¤¾à¤•à¥ à¤•à¥‹à¤¸à¥‡à¤²à¥€',
        effectClass: 'gift-chiya-cup',
        accentHex: '#FFD166',
      },
      {
        index: 2,
        startMs: 2150,
        endMs: 3200,
        labelEn: 'Stage 3 Â· Maghi Khyali Blessing',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤®à¤¾à¤˜à¥€ à¤–à¥à¤¯à¤¾à¤²à¥€ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾',
        effectClass: 'gift-tihar-diya',
        accentHex: '#25F4EE',
      },
    ],
  },
  yomari_punhi: {
    festivalId: 'yomari_punhi',
    totalDurationMs: 3200,
    soundscapeId: 'yomari_dhime_chime',
    ambientKind: 'harvest_steam',
    blessingTitleEn: 'Yomari & Sakela Harvest Blessing',
    blessingTitleNe: 'à¤¯à¥‹à¤®à¤°à¥€ à¤° à¤¸à¤¾à¤•à¥‡à¤²à¤¾ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
    blessingSubtitleEn: 'Steaming sweet Yomari & full-moon abundance!',
    blessingSubtitleNe: 'à¤¤à¤¾à¤¤à¥‹ à¤¯à¥‹à¤®à¤°à¥€ à¤° à¤§à¤¾à¤¨à¥à¤¯ à¤ªà¥‚à¤°à¥à¤£à¤¿à¤®à¤¾à¤•à¥‹ à¤¸à¤®à¥ƒà¤¦à¥à¤§à¤¿!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 Â· Steaming Yomari Tapari',
        labelNe: 'à¤šà¤°à¤£ à¥§ Â· à¤¤à¤¾à¤¤à¥‹ à¤¯à¥‹à¤®à¤°à¥€ à¤Ÿà¤ªà¤°à¥€',
        effectClass: 'gift-momo-bounce',
        accentHex: '#25F4EE',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2150,
        labelEn: 'Stage 2 Â· Chaku & Sesame Glow',
        labelNe: 'à¤šà¤°à¤£ à¥¨ Â· à¤šà¤¾à¤•à¥ à¤° à¤¤à¤¿à¤²à¤•à¥‹ à¤®à¤¿à¤ à¤¾à¤¸',
        effectClass: 'gift-steam-rise',
        accentHex: '#FFD166',
      },
      {
        index: 2,
        startMs: 2150,
        endMs: 3200,
        labelEn: 'Stage 3 Â· Dhime & Sakela Blessing',
        labelNe: 'à¤šà¤°à¤£ à¥© Â· à¤§à¤¿à¤®à¥‡ à¤° à¤¸à¤¾à¤•à¥‡à¤²à¤¾ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦',
        effectClass: 'gift-note-float',
        accentHex: '#F23868',
      },
    ],
  },
};

const FESTIVE_THEME_PALETTES: Record<string, FestiveThemeVisualTokens> = {
  dashain: {
    festivalId: 'dashain',
    dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
    accent: '#F23868',
    secondaryAccent: '#FFD166',
    themeColorMeta: '#1b070e',
    dhakaMaroon: '#7F1D3A',
    dhakaMustard: '#FFD166',
    dhakaGreen: '#188C48',
  },
  tihar: {
    festivalId: 'tihar',
    dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
    accent: '#F59E0B',
    secondaryAccent: '#FFD166',
    themeColorMeta: '#1b070e',
    dhakaMaroon: '#5E1328',
    dhakaMustard: '#FBBF24',
    dhakaGreen: '#15803D',
  },
  fagu_purnima: {
    festivalId: 'fagu_purnima',
    dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
    accent: '#FF3B7F',
    secondaryAccent: '#25F4EE',
    themeColorMeta: '#1b070e',
    dhakaMaroon: '#6B1330',
    dhakaMustard: '#FACC15',
    dhakaGreen: '#188C48',
  },
  chhath: {
    festivalId: 'chhath',
    dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
    accent: '#F59E0B',
    secondaryAccent: '#FBBF24',
    themeColorMeta: '#1b070e',
    dhakaMaroon: '#541226',
    dhakaMustard: '#FBBF24',
    dhakaGreen: '#167E42',
  },
  nepali_new_year: {
    festivalId: 'nepali_new_year',
    dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
    accent: '#188C48',
    secondaryAccent: '#EAB308',
    themeColorMeta: '#1b070e',
    dhakaMaroon: '#5E1328',
    dhakaMustard: '#EAB308',
    dhakaGreen: '#188C48',
  },
};

class FestivalRitualEngine {
  public getRitualSequence(festivalId?: string | null): FestivalRitualSequence {
    if (festivalId && FESTIVAL_RITUAL_SEQUENCES[festivalId]) {
      return FESTIVAL_RITUAL_SEQUENCES[festivalId];
    }
    return FESTIVAL_RITUAL_SEQUENCES.tihar;
  }

  public getStageAtElapsed(
    festivalId: string | null | undefined,
    elapsedMs: number
  ): {
    sequence: FestivalRitualSequence;
    currentStage: RitualAnimationStage;
    progressPct: number;
    completedCount: number;
  } {
    const sequence = this.getRitualSequence(festivalId);
    const clampedMs = Math.max(0, Math.min(sequence.totalDurationMs, elapsedMs));
    const progressPct = Math.round((clampedMs / sequence.totalDurationMs) * 100);

    let currentStage = sequence.stages[0];
    let completedCount = 0;

    for (const st of sequence.stages) {
      if (elapsedMs >= st.endMs) {
        completedCount += 1;
      }
      if (elapsedMs >= st.startMs) {
        currentStage = st;
      }
    }

    return {
      sequence,
      currentStage,
      progressPct: Math.min(100, progressPct),
      completedCount,
    };
  }

  public triggerDeliverySoundscape(
    festivalId?: string | null,
    soundEnabled = true
  ): void {
    const seq = this.getRitualSequence(festivalId);
    crossFadeFestivalSoundscape(seq.soundscapeId, soundEnabled, seq.totalDurationMs);
  }

  public triggerSwipeBlessingRitual(
    festivalId?: string | null,
    soundEnabled = true,
    hapticsEnabled = true
  ): {
    sequence: FestivalRitualSequence;
    blessingId: number;
  } {
    const seq = this.getRitualSequence(festivalId);
    triggerNepaliFolkHaptic('festive_celebrate', hapticsEnabled, 1.25);
    crossFadeFestivalSoundscape(seq.soundscapeId, soundEnabled, 3200);
    return {
      sequence: seq,
      blessingId: Date.now(),
    };
  }
}

export const festivalRitualEngine = new FestivalRitualEngine();

/**
 * Festive Theme Engine â€” automatically updates `data-theme` and root CSS variables
 * (--accent, --secondary-accent, Dhaka variables) during active major festivals
 * or when a festival theme override is active.
 */
export const festiveThemeEngine = {
  resolveAutoFestivalForTheme(
    date: Date = new Date(),
    explicitFestivalOverride?: string | null
  ): FestiveThemeVisualTokens | null {
    if (explicitFestivalOverride) {
      return (
        FESTIVE_THEME_PALETTES[explicitFestivalOverride] ?? {
          festivalId: explicitFestivalOverride,
          dataTheme: AVYRAThemeMode.NEPALI_FESTIVE,
          accent: '#188C48',
          secondaryAccent: '#EAB308',
          themeColorMeta: '#1b070e',
          dhakaMaroon: '#5E1328',
          dhakaMustard: '#EAB308',
          dhakaGreen: '#188C48',
        }
      );
    }

    const active = festivalGiftEngine.detectActiveFestivalForDate(date);
    if (active && active.festival.isMajor && active.isInDurationWindow) {
      return (
        FESTIVE_THEME_PALETTES[active.festival.id] ??
        FESTIVE_THEME_PALETTES.nepali_new_year
      );
    }
    return null;
  },

  applyThemeToDocument(
    userThemeKey: AVYRAThemeMode,
    options?: {
      date?: Date;
      festivalOverrideId?: string | null;
      autoFestiveThemeEnabled?: boolean;
    }
  ): { appliedTheme: AVYRAThemeMode; activeFestivalId: string | null } {
    if (typeof document === 'undefined') {
      return { appliedTheme: userThemeKey, activeFestivalId: null };
    }

    const root = document.documentElement;
    const autoEnabled = options?.autoFestiveThemeEnabled ?? true;
    const festivalTokens = autoEnabled
      ? this.resolveAutoFestivalForTheme(
          options?.date ?? new Date(),
          options?.festivalOverrideId
        )
      : null;

    if (festivalTokens) {
      root.setAttribute('data-theme', festivalTokens.dataTheme);
      root.setAttribute('data-festival-theme', festivalTokens.festivalId);
      root.style.setProperty('--accent', festivalTokens.accent);
      root.style.setProperty('--secondary-accent', festivalTokens.secondaryAccent);
      root.style.setProperty('--dhaka-maroon', festivalTokens.dhakaMaroon);
      root.style.setProperty('--dhaka-mustard', festivalTokens.dhakaMustard);
      root.style.setProperty('--dhaka-green', festivalTokens.dhakaGreen);
      applyDhakaSurfacePatterns(festivalTokens.dataTheme);

      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', festivalTokens.themeColorMeta);
      }

      return {
        appliedTheme: festivalTokens.dataTheme,
        activeFestivalId: festivalTokens.festivalId,
      };
    }

    // Resolve system theme mode dynamically against OS color scheme
    const resolvedTheme: AVYRAThemeMode =
      userThemeKey === AVYRAThemeMode.SYSTEM
        ? typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-color-scheme: light)').matches
          ? AVYRAThemeMode.LIGHT
          : AVYRAThemeMode.DARK
        : userThemeKey;

    // Clear dynamic festival CSS variable overrides and restore user theme
    root.removeAttribute('data-festival-theme');
    root.style.removeProperty('--accent');
    root.style.removeProperty('--secondary-accent');
    root.style.removeProperty('--dhaka-maroon');
    root.style.removeProperty('--dhaka-mustard');
    root.style.removeProperty('--dhaka-green');
    root.setAttribute('data-theme', resolvedTheme);
    applyDhakaSurfacePatterns(resolvedTheme);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const colorMap: Record<AVYRAThemeMode, string> = {
        [AVYRAThemeMode.DARK]: '#090612',
        [AVYRAThemeMode.LIGHT]: '#fff8fa',
        [AVYRAThemeMode.SYSTEM]: resolvedTheme === AVYRAThemeMode.LIGHT ? '#fff8fa' : '#090612',
        [AVYRAThemeMode.PINK]: '#fdf8f1',
        [AVYRAThemeMode.NEPALI_FESTIVE]: '#1b070e',
      };
      metaTheme.setAttribute('content', colorMap[resolvedTheme] ?? '#090612');
    }

    return { appliedTheme: resolvedTheme, activeFestivalId: null };
  },
};

