import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import prisma from "../../db/prisma";
import { StringSimilarity } from "./string-similarity";
import { AliyunBizCompanyProfileResult } from "./company-biz-evidence";
import { parseAliyunBizRawData } from "./company-biz-transform";

type JsonRecord = Record<string, unknown>;

const ALIYUN_MARKET_SOURCE = "aliyun_market";

const asRecord = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const asInputJson = (value: unknown): Prisma.InputJsonValue =>
  value as Prisma.InputJsonValue;

const firstText = (obj: JsonRecord | null, keys: string[]): string | undefined => {
  if (!obj) return undefined;
  for (const key of keys) {
    const value = obj[key];
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return undefined;
};

const parseDate = (value?: string) => {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
};

const stableJson = (value: unknown) => JSON.stringify(value ?? {});

const buildStableNodeId = (type: string, key: unknown) => {
  const digest = createHash("sha1").update(stableJson(key)).digest("hex").slice(0, 24);
  return `${type}:${digest}`;
};

const appendTemporalRelationVersion = async (args: {
  tenantId: string;
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  properties?: Record<string, unknown>;
  source?: string;
  sourceRef?: string;
  createdBy?: string;
}) => {
  const signatureWhere = {
    tenantId: args.tenantId,
    relationType: args.relationType,
    sourceType: args.sourceType,
    sourceId: args.sourceId,
    targetType: args.targetType,
    targetId: args.targetId,
  };

  const current = await prisma.temporalRelation.findFirst({
    where: { ...signatureWhere, isCurrent: true },
    orderBy: { version: "desc" },
  });

  const properties = args.properties ?? {};
  if (current && stableJson(current.properties) === stableJson(properties)) {
    return { created: false, id: current.id, version: current.version };
  }

  const now = new Date();
  if (current) {
    await prisma.temporalRelation.updateMany({
      where: { ...signatureWhere, isCurrent: true },
      data: { isCurrent: false, validTo: now },
    });
  }

  const latest = await prisma.temporalRelation.findFirst({
    where: signatureWhere,
    orderBy: { version: "desc" },
    select: { version: true },
  });
  const nextVersion = (latest?.version ?? 0) + 1;

  const created = await prisma.temporalRelation.create({
    data: {
      ...signatureWhere,
      validFrom: now,
      isCurrent: true,
      properties: asInputJson(properties),
      version: nextVersion,
      source: args.source,
      sourceRef: args.sourceRef,
      createdBy: args.createdBy,
    },
  });

  return { created: true, id: created.id, version: created.version };
};

const upsertCompanyStubByName = async (args: {
  tenantId: string;
  name: string;
  createdBy?: string;
}) => {
  const name = String(args.name ?? "").trim();
  if (!name) return null;

  const normalizedName = StringSimilarity.normalizeCompanyName(name);
  const existing = await prisma.company.findFirst({
    where: {
      tenantId: args.tenantId,
      OR: [{ name }, { standardName: name }, { normalizedName }],
    },
    orderBy: { createdAt: "asc" },
  });
  if (existing) return existing;

  return prisma.company.create({
    data: {
      tenantId: args.tenantId,
      name,
      standardName: name,
      normalizedName,
      aliases: [name],
      createdBy: args.createdBy,
    },
  });
};

export const ingestAliyunProfileToKnowledge = async (args: {
  tenantId: string;
  queryName: string;
  profile: AliyunBizCompanyProfileResult;
  createdBy?: string;
  sourceOverride?: string;
}) => {
  const sourceTag = args.sourceOverride ?? ALIYUN_MARKET_SOURCE;
  if (!args.profile.ok || !args.profile.base?.companyName) {
    return {
      persisted: false,
      reason: "profile_not_ok_or_missing_company_name",
      companyId: undefined as string | undefined,
      relationCreatedCount: 0,
    };
  }

  const base = args.profile.base;
  const rawData = args.profile.rawData ?? {};
  const baseRaw = asRecord(rawData.Base) ?? asRecord(rawData.base);
  const industryRaw = asRecord(rawData.Industry) ?? asRecord(rawData.industry);
  const parsed = parseAliyunBizRawData({
    rawData,
    companyName: base.companyName,
    creditNo: base.creditNo,
  });

  const companyName = String(base.companyName).trim();
  const normalizedName = StringSimilarity.normalizeCompanyName(companyName);
  const queryName = String(args.queryName ?? "").trim();
  const unifiedCode = base.creditNo?.trim() || undefined;
  const stockCode = base.stockCode?.trim() || undefined;
  const sourceRef = `company_full/query?keyword=${encodeURIComponent(queryName || companyName)}`;

  const existing = await prisma.company.findFirst({
    where: {
      tenantId: args.tenantId,
      OR: [
        ...(unifiedCode ? [{ unifiedCode }] : []),
        ...(stockCode ? [{ stockCode }] : []),
        { name: companyName },
        { standardName: companyName },
        { normalizedName },
      ],
    },
    orderBy: { createdAt: "asc" },
  });

  const aliasSet = new Set<string>(existing?.aliases ?? []);
  aliasSet.add(companyName);
  if (queryName && queryName !== companyName) aliasSet.add(queryName);
  if (existing?.name && existing.name !== companyName) aliasSet.add(existing.name);
  for (const usedName of parsed.usedNames) aliasSet.add(usedName);
  const aliases = Array.from(aliasSet).filter(Boolean).slice(0, 120);

  const mergedExternalIds = {
    ...(asRecord(existing?.externalIds) ?? {}),
    companyCode: base.companyCode,
    orgCode: base.orgCode,
    website: base.website ?? args.profile.contact?.website,
    creditNo: base.creditNo,
    stockCode: base.stockCode,
    source: sourceTag,
  };

  const parsedCounts = {
    shareholders: parsed.shareholders.length,
    executives: parsed.executives.length,
    changeEvents: parsed.changeEvents.length,
    legalCases: parsed.legalCases.length,
    licenses: parsed.licenses.length,
    branches: parsed.branches.length,
    usedNames: parsed.usedNames.length,
  };

  const businessInfoRaw = {
    source: sourceTag,
    fetchedAt: new Date().toISOString(),
    queryName,
    api: args.profile.api,
    rawData,
    parsed: {
      counts: parsedCounts,
      validation: parsed.validation,
    },
  };

  const company = existing
    ? await prisma.company.update({
        where: { id: existing.id },
        data: {
          name: companyName,
          standardName: companyName,
          normalizedName,
          aliases,
          stockCode: stockCode ?? existing.stockCode,
          unifiedCode: unifiedCode ?? existing.unifiedCode,
          businessScope:
            firstText(baseRaw, ["BusinessScope", "businessScope", "scope"]) ??
            existing.businessScope,
          registeredCapital:
            firstText(baseRaw, ["Capital", "registeredCapital", "regCapital"]) ??
            existing.registeredCapital,
          establishmentDate: parseDate(base.establishDate) ?? existing.establishmentDate ?? undefined,
          legalRepresentative: base.legalPerson ?? existing.legalRepresentative,
          region: base.province ?? existing.region,
          industry:
            firstText(industryRaw, ["Industry", "industry", "SubIndustry", "subIndustry"]) ??
            existing.industry,
          companyStatus: base.companyStatus ?? existing.companyStatus,
          businessInfoRaw: asInputJson(businessInfoRaw),
          externalIds: asInputJson(mergedExternalIds),
        },
      })
    : await prisma.company.create({
        data: {
          tenantId: args.tenantId,
          name: companyName,
          standardName: companyName,
          normalizedName,
          aliases,
          stockCode,
          unifiedCode,
          businessScope: firstText(baseRaw, ["BusinessScope", "businessScope", "scope"]),
          registeredCapital: firstText(baseRaw, ["Capital", "registeredCapital", "regCapital"]),
          establishmentDate: parseDate(base.establishDate),
          legalRepresentative: base.legalPerson,
          region: base.province,
          industry: firstText(industryRaw, ["Industry", "industry", "SubIndustry", "subIndustry"]),
          companyStatus: base.companyStatus,
          businessInfoRaw: asInputJson(businessInfoRaw),
          externalIds: asInputJson(mergedExternalIds),
          createdBy: args.createdBy,
        },
      });

  let relationCreatedCount = 0;

  const appendRelation = async (input: {
    relationType: string;
    sourceType: string;
    sourceId: string;
    targetType: string;
    targetId: string;
    properties?: Record<string, unknown>;
  }) => {
    const created = await appendTemporalRelationVersion({
      tenantId: args.tenantId,
      source: sourceTag,
      sourceRef,
      createdBy: args.createdBy,
      ...input,
    });
    if (created.created) relationCreatedCount += 1;
  };

  if (company.region) {
    await appendRelation({
      relationType: "located_in",
      sourceType: "company",
      sourceId: company.id,
      targetType: "geography",
      targetId: company.region,
      properties: { region: company.region },
    });
  }

  if (base.legalPerson?.trim()) {
    const legalRepId = buildStableNodeId("person", {
      name: base.legalPerson.trim(),
    });
    await appendRelation({
      relationType: "has_legal_representative",
      sourceType: "company",
      sourceId: company.id,
      targetType: "person",
      targetId: legalRepId,
      properties: { name: base.legalPerson.trim() },
    });
  }

  for (const executive of parsed.executives.slice(0, 100)) {
    const personId = buildStableNodeId("person", { name: executive.name });
    await appendRelation({
      relationType: "works_for",
      sourceType: "person",
      sourceId: personId,
      targetType: "company",
      targetId: company.id,
      properties: {
        name: executive.name,
        positions: executive.positions,
        position: executive.positions.join(", "),
      },
    });
  }

  for (const shareholder of parsed.shareholders.slice(0, 200)) {
    const shareholderId = buildStableNodeId("shareholder", {
      name: shareholder.name,
      shareholderType: shareholder.shareholderType ?? "",
    });
    await appendRelation({
      relationType: "holds_shares_in",
      sourceType: "shareholder",
      sourceId: shareholderId,
      targetType: "company",
      targetId: company.id,
      properties: {
        name: shareholder.name,
        percentage: shareholder.percentage,
        amount: shareholder.amount,
        shareholderType: shareholder.shareholderType,
      },
    });
  }

  for (const event of parsed.changeEvents.slice(0, 300)) {
    const eventId = buildStableNodeId("change_event", event);
    await appendRelation({
      relationType: "has_change_event",
      sourceType: "company",
      sourceId: company.id,
      targetType: "change_event",
      targetId: eventId,
      properties: event,
    });
  }

  for (const legalCase of parsed.legalCases.slice(0, 300)) {
    const caseId = buildStableNodeId("legal_case", legalCase);
    await appendRelation({
      relationType: "has_legal_case",
      sourceType: "company",
      sourceId: company.id,
      targetType: "legal_case",
      targetId: caseId,
      properties: legalCase,
    });
  }

  for (const license of parsed.licenses.slice(0, 300)) {
    const licenseId = buildStableNodeId("license", license);
    await appendRelation({
      relationType: "has_license",
      sourceType: "company",
      sourceId: company.id,
      targetType: "license",
      targetId: licenseId,
      properties: license,
    });
  }

  for (const branch of parsed.branches.slice(0, 300)) {
    const branchId = buildStableNodeId("branch", branch);
    await appendRelation({
      relationType: "has_branch",
      sourceType: "company",
      sourceId: company.id,
      targetType: "branch",
      targetId: branchId,
      properties: branch,
    });
  }

  for (const usedName of parsed.usedNames.slice(0, 100)) {
    const aliasId = buildStableNodeId("name_alias", usedName);
    await appendRelation({
      relationType: "used_name",
      sourceType: "company",
      sourceId: company.id,
      targetType: "name_alias",
      targetId: aliasId,
      properties: { name: usedName },
    });
  }

  const partnersRaw = asArray(rawData.Partners).slice(0, 25);
  for (const row of partnersRaw) {
    const partnerObj = asRecord(row);
    const partnerName = firstText(partnerObj, ["StockName", "stockName", "name"]);
    if (!partnerName) continue;

    const partnerCompany = await upsertCompanyStubByName({
      tenantId: args.tenantId,
      name: partnerName,
      createdBy: args.createdBy,
    });
    if (!partnerCompany || partnerCompany.id === company.id) continue;

    await appendRelation({
      relationType: "invests_in",
      sourceType: "company",
      sourceId: partnerCompany.id,
      targetType: "company",
      targetId: company.id,
      properties: {
        stockPercent: firstText(partnerObj, ["StockPercent", "stockPercent"]),
        stockCapital: firstText(partnerObj, ["StockCapital", "stockCapital"]),
        investType: firstText(partnerObj, ["InvestType", "investType"]),
      },
    });
  }

  const summaryLines = [
    `Company: ${companyName}`,
    `Credit No: ${base.creditNo ?? "N/A"}`,
    `Company Code: ${base.companyCode ?? "N/A"}`,
    `Legal Representative: ${base.legalPerson ?? "N/A"}`,
    `Established Date: ${base.establishDate ?? "N/A"}`,
    `Region: ${base.province ?? "N/A"}`,
    `Query Keyword: ${queryName || companyName}`,
    `Relation Created: ${relationCreatedCount}`,
    `Shareholder Total: ${parsed.validation.shareholderPercentageTotal.toFixed(6)}`,
    `Validation Warnings: ${parsed.validation.warnings.join("; ") || "none"}`,
  ].join("\n");

  const knowledgeItem = await prisma.knowledgeItem.create({
    data: {
      tenantId: args.tenantId,
      title: `Business Profile: ${companyName}`,
      content: summaryLines,
      summary: `${companyName} profile synced, ${relationCreatedCount} relations created/updated.`,
      status: "confirmed",
      sourceType: sourceTag,
      sourceRef,
      tags: asInputJson({
        domain: "company_profile",
        source: sourceTag,
        relationCreatedCount,
        parsedCounts,
        validation: parsed.validation,
      }),
      contributorName: "system_biz_ingestor",
      createdBy: args.createdBy,
    },
  });

  return {
    persisted: true,
    companyId: company.id,
    companyName: company.name,
    relationCreatedCount,
    knowledgeItemId: knowledgeItem.id,
    parsedCounts,
    validation: parsed.validation,
  };
};
