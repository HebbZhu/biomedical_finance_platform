import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import {
  AliasReviewStatus,
  PrismaClient,
  TransactionAssetResolutionStatus,
  TransactionType,
} from "@prisma/client";
import { StringSimilarity } from "../server/services/entity-resolution/string-similarity";
import {
  classifyTransactionAssetKind,
  inferTransactionType,
  matchAssetToDrug,
  normalizeAmountToMillionUsd,
  normalizeAssetMatchKey,
  normalizeText,
  splitParties,
  type DrugMatchCandidate,
  type TransactionAssetKindValue,
} from "../server/services/transactions/transaction-normalizer";
import { buildTransactionAssetQualityMeta } from "../server/services/transactions/transaction-asset-quality";

type JsonRow = Record<string, unknown>;

type AssetAliasDictionary = {
  version: string;
  updatedAt: string;
  aliases: Record<string, string>;
  meta: Record<
    string,
    {
      source: string;
      confidence: number;
      usage: number;
      lastSeenAt: string;
    }
  >;
};

type ImportReport = {
  mode: "dry-run" | "apply";
  tenantName: string;
  tenantId: string;
  inputPath: string;
  totalRows: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  unresolvedDrugs: number;
  pendingAssetReviews: number;
  nonDrugAssets: number;
  classifiedDrugAssets: number;
  classifiedPackageAssets: number;
  classifiedPlatformAssets: number;
  classifiedTechnologyAssets: number;
  classifiedOtherAssets: number;
  matchedByDictionary: number;
  matchedByExact: number;
  matchedByFuzzy: number;
  autoLearnedAssetAliases: number;
  normalizedAmountRows: number;
  warnings: string[];
  dictionaryPath: string;
};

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

const parseJsonLines = (content: string): JsonRow[] =>
  content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => JSON.parse(line) as JsonRow);

const readField = (row: JsonRow, ...keys: string[]): string => {
  for (const key of keys) {
    const value = normalizeText(row[key]);
    if (value) return value;
  }
  return "";
};

