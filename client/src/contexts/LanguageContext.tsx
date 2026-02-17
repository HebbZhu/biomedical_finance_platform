import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Language = "zh" | "en";

type Dict = Record<string, string>;

const TRANSLATIONS: Record<Language, Dict> = {
  zh: {
    "nav.project_monitor": "项目监控",
    "nav.analytics": "数据分析",
    "nav.settings": "系统设置",
    "brand.tagline": "生物医药智能估值平台",

    "settings.title": "系统设置",
    "settings.subtitle": "管理你的偏好设置，以及证据库与参数审核。",
    "settings.preferences": "偏好设置",
    "settings.language": "语言",

    "common.zh": "中文",
    "common.en": "English",
    "common.cancel": "取消",
    "common.confirm_run": "确认并运行",
    "common.sources": "来源",
    "common.models": "模型",
    "common.enabled": "启用",
    "common.disabled": "禁用",

    "analysis.confirm.title": "确认外部查询",
    "analysis.confirm.desc": "这将调用外部搜索接口与大模型。仅在你接受成本与数据访问后继续。"
  },
  en: {
    "nav.project_monitor": "Project Monitor",
    "nav.analytics": "Analytics",
    "nav.settings": "Settings",
    "brand.tagline": "Bio-pharma intelligent valuation platform",

    "settings.title": "Settings",
    "settings.subtitle": "Manage preferences, evidence library, and parameter review.",
    "settings.preferences": "Preferences",
    "settings.language": "Language",

    "common.zh": "中文",
    "common.en": "English",
    "common.cancel": "Cancel",
    "common.confirm_run": "Confirm & Run",
    "common.sources": "Sources",
    "common.models": "Models",
    "common.enabled": "enabled",
    "common.disabled": "disabled",

    "analysis.confirm.title": "Confirm External Queries",
    "analysis.confirm.desc":
      "This will call external search endpoints and models. Proceed only if you accept cost and data access."
  }
};

type LanguageContextValue = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  formatDate: (input: string | number | Date) => string;
  formatUsdMillions: (usd: number | null | undefined, fractionDigits?: number) => string;
  millionUnit: string;
  millionSharesUnit: string;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("zh");

  useEffect(() => {
    const saved = localStorage.getItem("preferred_language");
    if (saved === "zh" || saved === "en") {
      setLanguage(saved);
      return;
    }

    // If no preference saved, follow browser language.
    const nav = (navigator.language || "").toLowerCase();
    if (nav.startsWith("zh")) setLanguage("zh");
  }, []);

  useEffect(() => {
    localStorage.setItem("preferred_language", language);
    // Keep document language in sync for accessibility / IME behavior.
    document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
  }, [language]);

  const value = useMemo<LanguageContextValue>(() => {
    const dict = TRANSLATIONS[language] ?? TRANSLATIONS.en;
    const locale = language === "zh" ? "zh-CN" : "en-US";
    const millionUnit = language === "zh" ? "百万" : "M";
    const millionSharesUnit = language === "zh" ? "百万股" : "Million Shares";
    return {
      language,
      setLanguage,
      t: (key: string, fallback?: string) => dict[key] ?? fallback ?? key,
      formatDate: (input: string | number | Date) => new Date(input).toLocaleDateString(locale),
      formatUsdMillions: (usd: number | null | undefined, fractionDigits = 1) => {
        if (usd == null || !Number.isFinite(usd)) return "-";
        const value = (usd / 1_000_000).toFixed(fractionDigits);
        return `$${value}${millionUnit}`;
      },
      millionUnit,
      millionSharesUnit
    };
  }, [language]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within a LanguageProvider");
  return ctx;
}
