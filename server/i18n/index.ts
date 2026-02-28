import zhCN from './locales/zh-CN';
import enUS from './locales/en-US';

const resources = {
  'zh-CN': {
    translation: zhCN
  },
  'en-US': {
    translation: enUS
  }
};

export function getTranslation(language: string = 'zh-CN') {
  const locale = language.startsWith('zh') ? 'zh-CN' : 'en-US';
  return resources[locale]?.translation || resources['zh-CN'].translation;
}

export function t(key: string, language: string = 'zh-CN') {
  const translations = getTranslation(language);
  return translations[key] || key;
}

export function getLanguageFromRequest(req: any): string {
  // 从请求头获取语言
  const acceptLanguage = req.headers['accept-language'];
  if (acceptLanguage) {
    const languages = acceptLanguage.split(',');
    for (const lang of languages) {
      const locale = lang.split(';')[0].trim();
      if (resources[locale]) {
        return locale;
      }
    }
  }
  // 从查询参数获取语言
  if (req.query && req.query.language) {
    const lang = req.query.language as string;
    if (resources[lang]) {
      return lang;
    }
  }
  // 从请求体获取语言
  if (req.body && req.body.language) {
    const lang = req.body.language;
    if (resources[lang]) {
      return lang;
    }
  }
  // 默认语言
  return 'zh-CN';
}
