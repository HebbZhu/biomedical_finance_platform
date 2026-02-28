import fs from "node:fs";
import path from "node:path";

type Severity = "blocker" | "warn";

type Issue = {
  severity: Severity;
  line?: number;
  message: string;
};

type ParsedRow = {
  line: number;
  values: string[];
};

type DataRow = {
  line: number;
  record: Record<string, string>;
};

const EXPECTED_HEADERS = [
  "entity_type",
  "canonical_id",
  "canonical_name",
  "alias",
  "alias_type",
  "language",
  "region",
  "external_key_type",
  "external_key_value",
  "parent_canonical_id",
  "source_ref",
  "source_tier",
  "review_status",
  "reviewer",
  "effective_from",
  "effective_to",
  "updated_at",
  "notes",
] as const;

const REQUIRED_FIELDS = [
  "entity_type",
  "canonical_id",
  "canonical_name",
  "alias",
  "alias_type",
  "language",
  "source_ref",
  "source_tier",
  "review_status",
  "updated_at",
] as const;

const ALIAS_TYPES = new Set([
  "short_name",
  "english_name",
  "historical_name",
  "ticker_name",
  "spelling_variant",
  "brand_name",
  "code",
  "database_id",
  "date_literal",
]);
const LEGACY_ALIAS_TYPES = new Set(["other"]);
const LANGUAGES = new Set(["zh", "en", "mixed"]);
const LEGACY_LANGUAGES = new Set(["iso"]);
const SOURCE_TIERS = new Set(["tier1", "tier2", "tier3"]);
const REVIEW_STATUS = new Set(["approved", "pending", "rejected"]);

const CANONICAL_PREFIX_BY_TYPE: Record<string, string[]> = {
  company: ["company_"],
  person: ["person_"],
  drug: ["drug_"],
  molecule: ["mol_"],
  target: ["target_"],
  indication: ["indication_"],
  clinical_trial: ["trial_"],
  regulatory_event: ["reg_"],
  transaction: ["txn_"],
  patent: ["patent_"],
  paper: ["paper_"],
  institution: ["institution_"],
  platform_technology: ["tech_"],
  time: ["time_"],
  geography: ["geo_"],
};

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_OR_DATE_RE =
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z)?$/;

function parseCsv(text: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  let currentField = "";
  let currentRow: string[] = [];
  let inQuotes = false;
  let rowStartLine = 1;
  let line = 1;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = i + 1 < text.length ? text[i + 1] : "";

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (char === "," && !inQuotes) {
      currentRow.push(currentField);
      currentField = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && nextChar === "\n") {
        i += 1;
      }
      currentRow.push(currentField);
      const onlyEmptyCell =
        currentRow.length === 1 && currentRow[0].trim().length === 0;
      if (!onlyEmptyCell) {
        rows.push({ line: rowStartLine, values: currentRow });
      }
      currentRow = [];
      currentField = "";
      line += 1;
      rowStartLine = line;
      continue;
    }

    currentField += char;
    if (char === "\n") {
      line += 1;
    }
  }

  currentRow.push(currentField);
  const onlyEmptyCell =
    currentRow.length === 1 && currentRow[0].trim().length === 0;
  if (!onlyEmptyCell) {
    rows.push({ line: rowStartLine, values: currentRow });
  }

  return rows;
}

