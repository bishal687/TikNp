import { GIFT_CATALOG } from '../data/seedData';
import { giftAnimationEngine } from './GiftAnimationEngine';
import {
  CreatorProfile,
  GiftItem,
  GiftRarity,
} from '../types/AVYRA';
import {
  convertAdToBs,
  getUpcomingNepaliFestivals,
  toNepaliDigits,
  UpcomingNepaliFestival,
} from '../utils/nepaliCalendar';
import {
  buildFestivalAutoRuleInput,
  findNextAdDateForBsDay,
  parseIsoDateLocal,
  toIsoDateKey,
} from '../services/autonomousGiftEngine';
import {
  FESTIVAL_SOUNDSCAPES,
  FestivalSoundscapeId,
  playFestivalSoundscape,
} from '../services/AVYRAEffects';

export type FestivalAmbientEffectKind =
  | 'dashain_kite_tails'
  | 'tihar_floating_diyas'
  | 'holi_abir_clouds'
  | 'chhath_sun_rays'
  | 'teej_crimson_petals'
  | 'shivaratri_aarti_sparks'
  | 'new_year_lanterns'
  | 'harvest_steam';

export interface FestivalAutonomousGiftDefinition {
  festivalId: string;
  bsMonthIndex: number;
  bsDay: number;
  durationDays: number;
  primaryGiftId: string;
  featuredGiftIds: string[];
  cssAnimationClass: string;
  secondaryCssClass: string;
  auraClass: 'festive-gift-aura';
  auraColorHex: string;
  auraGlowRgba: string;
  particleColors: readonly string[];
  soundscapeId: FestivalSoundscapeId;
  ambientEffectKind: FestivalAmbientEffectKind;
  defaultSendTimeLocal: string;
}

export interface FestiveBundleStep {
  dayOffset: number;
  giftId: string;
  quantity: number;
  sendTimeLocal: string;
  dayLabelEn: string;
  dayLabelNe: string;
  noteEn: string;
  noteNe: string;
}

export interface FestiveGiftBundle {
  id: string;
  festivalId: string;
  nameEn: string;
  nameNe: string;
  taglineEn: string;
  taglineNe: string;
  durationDays: number;
  accentHex: string;
  steps: FestiveBundleStep[];
}

export interface StaggeredBundleDeliveryItem {
  stepIndex: number;
  dayOffset: number;
  dayLabelEn: string;
  dayLabelNe: string;
  scheduledAdDateIso: string;
  scheduledBsDateEn: string;
  scheduledBsDateNe: string;
  sendTimeLocal: string;
  gift: GiftItem;
  quantity: number;
  coinCost: number;
  note: string;
}

export interface FestivalCalendarEntry {
  festival: UpcomingNepaliFestival;
  definition: FestivalAutonomousGiftDefinition;
  primaryGift: GiftItem;
  featuredGifts: GiftItem[];
  nextAdDateIso: string;
  isExactToday: boolean;
  isActiveWindow: boolean;
  isWithin24Hours: boolean;
  soundscapeTitleEn: string;
  soundscapeTitleNe: string;
  bundles: FestiveGiftBundle[];
}

export interface Festival24hAlertPayload {
  festival: UpcomingNepaliFestival;
  definition: FestivalAutonomousGiftDefinition;
  gift: GiftItem;
  hoursRemaining: number;
  adDateIso: string;
  titleEn: string;
  titleNe: string;
  bodyEn: string;
  bodyNe: string;
}

export interface FestiveAuraResolution {
  hasAura: boolean;
  festivalId: string | null;
  auraClass: string;
  cssAnimationClass: string;
  secondaryCssClass: string;
  ambientEffectKind: FestivalAmbientEffectKind | null;
  glowHex: string;
  glowRgba: string;
  particleColors: readonly string[];
  soundscapeId: FestivalSoundscapeId | null;
}

