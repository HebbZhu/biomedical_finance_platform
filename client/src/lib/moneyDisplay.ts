import type { Language } from "@/contexts/LanguageContext";

type NumberInput = number | null | undefined;

const formatNumeric = (
  value: number,
  locale: "zh-CN" | "en-US",
  fractionDigits = 1,
) =>
  value.toLocaleString(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });

export const formatUsdHumanByLanguage = (
  usd: NumberInput,
  language: Language,
  fractionDigits = 1,
) => {
  if (usd == null || !Number.isFinite(usd)) return "-";
  const abs = Math.abs(usd);
  const sign = usd < 0 ? "-" : "";

  if (language === "zh-CN") {
    if (abs >= 100_000_000) {
      return `${sign}$${formatNumeric(abs / 100_000_000, "zh-CN", fractionDigits)}亿`;
    }
    return `${sign}$${formatNumeric(abs / 1_000_000, "zh-CN", fractionDigits)}百万`;
  }

  return `${sign}$${formatNumeric(abs / 1_000_000, "en-US", fractionDigits)}M`;
};

export const formatUsdAxisHumanByLanguage = (usd: number, language: Language) =>
  formatUsdHumanByLanguage(usd, language, 0);
