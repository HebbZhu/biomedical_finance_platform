import fs from "node:fs";
import {
  COMPANY_ALIAS_CONFLICT_PATH,
  COMPANY_ALIAS_WHITELIST_PATH,
} from "../../config";
import { log } from "../../observability/logger";
import { CompanyAnchorInput } from "./types";

type ShortnameRule = {
  alias: string;
  canonicalName: string;
  stockCode?: string;
  stockExchange?: string;
  region?: string;
  confidence?: number;
  source?: "whitelist" | "conflict" | "fallback";
  preferredWhen?: string;
};

const normalizeAlias = (value: string) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[()（）\[\]【】{}]/g, "")
    .replace(/[^\w\u4e00-\u9fff]/g, "");

const normalizeCode = (value?: string) =>
  String(value ?? "")
    .trim()
    .toUpperCase();

const FALLBACK_RULES: ShortnameRule[] = [
  {
    alias: "腾讯",
    canonicalName: "腾讯控股有限公司",
    stockCode: "00700",
    stockExchange: "HK",
    confidence: 0.99,
    source: "fallback",
  },
  {
    alias: "阿里",
    canonicalName: "阿里巴巴集团控股有限公司",
    stockCode: "9988",
    stockExchange: "HK",
    confidence: 0.99,
    source: "fallback",
  },
  {
    alias: "恒瑞",
    canonicalName: "江苏恒瑞医药股份有限公司",
    stockCode: "600276",
    stockExchange: "SH",
    confidence: 0.99,
    source: "fallback",
  },
  {
    alias: "百济神州",
    canonicalName: "百济神州有限公司",
    stockCode: "06160",
    stockExchange: "HK",
    confidence: 0.98,
    source: "fallback",
  },
  {
    alias: "药明康德",
    canonicalName: "无锡药明康德新药开发股份有限公司",
    stockCode: "603259",
    stockExchange: "SH",
    confidence: 0.98,
    source: "fallback",
  },
  {
    alias: "药明生物",
    canonicalName: "药明生物技术有限公司",
    stockCode: "02269",
    stockExchange: "HK",
    confidence: 0.98,
    source: "fallback",
  },
  {
    alias: "复星医药",
    canonicalName: "上海复星医药（集团）股份有限公司",
    stockCode: "600196",
    stockExchange: "SH",
    confidence: 0.97,
    source: "fallback",
  },
  {
    alias: "君实",
    canonicalName: "上海君实生物医药科技股份有限公司",
    stockCode: "688180",
    stockExchange: "SH",
    confidence: 0.97,
    source: "fallback",
  },
  {
    alias: "信达生物",
    canonicalName: "信达生物制药",
    stockCode: "01801",
    stockExchange: "HK",
    confidence: 0.97,
    source: "fallback",
  },
  {
    alias: "科伦博泰",
    canonicalName: "四川科伦博泰生物医药股份有限公司",
    stockCode: "06990",
    stockExchange: "HK",
    confidence: 0.97,
    source: "fallback",
  },
];

const parseCsvLine = (line: string) => {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        current += '"';
        i += 1;
        continue;
      }
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
      continue;
    }
    current += ch;
  }
  result.push(current.trim());
  return result.map((item) => item.replace(/^\uFEFF/, "").trim());
};

const parseCsvRecords = (filePath: string) => {
  if (!fs.existsSync(filePath)) return [] as Array<Record<string, string>>;
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length <= 1) return [] as Array<Record<string, string>>;

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i += 1) {
    const cells = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      row[headers[j]] = String(cells[j] ?? "").trim();
    }
    rows.push(row);
  }
  return rows;
};

const cleanCode = (value?: string) => {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  const lowered = text.toLowerCase();
  if (lowered === "non-stock" || lowered === "none" || lowered === "n/a")
    return undefined;
  return text;
};

const normalizeRegion = (value?: string) => {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  return text.toUpperCase();
};

