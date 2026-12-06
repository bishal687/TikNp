import type { I18nLocale } from '../i18n/I18nContext';
import type { NepaliFolkBeatId } from '../services/AVYRAEffects';
import type { VideoPost } from '../types/AVYRA';

export interface BikramSambatDate {
  year: number;
  monthIndex: number; // 0..11
  day: number; // 1..32
  weekdayIndex: number; // 0..6 (Sunday..Saturday)
  monthNameEn: string;
  monthNameNe: string;
  weekdayEn: string;
  weekdayNe: string;
}

const BS_MONTHS_EN = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
] as const;

const BS_MONTHS_NE = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
] as const;

const WEEKDAYS_EN = [
  'Aitabar',
  'Sombar',
  'Mangalbar',
  'Budhabar',
  'Bihibar',
  'Shukrabar',
  'Shanibar',
] as const;

const WEEKDAYS_NE = [
  'आइतबार',
  'सोमबार',
  'मङ्गलबार',
  'बुधबार',
  'बिहीबार',
  'शुक्रबार',
  'शनिबार',
] as const;

// Accurate Bikram Sambat month lengths (2075 BS - 2092 BS), anchored at 2075 Baisakh 1 = 2018-04-14
const BS_MONTH_DAYS: Record<number, readonly number[]> = {
  2075: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2076: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2077: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2078: [31, 31, 31, 32, 31, 31, 30, 29, 30, 29, 30, 30],
  2079: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2085: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2086: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2087: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30],
  2088: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2089: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2090: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2091: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2092: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
};

const NEPALI_DIGITS = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'] as const;

export function toNepaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => NEPALI_DIGITS[Number(digit)] ?? digit);
}

export function convertAdToBs(date: Date = new Date()): BikramSambatDate {
  const anchorUtc = Date.UTC(2018, 3, 14); // 2018-04-14 == 2075 Baisakh 1
  const targetUtc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  let diffDays = Math.floor((targetUtc - anchorUtc) / 86_400_000);

  let bsYear = 2075;
  let bsMonth = 0;
  let bsDay = 1;

  if (diffDays >= 0) {
    while (diffDays > 0) {
      const monthDaysList = BS_MONTH_DAYS[bsYear] ?? BS_MONTH_DAYS[2083];
      const daysInCurrentMonth = monthDaysList[bsMonth] ?? 30;
      const remainingInMonth = daysInCurrentMonth - bsDay;
      if (diffDays <= remainingInMonth) {
        bsDay += diffDays;
        diffDays = 0;
      } else {
        diffDays -= remainingInMonth + 1;
        bsDay = 1;
        bsMonth += 1;
        if (bsMonth >= 12) {
          bsMonth = 0;
          bsYear += 1;
        }
      }
    }
  } else {
    // Approximate fallback for dates earlier than 2075 BS
    bsYear = date.getFullYear() + 56;
    bsMonth = (date.getMonth() + 8) % 12;
    bsDay = Math.max(1, Math.min(30, date.getDate()));
  }

  const weekdayIndex = date.getDay();
  return {
    year: bsYear,
    monthIndex: bsMonth,
    day: bsDay,
    weekdayIndex,
    monthNameEn: BS_MONTHS_EN[bsMonth] ?? 'Baisakh',
    monthNameNe: BS_MONTHS_NE[bsMonth] ?? 'वैशाख',
    weekdayEn: WEEKDAYS_EN[weekdayIndex] ?? 'Aitabar',
    weekdayNe: WEEKDAYS_NE[weekdayIndex] ?? 'आइतबार',
  };
}

export function formatBikramSambatDate(
  locale: I18nLocale,
  date: Date = new Date()
): string {
  const bs = convertAdToBs(date);
  if (locale === 'en') {
    return `${bs.day} ${bs.monthNameEn} ${bs.year} BS · ${bs.weekdayEn}`;
  }
  return `${toNepaliDigits(bs.day)} ${bs.monthNameNe} ${toNepaliDigits(bs.year)} वि.सं. · ${bs.weekdayNe}`;
}

