import { useSyncExternalStore } from 'react';
import { GiftCelebrationEvent, GiftRarity } from '../types/AVYRA';
import {
  crossFadeFestivalSoundscape,
  FestivalSoundscapeId,
  GiftTriggerCue,
  NepaliFolkBeatId,
  playGiftTriggerCue,
  triggerNepaliFolkHaptic,
} from '../services/AVYRAEffects';
import { getUpcomingNepaliFestivals } from '../utils/nepaliCalendar';

export interface GiftAudioTrigger {
  delayMs: number;
  cue: GiftTriggerCue;
}

export interface GiftAnimationSpec {
  id: string;
  primaryClass: string;
  secondaryClass: string;
  accentClass?: string;
  ringClass?: string;
  festiveAuraClass?: string;
  baseDurationMs: number;
  priority: number;
  stageEffectLabel: string;
  audioTriggers: GiftAudioTrigger[];
}

export const GIFT_ANIMATION_SPECS: Record<string, GiftAnimationSpec> = {
  g_superbike: {
    id: 'g_superbike',
    primaryClass: 'gift-supercar-drift',
    secondaryClass: 'gift-laser-streak',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4600,
    priority: 4,
    stageEffectLabel: '3D Cyber Sport Bike Wheelie & Xenon Beam',
    audioTriggers: [
      { delayMs: 0, cue: 'supercar_rev' },
      { delayMs: 420, cue: 'supercar_drift' },
      { delayMs: 980, cue: 'supercar_laser' },
    ],
  },
  g_scooter: {
    id: 'g_scooter',
    primaryClass: 'gift-supercar-drift',
    secondaryClass: 'gift-laser-streak',
    baseDurationMs: 3700,
    priority: 2,
    stageEffectLabel: '3D Street Moto Neon Cruise',
    audioTriggers: [
      { delayMs: 0, cue: 'supercar_rev' },
      { delayMs: 540, cue: 'chiya_chime' },
    ],
  },
  g_helicopter: {
    id: 'g_helicopter',
    primaryClass: 'gift-palace-rise',
    secondaryClass: 'gift-laser-streak',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4900,
    priority: 4,
    stageEffectLabel: '3D Everest Heli Flyover & Searchlight',
    audioTriggers: [
      { delayMs: 0, cue: 'everest_wind' },
      { delayMs: 480, cue: 'wings_flutter' },
      { delayMs: 1200, cue: 'everest_crown' },
    ],
  },
  g_phoenix: {
    id: 'g_phoenix',
    primaryClass: 'gift-wings-soar',
    secondaryClass: 'gift-firework-burst',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 5200,
    priority: 5,
    stageEffectLabel: '3D Golden Phoenix Solar Ascent',
    audioTriggers: [
      { delayMs: 0, cue: 'wings_flutter' },
      { delayMs: 550, cue: 'palace_firework' },
      { delayMs: 1300, cue: 'wings_flutter' },
    ],
  },
  g_dj_booth: {
    id: 'g_dj_booth',
    primaryClass: 'gift-crown-drop',
    secondaryClass: 'gift-sarangi-wave',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4300,
    priority: 3,
    stageEffectLabel: '3D Neon DJ Turntables & 14-Bar EQ Drop',
    audioTriggers: [
      { delayMs: 0, cue: 'madal_dha' },
      { delayMs: 500, cue: 'combo_surge' },
      { delayMs: 1080, cue: 'supercar_laser' },
    ],
  },
  g_trophy: {
    id: 'g_trophy',
    primaryClass: 'gift-crown-drop',
    secondaryClass: 'gift-firework-burst',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4000,
    priority: 3,
    stageEffectLabel: '3D MVP Championship Trophy Spotlight',
    audioTriggers: [
      { delayMs: 40, cue: 'dhaka_crown' },
      { delayMs: 650, cue: 'ring_sparkle' },
    ],
  },
  g_shooting_star: {
    id: 'g_shooting_star',
    primaryClass: 'gift-lantern-ascent',
    secondaryClass: 'gift-galaxy-orbit',
    baseDurationMs: 3800,
    priority: 2,
    stageEffectLabel: '3D Himalayan Shooting Star Arc',
    audioTriggers: [
      { delayMs: 40, cue: 'galaxy_chime' },
      { delayMs: 620, cue: 'ring_sparkle' },
    ],
  },
  g_paper_plane: {
    id: 'g_paper_plane',
    primaryClass: 'gift-yacht-cruise',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 3400,
    priority: 1,
    stageEffectLabel: '3D Origami Jet Figure-8 Contrail',
    audioTriggers: [
      { delayMs: 20, cue: 'khukuri_whoosh' },
      { delayMs: 520, cue: 'chiya_chime' },
    ],
  },
  g_bouquet: {
    id: 'g_bouquet',
    primaryClass: 'gift-rose-bloom',
    secondaryClass: 'gift-petal-fall',
    baseDurationMs: 4100,
    priority: 3,
    stageEffectLabel: '3D Velvet Rose Bouquet Unfurl',
    audioTriggers: [
      { delayMs: 40, cue: 'rose_bloom_1' },
      { delayMs: 460, cue: 'rose_bloom_2' },
      { delayMs: 920, cue: 'rose_bloom_3' },
    ],
  },
  g_boba: {
    id: 'g_boba',
    primaryClass: 'gift-momo-bounce',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 3500,
    priority: 1,
    stageEffectLabel: '3D Matcha Boba Pearl Pop',
    audioTriggers: [
      { delayMs: 0, cue: 'chiya_clink' },
      { delayMs: 480, cue: 'kiss_pop' },
    ],
  },
  g_love_heart: {
    id: 'g_love_heart',
    primaryClass: 'gift-heart-pulse',
    secondaryClass: 'gift-petal-fall',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 3400,
    priority: 2,
    stageEffectLabel: '3D Crystal Heartbeat',
    audioTriggers: [
      { delayMs: 0, cue: 'heart_pulse' },
      { delayMs: 520, cue: 'heart_pulse' },
    ],
  },
  g_flying_kiss: {
    id: 'g_flying_kiss',
    primaryClass: 'gift-kiss-pop',
    secondaryClass: 'gift-petal-fall',
    baseDurationMs: 3700,
    priority: 3,
    stageEffectLabel: '3D Flying Kiss & Cupid Halo',
    audioTriggers: [
      { delayMs: 40, cue: 'kiss_pop' },
      { delayMs: 650, cue: 'rose_bloom_2' },
    ],
  },
  g_love_letter: {
    id: 'g_love_letter',
    primaryClass: 'gift-letter-open',
    secondaryClass: 'gift-note-float',
    baseDurationMs: 4100,
    priority: 3,
    stageEffectLabel: '3D Silk Love Letter Unseal',
    audioTriggers: [
      { delayMs: 50, cue: 'letter_unseal' },
      { delayMs: 750, cue: 'heart_pulse' },
    ],
  },
  g_promise_ring: {
    id: 'g_promise_ring',
    primaryClass: 'gift-ring-shine',
    secondaryClass: 'gift-firework-burst',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4600,
    priority: 4,
    stageEffectLabel: '3D Velvet Solitaire Promise Ring',
    audioTriggers: [
      { delayMs: 0, cue: 'pack_open' },
      { delayMs: 420, cue: 'ring_sparkle' },
      { delayMs: 1150, cue: 'ring_sparkle' },
    ],
  },
  g_love_wings: {
    id: 'g_love_wings',
    primaryClass: 'gift-wings-soar',
    secondaryClass: 'gift-galaxy-orbit',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 5000,
    priority: 5,
    stageEffectLabel: '3D Golden Angel Wings',
    audioTriggers: [
      { delayMs: 0, cue: 'wings_flutter' },
      { delayMs: 650, cue: 'ring_sparkle' },
      { delayMs: 1450, cue: 'wings_flutter' },
    ],
  },
  g_chiya: {
    id: 'g_chiya',
    primaryClass: 'gift-chiya-cup',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 3400,
    priority: 1,
    stageEffectLabel: '3D Spiced Chiya & Rising Steam',
    audioTriggers: [
      { delayMs: 0, cue: 'chiya_clink' },
      { delayMs: 420, cue: 'chiya_steam' },
      { delayMs: 1100, cue: 'chiya_chime' },
    ],
  },
  g_momo: {
    id: 'g_momo',
    primaryClass: 'gift-momo-bounce',
    secondaryClass: 'gift-steam-rise',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 3500,
    priority: 1,
    stageEffectLabel: '3D Bamboo Steamer & Jhol Shockwave',
    audioTriggers: [
      { delayMs: 0, cue: 'momo_thud' },
      { delayMs: 340, cue: 'momo_thud' },
      { delayMs: 620, cue: 'momo_steam' },
      { delayMs: 1150, cue: 'momo_shockwave' },
    ],
  },
  g_rose: {
    id: 'g_rose',
    primaryClass: 'gift-rose-bloom',
    secondaryClass: 'gift-petal-fall',
    baseDurationMs: 3600,
    priority: 1,
    stageEffectLabel: '3D Laligurans Bloom & Petals',
    audioTriggers: [
      { delayMs: 60, cue: 'rose_bloom_1' },
      { delayMs: 480, cue: 'rose_bloom_2' },
      { delayMs: 920, cue: 'rose_bloom_3' },
    ],
  },
  g_selroti: {
    id: 'g_selroti',
    primaryClass: 'gift-selroti-spin',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 3600,
    priority: 2,
    stageEffectLabel: '3D Brass Thal & Sel Roti Spin',
    audioTriggers: [
      { delayMs: 40, cue: 'selroti_spin' },
      { delayMs: 820, cue: 'selroti_sparkle' },
    ],
  },
  g_laphing: {
    id: 'g_laphing',
    primaryClass: 'gift-spice-shake',
    secondaryClass: 'gift-steam-rise',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 3600,
    priority: 2,
    stageEffectLabel: '3D Fiery Laphing Bowl Quake',
    audioTriggers: [
      { delayMs: 0, cue: 'laphing_quake' },
      { delayMs: 640, cue: 'laphing_embers' },
    ],
  },
  g_marigold: {
    id: 'g_marigold',
    primaryClass: 'gift-garland-sway',
    secondaryClass: 'gift-petal-fall',
    baseDurationMs: 3700,
    priority: 2,
    stageEffectLabel: '3D Sayapatri Garland Pendulum',
    audioTriggers: [
      { delayMs: 60, cue: 'marigold_drop' },
      { delayMs: 920, cue: 'marigold_sway' },
    ],
  },
  g_khukuri: {
    id: 'g_khukuri',
    primaryClass: 'gift-slash-left',
    secondaryClass: 'gift-slash-right',
    accentClass: 'gift-steam-rise',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 3800,
    priority: 2,
    stageEffectLabel: '3D Twin Khukuri Cross Clash',
    audioTriggers: [
      { delayMs: 0, cue: 'khukuri_whoosh' },
      { delayMs: 380, cue: 'khukuri_clash' },
    ],
  },
  g_dhaka: {
    id: 'g_dhaka',
    primaryClass: 'gift-crown-drop',
    secondaryClass: 'gift-steam-rise',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 3900,
    priority: 3,
    stageEffectLabel: '3D Palpali Dhaka Crown Descent',
    audioTriggers: [
      { delayMs: 60, cue: 'dhaka_drop' },
      { delayMs: 780, cue: 'dhaka_crown' },
    ],
  },
  g_lantern: {
    id: 'g_lantern',
    primaryClass: 'gift-lantern-ascent',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 4100,
    priority: 3,
    stageEffectLabel: '3D Swayambhu Sky Lantern Ascent',
    audioTriggers: [
      { delayMs: 50, cue: 'lantern_ignite' },
      { delayMs: 900, cue: 'lantern_chime' },
    ],
  },
  g_sarangi: {
    id: 'g_sarangi',
    primaryClass: 'gift-garland-sway',
    secondaryClass: 'gift-sarangi-wave',
    accentClass: 'gift-note-float',
    baseDurationMs: 4100,
    priority: 3,
    stageEffectLabel: '3D Sarangi Bow & Resonance Waves',
    audioTriggers: [
      { delayMs: 60, cue: 'sarangi_bow_1' },
      { delayMs: 960, cue: 'sarangi_bow_2' },
    ],
  },
  g_yacht: {
    id: 'g_yacht',
    primaryClass: 'gift-yacht-cruise',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 4300,
    priority: 3,
    stageEffectLabel: '3D Phewa Lake Wave Cruise',
    audioTriggers: [
      { delayMs: 40, cue: 'yacht_wave' },
      { delayMs: 780, cue: 'yacht_horn' },
    ],
  },
  g_supercar: {
    id: 'g_supercar',
    primaryClass: 'gift-supercar-drift',
    secondaryClass: 'gift-laser-streak',
    accentClass: 'gift-steam-rise',
    baseDurationMs: 4500,
    priority: 4,
    stageEffectLabel: '3D Neon Supercar Drift & Lasers',
    audioTriggers: [
      { delayMs: 0, cue: 'supercar_rev' },
      { delayMs: 480, cue: 'supercar_drift' },
      { delayMs: 1050, cue: 'supercar_laser' },
    ],
  },
  g_palace: {
    id: 'g_palace',
    primaryClass: 'gift-palace-rise',
    secondaryClass: 'gift-firework-burst',
    baseDurationMs: 4700,
    priority: 4,
    stageEffectLabel: '3D Patan Pagoda Rise & Fireworks',
    audioTriggers: [
      { delayMs: 60, cue: 'palace_rise' },
      { delayMs: 750, cue: 'palace_firework' },
      { delayMs: 1400, cue: 'palace_firework' },
      { delayMs: 2100, cue: 'palace_firework' },
    ],
  },
  g_everest: {
    id: 'g_everest',
    primaryClass: 'gift-palace-rise',
    secondaryClass: 'gift-everest-snow',
    accentClass: 'gift-crown-drop',
    baseDurationMs: 4900,
    priority: 4,
    stageEffectLabel: '3D Sagarmatha Crown & Blizzard',
    audioTriggers: [
      { delayMs: 40, cue: 'everest_wind' },
      { delayMs: 950, cue: 'everest_crown' },
    ],
  },
  g_galaxy: {
    id: 'g_galaxy',
    primaryClass: 'gift-crown-drop',
    secondaryClass: 'gift-galaxy-orbit',
    baseDurationMs: 5200,
    priority: 5,
    stageEffectLabel: '3D Annapurna Cosmic Orbit',
    audioTriggers: [
      { delayMs: 60, cue: 'galaxy_swell' },
      { delayMs: 950, cue: 'galaxy_chime' },
    ],
  },
  g_tika_jamara: {
    id: 'g_tika_jamara',
    primaryClass: 'gift-crown-drop',
    secondaryClass: 'gift-petal-fall',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4400,
    priority: 4,
    stageEffectLabel: '3D Dashain Puja Thali, Tika & Jamara',
    audioTriggers: [
      { delayMs: 40, cue: 'tika_blessing' },
      { delayMs: 650, cue: 'jamara_rustle' },
      { delayMs: 1350, cue: 'tika_blessing' },
    ],
  },
  g_tihar_diyo: {
    id: 'g_tihar_diyo',
    primaryClass: 'gift-lantern-ascent',
    secondaryClass: 'gift-rangoli-spin',
    accentClass: 'gift-petal-fall',
    baseDurationMs: 4400,
    priority: 4,
    stageEffectLabel: '3D Illuminated Diyo & Mandala Rangoli',
    audioTriggers: [
      { delayMs: 40, cue: 'diyo_spark' },
      { delayMs: 720, cue: 'rangoli_chime' },
      { delayMs: 1480, cue: 'diyo_spark' },
    ],
  },
  g_holi_abir: {
    id: 'g_holi_abir',
    primaryClass: 'gift-spice-shake',
    secondaryClass: 'gift-firework-burst',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4200,
    priority: 3,
    stageEffectLabel: '3D Pichkari & Seven-Color Abir Fountain',
    audioTriggers: [
      { delayMs: 20, cue: 'holi_splash' },
      { delayMs: 560, cue: 'holi_burst' },
      { delayMs: 1180, cue: 'holi_splash' },
    ],
  },
  g_chhath_arghya: {
    id: 'g_chhath_arghya',
    primaryClass: 'gift-palace-rise',
    secondaryClass: 'gift-steam-rise',
    ringClass: 'gift-sarangi-wave',
    baseDurationMs: 4500,
    priority: 4,
    stageEffectLabel: '3D Bamboo Soop & Rising Surya Arghya',
    audioTriggers: [
      { delayMs: 50, cue: 'chhath_dawn' },
      { delayMs: 780, cue: 'chhath_ripple' },
      { delayMs: 1550, cue: 'chhath_dawn' },
    ],
  },
  g_yomari: {
    id: 'g_yomari',
    primaryClass: 'gift-momo-bounce',
    secondaryClass: 'gift-steam-rise',
    baseDurationMs: 3900,
    priority: 2,
    stageEffectLabel: '3D Steamed Yomari Tapari & Chaku Glow',
    audioTriggers: [
      { delayMs: 40, cue: 'yomari_steam' },
      { delayMs: 720, cue: 'yomari_bell' },
    ],
  },
  g_damaru_trishul: {
    id: 'g_damaru_trishul',
    primaryClass: 'gift-palace-rise',
    secondaryClass: 'gift-sarangi-wave',
    ringClass: 'gift-shockwave-ring',
    baseDurationMs: 4700,
    priority: 4,
    stageEffectLabel: '3D Pashupati Trishul, Damaru & Aarti',
    audioTriggers: [
      { delayMs: 20, cue: 'damaru_beat' },
      { delayMs: 760, cue: 'trishul_bell' },
      { delayMs: 1550, cue: 'damaru_beat' },
    ],
  },
  g_teej_madal: {
    id: 'g_teej_madal',
    primaryClass: 'gift-garland-sway',
    secondaryClass: 'gift-sarangi-wave',
    accentClass: 'gift-note-float',
    baseDurationMs: 4100,
    priority: 3,
    stageEffectLabel: '3D Crimson Teej Madal & Glass Bangles',
    audioTriggers: [
      { delayMs: 30, cue: 'madal_dha' },
      { delayMs: 580, cue: 'bangles_clink' },
      { delayMs: 1120, cue: 'madal_dha' },
    ],
  },
  package: {
    id: 'package',
    primaryClass: 'gift-pack-parade',
    secondaryClass: 'gift-firework-burst',
    baseDurationMs: 4400,
    priority: 4,
    stageEffectLabel: '3D Treasure Chest & Coin Burst',
    audioTriggers: [
      { delayMs: 40, cue: 'pack_bounce' },
      { delayMs: 420, cue: 'pack_open' },
      { delayMs: 820, cue: 'pack_coins' },
    ],
  },
};

