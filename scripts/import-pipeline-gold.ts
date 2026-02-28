import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";
import { StringSimilarity } from "../server/services/entity-resolution/string-similarity";

type ParsedRow = {
  line: number;
  values: string[];
};

type CsvRecord = Record<string, string>;

type CompanySnapshot = {
  id: string;
  name: string;
  standardName: string | null;
  normalizedName: string | null;
  aliases: string[];
  parentCompanyName: string | null;
  region: string | null;
  externalIds: Prisma.JsonValue | null;
  createdAt: Date;
};

type DrugSnapshot = {
  id: string;
  standardName: string;
  companyId: string;
  aliases: string[];
  targets: string[];
  indications: string[];
  drugType: string;
  description: string | null;
  externalIds: Prisma.JsonValue | null;
  createdAt: Date;
};

type AggregatedDrug = {
  key: string;
  npuid: string;
  standardName: string;
  primaryCompanyName: string;
  aliases: Set<string>;
  targets: Set<string>;
  indications: Set<string>;
  diseaseAreas: Set<string>;
  globalStatuses: Set<string>;
  cnPhasesRaw: Set<string>;
  globalPhasesRaw: Set<string>;
  cnPhasesNorm: Set<string>;
  globalPhasesNorm: Set<string>;
  updatedDates: Set<string>;
  sourceRows: number[];
  sourceFile: string;
  mechanism: string;
  drugClass1: string;
  drugClass2: string;
  drugClass3: string;
};

type AggregatedBuild = {
  items: AggregatedDrug[];
  invalidNpuidRows: number;
};

type ImportResult = {
  mode: "dry-run" | "apply";
  tenantName: string;
  tenantId: string;
  inputPath: string;
  parsedRows: number;
  aggregatedDrugs: number;
  company: {
    existing: number;
    created: number;
    updated: number;
    skipped: number;
  };
  drug: {
    existing: number;
    created: number;
    updated: number;
    skipped: number;
    unresolvedCompany: number;
  };
  unresolvedCompanies: string[];
  warnings: string[];
};

const EXPECTED_HEADERS = [
  "source_row",
  "npuid",
  "drug_name",
  "drug_aliases",
  "drug_class_1",
  "drug_class_2",
  "drug_class_3",
  "pharmacology_type",
  "mechanism",
  "target_raw",
  "target_list_json",
  "org_raw",
  "org_parent_raw",
  "org_country_region",
  "disease_raw",
  "disease_list_json",
  "disease_area_raw",
  "disease_area_list_json",
  "global_status",
  "cn_phase_raw",
  "global_phase_raw",
  "cn_phase_norm",
  "global_phase_norm",
  "cn_first_ind_date",
  "cn_first_nda_date",
  "first_global_trial_date",
  "trial_result_count",
  "trial_result_best",
  "updated_date",
  "source_file",
] as const;

const nowIso = () => new Date().toISOString();

function normalize(value: string | undefined): string {
  return (value ?? "").trim();
}

function parseCsv(text: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  let currentField = "";
  let currentRow: string[] = [];
  let inQuotes = false;
  let line = 1;
  let rowStartLine = 1;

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
      if (char === "\r" && nextChar === "\n") i += 1;
      currentRow.push(currentField);
      const emptyRow =
        currentRow.length === 1 && currentRow[0].trim().length === 0;
      if (!emptyRow) rows.push({ line: rowStartLine, values: currentRow });
      currentRow = [];
      currentField = "";
      line += 1;
      rowStartLine = line;
      continue;
    }

    currentField += char;
    if (char === "\n") line += 1;
  }

  currentRow.push(currentField);
  const emptyRow = currentRow.length === 1 && currentRow[0].trim().length === 0;
  if (!emptyRow) rows.push({ line: rowStartLine, values: currentRow });

  return rows;
}

function toRecords(rows: ParsedRow[]): CsvRecord[] {
  if (rows.length === 0) return [];
  const headers = rows[0].values.map((h) =>
    normalize(h).replace(/^\uFEFF/, ""),
  );
  const dataRows = rows.slice(1);
  return dataRows.map((row) => {
    const record: CsvRecord = {};
    headers.forEach((header, idx) => {
      record[header] = normalize(row.values[idx]);
    });
    return record;
  });
}