export interface NepaliTimeContext {
  slot: 'morning' | 'afternoon' | 'chiya' | 'evening' | 'night';
  greeting: string;
  moodLabel: string;
}

export function getNepaliTimeContext(
  locale: I18nLocale,
  date: Date = new Date()
): NepaliTimeContext {
  const hour = date.getHours();
  const isNepaliFamily = locale !== 'en';

  if (hour >= 5 && hour < 11) {
    return {
      slot: 'morning',
      greeting: isNepaliFamily ? 'शुभ प्रभात' : 'Shubha Prabhat',
      moodLabel: isNepaliFamily ? 'बिहानी ताजा रिल्स' : 'Morning Himal Reels',
    };
  }
  if (hour >= 11 && hour < 15) {
    return {
      slot: 'afternoon',
      greeting: isNepaliFamily ? 'नमस्ते नेपाल' : 'Namaste Nepal',
      moodLabel: isNepaliFamily ? 'दिउँसोको ट्रेन्डिङ' : 'Midday Trending',
    };
  }
  if (hour >= 15 && hour < 18) {
    return {
      slot: 'chiya',
      greeting: isNepaliFamily ? 'चिया गफ समय' : 'Chiya Time',
      moodLabel: isNepaliFamily ? 'खाजा र चिया ब्रेक' : 'Afternoon Chiya Break',
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      slot: 'evening',
      greeting: isNepaliFamily ? 'शुभ साँझ' : 'Shubha Sanjh',
      moodLabel: isNepaliFamily ? 'साँझको महफिल' : 'Evening Mehfil',
    };
  }
  return {
    slot: 'night',
    greeting: isNepaliFamily ? 'शुभ रात्रि' : 'Shubha Ratri',
    moodLabel: isNepaliFamily ? 'रात्रि लो-फाई रिल्स' : 'Late-Night Acoustic',
  };
}

export type FeedRegionKey =
  | 'all'
  | 'bagmati'
  | 'gandaki'
  | 'koshi'
  | 'madhesh'
  | 'lumbini'
  | 'karnali'
  | 'sudur';

export interface FeedRegionOption {
  id: FeedRegionKey;
  labelEn: string;
  labelNe: string;
  keywords: string[];
}

export const NEPAL_FEED_REGIONS: FeedRegionOption[] = [
  { id: 'all', labelEn: 'All Nepal', labelNe: 'सारा नेपाल', keywords: [] },
  {
    id: 'bagmati',
    labelEn: 'Bagmati · KTM',
    labelNe: 'बागमती · काठमाडौँ',
    keywords: ['kathmandu', 'ktm', 'patan', 'lalitpur', 'bhaktapur', 'thamel', 'chitwan', 'newari', 'momo', 'chiya'],
  },
  {
    id: 'gandaki',
    labelEn: 'Gandaki · Pokhara',
    labelNe: 'गण्डकी · पोखरा',
    keywords: ['pokhara', 'phewa', 'mustang', 'sarangkot', 'gandaki', 'manang', 'annapurna', 'gorkha', 'gurung', 'thakali'],
  },
  {
    id: 'koshi',
    labelEn: 'Koshi · Ilam',
    labelNe: 'कोशी · इलाम',
    keywords: ['ilam', 'dharan', 'biratnagar', 'solukhumbu', 'everest', 'koshi', 'kirat', 'rai', 'limbu'],
  },
  {
    id: 'madhesh',
    labelEn: 'Madhesh · Janakpur',
    labelNe: 'मधेश · जनकपुर',
    keywords: ['janakpur', 'maithili', 'madhesh', 'birgunj', 'bhojpuri', 'mithila', 'chhath'],
  },
  {
    id: 'lumbini',
    labelEn: 'Lumbini · Butwal',
    labelNe: 'लुम्बिनी · बुटवल',
    keywords: ['lumbini', 'butwal', 'palpa', 'nepalgunj', 'tharu', 'bardiya', 'magar'],
  },
  {
    id: 'karnali',
    labelEn: 'Karnali · Rara',
    labelNe: 'कर्णाली · रारा',
    keywords: ['rara', 'karnali', 'jumla', 'dolpa', 'surkhet', 'trek', 'himal'],
  },
  {
    id: 'sudur',
    labelEn: 'Sudurpashchim',
    labelNe: 'सुदूरपश्चिम',
    keywords: ['dhangadhi', 'sudur', 'khaptad', 'baitadi', 'deuda', 'doteli'],
  },
];