const dedupeRules = (rules: ShortnameRule[]) => {
  const seen = new Set<string>();
  const deduped: ShortnameRule[] = [];
  for (const rule of rules) {
    const alias = String(rule.alias ?? "").trim();
    const canonical = String(rule.canonicalName ?? "").trim();
    if (!alias || !canonical) continue;
    const key = [
      normalizeAlias(alias),
      canonical,
      normalizeCode(rule.stockCode),
      normalizeCode(rule.stockExchange),
      normalizeCode(rule.region),
      normalizeCode(rule.source),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push({
      ...rule,
      alias,
      canonicalName: canonical,
    });
  }
  return deduped;
};

const buildRulesFromCsv = () => {
  const rules: ShortnameRule[] = [];

  const whitelistRows = parseCsvRecords(COMPANY_ALIAS_WHITELIST_PATH);
  for (const row of whitelistRows) {
    rules.push({
      alias: row.alias ?? "",
      canonicalName: row.canonical_name ?? "",
      stockCode: cleanCode(row.stock_code),
      stockExchange: cleanCode(row.stock_exchange),
      region: normalizeRegion(row.region),
      confidence: 0.99,
      source: "whitelist",
    });
  }

  const conflictRows = parseCsvRecords(COMPANY_ALIAS_CONFLICT_PATH);
  for (const row of conflictRows) {
    rules.push({
      alias: row.alias ?? "",
      canonicalName: row.candidate_name ?? "",
      stockCode: cleanCode(row.stock_code),
      stockExchange: cleanCode(row.stock_exchange),
      region: normalizeRegion(row.region),
      confidence: 0.86,
      source: "conflict",
      preferredWhen: row.preferred_when ?? undefined,
    });
  }

  const deduped = dedupeRules(rules);
  if (deduped.length === 0) {
    log("warn", "shortname_policy_csv_empty_fallback", {
      whitelistPath: COMPANY_ALIAS_WHITELIST_PATH,
      conflictPath: COMPANY_ALIAS_CONFLICT_PATH,
    });
    return FALLBACK_RULES;
  }

  log("info", "shortname_policy_csv_loaded", {
    whitelistPath: COMPANY_ALIAS_WHITELIST_PATH,
    conflictPath: COMPANY_ALIAS_CONFLICT_PATH,
    ruleCount: deduped.length,
  });
  return deduped;
};

const SHORTNAME_RULES: ShortnameRule[] = buildRulesFromCsv();

export interface ShortnamePolicyDecision {
  matched: boolean;
  ambiguous: boolean;
  canonicalName?: string;
  confidence: number;
  reason: string[];
  candidates: Array<{
    canonicalName: string;
    stockCode?: string;
    stockExchange?: string;
    region?: string;
    confidence?: number;
    preferredWhen?: string;
  }>;
}

const scoreCandidate = (
  rule: ShortnameRule,
  anchors?: CompanyAnchorInput,
): number => {
  let score = rule.confidence ?? 0.95;
  if (rule.source === "conflict") score -= 0.02;
  if (!anchors) return score;

  if (anchors.stockCode && rule.stockCode) {
    if (normalizeCode(anchors.stockCode) === normalizeCode(rule.stockCode))
      score += 0.08;
    else score -= 0.15;
  }
  if (anchors.stockExchange && rule.stockExchange) {
    if (
      normalizeCode(anchors.stockExchange) === normalizeCode(rule.stockExchange)
    )
      score += 0.03;
    else score -= 0.08;
  }
  if (anchors.region && rule.region) {
    if (normalizeCode(anchors.region) === normalizeCode(rule.region))
      score += 0.02;
  }
  return Math.max(0, Math.min(1, score));
};

export const resolveCanonicalByShortnamePolicy = (args: {
  inputName: string;
  anchors?: CompanyAnchorInput;
}): ShortnamePolicyDecision => {
  const inputName = String(args.inputName ?? "").trim();
  const normalized = normalizeAlias(inputName);
  if (!normalized) {
    return {
      matched: false,
      ambiguous: false,
      confidence: 0,
      reason: ["empty_input"],
      candidates: [],
    };
  }

  const matchedRules = SHORTNAME_RULES.filter(
    (rule) => normalizeAlias(rule.alias) === normalized,
  );
  if (matchedRules.length === 0) {
    return {
      matched: false,
      ambiguous: false,
      confidence: 0,
      reason: ["no_shortname_rule_match"],
      candidates: [],
    };
  }

  if (matchedRules.length === 1) {
    const rule = matchedRules[0];
    return {
      matched: true,
      ambiguous: false,
      canonicalName: rule.canonicalName,
      confidence: scoreCandidate(rule, args.anchors),
      reason: ["shortname_whitelist_exact_match"],
      candidates: matchedRules.map((r) => ({
        canonicalName: r.canonicalName,
        stockCode: r.stockCode,
        stockExchange: r.stockExchange,
        region: r.region,
        confidence: r.confidence,
        preferredWhen: r.preferredWhen,
      })),
    };
  }

  const scored = matchedRules
    .map((rule) => ({ rule, score: scoreCandidate(rule, args.anchors) }))
    .sort((a, b) => b.score - a.score);

  const top = scored[0];
  const second = scored[1];
  if (top && (!second || top.score - second.score >= 0.06)) {
    return {
      matched: true,
      ambiguous: false,
      canonicalName: top.rule.canonicalName,
      confidence: top.score,
      reason: ["shortname_whitelist_disambiguated_by_anchors"],
      candidates: scored.map(({ rule }) => ({
        canonicalName: rule.canonicalName,
        stockCode: rule.stockCode,
        stockExchange: rule.stockExchange,
        region: rule.region,
        confidence: rule.confidence,
        preferredWhen: rule.preferredWhen,
      })),
    };
  }

  return {
    matched: true,
    ambiguous: true,
    confidence: top?.score ?? 0.7,
    reason: ["shortname_whitelist_ambiguous_requires_review"],
    candidates: scored.map(({ rule }) => ({
      canonicalName: rule.canonicalName,
      stockCode: rule.stockCode,
      stockExchange: rule.stockExchange,
      region: rule.region,
      confidence: rule.confidence,
      preferredWhen: rule.preferredWhen,
    })),
  };
};
