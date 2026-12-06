export type LanguageFamily =
  | 'Indo-Aryan'
  | 'Sino-Tibetan'
  | 'Austro-Asiatic'
  | 'Dravidian'
  | 'Language Isolate'
  | 'International';

export interface AppLanguageOption {
  code: string;
  bcp47: string;
  name: string;
  nativeName: string;
  speakers2021: number;
  sharePct: string;
  family: LanguageFamily;
  uiBase: 'en' | 'ne';
  greeting: string;
  censusRank?: number;
}

export const ENGLISH_LANGUAGE_OPTION: AppLanguageOption = {
  code: 'en',
  bcp47: 'en',
  name: 'English',
  nativeName: 'English (Nepal)',
  speakers2021: 0,
  sharePct: 'Global',
  family: 'International',
  uiBase: 'en',
  greeting: 'Namaste',
};

/**
 * Nepal's local languages ordered descending by mother-tongue speaker population
 * from the 2021 National Population and Housing Census of Nepal (National Statistics Office).
 */
const RAW_NEPAL_LOCAL_LANGUAGES: Omit<AppLanguageOption, 'censusRank' | 'uiBase'>[] = [
  { code: 'ne', bcp47: 'ne', name: 'Nepali', nativeName: 'नेपाली', speakers2021: 13084457, sharePct: '44.86%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'mai', bcp47: 'mai', name: 'Maithili', nativeName: 'मैथिली', speakers2021: 3222389, sharePct: '11.05%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'bho', bcp47: 'bho', name: 'Bhojpuri', nativeName: 'भोजपुरी', speakers2021: 1820795, sharePct: '6.24%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'thl', bcp47: 'thl', name: 'Tharu', nativeName: 'थारू', speakers2021: 1714091, sharePct: '5.88%', family: 'Indo-Aryan', greeting: 'राम राम' },
  { code: 'tam', bcp47: 'tam', name: 'Tamang', nativeName: 'तामाङ', speakers2021: 1423075, sharePct: '4.88%', family: 'Sino-Tibetan', greeting: 'ल्हास्सो फ्याफुल्ला' },
  { code: 'bjj', bcp47: 'bjj', name: 'Bajjika', nativeName: 'बज्जिका', speakers2021: 1133764, sharePct: '3.89%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'awa', bcp47: 'awa', name: 'Awadhi', nativeName: 'अवधी', speakers2021: 864276, sharePct: '2.96%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'new', bcp47: 'new', name: 'Nepal Bhasa (Newari)', nativeName: 'नेपाल भाषा (नेवारी)', speakers2021: 863380, sharePct: '2.96%', family: 'Sino-Tibetan', greeting: 'ज्वजलपा' },
  { code: 'mgp', bcp47: 'mgp', name: 'Magar Dhut', nativeName: 'मगर ढुट', speakers2021: 810315, sharePct: '2.78%', family: 'Sino-Tibetan', greeting: 'झोर्ले' },
  { code: 'dty', bcp47: 'dty', name: 'Doteli', nativeName: 'डोटेली', speakers2021: 494864, sharePct: '1.70%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'ur', bcp47: 'ur', name: 'Urdu', nativeName: 'उर्दू', speakers2021: 413785, sharePct: '1.42%', family: 'Indo-Aryan', greeting: 'आदाब' },
  { code: 'lif', bcp47: 'lif', name: 'Yakthung / Limbu', nativeName: 'याक्थुङ / लिम्बू', speakers2021: 350436, sharePct: '1.20%', family: 'Sino-Tibetan', greeting: 'सेवारो' },
  { code: 'gvr', bcp47: 'gvr', name: 'Gurung (Tamu Kyi)', nativeName: 'गुरुङ (तमु क्यी)', speakers2021: 328074, sharePct: '1.12%', family: 'Sino-Tibetan', greeting: 'छ्याजालो' },
  { code: 'mag', bcp47: 'mag', name: 'Magahi', nativeName: 'मगही', speakers2021: 230117, sharePct: '0.79%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'btd', bcp47: 'btd', name: 'Baitadeli', nativeName: 'बैतडेली', speakers2021: 152666, sharePct: '0.52%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'acm', bcp47: 'acm', name: 'Achhami', nativeName: 'अछामी', speakers2021: 141444, sharePct: '0.48%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'bap', bcp47: 'bap', name: 'Bantawa', nativeName: 'बान्तावा', speakers2021: 138003, sharePct: '0.47%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'rjs', bcp47: 'rjs', name: 'Rajbanshi', nativeName: 'राजवंशी', speakers2021: 130163, sharePct: '0.45%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'xsr', bcp47: 'xsr', name: 'Sherpa', nativeName: 'शेर्पा', speakers2021: 117896, sharePct: '0.40%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'bjg', bcp47: 'bjg', name: 'Bajhangi', nativeName: 'बझाङी', speakers2021: 99631, sharePct: '0.34%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'hi', bcp47: 'hi', name: 'Hindi', nativeName: 'हिन्दी', speakers2021: 98399, sharePct: '0.34%', family: 'Indo-Aryan', greeting: 'नमस्ते' },
  { code: 'kjl', bcp47: 'kjl', name: 'Magar Kham', nativeName: 'मगर खाम', speakers2021: 91753, sharePct: '0.31%', family: 'Sino-Tibetan', greeting: 'झोर्ले' },
  { code: 'cdh', bcp47: 'cdh', name: 'Chamling', nativeName: 'चाम्लिङ', speakers2021: 89037, sharePct: '0.31%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'rth', bcp47: 'rth', name: 'Rana Tharu', nativeName: 'राना थारू', speakers2021: 77766, sharePct: '0.27%', family: 'Indo-Aryan', greeting: 'राम राम' },
  { code: 'cdm', bcp47: 'cdm', name: 'Chepang', nativeName: 'चेपाङ', speakers2021: 58392, sharePct: '0.20%', family: 'Sino-Tibetan', greeting: 'जोहार' },
  { code: 'bjr', bcp47: 'bjr', name: 'Bajureli', nativeName: 'बाजुलेली', speakers2021: 56486, sharePct: '0.19%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'sat', bcp47: 'sat', name: 'Santali', nativeName: 'सन्थाली', speakers2021: 53677, sharePct: '0.18%', family: 'Austro-Asiatic', greeting: 'जोहार' },
  { code: 'dhw', bcp47: 'dhw', name: 'Danuwar', nativeName: 'दनुवार', speakers2021: 49992, sharePct: '0.17%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'drc', bcp47: 'drc', name: 'Darchuleli', nativeName: 'दार्चुलेली', speakers2021: 45649, sharePct: '0.16%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'kux', bcp47: 'kux', name: 'Uranw (Kurux)', nativeName: 'उराँव', speakers2021: 38873, sharePct: '0.13%', family: 'Dravidian', greeting: 'जोहार' },
  { code: 'kle', bcp47: 'kle', name: 'Kulung', nativeName: 'कुलुङ', speakers2021: 37912, sharePct: '0.13%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'anp', bcp47: 'anp', name: 'Angika', nativeName: 'अंगिका', speakers2021: 35952, sharePct: '0.12%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'mjz', bcp47: 'mjz', name: 'Majhi', nativeName: 'माझी', speakers2021: 32917, sharePct: '0.11%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'suz', bcp47: 'suz', name: 'Sunuwar (Koinch)', nativeName: 'सुनुवार (कोइँच)', speakers2021: 32708, sharePct: '0.11%', family: 'Sino-Tibetan', greeting: 'सेवारो' },
  { code: 'thf', bcp47: 'thf', name: 'Thami (Thangmi)', nativeName: 'थामी (थाङ्मी)', speakers2021: 26805, sharePct: '0.09%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'tdh', bcp47: 'tdh', name: 'Thulung', nativeName: 'थुलुङ', speakers2021: 24405, sharePct: '0.08%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'ghe', bcp47: 'ghe', name: 'Ghale', nativeName: 'घले', speakers2021: 23049, sharePct: '0.08%', family: 'Sino-Tibetan', greeting: 'छ्याजालो' },
  { code: 'rav', bcp47: 'rav', name: 'Sampang', nativeName: 'साम्पाङ', speakers2021: 21597, sharePct: '0.07%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'dhm', bcp47: 'dhm', name: 'Dhimal', nativeName: 'धिमाल', speakers2021: 20583, sharePct: '0.07%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'tjp', bcp47: 'tjp', name: 'Tajpuriya', nativeName: 'ताजपुरिया', speakers2021: 20349, sharePct: '0.07%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'kzl', bcp47: 'kzl', name: 'Kumal', nativeName: 'कुमाल', speakers2021: 18435, sharePct: '0.06%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'klr', bcp47: 'klr', name: 'Khaling', nativeName: 'खालिङ', speakers2021: 16514, sharePct: '0.06%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'wme', bcp47: 'wme', name: 'Wambule', nativeName: 'वाम्बुले', speakers2021: 15285, sharePct: '0.05%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'bhj', bcp47: 'bhj', name: 'Bahing (Bayung)', nativeName: 'बाहिङ', speakers2021: 14449, sharePct: '0.05%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'ybh', bcp47: 'ybh', name: 'Yakkha', nativeName: 'याक्खा', speakers2021: 14241, sharePct: '0.05%', family: 'Sino-Tibetan', greeting: 'सेवारो' },
  { code: 'byh', bcp47: 'byh', name: 'Bhujel', nativeName: 'भुजेल', speakers2021: 13086, sharePct: '0.04%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'bht', bcp47: 'bht', name: 'Bhote', nativeName: 'भोटे', speakers2021: 12895, sharePct: '0.04%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'dry', bcp47: 'dry', name: 'Darai', nativeName: 'दराई', speakers2021: 12156, sharePct: '0.04%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'ybi', bcp47: 'ybi', name: 'Yamphu', nativeName: 'याम्फु', speakers2021: 10744, sharePct: '0.04%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'khl', bcp47: 'khl', name: 'Hyolmo (Yolmo)', nativeName: 'ह्योल्मो', speakers2021: 9658, sharePct: '0.03%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'dus', bcp47: 'dus', name: 'Dumi', nativeName: 'दुमी', speakers2021: 8638, sharePct: '0.03%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'bmj', bcp47: 'bmj', name: 'Bote', nativeName: 'बोटे', speakers2021: 7687, sharePct: '0.03%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'pum', bcp47: 'pum', name: 'Puma', nativeName: 'पुमा', speakers2021: 6763, sharePct: '0.02%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'jul', bcp47: 'jul', name: 'Jirel', nativeName: 'जिरेल', speakers2021: 6031, sharePct: '0.02%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'phr', bcp47: 'phr', name: 'Pahari', nativeName: 'पहरी', speakers2021: 5946, sharePct: '0.02%', family: 'Sino-Tibetan', greeting: 'ज्वजलपा' },
  { code: 'mch', bcp47: 'mch', name: 'Meche', nativeName: 'मेचे', speakers2021: 5193, sharePct: '0.02%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'dlk', bcp47: 'dlk', name: 'Dailekhi', nativeName: 'दैलेखी', speakers2021: 4989, sharePct: '0.02%', family: 'Indo-Aryan', greeting: 'नमस्कार' },
  { code: 'chx', bcp47: 'chx', name: 'Chhantyal', nativeName: 'छन्त्याल', speakers2021: 4282, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'छ्याजालो' },
  { code: 'rji', bcp47: 'rji', name: 'Raji', nativeName: 'राजी', speakers2021: 4247, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'ths', bcp47: 'ths', name: 'Thakali', nativeName: 'थकाली', speakers2021: 4220, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'फ्याफुल्ला' },
  { code: 'lep', bcp47: 'lep', name: 'Lepcha', nativeName: 'लेप्चा', speakers2021: 3578, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'खामरी' },
  { code: 'kwt', bcp47: 'kwt', name: 'Kewarat (Kewat)', nativeName: 'केवरत (केवट)', speakers2021: 3469, sharePct: '0.01%', family: 'Indo-Aryan', greeting: 'प्रणाम' },
  { code: 'dre', bcp47: 'dre', name: 'Dolpali', nativeName: 'डोल्पाली', speakers2021: 3244, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'mug', bcp47: 'mug', name: 'Mugali', nativeName: 'मुगाली', speakers2021: 2834, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'टाशी देलेक' },
  { code: 'bee', bcp47: 'bee', name: 'Byansi', nativeName: 'ब्याँसी', speakers2021: 1706, sharePct: '0.01%', family: 'Sino-Tibetan', greeting: 'सेवा' },
  { code: 'xis', bcp47: 'xis', name: 'Kisan', nativeName: 'किसान', speakers2021: 1479, sharePct: '0.01%', family: 'Dravidian', greeting: 'जोहार' },
  { code: 'rau', bcp47: 'rau', name: 'Raute (Khamchi)', nativeName: 'राउटे', speakers2021: 741, sharePct: '<0.01%', family: 'Sino-Tibetan', greeting: 'नमस्कार' },
  { code: 'kgg', bcp47: 'kgg', name: 'Kusunda', nativeName: 'कुसुन्डा', speakers2021: 23, sharePct: '<0.01%', family: 'Language Isolate', greeting: 'नमस्कार' },
];

export const NEPAL_LOCAL_LANGUAGES: AppLanguageOption[] = [...RAW_NEPAL_LOCAL_LANGUAGES]
  .sort((a, b) => b.speakers2021 - a.speakers2021)
  .map((item, idx) => ({
    ...item,
    uiBase: 'ne',
    censusRank: idx + 1,
  }));

export const REGISTERED_I18N_LOCALES = ['ne', 'mai', 'bho', 'thl', 'tam', 'en'] as const;

export const ALL_APP_LANGUAGES: AppLanguageOption[] = [
  ENGLISH_LANGUAGE_OPTION,
  ...NEPAL_LOCAL_LANGUAGES,
];

const CODE_ALIASES: Record<string, string> = {
  thr: 'thl',
  taj: 'tam',
};

export function formatSpeakerCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

export function formatLanguageLabel(option: AppLanguageOption): string {
  if (option.code === 'en') {
    return option.nativeName;
  }
  return `${option.nativeName} (${option.name})`;
}

export function findLanguageByCode(code?: string): AppLanguageOption {
  if (!code) return ENGLISH_LANGUAGE_OPTION;
  const raw = code.trim().toLowerCase();
  const normalized = CODE_ALIASES[raw] ?? raw;
  return (
    ALL_APP_LANGUAGES.find((item) => item.code.toLowerCase() === normalized) ??
    ENGLISH_LANGUAGE_OPTION
  );
}

export function resolveLanguageOption(language?: string): AppLanguageOption {
  if (!language) return ENGLISH_LANGUAGE_OPTION;
  const trimmed = language.trim();
  const lower = trimmed.toLowerCase();

  if (
    lower === 'en' ||
    lower === 'english' ||
    lower === 'english (nepal)' ||
    lower.startsWith('english')
  ) {
    return ENGLISH_LANGUAGE_OPTION;
  }

  const byCode = ALL_APP_LANGUAGES.find((item) => item.code.toLowerCase() === lower);
  if (byCode) return byCode;

  const byExact = ALL_APP_LANGUAGES.find(
    (item) =>
      formatLanguageLabel(item).toLowerCase() === lower ||
      item.name.toLowerCase() === lower ||
      item.nativeName.toLowerCase() === lower
  );
  if (byExact) return byExact;

  const bySubstring = NEPAL_LOCAL_LANGUAGES.find(
    (item) =>
      lower.includes(item.name.toLowerCase()) ||
      lower.includes(item.nativeName.toLowerCase())
  );
  if (bySubstring) return bySubstring;

  if (lower.includes('नेपाली') || lower.includes('nepali')) {
    return NEPAL_LOCAL_LANGUAGES[0];
  }

  return ENGLISH_LANGUAGE_OPTION;
}
