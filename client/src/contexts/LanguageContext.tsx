import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";

export type Language = "zh-CN" | "en-US";

type LanguageContextValue = {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, fallback?: string) => string;
  formatDate: (input: string | number | Date) => string;
  formatUsdMillions: (
    usd: number | null | undefined,
    fractionDigits?: number,
  ) => string;
  millionUnit: string;
  millionSharesUnit: string;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(
  undefined,
);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { t, i18n } = useTranslation();

  const language = useMemo<Language>(() => {
    const lang = i18n.language;
    return lang.startsWith("zh") ? "zh-CN" : "en-US";
  }, [i18n.language]);

  const setLanguage = useCallback(
    (lang: Language) => {
      void i18n.changeLanguage(lang);
      localStorage.setItem("language", lang);
    },
    [i18n],
  );

  const value = useMemo<LanguageContextValue>(() => {
    const millionUnit = t(
      "i18n.millionUnit",
      language === "zh-CN" ? "百万" : "M",
    );
    const millionSharesUnit = t(
      "i18n.millionSharesUnit",
      language === "zh-CN" ? "百万股" : "Million Shares",
    );

    return {
      language,
      setLanguage,
      t: (key: string, fallback?: string) =>
        t(key, { defaultValue: fallback || key }),
      formatDate: (input: string | number | Date) =>
        new Date(input).toLocaleDateString(language),
      formatUsdMillions: (
        usd: number | null | undefined,
        fractionDigits = 1,
      ) => {
        if (usd == null || !Number.isFinite(usd)) return "-";
        const value = (usd / 1_000_000).toFixed(fractionDigits);
        return `$${value}${millionUnit}`;
      },
      millionUnit,
      millionSharesUnit,
    };
  }, [language, setLanguage, t]);

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return ctx;
}