export function matchesFeedRegion(
  post: VideoPost,
  creatorLocation: string | undefined,
  region: FeedRegionKey
): boolean {
  if (region === 'all') return true;
  const opt = NEPAL_FEED_REGIONS.find((r) => r.id === region);
  if (!opt) return true;
  const haystack = `${post.caption} ${post.hashtags.join(' ')} ${post.soundTitle} ${post.genreKey} ${creatorLocation ?? ''}`.toLowerCase();
  return opt.keywords.some((kw) => haystack.includes(kw));
}

export interface NepaliQuickReaction {
  id: 'namaste' | 'kadak' | 'dammi' | 'momo';
  emoji: string;
  labelEn: string;
  labelNe: string;
}

export const NEPALI_QUICK_REACTIONS: NepaliQuickReaction[] = [
  { id: 'namaste', emoji: '🙏', labelEn: 'Namaste', labelNe: 'नमस्ते' },
  { id: 'kadak', emoji: '🔥', labelEn: 'Kadak', labelNe: 'कडक' },
  { id: 'dammi', emoji: '🏔️', labelEn: 'Dammi', labelNe: 'दामी' },
  { id: 'momo', emoji: '🥟', labelEn: 'Momo', labelNe: 'मःम' },
];

export interface NepaliFestiveEvent {
  id: string;
  isMajor: boolean;
  bsMonthIndex: number; // 0..11 (Baisakh=0 .. Chaitra=11)
  bsDay: number;
  nameEn: string;
  nameNe: string;
  greetingEn: string;
  greetingNe: string;
  traditionEn: string;
  traditionNe: string;
  hashtag: string;
  folkBeatId: NepaliFolkBeatId;
  recommendedGiftId: string;
  palette: {
    maroon: string;
    mustard: string;
    green: string;
  };
}

export interface UpcomingNepaliFestival extends NepaliFestiveEvent {
  nextBsYear: number;
  daysUntil: number;
  bsDateFormattedEn: string;
  bsDateFormattedNe: string;
}