const DEFAULT_FALLBACK_SPEC: GiftAnimationSpec = {
  id: 'default',
  primaryClass: 'float-3d',
  secondaryClass: 'gift-steam-rise',
  baseDurationMs: 3400,
  priority: 1,
  stageEffectLabel: '3D Gift Spotlight',
  audioTriggers: [{ delayMs: 0, cue: 'default_chime' }],
};

function priorityFromRarity(rarity?: GiftRarity): number {
  switch (rarity) {
    case GiftRarity.EXCLUSIVE:
      return 5;
    case GiftRarity.LEGENDARY:
      return 4;
    case GiftRarity.EPIC:
      return 3;
    case GiftRarity.RARE:
      return 2;
    default:
      return 1;
  }
}

function durationFromRarity(rarity?: GiftRarity): number {
  switch (rarity) {
    case GiftRarity.EXCLUSIVE:
      return 5200;
    case GiftRarity.LEGENDARY:
      return 4600;
    case GiftRarity.EPIC:
      return 4100;
    case GiftRarity.RARE:
      return 3600;
    default:
      return 3400;
  }
}

export interface FestiveAnimationTriggerProfile {
  eventId: string;
  stageSuffix: string;
  durationBonusMs: number;
  priorityBoost: number;
  defaultBeatId: NepaliFolkBeatId;
  accentHex: string;
  cssAnimationClass: string;
  soundscapeId: FestivalSoundscapeId;
}

