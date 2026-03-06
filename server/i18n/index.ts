﻿﻿﻿﻿﻿﻿﻿﻿import enUS from "./locales/en-US";
import zhCN from "./locales/zh-CN";

export type SupportedLanguage = "zh-CN" | "en-US";

type TranslationTree = {
  [key: string]: string | TranslationTree;
};

const resources: Record<SupportedLanguage, { translation: TranslationTree }> = {
  "zh-CN": {
    translation: zhCN,
  },
  "en-US": {
    translation: enUS,
  },
};

function normalizeLanguage(language?: string): SupportedLanguage {
  if (!language) return "zh-CN";
  return language.startsWith("zh") ? "zh-CN" : "en-US";
}

function getByPath(
  source: TranslationTree,
  keyPath: string,
): string | undefined {
  const keys = keyPath.split(".");
  let current: string | TranslationTree | undefined = source;

  for (const key of keys) {
    if (!current || typeof current === "string") return undefined;
    current = current[key];
  }

  return typeof current === "string" ? current : undefined;
}

export function getTranslation(language: string = "zh-CN"): TranslationTree {
  const locale = normalizeLanguage(language);
  return resources[locale].translation;
}

export function t(key: string, language: string = "zh-CN"): string {
  const translations = getTranslation(language);
  return getByPath(translations, key) ?? key;
}

export function getLanguageFromRequest(req: any): SupportedLanguage {
  const acceptLanguage = req?.headers?.["accept-language"];
  if (typeof acceptLanguage === "string") {
    const languages = acceptLanguage.split(",");
    for (const lang of languages) {
      const locale = lang.split(";")[0]?.trim();
      if (locale === "zh-CN" || locale === "en-US") {
        return locale;
      }
      if (locale?.startsWith("zh")) {
        return "zh-CN";
      }
      if (locale?.startsWith("en")) {
        return "en-US";
      }
    }
  }

  const queryLanguage = req?.query?.language;
  if (typeof queryLanguage === "string") {
    return normalizeLanguage(queryLanguage);
  }

  const bodyLanguage = req?.body?.language;
  if (typeof bodyLanguage === "string") {
    return normalizeLanguage(bodyLanguage);
  }

  return "zh-CN";
}