export const NEPALI_FESTIVE_EVENTS: NepaliFestiveEvent[] = [
  {
    id: 'dashain',
    isMajor: true,
    bsMonthIndex: 5, // Ashwin
    bsDay: 24,
    nameEn: 'Bada Dashain (Vijaya Dashami)',
    nameNe: 'बडादशैँ (विजयादशमी)',
    greetingEn: 'Shubha Dashain · Tika & Jamara',
    greetingNe: 'शुभ विजयादशमी · टीका र जमरा',
    traditionEn: 'Elders bless families with red Tika & golden Jamara, bamboo Linge Ping swings, and Malashree tunes across Nepal.',
    traditionNe: 'मान्यजनबाट रातो टीका र जमराको आशीर्वाद, लिङ्गे पिङ र मालाश्री धुनको पावन उत्सव।',
    hashtag: '#DashainVibes',
    folkBeatId: 'panche_baja',
    recommendedGiftId: 'g_tika_jamara',
    palette: { maroon: '#5E1328', mustard: '#EAB308', green: '#188C48' },
  },
  {
    id: 'tihar',
    isMajor: true,
    bsMonthIndex: 6, // Kartik
    bsDay: 14,
    nameEn: 'Tihar (Deepawali & Bhai Tika)',
    nameNe: 'तिहार (दीपावली र भाइटीका)',
    greetingEn: 'Shubha Tihar · Lights & Deusi-Bhailo',
    greetingNe: 'शुभ तिहार · झिलिमिली र देउसी-भैलो',
    traditionEn: 'Sayapatri & Makhamali garlands, clay diyo lamps, Sel Roti, and rhythmic Deusi-Bhailo groups lighting up every courtyard.',
    traditionNe: 'सयपत्री र मखमली माला, दियो बत्ती, सेलरोटी र देउसी-भैलोको रमाइलो पर्व।',
    hashtag: '#TiharLights',
    folkBeatId: 'madal_jhyaure',
    recommendedGiftId: 'g_tihar_diyo',
    palette: { maroon: '#4E1124', mustard: '#F59E0B', green: '#15803D' },
  },
  {
    id: 'maghe_sankranti',
    isMajor: false,
    bsMonthIndex: 9, // Magh
    bsDay: 1,
    nameEn: 'Maghe Sankranti / Maghi',
    nameNe: 'माघे संक्रान्ति / माघी',
    greetingEn: 'Happy Maghi & Winter Harvest',
    greetingNe: 'माघे संक्रान्ति तथा माघीको शुभकामना',
    traditionEn: 'Ghee, chaku, sesame laddus, boiled tarul, and vibrant Tharu Maghi cultural dances celebrating the sun moving northward.',
    traditionNe: 'घ्यू-चाकु, तिलको लड्डु, तरुल र थारू समुदायको विशेष माघी महोत्सव।',
    hashtag: '#MaghiNepal',
    folkBeatId: 'madal_khyali',
    recommendedGiftId: 'g_chiya',
    palette: { maroon: '#521426', mustard: '#EAB308', green: '#167E42' },
  },
  {
    id: 'maha_shivaratri',
    isMajor: false,
    bsMonthIndex: 10, // Falgun
    bsDay: 5,
    nameEn: 'Maha Shivaratri',
    nameNe: 'महाशिवरात्रि',
    greetingEn: 'Om Namah Shivaya · Pashupatinath',
    greetingNe: 'ॐ नमः शिवाय · पशुपतिनाथ आराधना',
    traditionEn: 'Devotees gather at Pashupatinath temple with sacred bells, evening aarti by the Bagmati, and bonfires under the winter sky.',
    traditionNe: 'पशुपतिनाथ परिसरमा सन्ध्याकालीन आरती, भजन-कीर्तन र धूनीको भक्तिमय उत्सव।',
    hashtag: '#PashupatiAarti',
    folkBeatId: 'dhime_newari',
    recommendedGiftId: 'g_damaru_trishul',
    palette: { maroon: '#450F21', mustard: '#EAB308', green: '#166534' },
  },
  {
    id: 'fagu_purnima',
    isMajor: true,
    bsMonthIndex: 10, // Falgun
    bsDay: 20,
    nameEn: 'Fagu Purnima (Holi)',
    nameNe: 'फागु पूर्णिमा (होली)',
    greetingEn: 'Happy Holi · Colors of Basantapur',
    greetingNe: 'फागु पूर्णिमा (होली) को रङ्गीन शुभकामना',
    traditionEn: 'Vibrant abir colors, Chir pole ceremony at Basantapur Durbar Square, and joyful folk melodies across hills and Terai.',
    traditionNe: 'बसन्तपुरको चीर उत्सव, अबिर र सप्तरङ्गी खुसीको वसन्त पर्व।',
    hashtag: '#HoliKathmandu',
    folkBeatId: 'damphu_tamang',
    recommendedGiftId: 'g_holi_abir',
    palette: { maroon: '#6B1330', mustard: '#FACC15', green: '#188C48' },
  },
  {
    id: 'nepali_new_year',
    isMajor: true,
    bsMonthIndex: 0, // Baisakh
    bsDay: 1,
    nameEn: 'Nepali New Year & Biska Jatra',
    nameNe: 'नयाँ वर्ष र बिस्काः जात्रा',
    greetingEn: 'Naya Barsha ko Shubhakamana',
    greetingNe: 'नयाँ वर्षको हार्दिक मङ्गलमय शुभकामना',
    traditionEn: 'Bisket Jatra chariots in Bhaktapur, Sindoor Jatra in Thimi, and fresh Bikram Sambat resolutions nationwide.',
    traditionNe: 'भक्तपुरको बिस्काः र थिमीको सिन्दूर जात्रासहित विक्रम संवत् नववर्षको स्वागत।',
    hashtag: '#NepaliNewYear',
    folkBeatId: 'dhime_newari',
    recommendedGiftId: 'g_palace',
    palette: { maroon: '#5E1328', mustard: '#EAB308', green: '#188C48' },
  },
  {
    id: 'teej',
    isMajor: false,
    bsMonthIndex: 4, // Bhadra
    bsDay: 18,
    nameEn: 'Haritalika Teej',
    nameNe: 'हरितालिका तीज',
    greetingEn: 'Shubha Teej · Red Sarees & Folk Song',
    greetingNe: 'हरितालिका तीजको शुभकामना',
    traditionEn: 'Dar feast gatherings, crimson and emerald sarees, and rhythmic Madal folk singing celebrating sisterhood and devotion.',
    traditionNe: 'दर खाने रमाइलो, रातो र हरियो पहिरन अनि तीजका लोक भाकामा नाचगान।',
    hashtag: '#TeejNepal',
    folkBeatId: 'madal_jhyaure',
    recommendedGiftId: 'g_teej_madal',
    palette: { maroon: '#681124', mustard: '#EAB308', green: '#15803D' },
  },
  {
    id: 'chhath',
    isMajor: true,
    bsMonthIndex: 6, // Kartik
    bsDay: 20,
    nameEn: 'Chhath Parva',
    nameNe: 'छठ पर्व',
    greetingEn: 'Shubha Chhath · Surya Arghya',
    greetingNe: 'छठ पर्वको पावन शुभकामना',
    traditionEn: 'Devotees offer Arghya to the setting and rising sun along Janakpur Ganga Sagar and river ghats with Thekuwa & folk songs.',
    traditionNe: 'जनकपुरको गङ्गासागर र नदी किनारमा ठेकुवा, केरा र अस्ताउँदो-उदाउँदो सूर्यलाई अर्घ्य।',
    hashtag: '#ChhathJanakpur',
    folkBeatId: 'madal_khyali',
    recommendedGiftId: 'g_chhath_arghya',
    palette: { maroon: '#541226', mustard: '#F59E0B', green: '#167E42' },
  },
  {
    id: 'yomari_punhi',
    isMajor: false,
    bsMonthIndex: 7, // Mangsir
    bsDay: 29,
    nameEn: 'Yomari Punhi & Udhauli',
    nameNe: 'योमरी पुन्हि र उधौली पर्व',
    greetingEn: 'Shubha Yomari Punhi · Udhauli',
    greetingNe: 'योमरी पुन्हि तथा उधौली पर्वको शुभकामना',
    traditionEn: 'Steamed rice-flour Yomari filled with chaku & sesame in Newa homes alongside Sakela Sili harvest dances by Kirat communities.',
    traditionNe: 'नेवाः बस्तीमा चाकु र तिलको योमरी अनि किरात समुदायमा साकेला सिली र उधौली पर्वको रमाइलो।',
    hashtag: '#YomariPunhi',
    folkBeatId: 'dhime_newari',
    recommendedGiftId: 'g_yomari',
    palette: { maroon: '#5E1328', mustard: '#EAB308', green: '#188C48' },
  },
];

