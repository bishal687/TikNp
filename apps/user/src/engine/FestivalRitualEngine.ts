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
    blessingTitleNe: 'विजयादशमी आशीर्वाद प्राप्त भयो',
    blessingSubtitleEn: 'Sacred Tika, golden Jamara & soaring Changa blessing!',
    blessingSubtitleNe: 'रातो टीका, पहेँलो जमरा र चङ्गाको पावन आशीर्वाद!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1150,
        labelEn: 'Stage 1 · Soaring Changa Kites',
        labelNe: 'चरण १ · आकाशमा चङ्गा उडान',
        effectClass: 'gift-dashain-kite',
        accentHex: '#FF7B54',
      },
      {
        index: 1,
        startMs: 1150,
        endMs: 2350,
        labelEn: 'Stage 2 · Bamboo Linge Ping Swing',
        labelNe: 'चरण २ · लिङ्गे पिङको रमाइलो',
        effectClass: 'gift-dashain-lingo',
        accentHex: '#F23868',
      },
      {
        index: 2,
        startMs: 2350,
        endMs: 3600,
        labelEn: 'Stage 3 · Tika & Jamara Blessing',
        labelNe: 'चरण ३ · टीका र जमरा आशीर्वाद',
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
    blessingTitleNe: 'दीपावली लक्ष्मी आशीर्वाद',
    blessingSubtitleEn: 'Golden clay diyas & Sayapatri garlands illuminate your gift!',
    blessingSubtitleNe: 'दियो बत्ती र सयपत्री मालाले उपहार उज्यालो बनायो!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1150,
        labelEn: 'Stage 1 · Lighting Sacred Clay Diyas',
        labelNe: 'चरण १ · पालामा दियो प्रज्वलन',
        effectClass: 'gift-tihar-diya',
        accentHex: '#FFD166',
      },
      {
        index: 1,
        startMs: 1150,
        endMs: 2350,
        labelEn: 'Stage 2 · Sayapatri Garland & Rangoli',
        labelNe: 'चरण २ · सयपत्री माला र रङ्गोली',
        effectClass: 'gift-tihar-marigold',
        accentHex: '#F59E0B',
      },
      {
        index: 2,
        startMs: 2350,
        endMs: 3600,
        labelEn: 'Stage 3 · Deusi-Bhailo Radiance',
        labelNe: 'चरण ३ · देउसी-भैलो झिलिमिली',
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
    blessingTitleNe: 'बसन्तपुर रङ्गोत्सव आशीर्वाद',
    blessingSubtitleEn: 'Seven-color Abir burst & joyful Spring Damphu!',
    blessingSubtitleNe: 'सप्तरङ्गी अबिर र डम्फुको वसन्त उत्सव!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 · Gathering Seven-Color Abir',
        labelNe: 'चरण १ · सप्तरङ्गी अबिर तयारी',
        effectClass: 'gift-spice-shake',
        accentHex: '#FF3B7F',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2250,
        labelEn: 'Stage 2 · Pichkari Splash Cascade',
        labelNe: 'चरण २ · पिचकारी रङ्ग वर्षा',
        effectClass: 'gift-firework-burst',
        accentHex: '#25F4EE',
      },
      {
        index: 2,
        startMs: 2250,
        endMs: 3400,
        labelEn: 'Stage 3 · Holi Harmony Cloud',
        labelNe: 'चरण ३ · होली सद्भाव तरङ्ग',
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
    blessingTitleNe: 'सूर्यदेव अर्घ्य आशीर्वाद',
    blessingSubtitleEn: 'Sacred Ghat diya float & dawn golden horizon!',
    blessingSubtitleNe: 'गङ्गासागर दीप र उदाउँदो सूर्य अर्घ्य!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 · Floating Ghat Diyas',
        labelNe: 'चरण १ · घाटमा दीप प्रज्वलन',
        effectClass: 'gift-tihar-diya',
        accentHex: '#FBBF24',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 · Bamboo Soop Offering',
        labelNe: 'चरण २ · बाँसको सुपा अर्पण',
        effectClass: 'gift-palace-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 · Rising Surya Radiance',
        labelNe: 'चरण ३ · उषा सूर्य तेज',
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
    blessingTitleNe: 'हरितालिका तीज आशीर्वाद',
    blessingSubtitleEn: 'Crimson petals, glass bangles & celebratory Madal!',
    blessingSubtitleNe: 'रातो फूल, हरियो चुरा र तीज मादल धुन!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 · Crimson Petal Shower',
        labelNe: 'चरण १ · रातो फूल वर्षा',
        effectClass: 'gift-petal-fall',
        accentHex: '#EF4444',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2250,
        labelEn: 'Stage 2 · Rhythm of Teej Madal',
        labelNe: 'चरण २ · तीज मादल ताल',
        effectClass: 'gift-garland-sway',
        accentHex: '#22C55E',
      },
      {
        index: 2,
        startMs: 2250,
        endMs: 3400,
        labelEn: 'Stage 3 · Sisterhood Chura Chime',
        labelNe: 'चरण ३ · चुरा झङ्कार आशीर्वाद',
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
    blessingTitleNe: 'पशुपतिनाथ आरती आशीर्वाद',
    blessingSubtitleEn: 'Sacred Damaru beats & Bagmati evening Aarti glow!',
    blessingSubtitleNe: 'डमरु नाद र बागमती सन्ध्या आरती!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 · Sacred Damaru Resonance',
        labelNe: 'चरण १ · पशुपति डमरु नाद',
        effectClass: 'gift-palace-rise',
        accentHex: '#A78BFA',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 · Temple Bell & Dhuni Embers',
        labelNe: 'चरण २ · घण्ट ध्वनि र धूनी प्रकाश',
        effectClass: 'gift-sarangi-wave',
        accentHex: '#C4B5FD',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 · Bagmati Aarti Blessing',
        labelNe: 'चरण ३ · बागमती आरती आशीर्वाद',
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
    blessingTitleNe: 'नयाँ वर्ष समृद्धि आशीर्वाद',
    blessingSubtitleEn: 'Bhaktapur Dhime celebration & rising sky lanterns!',
    blessingSubtitleNe: 'भक्तपुर धिमे बाजा र आकाश दीप शुभकामना!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1200,
        labelEn: 'Stage 1 · Bisket Chariot Fanfare',
        labelNe: 'चरण १ · बिस्काः रथ यात्रा',
        effectClass: 'gift-palace-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 1,
        startMs: 1200,
        endMs: 2400,
        labelEn: 'Stage 2 · Swayambhu Sky Lanterns',
        labelNe: 'चरण २ · आकाश दीप प्रज्वलन',
        effectClass: 'gift-lantern-ascent',
        accentHex: '#F23868',
      },
      {
        index: 2,
        startMs: 2400,
        endMs: 3600,
        labelEn: 'Stage 3 · New Year Fireworks',
        labelNe: 'चरण ३ · नववर्ष आतिशबाजी',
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
    blessingTitleNe: 'माघी न्यानो आशीर्वाद',
    blessingSubtitleEn: 'Chaku sweetness & Tharu Maghi celebration!',
    blessingSubtitleNe: 'घ्यू-चाकु र माघी महोत्सवको न्यानोपन!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 · Spiced Chiya Steam',
        labelNe: 'चरण १ · तातो चियाको वाफ',
        effectClass: 'gift-steam-rise',
        accentHex: '#F59E0B',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2150,
        labelEn: 'Stage 2 · Winter Sun Til-Chaku',
        labelNe: 'चरण २ · तिल-चाकु कोसेली',
        effectClass: 'gift-chiya-cup',
        accentHex: '#FFD166',
      },
      {
        index: 2,
        startMs: 2150,
        endMs: 3200,
        labelEn: 'Stage 3 · Maghi Khyali Blessing',
        labelNe: 'चरण ३ · माघी ख्याली शुभकामना',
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
    blessingTitleNe: 'योमरी र साकेला आशीर्वाद',
    blessingSubtitleEn: 'Steaming sweet Yomari & full-moon abundance!',
    blessingSubtitleNe: 'तातो योमरी र धान्य पूर्णिमाको समृद्धि!',
    stages: [
      {
        index: 0,
        startMs: 0,
        endMs: 1100,
        labelEn: 'Stage 1 · Steaming Yomari Tapari',
        labelNe: 'चरण १ · तातो योमरी टपरी',
        effectClass: 'gift-momo-bounce',
        accentHex: '#25F4EE',
      },
      {
        index: 1,
        startMs: 1100,
        endMs: 2150,
        labelEn: 'Stage 2 · Chaku & Sesame Glow',
        labelNe: 'चरण २ · चाकु र तिलको मिठास',
        effectClass: 'gift-steam-rise',
        accentHex: '#FFD166',
      },
      {
        index: 2,
        startMs: 2150,
        endMs: 3200,
        labelEn: 'Stage 3 · Dhime & Sakela Blessing',
        labelNe: 'चरण ३ · धिमे र साकेला आशीर्वाद',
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
 * Festive Theme Engine — automatically updates `data-theme` and root CSS variables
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

