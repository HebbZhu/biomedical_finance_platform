type JsonRecord = Record<string, unknown>;

export interface ParsedShareholder {
  name: string;
  percentage: number;
  amount?: string;
  shareholderType?: string;
}

export interface ParsedExecutive {
  name: string;
  positions: string[];
}

export interface ParsedAliyunBizPayload {
  shareholders: ParsedShareholder[];
  executives: ParsedExecutive[];
  changeEvents: JsonRecord[];
  legalCases: JsonRecord[];
  licenses: JsonRecord[];
  branches: JsonRecord[];
  usedNames: string[];
  validation: {
    shareholderPercentageTotal: number;
    shareholderPercentageValid: boolean;
    hasKeyFields: boolean;
    warnings: string[];
  };
}

const asRecord = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const normalizeSpace = (value: string) => value.replace(/\s+/g, " ").trim();

const toText = (value: unknown): string | undefined => {
  if (value == null) return undefined;
  const text = normalizeSpace(String(value));
  return text || undefined;
};

const splitByPipe = (value?: string): string[] => {
  if (!value) return [];
  return value
    .split(/\s*\|\s*/)
    .map((item) => normalizeSpace(item))
    .filter(Boolean);
};

const toContainerRecords = (raw: JsonRecord): JsonRecord[] => {
  const records: JsonRecord[] = [raw];
  for (const value of Object.values(raw)) {
    const nested = asRecord(value);
    if (nested) records.push(nested);
  }
  return records;
};

const findDetailText = (raw: JsonRecord, keys: string[]): string | undefined => {
  const containers = toContainerRecords(raw);
  for (const container of containers) {
    for (const key of keys) {
      const text = toText(container[key]);
      if (text) return text;
    }
  }
  return undefined;
};