function computeBsDayOrdinal(year: number, monthIndex: number, day: number): number {
  const startYear = Math.min(year, 2082);
  let total = 0;
  for (let y = startYear; y < year; y += 1) {
    const daysArr = BS_MONTH_DAYS[y] ?? BS_MONTH_DAYS[2083];
    total += daysArr.reduce((acc, d) => acc + d, 0);
  }
  const currentArr = BS_MONTH_DAYS[year] ?? BS_MONTH_DAYS[2083];
  for (let m = 0; m < monthIndex; m += 1) {
    total += currentArr[m] ?? 30;
  }
  return total + day;
}

export function getUpcomingNepaliFestivals(date: Date = new Date()): UpcomingNepaliFestival[] {
  const currentBs = convertAdToBs(date);
  const todayOrd = computeBsDayOrdinal(currentBs.year, currentBs.monthIndex, currentBs.day);

  return NEPALI_FESTIVE_EVENTS.map((ev) => {
    let targetYear = currentBs.year;
    if (
      ev.bsMonthIndex < currentBs.monthIndex ||
      (ev.bsMonthIndex === currentBs.monthIndex && ev.bsDay < currentBs.day)
    ) {
      targetYear += 1;
    }
    const targetOrd = computeBsDayOrdinal(targetYear, ev.bsMonthIndex, ev.bsDay);
    const daysUntil = Math.max(0, targetOrd - todayOrd);
    const monthNameEn = BS_MONTHS_EN[ev.bsMonthIndex] ?? 'Baisakh';
    const monthNameNe = BS_MONTHS_NE[ev.bsMonthIndex] ?? 'वैशाख';

    return {
      ...ev,
      nextBsYear: targetYear,
      daysUntil,
      bsDateFormattedEn: `${ev.bsDay} ${monthNameEn} ${targetYear} BS`,
      bsDateFormattedNe: `${toNepaliDigits(ev.bsDay)} ${monthNameNe} ${toNepaliDigits(targetYear)} वि.सं.`,
    };
  }).sort((a, b) => a.daysUntil - b.daysUntil);
}