export const FESTIVE_ANIMATION_TRIGGERS: Record<string, FestiveAnimationTriggerProfile> = {
  dashain: {
    eventId: 'dashain',
    stageSuffix: 'Dashain Tika & Changa Kite Aura',
    durationBonusMs: 900,
    priorityBoost: 2,
    defaultBeatId: 'panche_baja',
    accentHex: '#F23868',
    cssAnimationClass: 'gift-dashain-kite',
    soundscapeId: 'malashree_panche',
  },
  tihar: {
    eventId: 'tihar',
    stageSuffix: 'Tihar Deepawali Glow & Clay Diyo Spark',
    durationBonusMs: 900,
    priorityBoost: 2,
    defaultBeatId: 'madal_jhyaure',
    accentHex: '#FFD166',
    cssAnimationClass: 'gift-tihar-diya',
    soundscapeId: 'deusi_bhailo_diya',
  },
  fagu_purnima: {
    eventId: 'fagu_purnima',
    stageSuffix: 'Holi Abir Burst & Damphu Rhythm',
    durationBonusMs: 850,
    priorityBoost: 2,
    defaultBeatId: 'damphu_tamang',
    accentHex: '#FF3B7F',
    cssAnimationClass: 'gift-spice-shake',
    soundscapeId: 'holi_damphu_abir',
  },
  nepali_new_year: {
    eventId: 'nepali_new_year',
    stageSuffix: 'Bisket Jatra Dhime Celebration',
    durationBonusMs: 950,
    priorityBoost: 2,
    defaultBeatId: 'dhime_newari',
    accentHex: '#F59E0B',
    cssAnimationClass: 'gift-palace-rise',
    soundscapeId: 'bisket_dhime_fanfare',
  },
  chhath: {
    eventId: 'chhath',
    stageSuffix: 'Surya Arghya Golden Horizon',
    durationBonusMs: 800,
    priorityBoost: 1,
    defaultBeatId: 'madal_khyali',
    accentHex: '#FBBF24',
    cssAnimationClass: 'gift-tihar-diya',
    soundscapeId: 'surya_arghya_flute',
  },
  teej: {
    eventId: 'teej',
    stageSuffix: 'Haritalika Teej Crimson Swirl',
    durationBonusMs: 800,
    priorityBoost: 1,
    defaultBeatId: 'madal_jhyaure',
    accentHex: '#EF4444',
    cssAnimationClass: 'gift-garland-sway',
    soundscapeId: 'teej_madal_chura',
  },
  maha_shivaratri: {
    eventId: 'maha_shivaratri',
    stageSuffix: 'Pashupati Evening Aarti Glow',
    durationBonusMs: 800,
    priorityBoost: 1,
    defaultBeatId: 'dhime_newari',
    accentHex: '#A78BFA',
    cssAnimationClass: 'gift-palace-rise',
    soundscapeId: 'pashupati_shankha_bell',
  },
  maghe_sankranti: {
    eventId: 'maghe_sankranti',
    stageSuffix: 'Maghi Harvest Warmth',
    durationBonusMs: 700,
    priorityBoost: 1,
    defaultBeatId: 'madal_khyali',
    accentHex: '#F59E0B',
    cssAnimationClass: 'gift-chiya-cup',
    soundscapeId: 'maghi_khyali_warmth',
  },
  yomari_punhi: {
    eventId: 'yomari_punhi',
    stageSuffix: 'Yomari & Sakela Harvest Fest',
    durationBonusMs: 750,
    priorityBoost: 1,
    defaultBeatId: 'dhime_newari',
    accentHex: '#25F4EE',
    cssAnimationClass: 'gift-momo-bounce',
    soundscapeId: 'yomari_dhime_chime',
  },
};