export const FESTIVAL_AUTONOMOUS_GIFTS: Record<string, FestivalAutonomousGiftDefinition> = {
  dashain: {
    festivalId: 'dashain',
    bsMonthIndex: 5,
    bsDay: 24,
    durationDays: 5,
    primaryGiftId: 'g_tika_jamara',
    featuredGiftIds: ['g_tika_jamara', 'g_dhaka', 'g_selroti', 'g_khukuri'],
    cssAnimationClass: 'gift-dashain-kite',
    secondaryCssClass: 'gift-dashain-lingo',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#F23868',
    auraGlowRgba: 'rgba(242, 56, 104, 0.68)',
    particleColors: ['#F23868', '#FF7B54', '#FFD166', '#FEF6E4'],
    soundscapeId: 'malashree_panche',
    ambientEffectKind: 'dashain_kite_tails',
    defaultSendTimeLocal: '08:30',
  },
  tihar: {
    festivalId: 'tihar',
    bsMonthIndex: 6,
    bsDay: 14,
    durationDays: 5,
    primaryGiftId: 'g_tihar_diyo',
    featuredGiftIds: ['g_tihar_diyo', 'g_marigold', 'g_selroti', 'g_lantern'],
    cssAnimationClass: 'gift-tihar-diya',
    secondaryCssClass: 'gift-tihar-marigold',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#FFD166',
    auraGlowRgba: 'rgba(255, 209, 102, 0.76)',
    particleColors: ['#FFD166', '#F59E0B', '#FF7B54', '#FEF6E4'],
    soundscapeId: 'deusi_bhailo_diya',
    ambientEffectKind: 'tihar_floating_diyas',
    defaultSendTimeLocal: '18:45',
  },
  fagu_purnima: {
    festivalId: 'fagu_purnima',
    bsMonthIndex: 10,
    bsDay: 20,
    durationDays: 2,
    primaryGiftId: 'g_holi_abir',
    featuredGiftIds: ['g_holi_abir', 'g_rose', 'g_laphing'],
    cssAnimationClass: 'gift-spice-shake',
    secondaryCssClass: 'gift-firework-burst',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#FF3B7F',
    auraGlowRgba: 'rgba(255, 59, 127, 0.66)',
    particleColors: ['#FF3B7F', '#25F4EE', '#FFD166', '#9B5DE5'],
    soundscapeId: 'holi_damphu_abir',
    ambientEffectKind: 'holi_abir_clouds',
    defaultSendTimeLocal: '10:30',
  },
  nepali_new_year: {
    festivalId: 'nepali_new_year',
    bsMonthIndex: 0,
    bsDay: 1,
    durationDays: 3,
    primaryGiftId: 'g_palace',
    featuredGiftIds: ['g_palace', 'g_dhaka', 'g_lantern', 'g_sarangi'],
    cssAnimationClass: 'gift-palace-rise',
    secondaryCssClass: 'gift-firework-burst',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#F59E0B',
    auraGlowRgba: 'rgba(245, 158, 11, 0.7)',
    particleColors: ['#F59E0B', '#F23868', '#25F4EE', '#FEF6E4'],
    soundscapeId: 'bisket_dhime_fanfare',
    ambientEffectKind: 'new_year_lanterns',
    defaultSendTimeLocal: '07:00',
  },
  chhath: {
    festivalId: 'chhath',
    bsMonthIndex: 6,
    bsDay: 20,
    durationDays: 4,
    primaryGiftId: 'g_chhath_arghya',
    featuredGiftIds: ['g_chhath_arghya', 'g_marigold', 'g_tihar_diyo'],
    cssAnimationClass: 'gift-tihar-diya',
    secondaryCssClass: 'gift-tihar-marigold',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#FBBF24',
    auraGlowRgba: 'rgba(251, 191, 36, 0.72)',
    particleColors: ['#FBBF24', '#F59E0B', '#FF7B54', '#FEF6E4'],
    soundscapeId: 'surya_arghya_flute',
    ambientEffectKind: 'chhath_sun_rays',
    defaultSendTimeLocal: '06:15',
  },
  teej: {
    festivalId: 'teej',
    bsMonthIndex: 4,
    bsDay: 18,
    durationDays: 3,
    primaryGiftId: 'g_teej_madal',
    featuredGiftIds: ['g_teej_madal', 'g_rose', 'g_marigold'],
    cssAnimationClass: 'gift-garland-sway',
    secondaryCssClass: 'gift-note-float',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#EF4444',
    auraGlowRgba: 'rgba(239, 68, 68, 0.66)',
    particleColors: ['#EF4444', '#22C55E', '#FFD166', '#FEF6E4'],
    soundscapeId: 'teej_madal_chura',
    ambientEffectKind: 'teej_crimson_petals',
    defaultSendTimeLocal: '09:00',
  },
  maha_shivaratri: {
    festivalId: 'maha_shivaratri',
    bsMonthIndex: 10,
    bsDay: 5,
    durationDays: 2,
    primaryGiftId: 'g_damaru_trishul',
    featuredGiftIds: ['g_damaru_trishul', 'g_lantern', 'g_chiya'],
    cssAnimationClass: 'gift-palace-rise',
    secondaryCssClass: 'gift-sarangi-wave',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#A78BFA',
    auraGlowRgba: 'rgba(167, 139, 250, 0.68)',
    particleColors: ['#A78BFA', '#C4B5FD', '#FFD166', '#FEF6E4'],
    soundscapeId: 'pashupati_shankha_bell',
    ambientEffectKind: 'shivaratri_aarti_sparks',
    defaultSendTimeLocal: '19:30',
  },
  maghe_sankranti: {
    festivalId: 'maghe_sankranti',
    bsMonthIndex: 9,
    bsDay: 1,
    durationDays: 2,
    primaryGiftId: 'g_chiya',
    featuredGiftIds: ['g_chiya', 'g_yomari', 'g_selroti'],
    cssAnimationClass: 'gift-chiya-cup',
    secondaryCssClass: 'gift-steam-rise',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#F59E0B',
    auraGlowRgba: 'rgba(245, 158, 11, 0.58)',
    particleColors: ['#F59E0B', '#25F4EE', '#FFD166', '#FEF6E4'],
    soundscapeId: 'maghi_khyali_warmth',
    ambientEffectKind: 'harvest_steam',
    defaultSendTimeLocal: '08:00',
  },
  yomari_punhi: {
    festivalId: 'yomari_punhi',
    bsMonthIndex: 7,
    bsDay: 29,
    durationDays: 2,
    primaryGiftId: 'g_yomari',
    featuredGiftIds: ['g_yomari', 'g_chiya', 'g_momo'],
    cssAnimationClass: 'gift-momo-bounce',
    secondaryCssClass: 'gift-steam-rise',
    auraClass: 'festive-gift-aura',
    auraColorHex: '#25F4EE',
    auraGlowRgba: 'rgba(37, 244, 238, 0.54)',
    particleColors: ['#25F4EE', '#FFD166', '#F23868', '#FEF6E4'],
    soundscapeId: 'yomari_dhime_chime',
    ambientEffectKind: 'harvest_steam',
    defaultSendTimeLocal: '17:30',
  },
};