export interface DynamicFestiveGreeting {
  headline: string;
  subline: string;
  festival: UpcomingNepaliFestival;
  isExactFestivalDay: boolean;
  isFestiveWindow: boolean;
}

export function getDynamicFestiveGreeting(
  locale: I18nLocale,
  date: Date = new Date()
): DynamicFestiveGreeting {
  const isNepaliFamily = locale !== 'en';
  const upcoming = getUpcomingNepaliFestivals(date);
  const next = upcoming[0];
  const shortNameEn = next.nameEn.split(' (')[0].split(' &')[0];
  const shortNameNe = next.nameNe.split(' (')[0].split(' र')[0];
  const bsFormatted = formatBikramSambatDate(locale, date);

  if (next.daysUntil === 0) {
    return {
      headline: isNepaliFamily
        ? `नमस्ते! शुभ ${shortNameNe}!`
        : `Namaste! Happy ${shortNameEn}!`,
      subline: `${bsFormatted} · ${isNepaliFamily ? next.greetingNe : next.greetingEn}`,
      festival: next,
      isExactFestivalDay: true,
      isFestiveWindow: true,
    };
  }

  if (next.daysUntil <= 15) {
    return {
      headline: isNepaliFamily
        ? `नमस्ते! शुभ ${shortNameNe}को उत्सव!`
        : `Namaste! Happy ${shortNameEn} Season!`,
      subline: isNepaliFamily
        ? `${bsFormatted} · ${shortNameNe} आउन ${toNepaliDigits(next.daysUntil)} दिन बाँकी`
        : `${bsFormatted} · ${shortNameEn} in ${next.daysUntil} ${next.daysUntil === 1 ? 'day' : 'days'}`,
      festival: next,
      isExactFestivalDay: false,
      isFestiveWindow: true,
    };
  }

  const timeCtx = getNepaliTimeContext(locale, date);
  return {
    headline: isNepaliFamily
      ? `नमस्ते! ${timeCtx.greeting} — ${shortNameNe} नजिकिँदै!`
      : `Namaste! ${timeCtx.greeting} — ${shortNameEn} Ahead!`,
    subline: isNepaliFamily
      ? `${bsFormatted} · ${next.bsDateFormattedNe} (${toNepaliDigits(next.daysUntil)} दिन)`
      : `${bsFormatted} · ${next.bsDateFormattedEn} (In ${next.daysUntil} days)`,
    festival: next,
    isExactFestivalDay: false,
    isFestiveWindow: false,
  };
}