export function resolveFestiveTriggerProfile(
  eventId?: string
): FestiveAnimationTriggerProfile | null {
  if (!eventId) return null;
  return FESTIVE_ANIMATION_TRIGGERS[eventId] ?? null;
}

export function detectDateTriggeredFestivalId(
  giftId?: string,
  date: Date = new Date()
): string | undefined {
  const upcoming = getUpcomingNepaliFestivals(date);
  const todayFest = upcoming.find((f) => f.daysUntil === 0);
  if (!todayFest) return undefined;
  if (!giftId || todayFest.recommendedGiftId === giftId) {
    return todayFest.id;
  }
  return undefined;
}

export function resolveGiftAnimationSpec(celebration: GiftCelebrationEvent): GiftAnimationSpec {
  const baseSpec: GiftAnimationSpec = celebration.isPackage
    ? GIFT_ANIMATION_SPECS.package
    : celebration.giftId && GIFT_ANIMATION_SPECS[celebration.giftId]
      ? GIFT_ANIMATION_SPECS[celebration.giftId]
      : {
          ...DEFAULT_FALLBACK_SPEC,
          id: celebration.giftId ?? 'default',
          priority: priorityFromRarity(celebration.rarity),
          baseDurationMs: durationFromRarity(celebration.rarity),
        };

  const resolvedFestId =
    celebration.festiveEventId ?? detectDateTriggeredFestivalId(celebration.giftId);
  const festive = resolveFestiveTriggerProfile(resolvedFestId);
  if (!festive) {
    return baseSpec;
  }

  return {
    ...baseSpec,
    accentClass: baseSpec.accentClass ?? festive.cssAnimationClass,
    festiveAuraClass: 'festive-gift-aura',
    baseDurationMs: baseSpec.baseDurationMs + festive.durationBonusMs,
    priority: baseSpec.priority + festive.priorityBoost,
    stageEffectLabel: `${baseSpec.stageEffectLabel} · ${festive.stageSuffix}`,
    audioTriggers: [
      ...baseSpec.audioTriggers,
      { delayMs: 260, cue: 'palace_firework' },
    ],
  };
}

