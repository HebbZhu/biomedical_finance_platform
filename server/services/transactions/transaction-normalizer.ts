export type TransactionTypeValue =
  | "LICENSE_OUT"
  | "LICENSE_IN"
  | "ACQUISITION"
  | "MERGER"
  | "COLLABORATION"
  | "INVESTMENT";

export type TransactionAssetKindValue =
  | "DRUG"
  | "PLATFORM"
  | "TECHNOLOGY"
  | "PACKAGE"
  | "OTHER";

const normalize = (value: unknown): string => String(value ?? "").trim();

export const splitParties = (value: unknown): string[] => {
  const raw = normalize(value);
  if (!raw) return [];
  return raw
    .split(/[;；、,/|]/)
    .map((item) => normalize(item))
    .filter(Boolean);
};

export const parseAmountValue = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = normalize(value);
  const cleaned = text.replace(/[,，]/g, "");
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

export const inferTransactionType = (
  type1: unknown,
  type2: unknown,
  dealName: unknown,
): TransactionTypeValue => {
  const text = `${normalize(type1)} ${normalize(type2)} ${normalize(dealName)}`.toLowerCase();

  if (/(并购|收购|acquisition)/i.test(text)) return "ACQUISITION";
  if (/(合并|merger)/i.test(text)) return "MERGER";
  if (/(投资|融资|investment|venture)/i.test(text)) return "INVESTMENT";
  if (/(许可|授权|license)/i.test(text)) return "LICENSE_OUT";
  if (/(合作|协作|co-?development|collaboration)/i.test(text))
    return "COLLABORATION";

  return "COLLABORATION";
};

export type AmountNormalizationResult = {
  rawText: string;
  rawValue: number | null;
  rawCurrency: string | null;
  rawUnit: string | null;
  millionUsd: number | null;
  fxRateToUsd: number | null;
  confidence: "high" | "medium" | "low";
};

type CurrencyCode = "USD" | "CNY" | "EUR" | "GBP" | "JPY";

type AmountNormalizeInput = {
  value: unknown;
  defaultCurrency?: CurrencyCode;
  defaultUnit?: "million";
  fxRateToUsd?: Partial<Record<CurrencyCode, number>>;
};

const CURRENCY_PATTERNS: Array<[CurrencyCode, RegExp]> = [
  ["USD", /(usd|美元|\$|美金)/i],
  ["CNY", /(cny|rmb|人民币|元|￥)/i],
  ["EUR", /(eur|欧元|€)/i],
  ["GBP", /(gbp|英镑|£)/i],
  ["JPY", /(jpy|日元)/i],
];

const DEFAULT_FX_RATE_TO_USD: Record<CurrencyCode, number> = {
  USD: 1,
  CNY: 1 / 7.2,
  EUR: 1.08,
  GBP: 1.27,
  JPY: 0.0067,
};

const detectCurrency = (
  raw: string,
  fallback: CurrencyCode = "USD",
): CurrencyCode => {
  for (const [code, pattern] of CURRENCY_PATTERNS) {
    if (pattern.test(raw)) return code;
  }
  return fallback;
};

const detectUnitMultiplierToMillion = (raw: string): number => {
  const text = raw.toLowerCase();
  if (/(十亿|billion|\bb\b)/i.test(text)) return 1000;
  if (/(亿)/.test(text)) return 100;
  if (/(千万)/.test(text)) return 10;
  if (/(百万|million|\bm\b)/i.test(text)) return 1;
  if (/(万)/.test(text)) return 0.01;
  if (/(千|thousand|\bk\b)/i.test(text)) return 0.001;
  return 1;
};

const extractFirstNumber = (raw: string): number | null => {
  if (!raw) return null;
  const cleaned = raw.replace(/[,，]/g, "");
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const parsed = Number.parseFloat(match[0]);
  return Number.isFinite(parsed) ? parsed : null;
};

const toRound6 = (value: number | null): number | null => {
  if (value == null) return null;
  return Number(value.toFixed(6));
};