function normalize(value: string | undefined): string {
  return (value ?? "").trim();
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function toDataRows(parsedRows: ParsedRow[], headers: string[]): DataRow[] {
  return parsedRows.map((row) => {
    const record: Record<string, string> = {};
    headers.forEach((header, idx) => {
      record[header] = normalize(row.values[idx] ?? "");
    });
    return { line: row.line, record };
  });
}

function collectIssues(rows: DataRow[]): Issue[] {
  const issues: Issue[] = [];
  const aliasIndex = new Map<
    string,
    { canonicalIds: Set<string>; lines: number[]; allowsConflict: boolean }
  >();
  let filledExternalCount = 0;
  let approvedCount = 0;

  for (const row of rows) {
    const record = row.record;

    for (const field of REQUIRED_FIELDS) {
      if (!normalize(record[field])) {
        issues.push({
          severity: "blocker",
          line: row.line,
          message: `required field missing: ${field}`,
        });
      }
    }

    if (normalize(record.alias_type)) {
      if (ALIAS_TYPES.has(record.alias_type)) {
        // no-op
      } else if (LEGACY_ALIAS_TYPES.has(record.alias_type)) {
        issues.push({
          severity: "warn",
          line: row.line,
          message: `legacy alias_type detected, please migrate to standard value: ${record.alias_type}`,
        });
      } else {
        issues.push({
          severity: "blocker",
          line: row.line,
          message: `invalid alias_type: ${record.alias_type}`,
        });
      }
    }

    if (normalize(record.language)) {
      if (LANGUAGES.has(record.language)) {
        // no-op
      } else if (LEGACY_LANGUAGES.has(record.language)) {
        issues.push({
          severity: "warn",
          line: row.line,
          message: `legacy language detected, please migrate to standard value: ${record.language}`,
        });
      } else {
        issues.push({
          severity: "blocker",
          line: row.line,
          message: `invalid language: ${record.language}`,
        });
      }
    }

    if (
      normalize(record.source_tier) &&
      !SOURCE_TIERS.has(record.source_tier)
    ) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `invalid source_tier: ${record.source_tier}`,
      });
    }

    if (
      normalize(record.review_status) &&
      !REVIEW_STATUS.has(record.review_status)
    ) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `invalid review_status: ${record.review_status}`,
      });
    }

    if (!ISO_OR_DATE_RE.test(record.updated_at)) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `invalid updated_at format: ${record.updated_at}`,
      });
    }

    if (
      normalize(record.effective_from) &&
      !DATE_ONLY_RE.test(record.effective_from)
    ) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `invalid effective_from format: ${record.effective_from}`,
      });
    }

    if (
      normalize(record.effective_to) &&
      !DATE_ONLY_RE.test(record.effective_to)
    ) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `invalid effective_to format: ${record.effective_to}`,
      });
    }

    if (record.source_tier === "tier1" && record.review_status === "pending") {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: "tier1 record cannot stay pending",
      });
    }

    if (record.alias_type === "database_id") {
      if (
        !normalize(record.external_key_type) ||
        !normalize(record.external_key_value)
      ) {
        issues.push({
          severity: "blocker",
          line: row.line,
          message:
            "database_id requires external_key_type and external_key_value",
        });
      }
    }

    if (
      normalize(record.external_key_type) &&
      normalize(record.external_key_value)
    ) {
      filledExternalCount += 1;
    }

    if (record.review_status === "approved") {
      approvedCount += 1;
    }

    const canonicalId = normalize(record.canonical_id);
    const entityType = normalize(record.entity_type);
    const allowedPrefixes = CANONICAL_PREFIX_BY_TYPE[entityType];
    if (
      allowedPrefixes &&
      !allowedPrefixes.some((prefix) => canonicalId.startsWith(prefix))
    ) {
      issues.push({
        severity: "warn",
        line: row.line,
        message: `canonical_id prefix is not recommended for ${entityType}: ${canonicalId}`,
      });
    }

    const aliasKey = `${normalize(record.entity_type)}|${normalize(record.alias).toLowerCase()}|${normalize(record.language)}`;
    if (normalize(record.alias)) {
      const existing = aliasIndex.get(aliasKey);
      if (!existing) {
        aliasIndex.set(aliasKey, {
          canonicalIds: new Set([canonicalId]),
          lines: [row.line],
          allowsConflict: normalize(record.notes).includes(
            "conflict_allowed=true",
          ),
        });
      } else {
        existing.canonicalIds.add(canonicalId);
        existing.lines.push(row.line);
        if (normalize(record.notes).includes("conflict_allowed=true")) {
          existing.allowsConflict = true;
        }
      }
    }
  }

  for (const [key, value] of aliasIndex.entries()) {
    if (value.canonicalIds.size > 1 && !value.allowsConflict) {
      issues.push({
        severity: "blocker",
        line: value.lines[0],
        message: `alias conflict without allow mark: ${key} -> ${Array.from(value.canonicalIds).join("|")}`,
      });
    }
  }

  if (rows.length > 0) {
    const externalCoverage = filledExternalCount / rows.length;
    const approvedRate = approvedCount / rows.length;

    if (externalCoverage < 0.8) {
      issues.push({
        severity: "warn",
        message: `external key coverage below 80%: ${filledExternalCount}/${rows.length} (${percent(externalCoverage)})`,
      });
    }
    if (approvedRate < 0.95) {
      issues.push({
        severity: "warn",
        message: `approved rate below 95%: ${approvedCount}/${rows.length} (${percent(approvedRate)})`,
      });
    }
  }

  // keep deterministic order for stable CI output
  return issues.sort((a, b) => {
    const aLine = a.line ?? Number.MAX_SAFE_INTEGER;
    const bLine = b.line ?? Number.MAX_SAFE_INTEGER;
    if (aLine !== bLine) return aLine - bLine;
    return a.message.localeCompare(b.message);
  });
}