export interface GiftAnimationQueueSnapshot {
  active: GiftCelebrationEvent | null;
  activeSpec: GiftAnimationSpec | null;
  queue: GiftCelebrationEvent[];
  pendingCount: number;
  isTransitioning: boolean;
  isPowerSaving: boolean;
}

const INTER_GIFT_GAP_MS = 180;
const COMBO_WINDOW_MS = 8000;

interface ComboState {
  count: number;
  lastTimestamp: number;
}

class GiftAnimationEngine {
  private active: GiftCelebrationEvent | null = null;
  private activeSpec: GiftAnimationSpec | null = null;
  private queue: GiftCelebrationEvent[] = [];
  private isTransitioning = false;
  private isPowerSaving = false;
  private soundEnabled = true;
  private activeTimerId: number | null = null;
  private gapTimerId: number | null = null;
  private audioTimerIds: number[] = [];
  private comboTracker: Record<string, ComboState> = {};
  private listeners = new Set<() => void>();
  private snapshot: GiftAnimationQueueSnapshot = {
    active: null,
    activeSpec: null,
    queue: [],
    pendingCount: 0,
    isTransitioning: false,
    isPowerSaving: false,
  };

  private emit() {
    this.snapshot = {
      active: this.active,
      activeSpec: this.activeSpec,
      queue: [...this.queue],
      pendingCount: this.queue.length,
      isTransitioning: this.isTransitioning,
      isPowerSaving: this.isPowerSaving,
    };
    this.listeners.forEach((listener) => listener());
  }