export const normalizeAmountToMillionUsd = (
  input: AmountNormalizeInput,
): AmountNormalizationResult => {
  const rawText = normalize(input.value);
  if (!rawText) {
    return {
      rawText: "",
      rawValue: null,
      rawCurrency: input.defaultCurrency ?? "USD",
      rawUnit: input.defaultUnit ?? "million",
      millionUsd: null,
      fxRateToUsd: null,
      confidence: "low",
    };
  }

  const rawValue =
    typeof input.value === "number" && Number.isFinite(input.value)
      ? input.value
      : extractFirstNumber(rawText);
  const rawCurrency = detectCurrency(rawText, input.defaultCurrency ?? "USD");
  const fxRateToUsd = (input.fxRateToUsd?.[rawCurrency] ??
    DEFAULT_FX_RATE_TO_USD[rawCurrency]) as number;
  const unitMultiplierToMillion = detectUnitMultiplierToMillion(rawText);
  const rawUnit = unitMultiplierToMillion === 1 ? "million" : "mixed";

  if (rawValue == null || !Number.isFinite(rawValue)) {
    return {
      rawText,
      rawValue: null,
      rawCurrency,
      rawUnit,
      millionUsd: null,
      fxRateToUsd: null,
      confidence: "low",
    };
  }

  const millionOriginal = rawValue * unitMultiplierToMillion;
  const millionUsd = millionOriginal * fxRateToUsd;
  const confidence =
    rawCurrency === "USD" && unitMultiplierToMillion === 1
      ? "high"
      : rawCurrency === "USD" || unitMultiplierToMillion !== 1
        ? "medium"
        : "low";

  return {
    rawText,
    rawValue: toRound6(rawValue),
    rawCurrency,
    rawUnit,
    millionUsd: toRound6(millionUsd),
    fxRateToUsd: toRound6(fxRateToUsd),
    confidence,
  };
};