function main() {
  const targetPathArg = process.argv[2];
  if (!targetPathArg) {
    console.error(
      "Usage: pnpm qa:entity-gold -- <absolute-or-relative-csv-path>",
    );
    process.exit(1);
  }

  const targetPath = path.isAbsolute(targetPathArg)
    ? targetPathArg
    : path.resolve(process.cwd(), targetPathArg);

  if (!fs.existsSync(targetPath)) {
    console.error(`CSV not found: ${targetPath}`);
    process.exit(1);
  }

  const content = fs.readFileSync(targetPath, "utf8");
  const parsedRows = parseCsv(content);
  if (parsedRows.length === 0) {
    console.error("CSV is empty");
    process.exit(1);
  }

  const header = parsedRows[0];
  const headers = header.values.map((value) => normalize(value));

  const issues: Issue[] = [];

  const headerEqualsExpected =
    headers.length === EXPECTED_HEADERS.length &&
    headers.every(
      (headerValue, index) => headerValue === EXPECTED_HEADERS[index],
    );

  if (!headerEqualsExpected) {
    issues.push({
      severity: "blocker",
      line: header.line,
      message: `header mismatch. expected=${EXPECTED_HEADERS.join(",")} got=${headers.join(",")}`,
    });
  }

  const dataRowsRaw = parsedRows.slice(1);
  for (const row of dataRowsRaw) {
    if (row.values.length !== headers.length) {
      issues.push({
        severity: "blocker",
        line: row.line,
        message: `column count mismatch. expected=${headers.length} got=${row.values.length}`,
      });
    }
  }

  const dataRows = toDataRows(
    dataRowsRaw.filter((row) => row.values.length === headers.length),
    headers,
  );
  issues.push(...collectIssues(dataRows));

  const blockerCount = issues.filter(
    (issue) => issue.severity === "blocker",
  ).length;
  const warnCount = issues.filter((issue) => issue.severity === "warn").length;

  const reviewDist = dataRows.reduce<Record<string, number>>((acc, row) => {
    const key = normalize(row.record.review_status) || "(empty)";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
  const sourceTierDist = dataRows.reduce<Record<string, number>>((acc, row) => {
    const key = normalize(row.record.source_tier) || "(empty)";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  console.log(`QA target: ${targetPath}`);
  console.log(`Rows: ${dataRows.length}`);
  console.log(`Blockers: ${blockerCount}`);
  console.log(`Warnings: ${warnCount}`);
  console.log(`review_status distribution: ${JSON.stringify(reviewDist)}`);
  console.log(`source_tier distribution: ${JSON.stringify(sourceTierDist)}`);

  const firstIssues = issues.slice(0, 20);
  if (firstIssues.length > 0) {
    console.log("Issues (first 20):");
    for (const issue of firstIssues) {
      const linePart = issue.line ? `line ${issue.line}` : "global";
      console.log(`- [${issue.severity}] ${linePart}: ${issue.message}`);
    }
  }

  if (blockerCount > 0) {
    process.exit(1);
  }
}

main();