  private clearTimers() {
    if (this.activeTimerId !== null) {
      window.clearTimeout(this.activeTimerId);
      this.activeTimerId = null;
    }
    if (this.gapTimerId !== null) {
      window.clearTimeout(this.gapTimerId);
      this.gapTimerId = null;
    }
    if (this.audioTimerIds.length > 0) {
      this.audioTimerIds.forEach((id) => window.clearTimeout(id));
      this.audioTimerIds = [];
    }
  }

  private computeDurationMs(spec: GiftAnimationSpec, comboCount = 1): number {
    const comboExtension = comboCount >= 2 ? Math.min(1200, (comboCount - 1) * 320) : 0;
    const base = spec.baseDurationMs + comboExtension;
    if (!this.isPowerSaving) return base;
    return Math.max(1900, Math.round(base * 0.78));
  }

  private getComboKey(event: GiftCelebrationEvent): string {
    const giftKey = (event.giftId ?? event.giftName.replace(/\s*×\d+$/, '')).trim().toLowerCase();
    return event.isPackage ? `pkg:${giftKey}` : giftKey;
  }

  private scheduleSpecAudio(spec: GiftAnimationSpec, comboLevel: number) {
    const paceScale = this.isPowerSaving ? 0.78 : 1;
    if (comboLevel >= 2) {
      playGiftTriggerCue('combo_surge', this.soundEnabled, comboLevel);
    }
    spec.audioTriggers.forEach((trigger) => {
      const scaledDelay = Math.round(trigger.delayMs * paceScale);
      if (scaledDelay <= 0) {
        playGiftTriggerCue(trigger.cue, this.soundEnabled, comboLevel);
      } else {
        const timerId = window.setTimeout(() => {
          playGiftTriggerCue(trigger.cue, this.soundEnabled, comboLevel);
        }, scaledDelay);
        this.audioTimerIds.push(timerId);
      }
    });
  }

