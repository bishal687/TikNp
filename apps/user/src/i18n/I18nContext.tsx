import React, { createContext, useCallback, useContext, useEffect, useMemo } from 'react';
import enDict from './locales/en.json';
import neDict from './locales/ne.json';
import {
  BHO_OVERRIDES,
  MAI_OVERRIDES,
  TAM_OVERRIDES,
  THL_OVERRIDES,
} from './locales/regionalOverrides';
import {
  ALL_APP_LANGUAGES,
  AppLanguageOption,
  ENGLISH_LANGUAGE_OPTION,
  REGISTERED_I18N_LOCALES,
  findLanguageByCode,
  formatLanguageLabel,
  resolveLanguageOption,
} from './nepalLanguages';

/**
 * Registered i18n locales ordered by prevalence in Nepal alongside English:
 * 'ne' (Nepali), 'mai' (Maithili), 'bho' (Bhojpuri), 'thl' (Tharu), 'tam' (Tamang), 'en' (English)
 */
export type I18nLocale = (typeof REGISTERED_I18N_LOCALES)[number];
export type I18nDict = typeof enDict;

const baseNeDict: I18nDict = neDict as I18nDict;

export const DICTIONARIES: Record<I18nLocale, I18nDict> = {
  ne: baseNeDict,
  mai: { ...baseNeDict, ...MAI_OVERRIDES },
  bho: { ...baseNeDict, ...BHO_OVERRIDES },
  thl: { ...baseNeDict, ...THL_OVERRIDES },
  tam: { ...baseNeDict, ...TAM_OVERRIDES },
  en: enDict,
};

export function resolveLocaleFromLanguage(language?: string): I18nLocale {
  const option = resolveLanguageOption(language);
  if (option.code === 'en') return 'en';
  if ((REGISTERED_I18N_LOCALES as readonly string[]).includes(option.code)) {
    return option.code as I18nLocale;
  }
  return option.uiBase === 'en' ? 'en' : 'ne';
}

export function formatTemplate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    template
  );
}

interface I18nContextValue {
  locale: I18nLocale;
  isNe: boolean;
  language: string;
  languageCode: string;
  activeLanguageOption: AppLanguageOption;
  languages: AppLanguageOption[];
  registeredLocales: readonly I18nLocale[];
  dict: I18nDict;
  t: I18nDict;
  tf: (key: keyof I18nDict, vars?: Record<string, string | number>) => string;
  formatT: (template: string, vars: Record<string, string | number>) => string;
  setLocale: (next: I18nLocale) => void;
  setLanguage: (languageString: string) => void;
  setLanguageCode: (code: string) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{
  language?: string;
  onChangeLanguage?: (nextLanguage: string) => void;
  children: React.ReactNode;
}> = ({ language = 'English (Nepal)', onChangeLanguage, children }) => {
  const activeLanguageOption = useMemo(() => resolveLanguageOption(language), [language]);
  const locale = useMemo(() => resolveLocaleFromLanguage(language), [language]);
  const languageCode = activeLanguageOption.code;
  const isNe = locale !== 'en';
  const dict = DICTIONARIES[locale];

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', activeLanguageOption.bcp47);
      document.documentElement.setAttribute('data-locale', locale);
      document.documentElement.setAttribute('data-nepali-ui', isNe ? 'true' : 'false');
    }
  }, [activeLanguageOption.bcp47, isNe, locale]);

  const setLocale = useCallback(
    (next: I18nLocale) => {
      const target = findLanguageByCode(next);
      onChangeLanguage?.(formatLanguageLabel(target));
    },
    [onChangeLanguage]
  );

  const setLanguage = useCallback(
    (languageString: string) => {
      onChangeLanguage?.(languageString);
    },
    [onChangeLanguage]
  );

  const setLanguageCode = useCallback(
    (code: string) => {
      const target = findLanguageByCode(code);
      onChangeLanguage?.(formatLanguageLabel(target));
    },
    [onChangeLanguage]
  );

  const tf = useCallback(
    (key: keyof I18nDict, vars?: Record<string, string | number>): string => {
      const base = dict[key] ?? enDict[key] ?? String(key);
      return vars ? formatTemplate(base, vars) : base;
    },
    [dict]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      isNe,
      language,
      languageCode,
      activeLanguageOption,
      languages: ALL_APP_LANGUAGES,
      registeredLocales: REGISTERED_I18N_LOCALES,
      dict,
      t: dict,
      tf,
      formatT: formatTemplate,
      setLocale,
      setLanguage,
      setLanguageCode,
    }),
    [
      activeLanguageOption,
      dict,
      isNe,
      language,
      languageCode,
      locale,
      setLanguage,
      setLanguageCode,
      setLocale,
      tf,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      locale: 'en',
      isNe: false,
      language: 'English (Nepal)',
      languageCode: 'en',
      activeLanguageOption: ENGLISH_LANGUAGE_OPTION,
      languages: ALL_APP_LANGUAGES,
      registeredLocales: REGISTERED_I18N_LOCALES,
      dict: enDict,
      t: enDict,
      tf: (key, vars) => (vars ? formatTemplate(enDict[key], vars) : enDict[key]),
      formatT: formatTemplate,
      setLocale: () => {},
      setLanguage: () => {},
      setLanguageCode: () => {},
    };
  }
  return ctx;
}

export const useTranslation = useI18n;
export { enDict, neDict };
