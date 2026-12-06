import { GiftRarity } from '../types/AVYRA';
import {
  DICTIONARIES,
  formatTemplate,
  I18nDict,
  resolveLocaleFromLanguage,
  useI18n,
} from './I18nContext';

export function isNepaliLanguage(language?: string): boolean {
  return resolveLocaleFromLanguage(language) !== 'en';
}

export const TRANSLATIONS = DICTIONARIES;

export type Translations = I18nDict;

export function getTranslations(language?: string): Translations {
  return TRANSLATIONS[resolveLocaleFromLanguage(language)];
}

export function formatT(template: string, vars: Record<string, string | number>): string {
  return formatTemplate(template, vars);
}

export function translateRarity(rarity: GiftRarity | string, t: Translations): string {
  switch (rarity) {
    case GiftRarity.COMMON:
      return t.rarityCommon;
    case GiftRarity.RARE:
      return t.rarityRare;
    case GiftRarity.EPIC:
      return t.rarityEpic;
    case GiftRarity.LEGENDARY:
      return t.rarityLegendary;
    case GiftRarity.EXCLUSIVE:
      return t.rarityExclusive;
    default:
      return String(rarity);
  }
}

export function translateCategory(category: string, t: Translations): string {
  switch (category) {
    case 'All':
      return t.all;
    case 'Love':
      return t.catLove;
    case 'Nepali Snacks':
      return t.catSnacks;
    case 'Floral & Love':
      return t.catFloral;
    case 'Culture & Music':
      return t.catCulture;
    case 'Luxury & Rides':
      return t.catLuxury;
    case 'Himalayan VIP':
      return t.catVip;
    default:
      return category;
  }
}

export function translateGenre(genre: string, t: Translations): string {
  switch (genre.toLowerCase()) {
    case 'all':
      return t.genreAll;
    case 'travel':
      return t.genreTravel;
    case 'food':
      return t.genreFood;
    case 'music':
      return t.genreMusic;
    case 'comedy':
      return t.genreComedy;
    case 'dance':
      return t.genreDance;
    case 'culture':
      return t.genreCulture;
    case 'gaming':
      return t.genreGaming;
    case 'technology':
      return t.genreTechnology;
    case 'sports':
      return t.genreSports;
    case 'fashion':
      return t.genreFashion;
    case 'lifestyle':
      return t.genreLifestyle;
    default:
      return genre;
  }
}

export function translateFilterPreset(preset: string, t: Translations): string {
  switch (preset) {
    case 'Original':
      return t.filterOriginal;
    case 'Himalayan Glow':
      return t.filterHimalayan;
    case 'Himalayan Crisp':
      return t.filterHimalayanCrisp;
    case 'Pokhara Teal':
      return t.filterPokhara;
    case 'Kathmandu Neon':
      return t.filterKathmandu;
    case 'Warm Chiya':
      return t.filterWarmChiya;
    case 'Everest Mono':
      return t.filterMono;
    case 'Monochrome':
      return t.filterMonochrome;
    default:
      return preset;
  }
}

export function translateNotificationCategory(category: string, t: Translations): string {
  switch (category) {
    case 'All':
      return t.notifCatAll;
    case 'Likes':
      return t.notifCatLikes;
    case 'Comments':
      return t.notifCatComments;
    case 'Followers':
      return t.notifCatFollowers;
    case 'LIVE':
      return t.notifCatLive;
    case 'Mentions':
      return t.notifCatMentions;
    default:
      return category;
  }
}

export function translateVisibility(vis: string, t: Translations): string {
  switch (vis.toLowerCase()) {
    case 'public':
      return t.visPublic;
    case 'friends':
      return t.visFriends;
    case 'private':
      return t.visPrivate;
    default:
      return vis;
  }
}

export function useAVYRAI18n() {
  const {
    t,
    tf,
    isNe,
    locale,
    language,
    languageCode,
    activeLanguageOption,
    languages,
    setLocale,
    setLanguage,
    setLanguageCode,
  } = useI18n();
  return {
    t,
    tf,
    isNe,
    locale,
    language,
    languageCode,
    activeLanguageOption,
    languages,
    setLocale,
    setLanguage,
    setLanguageCode,
  };
}