  private startPlayback(event: GiftCelebrationEvent) {
    this.clearTimers();
    const spec = resolveGiftAnimationSpec(event);
    const comboCount = event.comboCount ?? 1;
    this.active = event;
    this.activeSpec = spec;
    this.isTransitioning = false;
    this.emit();

    this.scheduleSpecAudio(spec, comboCount);
    const resolvedFestiveId =
      event.festiveEventId ?? detectDateTriggeredFestivalId(event.giftId);
    const durationMs = this.computeDurationMs(spec, comboCount);

    if (resolvedFestiveId) {
      const festive = resolveFestiveTriggerProfile(resolvedFestiveId);
      const beatId = event.festiveBeatId ?? festive?.defaultBeatId ?? 'panche_baja';
      triggerNepaliFolkHaptic('festive_celebrate', true, 1);
      crossFadeFestivalSoundscape(
        festive?.soundscapeId ?? resolvedFestiveId,
        this.soundEnabled,
        durationMs
      );
      if (this.soundEnabled && beatId) {
        const timerId = window.setTimeout(() => {
          playGiftTriggerCue('selroti_sparkle', this.soundEnabled, Math.max(2, comboCount));
        }, 420);
        this.audioTimerIds.push(timerId);
      }
    }

    this.activeTimerId = window.setTimeout(() => {
      this.dismissCurrent();
    }, durationMs);
  }

  private insertByPriority(event: GiftCelebrationEvent) {
    const incomingPriority = resolveGiftAnimationSpec(event).priority;
    // Preserve strict FIFO ordering among gifts of equal or higher priority
    let insertAt = this.queue.length;
    for (let i = 0; i < this.queue.length; i += 1) {
      const existingPriority = resolveGiftAnimationSpec(this.queue[i]).priority;
      if (incomingPriority > existingPriority) {
        insertAt = i;
        break;
      }
    }
    this.queue.splice(insertAt, 0, event);
  }

