import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import zhCN from './locales/zh-CN';
import enUS from './locales/en-US';
import { subsystemEnUS, subsystemZhCN } from './locales/subsystem-i18n';

type TranslationTree = Record<string, unknown>;

const isRecord = (value: unknown): value is TranslationTree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const deepMergeTranslations = (
  base: TranslationTree,
  overrides: TranslationTree,
): TranslationTree => {
  const merged: TranslationTree = { ...base };

  for (const [key, value] of Object.entries(overrides)) {
    if (isRecord(value) && isRecord(merged[key])) {
      merged[key] = deepMergeTranslations(merged[key] as TranslationTree, value);
      continue;
    }
    merged[key] = value;
  }

  return merged;
};

const zhCNTranslation = deepMergeTranslations(
  zhCN as TranslationTree,
  subsystemZhCN as TranslationTree,
);
const enUSTranslation = deepMergeTranslations(
  enUS as TranslationTree,
  subsystemEnUS as TranslationTree,
);

const resources = {
  'zh-CN': {
    translation: zhCNTranslation
  },
  'en-US': {
    translation: enUSTranslation
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: localStorage.getItem('language') || 'zh-CN',
    fallbackLng: 'zh-CN',
    supportedLngs: ['zh-CN', 'en-US'],
    nonExplicitSupportedLngs: false,
    load: 'currentOnly',
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    }
  });

export default i18n;