function splitMulti(value: string): string[] {
  if (!value) return [];
  const normalizedValue = value
    .replace(/\r\n/g, ";")
    .replace(/\n/g, ";")
    .replace(/；/g, ";")
    .replace(/\|/g, ";");
  const dedup = new Set<string>();
  normalizedValue
    .split(";")
    .map((item) => normalize(item))
    .filter(Boolean)
    .forEach((item) => dedup.add(item));
  return Array.from(dedup);
}

function parseJsonArray(value: string): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    const dedup = new Set<string>();
    for (const item of parsed) {
      const text = normalize(String(item ?? ""));
      if (text) dedup.add(text);
    }
    return Array.from(dedup);
  } catch {
    return [];
  }
}

function sortedUnique(input: Iterable<string>): string[] {
  return Array.from(
    new Set(
      Array.from(input)
        .map((x) => normalize(x))
        .filter(Boolean),
    ),
  ).sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

function setEquals(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function jsonObj(value: Prisma.JsonValue | null): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function pickLatestDateIso(candidates: Iterable<string>): string | undefined {
  let latest: Date | undefined;
  for (const candidate of candidates) {
    const parsed = new Date(candidate);
    if (Number.isNaN(parsed.getTime())) continue;
    if (!latest || parsed.getTime() > latest.getTime()) latest = parsed;
  }
  return latest?.toISOString();
}

function normalizeNpuid(value: string): string {
  const raw = normalize(value);
  if (!raw) return "";
  if (/^DR\d{3,}$/i.test(raw)) return raw.toUpperCase();
  return "";
}

function buildAggregated(records: CsvRecord[]): AggregatedBuild {
  const map = new Map<string, AggregatedDrug>();
  let invalidNpuidRows = 0;

  for (const record of records) {
    const standardName = normalize(record.drug_name);
    const companies = splitMulti(record.org_raw);
    const primaryCompanyName = companies[0] ?? "";
    if (!standardName || !primaryCompanyName) continue;

    const npuidRaw = normalize(record.npuid);
    const npuid = normalizeNpuid(npuidRaw);
    if (npuidRaw && !npuid) invalidNpuidRows += 1;
    const key = npuid
      ? `npuid:${npuid}`
      : `name:${StringSimilarity.normalizeDrugName(standardName)}|co:${StringSimilarity.normalizeCompanyName(primaryCompanyName)}`;

    const rowNumber = Number.parseInt(normalize(record.source_row), 10);
    const rowLine = Number.isFinite(rowNumber) ? rowNumber : 0;

    const current =
      map.get(key) ??
      ({
        key,
        npuid,
        standardName,
        primaryCompanyName,
        aliases: new Set<string>(),
        targets: new Set<string>(),
        indications: new Set<string>(),
        diseaseAreas: new Set<string>(),
        globalStatuses: new Set<string>(),
        cnPhasesRaw: new Set<string>(),
        globalPhasesRaw: new Set<string>(),
        cnPhasesNorm: new Set<string>(),
        globalPhasesNorm: new Set<string>(),
        updatedDates: new Set<string>(),
        sourceRows: [],
        sourceFile: normalize(record.source_file),
        mechanism: normalize(record.mechanism),
        drugClass1: normalize(record.drug_class_1),
        drugClass2: normalize(record.drug_class_2),
        drugClass3: normalize(record.drug_class_3),
      } satisfies AggregatedDrug);

    current.aliases.add(standardName);
    splitMulti(record.drug_aliases).forEach((alias) =>
      current.aliases.add(alias),
    );
    parseJsonArray(record.target_list_json)
      .concat(splitMulti(record.target_raw))
      .forEach((target) => current.targets.add(target));
    parseJsonArray(record.disease_list_json)
      .concat(splitMulti(record.disease_raw))
      .forEach((indication) => current.indications.add(indication));
    parseJsonArray(record.disease_area_list_json)
      .concat(splitMulti(record.disease_area_raw))
      .forEach((item) => current.diseaseAreas.add(item));

    if (record.global_status) current.globalStatuses.add(record.global_status);
    if (record.cn_phase_raw) current.cnPhasesRaw.add(record.cn_phase_raw);
    if (record.global_phase_raw)
      current.globalPhasesRaw.add(record.global_phase_raw);
    if (record.cn_phase_norm) current.cnPhasesNorm.add(record.cn_phase_norm);
    if (record.global_phase_norm)
      current.globalPhasesNorm.add(record.global_phase_norm);
    if (record.updated_date) current.updatedDates.add(record.updated_date);
    if (rowLine > 0) current.sourceRows.push(rowLine);

    if (!current.mechanism && record.mechanism)
      current.mechanism = normalize(record.mechanism);
    if (!current.drugClass2 && record.drug_class_2)
      current.drugClass2 = normalize(record.drug_class_2);
    if (!current.drugClass3 && record.drug_class_3)
      current.drugClass3 = normalize(record.drug_class_3);
    if (!current.sourceFile && record.source_file)
      current.sourceFile = normalize(record.source_file);

    map.set(key, current);
  }

  return {
    items: Array.from(map.values()).sort((a, b) =>
      a.standardName.localeCompare(b.standardName, "zh-Hans-CN"),
    ),
    invalidNpuidRows,
  };
}

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function asImportJson(value: Record<string, unknown>): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

async function main() {
  const prisma = new PrismaClient();
  const args = parseArgs(process.argv.slice(2));
  const apply = args.apply === true;
  const inputPathArg =
    (typeof args.input === "string" && args.input) ||
    "server/data/pipeline-gold/pipeline_gold_master.csv";
  const tenantName =
    (typeof args["tenant-name"] === "string" && args["tenant-name"]) ||
    process.env.DEFAULT_TENANT_NAME ||
    "Default Tenant";
  const createdBy =
    (typeof args["created-by"] === "string" && args["created-by"]) ||
    "pipeline_gold_import";

  const inputPath = path.isAbsolute(inputPathArg)
    ? inputPathArg
    : path.resolve(process.cwd(), inputPathArg);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input CSV not found: ${inputPath}`);
  }

  const parsedRows = parseCsv(fs.readFileSync(inputPath, "utf8"));
  if (parsedRows.length <= 1) {
    throw new Error(`Input CSV has no data rows: ${inputPath}`);
  }
  const headers = parsedRows[0].values.map((h) =>
    normalize(h).replace(/^\uFEFF/, ""),
  );
  for (const expected of EXPECTED_HEADERS) {
    if (!headers.includes(expected)) {
      throw new Error(`Missing expected column: ${expected}`);
    }
  }
  const records = toRecords(parsedRows);
  const aggregatedOutput = buildAggregated(records);
  const aggregated = aggregatedOutput.items;

  const tenant =
    (await prisma.tenant.findUnique({ where: { name: tenantName } })) ??
    (apply ? await prisma.tenant.create({ data: { name: tenantName } }) : null);
  if (!tenant) {
    throw new Error(`Tenant not found in dry-run mode: ${tenantName}`);
  }

  const result: ImportResult = {
    mode: apply ? "apply" : "dry-run",
    tenantName,
    tenantId: tenant.id,
    inputPath,
    parsedRows: records.length,
    aggregatedDrugs: aggregated.length,
    company: { existing: 0, created: 0, updated: 0, skipped: 0 },
    drug: {
      existing: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      unresolvedCompany: 0,
    },
    unresolvedCompanies: [],
    warnings: [],
  };
  if (aggregatedOutput.invalidNpuidRows > 0) {
    result.warnings.push(
      `invalid NPUID rows ignored: ${aggregatedOutput.invalidNpuidRows} (only DR* pattern kept)`,
    );
  }

  const existingCompanies = await prisma.company.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      name: true,
      standardName: true,
      normalizedName: true,
      aliases: true,
      parentCompanyName: true,
      region: true,
      externalIds: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const companyById = new Map<string, CompanySnapshot>();
  const companyIndex = new Map<string, string>(); // normalized -> companyId

  const registerCompanyIndex = (company: CompanySnapshot) => {
    companyById.set(company.id, company);
    const candidates = [
      company.name,
      company.standardName ?? "",
      company.normalizedName ?? "",
      ...company.aliases,
    ];
    for (const candidate of candidates) {
      const normalizedName = StringSimilarity.normalizeCompanyName(candidate);
      if (!normalizedName) continue;
      if (!companyIndex.has(normalizedName))
        companyIndex.set(normalizedName, company.id);
    }
  };

  existingCompanies.forEach((item) => registerCompanyIndex(item));

  const companyNames = new Set<string>();
  aggregated.forEach((item) => companyNames.add(item.primaryCompanyName));

  for (const companyName of Array.from(companyNames).sort((a, b) =>
    a.localeCompare(b, "zh-Hans-CN"),
  )) {
    const normalizedName = StringSimilarity.normalizeCompanyName(companyName);
    if (!normalizedName) {
      result.company.skipped += 1;
      continue;
    }

    const existingId = companyIndex.get(normalizedName);
    if (existingId) {
      result.company.existing += 1;
      const existing = companyById.get(existingId);
      if (!existing) continue;

      const mergedAliases = sortedUnique(
        new Set([...existing.aliases, companyName, existing.name]),
      );
      const needsAliasUpdate = !setEquals(
        sortedUnique(existing.aliases),
        mergedAliases,
      );
      if (needsAliasUpdate) {
        result.company.updated += 1;
        if (apply) {
          const updated = await prisma.company.update({
            where: { id: existing.id },
            data: { aliases: mergedAliases },
            select: {
              id: true,
              name: true,
              standardName: true,
              normalizedName: true,
              aliases: true,
              parentCompanyName: true,
              region: true,
              externalIds: true,
              createdAt: true,
            },
          });
          registerCompanyIndex(updated);
        } else {
          registerCompanyIndex({
            ...existing,
            aliases: mergedAliases,
          });
        }
      }
      continue;
    }

    result.company.created += 1;
    if (apply) {
      const created = await prisma.company.create({
        data: {
          tenantId: tenant.id,
          name: companyName,
          standardName: companyName,
          normalizedName,
          aliases: [companyName],
          createdBy,
          externalIds: asImportJson({
            source: "pipeline_gold_master",
            importedAt: nowIso(),
          }),
        },
        select: {
          id: true,
          name: true,
          standardName: true,
          normalizedName: true,
          aliases: true,
          parentCompanyName: true,
          region: true,
          externalIds: true,
          createdAt: true,
        },
      });
      registerCompanyIndex(created);
    } else {
      const synthetic: CompanySnapshot = {
        id: `dry-company-${normalizedName}`,
        name: companyName,
        standardName: companyName,
        normalizedName,
        aliases: [companyName],
        parentCompanyName: null,
        region: null,
        externalIds: { source: "pipeline_gold_master", importedAt: nowIso() },
        createdAt: new Date(),
      };
      registerCompanyIndex(synthetic);
    }
  }

  const existingDrugs = await prisma.drug.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      standardName: true,
      companyId: true,
      aliases: true,
      targets: true,
      indications: true,
      drugType: true,
      description: true,
      externalIds: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const drugById = new Map<string, DrugSnapshot>();
  const drugByNpuid = new Map<string, string>(); // npuid -> drugId
  const drugByNameCompany = new Map<string, string>(); // normalizedName|companyId -> drugId

  const registerDrugIndex = (drug: DrugSnapshot) => {
    drugById.set(drug.id, drug);
    const external = jsonObj(drug.externalIds);
    const npuid = normalize(String(external.npuid ?? ""));
    if (npuid && !drugByNpuid.has(npuid)) drugByNpuid.set(npuid, drug.id);
    const nameCompanyKey = `${StringSimilarity.normalizeDrugName(drug.standardName)}|${drug.companyId}`;
    if (!drugByNameCompany.has(nameCompanyKey))
      drugByNameCompany.set(nameCompanyKey, drug.id);
  };
  existingDrugs.forEach((item) => registerDrugIndex(item));

  for (const item of aggregated) {
    const companyId = companyIndex.get(
      StringSimilarity.normalizeCompanyName(item.primaryCompanyName),
    );
    if (!companyId) {
      result.drug.unresolvedCompany += 1;
      result.unresolvedCompanies.push(item.primaryCompanyName);
      continue;
    }

    const byNpuidId = item.npuid ? drugByNpuid.get(item.npuid) : undefined;
    const byNameCompanyId = drugByNameCompany.get(
      `${StringSimilarity.normalizeDrugName(item.standardName)}|${companyId}`,
    );
    const existingId = byNpuidId ?? byNameCompanyId;

    const aliases = sortedUnique(item.aliases);
    const targets = sortedUnique(item.targets);
    const indications = sortedUnique(item.indications);
    const drugType = item.drugClass2 || item.drugClass1 || "未分类";
    const description =
      item.mechanism && item.mechanism.length > 1000
        ? item.mechanism.slice(0, 1000)
        : item.mechanism || null;
    const latestUpdated = pickLatestDateIso(item.updatedDates);
    const externalPatch: Record<string, unknown> = {
      npuid: item.npuid || undefined,
      source: "pipeline_gold_master",
      latestUpdatedDate: latestUpdated,
      cnPhaseRaw: sortedUnique(item.cnPhasesRaw),
      globalPhaseRaw: sortedUnique(item.globalPhasesRaw),
      cnPhaseNorm: sortedUnique(item.cnPhasesNorm),
      globalPhaseNorm: sortedUnique(item.globalPhasesNorm),
      globalStatus: sortedUnique(item.globalStatuses),
      diseaseAreas: sortedUnique(item.diseaseAreas),
      sourceRowsSample: item.sourceRows.slice(0, 20),
      sourceFile: item.sourceFile,
      classes: {
        level1: item.drugClass1 || undefined,
        level2: item.drugClass2 || undefined,
        level3: item.drugClass3 || undefined,
      },
    };

    if (!existingId) {
      result.drug.created += 1;
      if (apply) {
        const created = await prisma.drug.create({
          data: {
            tenantId: tenant.id,
            standardName: item.standardName,
            aliases,
            drugType,
            companyId,
            targets,
            indications,
            description,
            externalIds: asImportJson(externalPatch),
            createdBy,
          },
          select: {
            id: true,
            standardName: true,
            companyId: true,
            aliases: true,
            targets: true,
            indications: true,
            drugType: true,
            description: true,
            externalIds: true,
            createdAt: true,
          },
        });
        registerDrugIndex(created);
      } else {
        const synthetic: DrugSnapshot = {
          id: `dry-drug-${item.key}`,
          standardName: item.standardName,
          companyId,
          aliases,
          targets,
          indications,
          drugType,
          description,
          externalIds: externalPatch as Prisma.JsonValue,
          createdAt: new Date(),
        };
        registerDrugIndex(synthetic);
      }
      continue;
    }

    result.drug.existing += 1;
    const existing = drugById.get(existingId);
    if (!existing) {
      result.drug.skipped += 1;
      continue;
    }

    const mergedAliases = sortedUnique(
      new Set([...existing.aliases, ...aliases]),
    );
    const mergedTargets = sortedUnique(
      new Set([...existing.targets, ...targets]),
    );
    const mergedIndications = sortedUnique(
      new Set([...existing.indications, ...indications]),
    );
    const mergedExternal = {
      ...jsonObj(existing.externalIds),
      ...externalPatch,
    };

    const hasArrayChanges =
      !setEquals(sortedUnique(existing.aliases), mergedAliases) ||
      !setEquals(sortedUnique(existing.targets), mergedTargets) ||
      !setEquals(sortedUnique(existing.indications), mergedIndications);
    const hasTypeChange =
      normalize(existing.drugType) !== normalize(drugType) && Boolean(drugType);
    const hasDescriptionChange =
      normalize(existing.description ?? "") !== normalize(description ?? "");
    const hasExternalChange =
      JSON.stringify(existing.externalIds ?? {}) !==
      JSON.stringify(mergedExternal);

    if (
      hasArrayChanges ||
      hasTypeChange ||
      hasDescriptionChange ||
      hasExternalChange ||
      existing.companyId !== companyId
    ) {
      result.drug.updated += 1;
      if (apply) {
        const updated = await prisma.drug.update({
          where: { id: existing.id },
          data: {
            companyId,
            aliases: mergedAliases,
            targets: mergedTargets,
            indications: mergedIndications,
            drugType,
            description,
            externalIds: asImportJson(mergedExternal),
          },
          select: {
            id: true,
            standardName: true,
            companyId: true,
            aliases: true,
            targets: true,
            indications: true,
            drugType: true,
            description: true,
            externalIds: true,
            createdAt: true,
          },
        });
        registerDrugIndex(updated);
      } else {
        registerDrugIndex({
          ...existing,
          companyId,
          aliases: mergedAliases,
          targets: mergedTargets,
          indications: mergedIndications,
          drugType,
          description,
          externalIds: mergedExternal as Prisma.JsonValue,
        });
      }
    }
  }

  result.unresolvedCompanies = Array.from(
    new Set(result.unresolvedCompanies),
  ).sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
  if (result.unresolvedCompanies.length > 0) {
    result.warnings.push(
      `unresolved companies: ${result.unresolvedCompanies.length} (first 20: ${result.unresolvedCompanies
        .slice(0, 20)
        .join(", ")})`,
    );
  }

  const reportDir = path.resolve(process.cwd(), "server/data/pipeline-gold");
  fs.mkdirSync(reportDir, { recursive: true });
  const reportFile = path.join(
    reportDir,
    `pipeline_gold_import_report_${apply ? "apply" : "dryrun"}_${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`,
  );
  fs.writeFileSync(reportFile, JSON.stringify(result, null, 2), "utf8");

  console.log(JSON.stringify({ ...result, reportFile }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
