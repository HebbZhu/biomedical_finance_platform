import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseAliyunBizRawData } from "../server/services/entity-resolution/company-biz-transform";
import {
  buildStandardBizProfile,
  StandardBizRow,
} from "../server/services/entity-resolution/company-biz-standard";
import { ingestAliyunProfileToKnowledge } from "../server/services/entity-resolution/company-knowledge-ingestion";

type ImportReport = {
  mode: "dry-run" | "apply";
  tenantName: string;
  tenantId: string;
  inputPath: string;
  totalRows: number;
  processed: number;
  skipped: number;
  failed: number;
  aliasEnhancedCompanies: number;
  englishAliasCount: number;
  warnings: string[];
  validationWarningsSample: string[];
};

const normalize = (value: string | undefined | null) => (value ?? "").trim();

const parseArgs = (argv: string[]) => {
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
};

const parseJsonLines = (content: string): StandardBizRow[] => {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as StandardBizRow);
};

const readField = (row: StandardBizRow, ...keys: string[]): string => {
  for (const key of keys) {
    const value = normalize(String(row[key] ?? ""));
    if (value) return value;
  }
  return "";
};

const splitAliasText = (value: string): string[] =>
  value
    .split(/[|｜;；、,/]/)
    .map((item) => normalize(item))
    .filter(Boolean);

const isLikelyAlias = (value: string) => value.length >= 2 && value.length <= 120;

const extractBracketNames = (value: string): string[] => {
  const matches = value.matchAll(/[\(（\[]([^()\]）]+)[\)）\]]/g);
  const result: string[] = [];
  for (const match of matches) {
    const text = normalize(match[1]);
    if (text) result.push(text);
  }
  return result;
};

const isEnglishLike = (value: string) => /[A-Za-z]/.test(value);

const extractAliasCandidates = (row: StandardBizRow) => {
  const companyName = readField(row, "company_name", "企业名称");
  const formerNames = readField(row, "former_name_detail", "曾用名详情");

  const candidateSet = new Set<string>();
  if (companyName) {
    candidateSet.add(companyName);
    for (const extra of extractBracketNames(companyName)) candidateSet.add(extra);
  }
  for (const item of splitAliasText(formerNames)) {
    candidateSet.add(item);
    for (const extra of extractBracketNames(item)) candidateSet.add(extra);
  }

  const aliases = Array.from(candidateSet).filter(isLikelyAlias).slice(0, 80);
  const englishAliases = aliases.filter(isEnglishLike).slice(0, 20);
  return { aliases, englishAliases };
};

async function main() {
  const prisma = new PrismaClient();
  const args = parseArgs(process.argv.slice(2));
  const apply = args.apply === true;
  const inputPathArg =
    (typeof args.input === "string" && args.input) ||
    "server/data/company-biz/company_biz_master.jsonl";
  const tenantName =
    (typeof args["tenant-name"] === "string" && args["tenant-name"]) ||
    process.env.DEFAULT_TENANT_NAME ||
    "Default Tenant";
  const createdBy =
    (typeof args["created-by"] === "string" && args["created-by"]) ||
    "company_biz_standard_import";

  const inputPath = path.isAbsolute(inputPathArg)
    ? inputPathArg
    : path.resolve(process.cwd(), inputPathArg);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input JSONL not found: ${inputPath}`);
  }

  const raw = fs.readFileSync(inputPath, "utf8");
  const rows = parseJsonLines(raw);

  const tenant =
    (await prisma.tenant.findUnique({ where: { name: tenantName } })) ??
    (apply ? await prisma.tenant.create({ data: { name: tenantName } }) : null);
  if (!tenant) {
    throw new Error(`Tenant not found in dry-run mode: ${tenantName}`);
  }

  const report: ImportReport = {
    mode: apply ? "apply" : "dry-run",
    tenantName,
    tenantId: tenant.id,
    inputPath,
    totalRows: rows.length,
    processed: 0,
    skipped: 0,
    failed: 0,
    aliasEnhancedCompanies: 0,
    englishAliasCount: 0,
    warnings: [],
    validationWarningsSample: [],
  };

  for (const row of rows) {
    const build = buildStandardBizProfile(row);
    if (!build.ok || !build.profile) {
      report.skipped += 1;
      if (build.skipReason) report.warnings.push(build.skipReason);
      continue;
    }

    const validation = parseAliyunBizRawData({
      rawData: build.profile.rawData,
      companyName: build.profile.base?.companyName,
      creditNo: build.profile.base?.creditNo,
    });
    for (const warning of validation.validation.warnings) {
      if (report.validationWarningsSample.length < 20) {
        report.validationWarningsSample.push(warning);
      }
    }

    if (!apply) {
      report.processed += 1;
      continue;
    }

    try {
      const result = await ingestAliyunProfileToKnowledge({
        tenantId: tenant.id,
        queryName: build.profile.base?.companyName ?? "",
        profile: build.profile,
        createdBy,
        sourceOverride: "biz_standard_data",
      });

      const companyId = result.companyId;
      if (companyId) {
        const aliasEnhancement = extractAliasCandidates(row);
        if (aliasEnhancement.aliases.length > 0) {
          const current = await prisma.company.findUnique({
            where: { id: companyId },
            select: { aliases: true, externalIds: true },
          });
          if (current) {
            const aliasSet = new Set<string>(current.aliases ?? []);
            for (const alias of aliasEnhancement.aliases) aliasSet.add(alias);
            const mergedAliases = Array.from(aliasSet).filter(Boolean).slice(0, 120);
            const changed =
              mergedAliases.length !== (current.aliases ?? []).length ||
              mergedAliases.some((alias) => !(current.aliases ?? []).includes(alias));

            const existingExternal =
              current.externalIds && typeof current.externalIds === "object"
                ? (current.externalIds as Record<string, unknown>)
                : {};
            const existingEnglishAliases = Array.isArray(existingExternal.englishAliases)
              ? (existingExternal.englishAliases as string[])
              : [];
            const externalEnglishSet = new Set<string>(
              existingEnglishAliases,
            );
            for (const alias of aliasEnhancement.englishAliases) {
              externalEnglishSet.add(alias);
            }
            const englishAliases = Array.from(externalEnglishSet).slice(0, 40);
            const englishChanged =
              englishAliases.length !== existingEnglishAliases.length ||
              englishAliases.some((alias) => !existingEnglishAliases.includes(alias));

            if (changed || englishChanged) {
              await prisma.company.update({
                where: { id: companyId },
                data: {
                  aliases: mergedAliases,
                  externalIds: {
                    ...existingExternal,
                    englishAliases,
                    aliasEnhancedAt: new Date().toISOString(),
                    aliasEnhancedSource: "biz_standard_data",
                  },
                },
              });
              report.aliasEnhancedCompanies += 1;
              report.englishAliasCount += aliasEnhancement.englishAliases.length;
            }
          }
        }
      }

      report.processed += 1;
    } catch (error) {
      report.failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      report.warnings.push(
        `row ${normalize(String(row.source_row)) || "?"} failed: ${message}`,
      );
    }
  }

  const reportDir = path.resolve(process.cwd(), "server/data/company-biz");
  fs.mkdirSync(reportDir, { recursive: true });
  const reportFile = path.join(
    reportDir,
    `company_biz_import_report_${apply ? "apply" : "dryrun"}_${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`,
  );
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), "utf8");

  console.log(JSON.stringify({ ...report, reportFile }, null, 2));
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