const parseLooseObject = (value: string): JsonRecord | null => {
  const trimmed = value.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;

  try {
    return asRecord(JSON.parse(trimmed));
  } catch {
    // Continue to pseudo-json fallback.
  }

  const normalized = trimmed
    .replace(/([{,]\s*)'([^'\\]*(?:\\.[^'\\]*)*)'\s*:/g, '$1"$2":')
    .replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'/g, ': "$1"')
    .replace(/\bNone\b/g, "null")
    .replace(/\bTrue\b/g, "true")
    .replace(/\bFalse\b/g, "false");

  try {
    return asRecord(JSON.parse(normalized));
  } catch {
    return null;
  }
};

const parseShareholders = (details?: string): ParsedShareholder[] => {
  const pattern = /^(.*?)\s+([0-9]+(?:\.[0-9]+)?)%\s+(.+?)(?:\((.+?)\))?$/;
  const rows: ParsedShareholder[] = [];
  for (const part of splitByPipe(details)) {
    const match = part.match(pattern);
    if (!match) continue;

    const [, rawName, rawPct, rawAmount, rawType] = match;
    const name = toText(rawName);
    const pct = Number.parseFloat(rawPct);
    if (!name || !Number.isFinite(pct)) continue;

    rows.push({
      name,
      // Critical fix from integration plan: the API percentage must be multiplied by 100.
      percentage: Number((pct * 100).toFixed(6)),
      amount: toText(rawAmount),
      shareholderType: toText(rawType),
    });
  }
  return rows;
};

const parseExecutives = (details?: string): ParsedExecutive[] => {
  const pattern = /^(.*?)\((.*?)\)$/;
  const rows: ParsedExecutive[] = [];
  for (const part of splitByPipe(details)) {
    const match = part.match(pattern);
    if (!match) continue;

    const [, rawName, rawPositions] = match;
    const name = toText(rawName);
    if (!name) continue;

    const positions = rawPositions
      .split(/[,，、/]+/)
      .map((value) => toText(value))
      .filter((item): item is string => Boolean(item));

    rows.push({ name, positions });
  }
  return rows;
};

const parseObjectList = (details?: string): JsonRecord[] =>
  splitByPipe(details).map((part) => parseLooseObject(part) ?? { name: part });

const parseUsedNames = (details?: string): string[] => splitByPipe(details);

const sumShareholderPercentage = (shareholders: ParsedShareholder[]) =>
  shareholders.reduce((sum, shareholder) => sum + shareholder.percentage, 0);

const DETAIL_KEYS = {
  shareholder: [
    "ShareholderInfoDetail",
    "ShareholderDetail",
    "PartnersDetail",
    "\u80a1\u4e1c\u4fe1\u606f\u8be6\u60c5",
  ],
  personnel: [
    "MainPersonnelDetail",
    "StaffInfoDetail",
    "\u4eba\u5458\u4fe1\u606f\u8be6\u60c5",
  ],
  change: [
    "ChangeRecordsDetail",
    "ChangeInfoDetail",
    "\u53d8\u66f4\u8bb0\u5f55\u8be6\u60c5",
  ],
  branch: [
    "BranchInfoDetail",
    "BranchDetail",
    "\u5206\u652f\u673a\u6784\u8be6\u60c5",
  ],
  usedName: ["UsedNamesDetail", "FormerNames", "\u66fe\u7528\u540d\u8be6\u60c5"],
  license: [
    "AdministrativeLicenseDetail",
    "LicenseDetail",
    "\u884c\u653f\u8bb8\u53ef\u8be6\u60c5",
  ],
};

const LEGAL_CASE_SOURCES: Array<[string, string[]]> = [
  [
    "administrative_penalty",
    ["AdministrativePenaltyDetail", "\u884c\u653f\u5904\u7f5a\u8be6\u60c5"],
  ],
  ["dishonesty", ["DishonestyDetail", "\u5931\u4fe1\u4fe1\u606f\u8be6\u60c5"]],
  ["execution", ["ExecutionDetail", "\u6267\u884c\u4fe1\u606f\u8be6\u60c5"]],
  ["inspection", ["InspectionDetail", "\u62bd\u67e5\u68c0\u67e5\u8be6\u60c5"]],
  ["mortgage", ["MortgageDetail", "\u52a8\u4ea7\u62b5\u62bc\u8be6\u60c5"]],
  ["tax", ["TaxDetail", "\u7eb3\u7a0e\u4fe1\u606f\u8be6\u60c5"]],
];

export const parseAliyunBizRawData = (args: {
  rawData?: JsonRecord;
  companyName?: string;
  creditNo?: string;
}): ParsedAliyunBizPayload => {
  const raw = args.rawData ?? {};
  const warnings: string[] = [];

  const shareholders = parseShareholders(findDetailText(raw, DETAIL_KEYS.shareholder));
  const executives = parseExecutives(findDetailText(raw, DETAIL_KEYS.personnel));
  const changeEvents = parseObjectList(findDetailText(raw, DETAIL_KEYS.change));
  const branches = parseObjectList(findDetailText(raw, DETAIL_KEYS.branch));
  const usedNames = parseUsedNames(findDetailText(raw, DETAIL_KEYS.usedName));
  const licenses = parseObjectList(findDetailText(raw, DETAIL_KEYS.license));

  const legalCases: JsonRecord[] = [];
  for (const [caseType, keys] of LEGAL_CASE_SOURCES) {
    for (const row of parseObjectList(findDetailText(raw, keys))) {
      legalCases.push({ caseType, ...row });
    }
  }

  const shareholderPercentageTotal = sumShareholderPercentage(shareholders);
  const shareholderPercentageValid =
    shareholders.length === 0 ||
    Math.abs(shareholderPercentageTotal - 100) < 0.1;

  if (!shareholderPercentageValid) {
    warnings.push(
      `shareholder_percentage_total_abnormal:${shareholderPercentageTotal.toFixed(6)}`,
    );
  }

  const hasKeyFields = Boolean(toText(args.companyName) && toText(args.creditNo));
  if (!hasKeyFields) {
    warnings.push("missing_key_fields_company_name_or_credit_no");
  }

  return {
    shareholders,
    executives,
    changeEvents,
    legalCases,
    licenses,
    branches,
    usedNames,
    validation: {
      shareholderPercentageTotal,
      shareholderPercentageValid,
      hasKeyFields,
      warnings,
    },
  };
};