const parseDate = (value: unknown): Date | null => {
  const text = normalizeText(value);
  if (!text) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const buildSignature = (args: {
  transactionType: TransactionType;
  announcedDate: Date;
  sellerId?: string | null;
  buyerId?: string | null;
  description?: string | null;
}) =>
  [
    args.transactionType,
    args.announcedDate.toISOString().slice(0, 10),
    args.sellerId ?? "",
    args.buyerId ?? "",
    normalizeText(args.description).toLowerCase(),
  ].join("|");

const defaultDictionary = (): AssetAliasDictionary => ({
  version: "1.0",
  updatedAt: new Date().toISOString(),
  aliases: {},
  meta: {},
});

const loadAliasDictionary = (dictionaryPath: string): AssetAliasDictionary => {
  if (!fs.existsSync(dictionaryPath)) return defaultDictionary();
  try {
    const raw = JSON.parse(fs.readFileSync(dictionaryPath, "utf8")) as unknown;
    if (!raw || typeof raw !== "object") return defaultDictionary();
    const data = raw as Partial<AssetAliasDictionary>;
    const aliases =
      data.aliases && typeof data.aliases === "object" ? data.aliases : {};
    const meta = data.meta && typeof data.meta === "object" ? data.meta : {};
    return {
      version: data.version ?? "1.0",
      updatedAt: data.updatedAt ?? new Date().toISOString(),
      aliases: aliases as Record<string, string>,
      meta: meta as AssetAliasDictionary["meta"],
    };
  } catch {
    return defaultDictionary();
  }
};

const parseEnvNumber = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const mergeEffectiveAliasDictionary = (args: {
  baseDictionary: AssetAliasDictionary;
  approvedRules: Array<{
    normalizedAlias: string;
    canonicalDrugName: string | null;
  }>;
  blockedAliases: string[];
}) => {
  const blocked = new Set(args.blockedAliases);
  const merged: Record<string, string> = {};

  for (const [key, value] of Object.entries(args.baseDictionary.aliases)) {
    if (blocked.has(key) || !value) continue;
    merged[key] = value;
  }

  for (const rule of args.approvedRules) {
    const key = normalizeAssetMatchKey(rule.normalizedAlias);
    const canonical = normalizeText(rule.canonicalDrugName);
    if (!key || !canonical || blocked.has(key)) continue;
    merged[key] = canonical;
  }

  return merged;
};

const incrementClassificationCount = (
  report: ImportReport,
  kind: TransactionAssetKindValue,
) => {
  if (kind === "DRUG") report.classifiedDrugAssets += 1;
  else if (kind === "PACKAGE") report.classifiedPackageAssets += 1;
  else if (kind === "PLATFORM") report.classifiedPlatformAssets += 1;
  else if (kind === "TECHNOLOGY") report.classifiedTechnologyAssets += 1;
  else report.classifiedOtherAssets += 1;
};

async function main() {
  const prisma = new PrismaClient();
  const args = parseArgs(process.argv.slice(2));
  const apply = args.apply === true;
  const inputPathArg =
    (typeof args.input === "string" && args.input) ||
    "server/data/transactions/transactions_master.jsonl";
  const dictionaryPathArg =
    (typeof args["dictionary-path"] === "string" && args["dictionary-path"]) ||
    "server/data/transactions/asset-alias-dictionary.json";
  const tenantName =
    (typeof args["tenant-name"] === "string" && args["tenant-name"]) ||
    process.env.DEFAULT_TENANT_NAME ||
    "Default Tenant";
  const createdBy =
    (typeof args["created-by"] === "string" && args["created-by"]) ||
    "transactions_standard_import";

  const inputPath = path.isAbsolute(inputPathArg)
    ? inputPathArg
    : path.resolve(process.cwd(), inputPathArg);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input JSONL not found: ${inputPath}`);
  }

  const dictionaryPath = path.isAbsolute(dictionaryPathArg)
    ? dictionaryPathArg
    : path.resolve(process.cwd(), dictionaryPathArg);
  fs.mkdirSync(path.dirname(dictionaryPath), { recursive: true });
  const aliasDictionary = loadAliasDictionary(dictionaryPath);

  const rows = parseJsonLines(fs.readFileSync(inputPath, "utf8"));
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
    created: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    unresolvedDrugs: 0,
    pendingAssetReviews: 0,
    nonDrugAssets: 0,
    classifiedDrugAssets: 0,
    classifiedPackageAssets: 0,
    classifiedPlatformAssets: 0,
    classifiedTechnologyAssets: 0,
    classifiedOtherAssets: 0,
    matchedByDictionary: 0,
    matchedByExact: 0,
    matchedByFuzzy: 0,
    autoLearnedAssetAliases: 0,
    normalizedAmountRows: 0,
    warnings: [],
    dictionaryPath,
  };

  const existingAliasReviews = await prisma.transactionAssetAliasReview.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      normalizedAlias: true,
      status: true,
      usage: true,
      confidence: true,
      assetKind: true,
      canonicalDrugId: true,
      canonicalDrugName: true,
      source: true,
      lastSeenAt: true,
    },
  });
  const aliasReviewIndex = new Map(
    existingAliasReviews.map((item) => [item.normalizedAlias, item]),
  );
  const approvedRules = existingAliasReviews
    .filter((item) => item.status === AliasReviewStatus.APPROVED)
    .map((item) => ({
      normalizedAlias: item.normalizedAlias,
      canonicalDrugName: item.canonicalDrugName,
    }));
  const blockedAliases = existingAliasReviews
    .filter((item) => item.status === AliasReviewStatus.BLOCKED)
    .map((item) => item.normalizedAlias);
  const effectiveAliasDictionary = mergeEffectiveAliasDictionary({
    baseDictionary: aliasDictionary,
    approvedRules,
    blockedAliases,
  });

  const fxRateToUsd = {
    USD: parseEnvNumber(process.env.FX_RATE_USD_TO_USD, 1),
    CNY: parseEnvNumber(process.env.FX_RATE_CNY_TO_USD, 1 / 7.2),
    EUR: parseEnvNumber(process.env.FX_RATE_EUR_TO_USD, 1.08),
    GBP: parseEnvNumber(process.env.FX_RATE_GBP_TO_USD, 1.27),
    JPY: parseEnvNumber(process.env.FX_RATE_JPY_TO_USD, 0.0067),
  };

  const companies = await prisma.company.findMany({
    where: { tenantId: tenant.id },
    select: { id: true, name: true, standardName: true, aliases: true },
    orderBy: { createdAt: "asc" },
  });
  const companyIndex = new Map<string, string>();
  const registerCompany = (id: string, name: string, aliases: string[]) => {
    const candidates = [name, ...aliases];
    for (const candidate of candidates) {
      const normalized = StringSimilarity.normalizeCompanyName(candidate);
      if (normalized && !companyIndex.has(normalized)) {
        companyIndex.set(normalized, id);
      }
    }
  };
  companies.forEach((company) =>
    registerCompany(
      company.id,
      company.standardName ?? company.name,
      company.aliases ?? [],
    ),
  );

  const drugs = await prisma.drug.findMany({
    where: { tenantId: tenant.id },
    select: { id: true, standardName: true, aliases: true },
    orderBy: { createdAt: "asc" },
  });
  const drugCandidates: DrugMatchCandidate[] = drugs.map((drug) => ({
    id: drug.id,
    standardName: drug.standardName,
    aliases: drug.aliases ?? [],
  }));
  const drugById = new Map(
    drugs.map((drug) => [
      drug.id,
      { standardName: drug.standardName, aliases: drug.aliases ?? [] },
    ]),
  );

  const existingTransactions = await prisma.transaction.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      transactionType: true,
      announcedDate: true,
      sellerId: true,
      buyerId: true,
      description: true,
    },
  });
  const existingBySignature = new Map(
    existingTransactions.map((txn) => [
      buildSignature({
        transactionType: txn.transactionType,
        announcedDate: txn.announcedDate,
        sellerId: txn.sellerId,
        buyerId: txn.buyerId,
        description: txn.description,
      }),
      txn,
    ]),
  );

  const pendingDrugAliasUpdates = new Map<string, Set<string>>();
  const unresolvedDetails: Array<{
    sourceRow: string;
    dealName: string;
    assetName: string;
    suggestions: Array<{ drugId: string; standardName: string; score: number }>;
  }> = [];

  const upsertCompany = async (name: string) => {
    const normalized = StringSimilarity.normalizeCompanyName(name);
    if (!normalized) return null;
    const existingId = companyIndex.get(normalized);
    if (existingId) return existingId;

    if (!apply) {
      const syntheticId = `dry-company-${normalized}`;
      companyIndex.set(normalized, syntheticId);
      return syntheticId;
    }

    const created = await prisma.company.create({
      data: {
        tenantId: tenant.id,
        name,
        standardName: name,
        normalizedName: normalized,
        aliases: [name],
        createdBy,
        externalIds: {
          source: "pharma_magic_transactions",
          importedAt: new Date().toISOString(),
        },
      },
      select: { id: true, name: true, standardName: true, aliases: true },
    });
    registerCompany(created.id, created.standardName ?? created.name, created.aliases);
    return created.id;
  };

  const upsertAliasReview = async (args: {
    aliasRaw: string;
    assetKind: TransactionAssetKindValue;
    canonicalDrugId?: string | null;
    canonicalDrugName?: string | null;
    source: string;
    confidence: number;
  }) => {
    const normalizedAlias = normalizeAssetMatchKey(args.aliasRaw);
    if (!normalizedAlias) {
      return { status: AliasReviewStatus.PENDING, approved: false };
    }

    const existing = aliasReviewIndex.get(normalizedAlias);
    if (!apply) {
      if (!existing) report.pendingAssetReviews += 1;
      return {
        status: existing?.status ?? AliasReviewStatus.PENDING,
        approved: existing?.status === AliasReviewStatus.APPROVED,
      };
    }

    if (existing) {
      const updated = await prisma.transactionAssetAliasReview.update({
        where: { id: existing.id },
        data: {
          usage: (existing.usage ?? 0) + 1,
          lastSeenAt: new Date(),
          source: args.source,
          confidence:
            typeof existing.confidence === "number"
              ? Math.max(existing.confidence, args.confidence)
              : args.confidence,
          assetKind: existing.assetKind ?? args.assetKind,
          canonicalDrugId:
            existing.status === AliasReviewStatus.PENDING
              ? existing.canonicalDrugId ?? args.canonicalDrugId ?? undefined
              : existing.canonicalDrugId ?? undefined,
          canonicalDrugName:
            existing.status === AliasReviewStatus.PENDING
              ? existing.canonicalDrugName ?? args.canonicalDrugName ?? undefined
              : existing.canonicalDrugName ?? undefined,
        },
      });
      aliasReviewIndex.set(normalizedAlias, updated);
      return {
        status: updated.status,
        approved: updated.status === AliasReviewStatus.APPROVED,
      };
    }

    const created = await prisma.transactionAssetAliasReview.create({
      data: {
        tenantId: tenant.id,
        aliasRaw: args.aliasRaw,
        normalizedAlias,
        assetKind: args.assetKind,
        status: AliasReviewStatus.PENDING,
        canonicalDrugId: args.canonicalDrugId ?? undefined,
        canonicalDrugName: args.canonicalDrugName ?? undefined,
        source: args.source,
        confidence: args.confidence,
        usage: 1,
        lastSeenAt: new Date(),
      },
    });
    aliasReviewIndex.set(normalizedAlias, created);
    report.pendingAssetReviews += 1;
    return { status: created.status, approved: false };
  };

  for (const row of rows) {
    const dealName = readField(row, "deal_name");
    const announcedDate = parseDate(readField(row, "deal_date"));
    if (!dealName || !announcedDate) {
      report.skipped += 1;
      report.warnings.push(
        `skip row ${readField(row, "source_row") || "?"}: missing deal name or date`,
      );
      continue;
    }

    const sellerName = splitParties(readField(row, "seller"))[0];
    const buyerName = splitParties(readField(row, "buyer"))[0];
    const sellerId = sellerName ? await upsertCompany(sellerName) : null;
    const buyerId = buyerName ? await upsertCompany(buyerName) : null;

    const transactionType = inferTransactionType(
      readField(row, "deal_type_l1"),
      readField(row, "deal_type_l2"),
      dealName,
    ) as TransactionType;

    const totalAmount = normalizeAmountToMillionUsd({
      value: readField(row, "total_amount_musd_raw"),
      defaultCurrency: "USD",
      defaultUnit: "million",
      fxRateToUsd,
    });
    const upfrontAmount = normalizeAmountToMillionUsd({
      value: readField(row, "upfront_amount_musd_raw"),
      defaultCurrency: "USD",
      defaultUnit: "million",
      fxRateToUsd,
    });
    const milestoneAmount = normalizeAmountToMillionUsd({
      value: readField(row, "milestone_amount_musd_raw"),
      defaultCurrency: "USD",
      defaultUnit: "million",
      fxRateToUsd,
    });

    let normalizedTotal = totalAmount.millionUsd;
    if (
      normalizedTotal == null &&
      upfrontAmount.millionUsd != null &&
      milestoneAmount.millionUsd != null
    ) {
      normalizedTotal = Number(
        (upfrontAmount.millionUsd + milestoneAmount.millionUsd).toFixed(6),
      );
    }
    if (normalizedTotal != null) report.normalizedAmountRows += 1;

    const assetName = readField(row, "asset_name");
    const assetKind = classifyTransactionAssetKind(assetName);
    incrementClassificationCount(report, assetKind);
    if (assetKind !== "DRUG" && assetName) report.nonDrugAssets += 1;

    const shouldMatchDrug = assetKind === "DRUG" || assetKind === "PACKAGE";
    const match = shouldMatchDrug
      ? matchAssetToDrug({
          assetName,
          candidates: drugCandidates,
          aliasDictionary: effectiveAliasDictionary,
          minFuzzyScore: 0.92,
        })
      : {
          drugId: null,
          matchedName: null,
          matchedBy: "none" as const,
          confidence: 0,
          suggestions: [] as Array<{ drugId: string; standardName: string; score: number }>,
          consumedToken: null,
        };
    const drugId = match.drugId;

    if (!drugId && assetName && assetKind === "DRUG") {
      report.unresolvedDrugs += 1;
      unresolvedDetails.push({
        sourceRow: readField(row, "source_row"),
        dealName,
        assetName,
        suggestions: match.suggestions.slice(0, 3),
      });
    } else if (match.matchedBy === "dictionary") {
      report.matchedByDictionary += 1;
    } else if (match.matchedBy === "exact") {
      report.matchedByExact += 1;
    } else if (match.matchedBy === "fuzzy") {
      report.matchedByFuzzy += 1;
    }

    if (drugId && match.consumedToken && match.matchedName) {
      const review = await upsertAliasReview({
        aliasRaw: match.consumedToken,
        assetKind,
        canonicalDrugId: drugId,
        canonicalDrugName: match.matchedName,
        source: `auto_${match.matchedBy}`,
        confidence: match.confidence,
      });

      const drug = review.approved ? drugById.get(drugId) : undefined;
      if (drug && review.approved) {
        const aliasNormalized = StringSimilarity.normalizeDrugName(match.consumedToken);
        const exists = [drug.standardName, ...drug.aliases].some(
          (name) => StringSimilarity.normalizeDrugName(name) === aliasNormalized,
        );
        if (!exists) {
          const set = pendingDrugAliasUpdates.get(drugId) ?? new Set<string>();
          set.add(match.consumedToken);
          pendingDrugAliasUpdates.set(drugId, set);
          report.autoLearnedAssetAliases += 1;
        }
      }
    }

    const signature = buildSignature({
      transactionType,
      announcedDate,
      sellerId,
      buyerId,
      description: dealName,
    });

    const termsPayload = {
      dealType1: readField(row, "deal_type_l1"),
      dealType2: readField(row, "deal_type_l2"),
      assetName,
      assetKind,
      projectType: readField(row, "asset_type"),
      targets: readField(row, "targets"),
      pharmacology: readField(row, "pharmacology_type"),
      mechanism: readField(row, "mechanism"),
      disease: readField(row, "disease"),
      diseaseArea: readField(row, "disease_area"),
      phaseAtDeal: readField(row, "phase_at_deal"),
      rights: readField(row, "rights_info"),
      projectStatus: readField(row, "project_status"),
      globalStatus: readField(row, "global_status"),
      globalPhase: readField(row, "global_phase"),
      globalPhaseStartDate: readField(row, "global_phase_start_date"),
      cnPhase: readField(row, "cn_phase"),
      tags: readField(row, "hot_tags"),
      sourceRow: readField(row, "source_row"),
      sourceFile: readField(row, "source_file"),
      amountStandardized: {
        baseCurrency: "USD",
        baseUnit: "million",
        total: totalAmount,
        upfront: upfrontAmount,
        milestone: milestoneAmount,
        normalizedTotalMillionUsd: normalizedTotal,
        fxRateToUsd,
      },
      drugMatch: {
        matchedBy: match.matchedBy,
        confidence: match.confidence,
        consumedToken: match.consumedToken,
        suggestions: match.suggestions.slice(0, 3),
      },
    };

    const existing = existingBySignature.get(signature);
    if (!apply) {
      if (existing) report.skipped += 1;
      else report.created += 1;
      continue;
    }

    try {
      let persistedTransactionId: string;
      if (existing) {
        const updatedTxn = await prisma.transaction.update({
          where: { id: existing.id },
          data: {
            buyerId,
            sellerId,
            drugId: drugId ?? undefined,
            amount: normalizedTotal ?? undefined,
            currency: "USD",
            description: dealName,
            terms: termsPayload,
            sourceType: "pharma_magic_transactions",
          },
          select: { id: true },
        });
        report.updated += 1;
        persistedTransactionId = updatedTxn.id;
      } else {
        const createdTxn = await prisma.transaction.create({
          data: {
            tenantId: tenant.id,
            transactionType,
            buyerId,
            sellerId,
            drugId: drugId ?? undefined,
            amount: normalizedTotal ?? undefined,
            currency: "USD",
            description: dealName,
            terms: termsPayload,
            announcedDate,
            sourceType: "pharma_magic_transactions",
            createdBy,
          },
          select: { id: true },
        });
        report.created += 1;
        persistedTransactionId = createdTxn.id;
      }

      const sourceRow = readField(row, "source_row") || "";
      const normalizedAssetName = normalizeAssetMatchKey(assetName);
      if (assetName && normalizedAssetName) {
        const reviewState = aliasReviewIndex.get(normalizedAssetName);
        const resolutionStatus =
          reviewState?.status === AliasReviewStatus.BLOCKED
            ? TransactionAssetResolutionStatus.BLOCKED
            : drugId
              ? TransactionAssetResolutionStatus.RESOLVED
              : assetKind === "DRUG" || assetKind === "PACKAGE"
                ? TransactionAssetResolutionStatus.PENDING
                : TransactionAssetResolutionStatus.IGNORED;
        const quality = buildTransactionAssetQualityMeta({
          assetName,
          normalizedAssetName,
          assetKind,
          resolutionStatus,
          matchedBy: match.matchedBy,
          confidence: match.confidence,
          source: "pharma_magic_transactions",
          updatedAt: new Date(),
        });

        await prisma.transactionAssetCandidate.upsert({
          where: {
            tenantId_sourceRow_normalizedAssetName: {
              tenantId: tenant.id,
              sourceRow,
              normalizedAssetName,
            },
          },
          create: {
            tenantId: tenant.id,
            transactionId: persistedTransactionId,
            sourceRow,
            sourceFile: readField(row, "source_file") || undefined,
            dealName,
            assetRawName: assetName,
            normalizedAssetName,
            assetKind,
            resolutionStatus,
            resolvedDrugId: drugId ?? undefined,
            matchedBy: match.matchedBy,
            confidence: match.confidence || undefined,
            suggestions: match.suggestions.slice(0, 5),
            qualityMeta: quality,
            metadata: {
              source: "pharma_magic_transactions",
              sourceRow,
              sourceFile: readField(row, "source_file"),
            },
          },
          update: {
            transactionId: persistedTransactionId,
            sourceFile: readField(row, "source_file") || undefined,
            dealName,
            assetRawName: assetName,
            assetKind,
            resolutionStatus,
            resolvedDrugId: drugId ?? undefined,
            matchedBy: match.matchedBy,
            confidence: match.confidence || undefined,
            suggestions: match.suggestions.slice(0, 5),
            qualityMeta: quality,
            metadata: {
              source: "pharma_magic_transactions",
              sourceRow,
              sourceFile: readField(row, "source_file"),
            },
            lastSeenAt: new Date(),
          },
        });
      }
    } catch (error) {
      report.failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      report.warnings.push(
        `row ${readField(row, "source_row") || "?"} failed: ${message}`,
      );
    }
  }

  if (apply && pendingDrugAliasUpdates.size > 0) {
    for (const [drugId, aliases] of pendingDrugAliasUpdates.entries()) {
      const drug = await prisma.drug.findUnique({
        where: { id: drugId },
        select: { aliases: true, externalIds: true },
      });
      if (!drug) continue;

      const aliasSet = new Set<string>(drug.aliases ?? []);
      for (const alias of aliases) aliasSet.add(alias);
      const mergedAliases = Array.from(aliasSet).slice(0, 200);

      const ext =
        drug.externalIds && typeof drug.externalIds === "object"
          ? (drug.externalIds as Record<string, unknown>)
          : {};
      const learned =
        Array.isArray(ext.transactionLearnedAliases)
          ? (ext.transactionLearnedAliases as string[])
          : [];
      const learnedSet = new Set<string>(learned);
      for (const alias of aliases) learnedSet.add(alias);

      await prisma.drug.update({
        where: { id: drugId },
        data: {
          aliases: mergedAliases,
          externalIds: {
            ...ext,
            transactionLearnedAliases: Array.from(learnedSet).slice(0, 200),
            transactionAliasEnhancedAt: new Date().toISOString(),
          },
        },
      });
    }
  }

  fs.writeFileSync(dictionaryPath, JSON.stringify(aliasDictionary, null, 2), "utf8");

  const reportDir = path.resolve(process.cwd(), "server/data/transactions");
  fs.mkdirSync(reportDir, { recursive: true });
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const reportFile = path.join(
    reportDir,
    `transactions_import_report_${apply ? "apply" : "dryrun"}_${ts}.json`,
  );
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), "utf8");

  const unresolvedFile = path.join(
    reportDir,
    `transactions_unresolved_assets_${apply ? "apply" : "dryrun"}_${ts}.json`,
  );
  fs.writeFileSync(
    unresolvedFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        count: unresolvedDetails.length,
        items: unresolvedDetails.slice(0, 1000),
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log(
    JSON.stringify(
      {
        ...report,
        reportFile,
        unresolvedFile,
      },
      null,
      2,
    ),
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