  public enqueue(event: GiftCelebrationEvent): void {
    const now = Date.now();
    let enriched: GiftCelebrationEvent = event;

    if (!event.isPreview) {
      const key = this.getComboKey(event);
      const prev = this.comboTracker[key];
      const withinWindow = Boolean(prev && now - prev.lastTimestamp <= COMBO_WINDOW_MS);
      const nextCount = withinWindow ? prev.count + 1 : 1;
      const nextIntensity = nextCount >= 2 ? Math.min(4, nextCount) : 1;
      this.comboTracker[key] = { count: nextCount, lastTimestamp: now };

      enriched = {
        ...event,
        comboCount: nextCount,
        comboIntensity: nextIntensity,
      };

      // If the exact same non-preview gift is currently on stage, escalate its 3D combo in-place
      if (
        this.active &&
        !this.active.isPreview &&
        this.getComboKey(this.active) === key &&
        nextCount >= 2
      ) {
        const spec = resolveGiftAnimationSpec(enriched);
        this.clearTimers();
        this.active = {
          ...this.active,
          quantity: this.active.quantity + enriched.quantity,
          totalCoins: this.active.totalCoins + enriched.totalCoins,
          receiverCreditedCoins:
            (this.active.receiverCreditedCoins ?? 0) + (enriched.receiverCreditedCoins ?? 0),
          platformFeeCoins:
            (this.active.platformFeeCoins ?? 0) + (enriched.platformFeeCoins ?? 0),
          pkMultiplierApplied: enriched.pkMultiplierApplied ?? this.active.pkMultiplierApplied,
          comboCount: nextCount,
          comboIntensity: nextIntensity,
        };
        this.activeSpec = spec;
        this.isTransitioning = false;
        this.emit();

        this.scheduleSpecAudio(spec, nextCount);
        const durationMs = this.computeDurationMs(spec, nextCount);
        this.activeTimerId = window.setTimeout(() => {
          this.dismissCurrent();
        }, durationMs);
        return;
      }
    } else {
      enriched = {
        ...event,
        comboCount: event.comboCount ?? 1,
        comboIntensity: event.comboIntensity ?? 1,
      };
    }

    // Guarantee non-overlapping display: only start immediately when idle and not mid-reset
    if (!this.active && !this.isTransitioning) {
      this.startPlayback(enriched);
      return;
    }
    this.insertByPriority(enriched);
    this.emit();
  }

  public enqueueFestiveGift(
    event: Omit<GiftCelebrationEvent, 'festiveEventId'> & {
      festiveEventId: string;
    }
  ): void {
    const profile = resolveFestiveTriggerProfile(event.festiveEventId);
    this.enqueue({
      ...event,
      festiveBeatId: event.festiveBeatId ?? profile?.defaultBeatId,
      festiveAccentHex: event.festiveAccentHex ?? profile?.accentHex,
    });
  }

  public dismissCurrent(): void {
    this.clearTimers();
    if (!this.active && this.queue.length === 0) {
      this.isTransitioning = false;
      this.emit();
      return;
    }

    this.active = null;
    this.activeSpec = null;

    if (this.queue.length === 0) {
      this.isTransitioning = false;
      this.emit();
      return;
    }

    // Brief reset gap ensures clean DOM unmount so CSS keyframe animations restart fresh
    this.isTransitioning = true;
    this.emit();

    this.gapTimerId = window.setTimeout(() => {
      this.gapTimerId = null;
      this.isTransitioning = false;
      const next = this.queue.shift();
      if (next) {
        this.startPlayback(next);
      } else {
        this.emit();
      }
    }, INTER_GIFT_GAP_MS);
  }

  public clearAll(): void {
    this.clearTimers();
    this.comboTracker = {};
    this.active = null;
    this.activeSpec = null;
    this.queue = [];
    this.isTransitioning = false;
    this.emit();
  }

  public setPowerSaving(enabled: boolean): void {
    if (this.isPowerSaving === enabled) return;
    this.isPowerSaving = enabled;
    this.emit();
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
  }

  public getSnapshot = (): GiftAnimationQueueSnapshot => this.snapshot;

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export const giftAnimationEngine = new GiftAnimationEngine();

export function useGiftAnimationQueue(): GiftAnimationQueueSnapshot {
  return useSyncExternalStore(
    giftAnimationEngine.subscribe,
    giftAnimationEngine.getSnapshot,
    giftAnimationEngine.getSnapshot
  );
}