export const FESTIVE_GIFT_BUNDLES: FestiveGiftBundle[] = [
  {
    id: 'bundle_dashain_blessings',
    festivalId: 'dashain',
    nameEn: 'Dashain Blessings',
    nameNe: 'à¤¦à¤¶à¥ˆà¤ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦ à¤ªà¥à¤¯à¤¾à¤•',
    taglineEn: 'Staggered Phulpati-to-Dashami tribute: Dhaka Topi, Sel Roti & Tika-Jamara',
    taglineNe: 'à¤«à¥‚à¤²à¤ªà¤¾à¤¤à¥€à¤¦à¥‡à¤–à¤¿ à¤µà¤¿à¤œà¤¯à¤¾à¤¦à¤¶à¤®à¥€à¤¸à¤®à¥à¤® à¤•à¥à¤°à¤®à¤¿à¤• à¤‰à¤ªà¤¹à¤¾à¤°: à¤¢à¤¾à¤•à¤¾ à¤Ÿà¥‹à¤ªà¥€, à¤¸à¥‡à¤²à¤°à¥‹à¤Ÿà¥€ à¤° à¤Ÿà¥€à¤•à¤¾-à¤œà¤®à¤°à¤¾',
    durationDays: 3,
    accentHex: '#F23868',
    steps: [
      {
        dayOffset: 0,
        giftId: 'g_dhaka',
        quantity: 1,
        sendTimeLocal: '09:00',
        dayLabelEn: 'Day 1 Â· Phulpati Honor',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥§ Â· à¤«à¥‚à¤²à¤ªà¤¾à¤¤à¥€ à¤¸à¤®à¥à¤®à¤¾à¤¨',
        noteEn: 'Shubha Phulpati Â· Palpali Dhaka Topi greeting!',
        noteNe: 'à¤¶à¥à¤­ à¤«à¥‚à¤²à¤ªà¤¾à¤¤à¥€ Â· à¤ªà¤¾à¤²à¥à¤ªà¤¾à¤²à¥€ à¤¢à¤¾à¤•à¤¾ à¤Ÿà¥‹à¤ªà¥€ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
      {
        dayOffset: 1,
        giftId: 'g_selroti',
        quantity: 1,
        sendTimeLocal: '11:30',
        dayLabelEn: 'Day 2 Â· Maha Navami Feast',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥¨ Â· à¤®à¤¹à¤¾à¤¨à¤µà¤®à¥€ à¤•à¥‹à¤¸à¥‡à¤²à¥€',
        noteEn: 'Crisp Dashain Sel Roti & Achar treat!',
        noteNe: 'à¤¦à¤¶à¥ˆà¤ à¤µà¤¿à¤¶à¥‡à¤· à¤¸à¥‡à¤²à¤°à¥‹à¤Ÿà¥€ à¤° à¤…à¤šà¤¾à¤° à¤•à¥‹à¤¸à¥‡à¤²à¥€!',
      },
      {
        dayOffset: 2,
        giftId: 'g_tika_jamara',
        quantity: 1,
        sendTimeLocal: '08:30',
        dayLabelEn: 'Day 3 Â· Vijaya Dashami Tika',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥© Â· à¤µà¤¿à¤œà¤¯à¤¾à¤¦à¤¶à¤®à¥€ à¤Ÿà¥€à¤•à¤¾',
        noteEn: 'Shubha Vijaya Dashami Â· Tika & Jamara blessings!',
        noteNe: 'à¤¶à¥à¤­ à¤µà¤¿à¤œà¤¯à¤¾à¤¦à¤¶à¤®à¥€ Â· à¤Ÿà¥€à¤•à¤¾ à¤° à¤œà¤®à¤°à¤¾à¤•à¥‹ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦!',
      },
    ],
  },
  {
    id: 'bundle_tihar_lights',
    festivalId: 'tihar',
    nameEn: 'Tihar Five-Night Lights',
    nameNe: 'à¤¤à¤¿à¤¹à¤¾à¤° à¤à¤¿à¤²à¤¿à¤®à¤¿à¤²à¥€ à¤ªà¥à¤¯à¤¾à¤•',
    taglineEn: 'Staggered Deepawali lights: Clay Diyo, Sayapatri Garland & Bhai Tika Sel Roti',
    taglineNe: 'à¤²à¤•à¥à¤·à¥à¤®à¥€à¤ªà¥‚à¤œà¤¾à¤¦à¥‡à¤–à¤¿ à¤­à¤¾à¤‡à¤Ÿà¥€à¤•à¤¾à¤¸à¤®à¥à¤® à¤•à¥à¤°à¤®à¤¿à¤• à¤‰à¤œà¥à¤¯à¤¾à¤²à¥‹: à¤¦à¤¿à¤¯à¥‹-à¤°à¤™à¥à¤—à¥‹à¤²à¥€, à¤®à¤¾à¤²à¤¾ à¤° à¤¸à¥‡à¤²à¤°à¥‹à¤Ÿà¥€',
    durationDays: 3,
    accentHex: '#FFD166',
    steps: [
      {
        dayOffset: 0,
        giftId: 'g_tihar_diyo',
        quantity: 1,
        sendTimeLocal: '18:45',
        dayLabelEn: 'Night 1 Â· Laxmi Puja Diyo',
        dayLabelNe: 'à¤°à¤¾à¤¤ à¥§ Â· à¤²à¤•à¥à¤·à¥à¤®à¥€à¤ªà¥‚à¤œà¤¾ à¤¦à¤¿à¤¯à¥‹',
        noteEn: 'Shubha Deepawali Â· May clay diyo lamps light your stream!',
        noteNe: 'à¤¶à¥à¤­ à¤¦à¥€à¤ªà¤¾à¤µà¤²à¥€ Â· à¤¦à¤¿à¤¯à¥‹ à¤¬à¤¤à¥à¤¤à¥€à¤²à¥‡ à¤‰à¤œà¥à¤¯à¤¾à¤²à¥‹ à¤›à¤¾à¤“à¤¸à¥!',
      },
      {
        dayOffset: 1,
        giftId: 'g_marigold',
        quantity: 1,
        sendTimeLocal: '17:30',
        dayLabelEn: 'Night 2 Â· Mha Puja Garland',
        dayLabelNe: 'à¤°à¤¾à¤¤ à¥¨ Â· à¤®à¥à¤¹à¤ƒ à¤ªà¥‚à¤œà¤¾ à¤®à¤¾à¤²à¤¾',
        noteEn: 'Sayapatri garland wishes for Govardhan & Mha Puja!',
        noteNe: 'à¤—à¥‹à¤µà¤°à¥à¤¦à¥à¤§à¤¨ à¤° à¤®à¥à¤¹à¤ƒ à¤ªà¥‚à¤œà¤¾à¤•à¥‹ à¤¸à¤¯à¤ªà¤¤à¥à¤°à¥€ à¤®à¤¾à¤²à¤¾ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
      {
        dayOffset: 2,
        giftId: 'g_selroti',
        quantity: 2,
        sendTimeLocal: '10:15',
        dayLabelEn: 'Day 3 Â· Bhai Tika Kosheli',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥© Â· à¤­à¤¾à¤‡à¤Ÿà¥€à¤•à¤¾ à¤•à¥‹à¤¸à¥‡à¤²à¥€',
        noteEn: 'Happy Bhai Tika Â· Double Sel Roti & Makhamali wishes!',
        noteNe: 'à¤¶à¥à¤­ à¤­à¤¾à¤‡à¤Ÿà¥€à¤•à¤¾ Â· à¤¸à¥‡à¤²à¤°à¥‹à¤Ÿà¥€ à¤° à¤®à¤–à¤®à¤²à¥€ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
    ],
  },
  {
    id: 'bundle_holi_colors',
    festivalId: 'fagu_purnima',
    nameEn: 'Holi Color Splash Pack',
    nameNe: 'à¤¹à¥‹à¤²à¥€ à¤°à¤™à¥à¤—à¥€à¤¨ à¤ªà¥à¤¯à¤¾à¤•',
    taglineEn: 'Staggered Spring celebration: Laligurans Rose & Pichkari Abir Splash',
    taglineNe: 'à¤šà¥€à¤° à¤‰à¤¤à¥à¤¸à¤µà¤¦à¥‡à¤–à¤¿ à¤«à¤¾à¤—à¥ à¤ªà¥‚à¤°à¥à¤£à¤¿à¤®à¤¾à¤¸à¤®à¥à¤®: à¤²à¤¾à¤²à¥€à¤—à¥à¤°à¤¾à¤à¤¸ à¤° à¤…à¤¬à¤¿à¤°-à¤ªà¤¿à¤šà¤•à¤¾à¤°à¥€',
    durationDays: 2,
    accentHex: '#FF3B7F',
    steps: [
      {
        dayOffset: 0,
        giftId: 'g_rose',
        quantity: 2,
        sendTimeLocal: '14:00',
        dayLabelEn: 'Day 1 Â· Basantapur Bloom',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥§ Â· à¤¬à¤¸à¤¨à¥à¤¤à¤ªà¥à¤° à¤†à¤—à¤®à¤¨',
        noteEn: 'Spring Laligurans blooms ahead of Holi!',
        noteNe: 'à¤«à¤¾à¤—à¥ à¤ªà¥‚à¤°à¥à¤µ à¤²à¤¾à¤²à¥€à¤—à¥à¤°à¤¾à¤à¤¸à¤•à¥‹ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
      {
        dayOffset: 1,
        giftId: 'g_holi_abir',
        quantity: 1,
        sendTimeLocal: '10:30',
        dayLabelEn: 'Day 2 Â· Fagu Purnima Splash',
        dayLabelNe: 'à¤¦à¤¿à¤¨ à¥¨ Â· à¤«à¤¾à¤—à¥ à¤ªà¥‚à¤°à¥à¤£à¤¿à¤®à¤¾ à¤‰à¤¤à¥à¤¸à¤µ',
        noteEn: 'Happy Holi Â· Seven-color Abir burst!',
        noteNe: 'à¤¹à¥‹à¤²à¥€à¤•à¥‹ à¤¸à¤ªà¥à¤¤à¤°à¤™à¥à¤—à¥€ à¤…à¤¬à¤¿à¤° à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
    ],
  },
  {
    id: 'bundle_chhath_arghya',
    festivalId: 'chhath',
    nameEn: 'Chhath Sunrise Devotion',
    nameNe: 'à¤›à¤  à¤¸à¥‚à¤°à¥à¤¯à¥‹à¤¦à¤¯ à¤ªà¥à¤¯à¤¾à¤•',
    taglineEn: 'Staggered Sandhya-to-Usha Arghya offerings across the ghats',
    taglineNe: 'à¤¸à¤¨à¥à¤§à¥à¤¯à¤¾ à¤° à¤‰à¤·à¤¾ à¤…à¤°à¥à¤˜à¥à¤¯à¤•à¤¾ à¤²à¤¾à¤—à¤¿ à¤•à¥à¤°à¤®à¤¿à¤• à¤›à¤  à¤‰à¤ªà¤¹à¤¾à¤° à¤ªà¥à¤¯à¤¾à¤•',
    durationDays: 2,
    accentHex: '#FBBF24',
    steps: [
      {
        dayOffset: 0,
        giftId: 'g_marigold',
        quantity: 1,
        sendTimeLocal: '17:15',
        dayLabelEn: 'Evening Â· Sandhya Arghya',
        dayLabelNe: 'à¤¸à¤¾à¤à¤ Â· à¤¸à¤¨à¥à¤§à¥à¤¯à¤¾ à¤…à¤°à¥à¤˜à¥à¤¯',
        noteEn: 'Sandhya Arghya floral garland offering!',
        noteNe: 'à¤¸à¤¨à¥à¤§à¥à¤¯à¤¾ à¤…à¤°à¥à¤˜à¥à¤¯à¤•à¥‹ à¤¸à¤¯à¤ªà¤¤à¥à¤°à¥€ à¤®à¤¾à¤²à¤¾ à¤…à¤°à¥à¤ªà¤£!',
      },
      {
        dayOffset: 1,
        giftId: 'g_chhath_arghya',
        quantity: 1,
        sendTimeLocal: '06:15',
        dayLabelEn: 'Dawn Â· Usha Surya Arghya',
        dayLabelNe: 'à¤¬à¤¿à¤¹à¤¾à¤¨ Â· à¤‰à¤·à¤¾ à¤¸à¥‚à¤°à¥à¤¯ à¤…à¤°à¥à¤˜à¥à¤¯',
        noteEn: 'Shubha Chhath Â· Rising Surya Arghya blessing!',
        noteNe: 'à¤¶à¥à¤­ à¤›à¤  Â· à¤‰à¤¦à¤¾à¤‰à¤à¤¦à¥‹ à¤¸à¥‚à¤°à¥à¤¯ à¤…à¤°à¥à¤˜à¥à¤¯à¤•à¥‹ à¤†à¤¶à¥€à¤°à¥à¤µà¤¾à¤¦!',
      },
    ],
  },
  {
    id: 'bundle_teej_dar',
    festivalId: 'teej',
    nameEn: 'Teej Dar & Folk Pack',
    nameNe: 'à¤¤à¥€à¤œ à¤¦à¤° à¤° à¤®à¤¾à¤¦à¤² à¤ªà¥à¤¯à¤¾à¤•',
    taglineEn: 'Staggered Dar Eve bloom followed by Haritalika Teej Crimson Madal',
    taglineNe: 'à¤¦à¤° à¤–à¤¾à¤¨à¥‡ à¤¸à¤¾à¤à¤ à¤° à¤¹à¤°à¤¿à¤¤à¤¾à¤²à¤¿à¤•à¤¾ à¤¤à¥€à¤œ à¤®à¤¾à¤¦à¤²à¤•à¥‹ à¤•à¥à¤°à¤®à¤¿à¤• à¤ªà¥à¤¯à¤¾à¤•',
    durationDays: 2,
    accentHex: '#EF4444',
    steps: [
      {
        dayOffset: 0,
        giftId: 'g_rose',
        quantity: 1,
        sendTimeLocal: '19:00',
        dayLabelEn: 'Eve Â· Dar Gathering',
        dayLabelNe: 'à¤…à¤˜à¤¿à¤²à¥à¤²à¥‹ à¤¸à¤¾à¤à¤ Â· à¤¦à¤° à¤‰à¤¤à¥à¤¸à¤µ',
        noteEn: 'Happy Teej Dar Eve celebration!',
        noteNe: 'à¤¤à¥€à¤œ à¤¦à¤° à¤–à¤¾à¤¨à¥‡ à¤¸à¤¾à¤à¤à¤•à¥‹ à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾!',
      },
      {
        dayOffset: 1,
        giftId: 'g_teej_madal',
        quantity: 1,
        sendTimeLocal: '09:00',
        dayLabelEn: 'Main Day Â· Teej Madal Beat',
        dayLabelNe: 'à¤®à¥à¤–à¥à¤¯ à¤¦à¤¿à¤¨ Â· à¤¤à¥€à¤œ à¤®à¤¾à¤¦à¤² à¤­à¤¾à¤•à¤¾',
        noteEn: 'Shubha Haritalika Teej Â· Folk Madal & Bangles!',
        noteNe: 'à¤¶à¥à¤­ à¤¹à¤°à¤¿à¤¤à¤¾à¤²à¤¿à¤•à¤¾ à¤¤à¥€à¤œ Â· à¤®à¤¾à¤¦à¤² à¤° à¤šà¥à¤°à¤¾à¤•à¥‹ à¤à¤™à¥à¤•à¤¾à¤°!',
      },
    ],
  },
];

const PUSH_OPT_IN_KEY = 'AVYRA_festival_push_opt_in_v1';
const PUSH_SENT_LOG_KEY = 'AVYRA_festival_24h_push_sent_v1';

function addDaysToIso(isoDate: string, daysToAdd: number): string {
  const d = parseIsoDateLocal(isoDate);
  d.setDate(d.getDate() + daysToAdd);
  return toIsoDateKey(d);
}

class FestivalGiftEngine {
  public getDefinitionForFestival(festivalId: string): FestivalAutonomousGiftDefinition {
    return (
      FESTIVAL_AUTONOMOUS_GIFTS[festivalId] ?? FESTIVAL_AUTONOMOUS_GIFTS.dashain
    );
  }

  public detectActiveFestivalForDate(date: Date = new Date()): {
    festival: UpcomingNepaliFestival;
    definition: FestivalAutonomousGiftDefinition;
    isExactFestivalDay: boolean;
    isInDurationWindow: boolean;
  } | null {
    const upcoming = getUpcomingNepaliFestivals(date);
    for (const fest of upcoming) {
      const def = this.getDefinitionForFestival(fest.id);
      if (fest.daysUntil === 0) {
        return {
          festival: fest,
          definition: def,
          isExactFestivalDay: true,
          isInDurationWindow: true,
        };
      }
      if (fest.daysUntil <= def.durationDays) {
        return {
          festival: fest,
          definition: def,
          isExactFestivalDay: false,
          isInDurationWindow: true,
        };
      }
    }
    return null;
  }

  public getFestiveAuraSpec(
    explicitFestivalId?: string,
    date: Date = new Date()
  ): FestiveAuraResolution {
    const activeByClock = this.detectActiveFestivalForDate(date);
    const resolvedId = explicitFestivalId || activeByClock?.festival.id || null;

    if (!resolvedId) {
      return {
        hasAura: false,
        festivalId: null,
        auraClass: '',
        cssAnimationClass: '',
        secondaryCssClass: '',
        ambientEffectKind: null,
        glowHex: '#eab308',
        glowRgba: 'rgba(234, 179, 8, 0.45)',
        particleColors: ['#b91c3c', '#eab308', '#188c48', '#fef6e4'],
        soundscapeId: null,
      };
    }

    const def = this.getDefinitionForFestival(resolvedId);
    return {
      hasAura: true,
      festivalId: resolvedId,
      auraClass: def.auraClass,
      cssAnimationClass: def.cssAnimationClass,
      secondaryCssClass: def.secondaryCssClass,
      ambientEffectKind: def.ambientEffectKind,
      glowHex: def.auraColorHex,
      glowRgba: def.auraGlowRgba,
      particleColors: def.particleColors,
      soundscapeId: def.soundscapeId,
    };
  }

  public getClockDrivenCssClasses(
    date: Date = new Date(),
    explicitFestivalId?: string
  ): string[] {
    const aura = this.getFestiveAuraSpec(explicitFestivalId, date);
    if (!aura.hasAura) return [];
    return [aura.auraClass, aura.cssAnimationClass, aura.secondaryCssClass].filter(Boolean);
  }

  public getFestivalsWithGiftDefinitions(date: Date = new Date()): FestivalCalendarEntry[] {
    const upcoming = getUpcomingNepaliFestivals(date);
    return upcoming.map((festival) => {
      const def = this.getDefinitionForFestival(festival.id);
      const primaryGift =
        GIFT_CATALOG.find((g) => g.id === def.primaryGiftId) ?? GIFT_CATALOG[0];
      const featuredGifts = def.featuredGiftIds
        .map((id) => GIFT_CATALOG.find((g) => g.id === id))
        .filter((g): g is GiftItem => Boolean(g));
      const nextAdDateIso = findNextAdDateForBsDay(
        festival.bsMonthIndex,
        festival.bsDay,
        date,
        true
      );
      const soundscape = FESTIVAL_SOUNDSCAPES[def.soundscapeId];
      const bundles = this.getBundlesForFestival(festival.id);

      return {
        festival,
        definition: def,
        primaryGift,
        featuredGifts: featuredGifts.length > 0 ? featuredGifts : [primaryGift],
        nextAdDateIso,
        isExactToday: festival.daysUntil === 0,
        isActiveWindow: festival.daysUntil <= def.durationDays,
        isWithin24Hours: festival.daysUntil <= 1,
        soundscapeTitleEn: soundscape?.titleEn ?? 'Festival Soundscape',
        soundscapeTitleNe: soundscape?.titleNe ?? 'à¤šà¤¾à¤¡à¤ªà¤°à¥à¤µ à¤§à¥à¤¨',
        bundles,
      };
    });
  }

  public getFestivalSpecialGifts(
    date: Date = new Date(),
    maxUpcomingDays = 366
  ): Array<{
    gift: GiftItem;
    festival: UpcomingNepaliFestival;
    definition: FestivalAutonomousGiftDefinition;
    nextAdDateIso: string;
    isPrimary: boolean;
  }> {
    const entries = this.getFestivalsWithGiftDefinitions(date).filter(
      (entry) => entry.festival.daysUntil <= maxUpcomingDays
    );
    const seen = new Set<string>();
    const results: Array<{
      gift: GiftItem;
      festival: UpcomingNepaliFestival;
      definition: FestivalAutonomousGiftDefinition;
      nextAdDateIso: string;
      isPrimary: boolean;
    }> = [];

    for (const entry of entries) {
      for (const gift of entry.featuredGifts) {
        if (seen.has(gift.id)) continue;
        seen.add(gift.id);
        results.push({
          gift,
          festival: entry.festival,
          definition: entry.definition,
          nextAdDateIso: entry.nextAdDateIso,
          isPrimary: gift.id === entry.definition.primaryGiftId,
        });
      }
    }
    return results;
  }

  public getBundlesForFestival(festivalId?: string): FestiveGiftBundle[] {
    if (!festivalId) return FESTIVE_GIFT_BUNDLES;
    const direct = FESTIVE_GIFT_BUNDLES.filter((b) => b.festivalId === festivalId);
    return direct.length > 0 ? direct : FESTIVE_GIFT_BUNDLES;
  }

  public computeStaggeredBundleSchedule(
    bundleOrId: FestiveGiftBundle | string,
    referenceDate: Date = new Date()
  ): {
    bundle: FestiveGiftBundle;
    festival: UpcomingNepaliFestival;
    items: StaggeredBundleDeliveryItem[];
    totalCoins: number;
  } | null {
    const bundle =
      typeof bundleOrId === 'string'
        ? FESTIVE_GIFT_BUNDLES.find((b) => b.id === bundleOrId)
        : bundleOrId;
    if (!bundle) return null;

    const upcoming = getUpcomingNepaliFestivals(referenceDate);
    const festival =
      upcoming.find((f) => f.id === bundle.festivalId) ?? upcoming[0];

    const endFestIso = findNextAdDateForBsDay(
      festival.bsMonthIndex,
      festival.bsDay,
      referenceDate,
      true
    );
    // Start bundle early across its duration ending on the primary festival day
    const spanOffset = Math.max(0, bundle.steps.length - 1);
    const candidateStartIso = addDaysToIso(endFestIso, -spanOffset);
    const todayIso = toIsoDateKey(referenceDate);
    const anchorStartIso = candidateStartIso < todayIso ? todayIso : candidateStartIso;

    const items: StaggeredBundleDeliveryItem[] = [];
    let totalCoins = 0;

    bundle.steps.forEach((step, idx) => {
      const gift = GIFT_CATALOG.find((g) => g.id === step.giftId) ?? GIFT_CATALOG[0];
      const scheduledAdDateIso = addDaysToIso(anchorStartIso, step.dayOffset);
      const bs = convertAdToBs(parseIsoDateLocal(scheduledAdDateIso));
      const coinCost = gift.coinCost * step.quantity;
      totalCoins += coinCost;

      items.push({
        stepIndex: idx,
        dayOffset: step.dayOffset,
        dayLabelEn: step.dayLabelEn,
        dayLabelNe: step.dayLabelNe,
        scheduledAdDateIso,
        scheduledBsDateEn: `${bs.day} ${bs.monthNameEn} ${bs.year} BS`,
        scheduledBsDateNe: `${toNepaliDigits(bs.day)} ${bs.monthNameNe} ${toNepaliDigits(bs.year)} à¤µà¤¿.à¤¸à¤‚.`,
        sendTimeLocal: step.sendTimeLocal,
        gift,
        quantity: step.quantity,
        coinCost,
        note: step.noteEn,
      });
    });

    return { bundle, festival, items, totalCoins };
  }

  public buildStaggeredBundleRuleInputs(
    bundleOrId: FestiveGiftBundle | string,
    creator: CreatorProfile,
    referenceDate: Date = new Date()
  ) {
    const plan = this.computeStaggeredBundleSchedule(bundleOrId, referenceDate);
    if (!plan) return null;

    const batchId = `fest_pack_${plan.bundle.id}_${Date.now()}`;
    const rules = plan.items.map((item) => {
      const base = buildFestivalAutoRuleInput(
        plan.festival,
        item.gift,
        creator,
        item.sendTimeLocal,
        referenceDate
      );
      const bs = convertAdToBs(parseIsoDateLocal(item.scheduledAdDateIso));
      return {
        ...base,
        batchId,
        batchLabel: plan.bundle.nameEn,
        title: `${plan.bundle.nameEn} Â· ${item.dayLabelEn}`,
        quantity: item.quantity,
        triggerMode: 'bs_festival' as const,
        recurrence: 'once' as const,
        targetDateIso: item.scheduledAdDateIso,
        bsMonthIndex: bs.monthIndex,
        bsDay: bs.day,
        festivalId: plan.festival.id,
        note: item.note,
      };
    });

    return {
      ...plan,
      batchId,
      rules,
    };
  }

  public triggerFestivalGiftAnimationAndSound(params: {
    festival: UpcomingNepaliFestival;
    gift?: GiftItem;
    senderUsername: string;
    recipientName: string;
    recipientUsername?: string;
    soundEnabled?: boolean;
  }): void {
    const def = this.getDefinitionForFestival(params.festival.id);
    const gift =
      params.gift ??
      GIFT_CATALOG.find((g) => g.id === def.primaryGiftId) ??
      GIFT_CATALOG[0];

    playFestivalSoundscape(def.soundscapeId, params.soundEnabled ?? true);

    giftAnimationEngine.enqueueFestiveGift({
      id: Date.now(),
      giftId: gift.id,
      category: gift.category,
      rarity: gift.rarity ?? GiftRarity.EPIC,
      senderUsername: params.senderUsername,
      recipientName: params.recipientName,
      recipientUsername: params.recipientUsername ?? params.senderUsername,
      giftName: gift.name,
      giftEmoji: gift.emoji,
      quantity: 1,
      totalCoins: gift.coinCost,
      isPremium: gift.tier === 'live_premium',
      isPreview: true,
      festiveEventId: params.festival.id,
      festiveEventName: params.festival.nameEn.split(' (')[0],
      festiveHashtag: params.festival.hashtag,
      festiveBeatId: params.festival.folkBeatId,
      festiveAccentHex: def.auraColorHex,
    });
  }

  public getPushAlertsEnabled(): boolean {
    try {
      const raw = localStorage.getItem(PUSH_OPT_IN_KEY);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  }

  public setPushAlertsEnabled(enabled: boolean): void {
    try {
      localStorage.setItem(PUSH_OPT_IN_KEY, enabled ? 'true' : 'false');
    } catch {
      // Ignore storage errors
    }
  }

  public async requestBrowserPushPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'granted') {
      return 'granted';
    }
    try {
      return await Notification.requestPermission();
    } catch {
      return Notification.permission;
    }
  }

  public build24hAlertForFestival(
    festival: UpcomingNepaliFestival,
    date: Date = new Date()
  ): Festival24hAlertPayload {
    const def = this.getDefinitionForFestival(festival.id);
    const gift =
      GIFT_CATALOG.find((g) => g.id === def.primaryGiftId) ?? GIFT_CATALOG[0];
    const adDateIso = findNextAdDateForBsDay(
      festival.bsMonthIndex,
      festival.bsDay,
      date,
      true
    );
    const shortEn = festival.nameEn.split(' (')[0];
    const shortNe = festival.nameNe.split(' (')[0];
    const hoursRemaining = festival.daysUntil === 0 ? 4 : 24;

    return {
      festival,
      definition: def,
      gift,
      hoursRemaining,
      adDateIso,
      titleEn:
        festival.daysUntil === 0
          ? `${shortEn} is Live Today!`
          : `${shortEn} begins in 24 hours`,
      titleNe:
        festival.daysUntil === 0
          ? `à¤†à¤œ ${shortNe} à¤®à¤¨à¤¾à¤‡à¤à¤¦à¥ˆà¤›!`
          : `${shortNe} à¤¸à¥à¤°à¥ à¤¹à¥à¤¨ à¥¨à¥ª à¤˜à¤£à¥à¤Ÿà¤¾ à¤¬à¤¾à¤à¤•à¥€`,
      bodyEn: `Send an autonomous ${gift.emoji} ${gift.name} (${gift.coinCost} ðŸª™) to your favorite creators for ${shortEn}.`,
      bodyNe: `${shortNe} à¤•à¤¾ à¤…à¤µà¤¸à¤°à¤®à¤¾ à¤®à¤¨à¤ªà¤°à¥à¤¨à¥‡ à¤•à¥à¤°à¤¿à¤à¤Ÿà¤°à¤¹à¤°à¥‚à¤²à¤¾à¤ˆ à¤¸à¥à¤µà¤šà¤¾à¤²à¤¿à¤¤ ${gift.emoji} ${gift.name} (${gift.coinCost} ðŸª™) à¤ªà¤ à¤¾à¤‰à¤¨à¥à¤¹à¥‹à¤¸à¥à¥¤`,
    };
  }

  public getUpcoming24HourAlerts(date: Date = new Date()): Festival24hAlertPayload[] {
    const upcoming = getUpcomingNepaliFestivals(date);
    return upcoming
      .filter((f) => f.isMajor && f.daysUntil <= 1)
      .map((f) => this.build24hAlertForFestival(f, date));
  }

  public dispatch24hPushAlertIfNeeded(
    festival: UpcomingNepaliFestival,
    options?: { forcePreview?: boolean; isNe?: boolean }
  ): { sentBrowserPush: boolean; payload: Festival24hAlertPayload } {
    const payload = this.build24hAlertForFestival(festival);
    const dedupKey = `${festival.id}:${payload.adDateIso}`;

    if (!options?.forcePreview) {
      if (!this.getPushAlertsEnabled()) {
        return { sentBrowserPush: false, payload };
      }
      try {
        const raw = localStorage.getItem(PUSH_SENT_LOG_KEY);
        const sentList: string[] = raw ? JSON.parse(raw) : [];
        if (sentList.includes(dedupKey)) {
          return { sentBrowserPush: false, payload };
        }
        localStorage.setItem(
          PUSH_SENT_LOG_KEY,
          JSON.stringify([dedupKey, ...sentList].slice(0, 20))
        );
      } catch {
        // Ignore storage errors
      }
    }

    let sentBrowserPush = false;
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      try {
        const title = options?.isNe ? payload.titleNe : payload.titleEn;
        const body = options?.isNe ? payload.bodyNe : payload.bodyEn;
        new Notification(title, {
          body,
          icon: '/logo-192x192.png',
          tag: `AVYRA-fest-${dedupKey}`,
        });
        sentBrowserPush = true;
      } catch {
        sentBrowserPush = false;
      }
    }

    return { sentBrowserPush, payload };
  }
}

export const festivalGiftEngine = new FestivalGiftEngine();