const normalizeAssetToken = (value: string) =>
  value
    .toLowerCase()
    .replace(/[\u3000\s]+/g, " ")
    .replace(/[^\w\u4e00-\u9fff-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const normalizeAssetMatchKey = normalizeAssetToken;

export const extractAssetTokens = (value: unknown): string[] => {
  const raw = normalize(value);
  if (!raw) return [];

  const tokens = new Set<string>();
  tokens.add(raw);

  for (const item of raw.split(/[;；、,/|]/)) {
    const text = normalize(item);
    if (text) tokens.add(text);
  }

  const bracketMatches = raw.matchAll(/[\(（\[]([^()\]）]+)[\)）\]]/g);
  for (const match of bracketMatches) {
    const text = normalize(match[1]);
    if (text) tokens.add(text);
  }

  const codeMatches = raw.matchAll(/[A-Z]{2,}[A-Z0-9-]{2,}/g);
  for (const match of codeMatches) {
    const text = normalize(match[0]);
    if (text) tokens.add(text);
  }

  return Array.from(tokens);
};

const PACKAGE_HINTS = [
  "portfolio",
  "franchise",
  "package",
  "bundle",
  "multiple",
  "multi-target",
  "multi target",
  "项目包",
  "组合",
  "多款",
  "多项目",
];

const PLATFORM_HINTS = [
  "platform",
  "engine",
  "framework",
  "ai platform",
  "discovery platform",
  "delivery platform",
  "平台",
];

const TECHNOLOGY_HINTS = [
  "technology",
  "technologies",
  "modality",
  "algorithm",
  "modeling",
  "conjugation",
  "screening",
  "技术",
  "工艺",
  "递送",
];

const DRUG_HINTS = [
  "antibody",
  "adc",
  "vaccine",
  "inhibitor",
  "agonist",
  "antagonist",
  "单抗",
  "抗体",
  "疫苗",
  "抑制剂",
  "药",
];

const hasAnyHint = (normalizedText: string, hints: string[]) =>
  hints.some((hint) => normalizedText.includes(hint));

export const classifyTransactionAssetKind = (value: unknown): TransactionAssetKindValue => {
  const raw = normalizeText(value);
  if (!raw) return "OTHER";
  const normalizedText = raw.toLowerCase();
  const tokens = extractAssetTokens(raw);
  const hasMultiTokens = tokens.length >= 3 || /[;；|/，,]/.test(raw);
  const hasCodePattern = /\b[A-Z]{2,}[A-Z0-9-]{1,}\b/.test(raw);

  if (hasAnyHint(normalizedText, PACKAGE_HINTS) || hasMultiTokens) {
    return "PACKAGE";
  }
  if (hasAnyHint(normalizedText, PLATFORM_HINTS)) {
    return "PLATFORM";
  }
  if (hasAnyHint(normalizedText, TECHNOLOGY_HINTS)) {
    return "TECHNOLOGY";
  }
  if (hasAnyHint(normalizedText, DRUG_HINTS) || hasCodePattern) {
    return "DRUG";
  }
  return "OTHER";
};

export type DrugMatchCandidate = {
  id: string;
  standardName: string;
  aliases: string[];
};

export type AssetMatchResult = {
  drugId: string | null;
  matchedName: string | null;
  matchedBy: "dictionary" | "exact" | "fuzzy" | "none";
  confidence: number;
  suggestions: Array<{ drugId: string; standardName: string; score: number }>;
  consumedToken: string | null;
};

export const matchAssetToDrug = (args: {
  assetName: string;
  candidates: DrugMatchCandidate[];
  aliasDictionary: Record<string, string>;
  minFuzzyScore?: number;
}): AssetMatchResult => {
  const minFuzzyScore = args.minFuzzyScore ?? 0.9;
  const tokens = extractAssetTokens(args.assetName);
  if (tokens.length === 0) {
    return {
      drugId: null,
      matchedName: null,
      matchedBy: "none",
      confidence: 0,
      suggestions: [],
      consumedToken: null,
    };
  }

  const normalizedToDrug = new Map<string, { id: string; standardName: string }>();
  for (const candidate of args.candidates) {
    const names = [candidate.standardName, ...(candidate.aliases ?? [])];
    for (const name of names) {
      const normalizedName = normalizeAssetToken(name);
      if (!normalizedName || normalizedToDrug.has(normalizedName)) continue;
      normalizedToDrug.set(normalizedName, {
        id: candidate.id,
        standardName: candidate.standardName,
      });
    }
  }

  for (const token of tokens) {
    const normalizedToken = normalizeAssetToken(token);
    const mappedName = args.aliasDictionary[normalizedToken];
    if (!mappedName) continue;
    const normalizedMapped = normalizeAssetToken(mappedName);
    const hit = normalizedToDrug.get(normalizedMapped);
    if (hit) {
      return {
        drugId: hit.id,
        matchedName: hit.standardName,
        matchedBy: "dictionary",
        confidence: 0.99,
        suggestions: [],
        consumedToken: token,
      };
    }
  }

  for (const token of tokens) {
    const normalizedToken = normalizeAssetToken(token);
    const hit = normalizedToDrug.get(normalizedToken);
    if (hit) {
      return {
        drugId: hit.id,
        matchedName: hit.standardName,
        matchedBy: "exact",
        confidence: 0.98,
        suggestions: [],
        consumedToken: token,
      };
    }
  }

  const scored: Array<{ drugId: string; standardName: string; score: number; token: string }> = [];
  for (const token of tokens) {
    const normalizedToken = normalizeAssetToken(token);
    for (const candidate of args.candidates) {
      const names = [candidate.standardName, ...(candidate.aliases ?? [])];
      let best = 0;
      for (const name of names) {
        const normalizedName = normalizeAssetToken(name);
        if (!normalizedName) continue;
        const score =
          normalizedToken === normalizedName
            ? 1
            : normalizedToken.includes(normalizedName) ||
                normalizedName.includes(normalizedToken)
              ? 0.93
              : 0.7 *
                  (1 -
                    Math.abs(normalizedToken.length - normalizedName.length) /
                      Math.max(normalizedToken.length, normalizedName.length)) +
                0.3 *
                  (normalizedToken[0] === normalizedName[0] ? 1 : 0.5);
        if (score > best) best = score;
      }
      if (best > 0) {
        scored.push({
          drugId: candidate.id,
          standardName: candidate.standardName,
          score: Number(best.toFixed(6)),
          token,
        });
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const suggestions = Array.from(
    new Map(scored.map((item) => [item.drugId, item])).values(),
  )
    .slice(0, 5)
    .map((item) => ({
      drugId: item.drugId,
      standardName: item.standardName,
      score: item.score,
    }));

  const best = suggestions[0];
  const second = suggestions[1];
  const hasConfidentGap = best && (!second || best.score - second.score >= 0.04);
  if (best && best.score >= minFuzzyScore && hasConfidentGap) {
    return {
      drugId: best.drugId,
      matchedName: best.standardName,
      matchedBy: "fuzzy",
      confidence: best.score,
      suggestions: [],
      consumedToken: tokens[0] ?? null,
    };
  }

  return {
    drugId: null,
    matchedName: null,
    matchedBy: "none",
    confidence: 0,
    suggestions,
    consumedToken: tokens[0] ?? null,
  };
};

export const normalizeText = normalize;
