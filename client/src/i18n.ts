import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import zhCN from './locales/zh-CN';
import enUS from './locales/en-US';
import { subsystemEnUS, subsystemZhCN } from './locales/subsystem-i18n';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const mergeMissing = (
  base: Record<string, unknown>,
  extra: Record<string, unknown>,
) => {
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(extra)) {
    if (Object.prototype.hasOwnProperty.call(merged, key)) {
      const baseValue = merged[key];
      if (isPlainObject(baseValue) && isPlainObject(value)) {
        merged[key] = mergeMissing(baseValue, value);
      }
      continue;
    }
    merged[key] = value;
  }
  return merged;
};

const zhTranslation = mergeMissing(
  zhCN as Record<string, unknown>,
  subsystemZhCN as Record<string, unknown>,
);
const enTranslation = mergeMissing(
  enUS as Record<string, unknown>,
  subsystemEnUS as Record<string, unknown>,
);

const resources = {
  'zh-CN': {
    translation: zhTranslation,
  },
  'en-US': {
    translation: enTranslation,
  },
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    lng: localStorage.getItem('language') || 'zh-CN',
    fallbackLng: 'zh-CN',
    interpolation: {
      escapeValue: false
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage']
    }
  });

export default i18n;
