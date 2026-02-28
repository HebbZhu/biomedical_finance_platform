import prisma from "../../db/prisma";
import { StringSimilarity } from "./string-similarity";
import { AliyunBizCompanyProfileResult } from "./company-biz-evidence";

type JsonRecord = Record<string, unknown>;

const asRecord = (value: unknown): JsonRecord | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonRecord;
};

const asArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [];

const firstText = (
  obj: JsonRecord | null,
  keys: string[],
): string | undefined => {
  if (!obj) return undefined;
  for (const key of keys) {
    const v = obj[key];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return undefined;
};

const parseDate = (value?: string) => {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return undefined;
  return d;
};

const stableJson = (value: unknown) => JSON.stringify(value ?? {});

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
      properties: properties as any,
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
}) => {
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
  const industryRaw = asRecord(rawData.Industry);
  const companyName = String(base.companyName).trim();
  const normalizedName = StringSimilarity.normalizeCompanyName(companyName);
  const queryName = String(args.queryName ?? "").trim();
  const unifiedCode = base.creditNo?.trim() || undefined;
  const stockCode = base.stockCode?.trim() || undefined;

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
  if (existing?.name && existing.name !== companyName)
    aliasSet.add(existing.name);
  const aliases = Array.from(aliasSet).filter(Boolean).slice(0, 80);

  const mergedExternalIds = {
    ...(asRecord(existing?.externalIds) ?? {}),
    companyCode: base.companyCode,
    orgCode: base.orgCode,
    website: base.website ?? args.profile.contact?.website,
    creditNo: base.creditNo,
    stockCode: base.stockCode,
    source: "aliyun_company_full",
  };

  const businessInfoRaw = {
    source: "aliyun_company_full",
    fetchedAt: new Date().toISOString(),
    queryName,
    api: args.profile.api,
    rawData,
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
            firstText(baseRaw, ["BusinessScope", "businessScope"]) ??
            existing.businessScope,
          registeredCapital:
            firstText(baseRaw, ["Capital", "registeredCapital"]) ??
            existing.registeredCapital,
          establishmentDate:
            parseDate(base.establishDate) ??
            existing.establishmentDate ??
            undefined,
          legalRepresentative: base.legalPerson ?? existing.legalRepresentative,
          region: base.province ?? existing.region,
          industry:
            firstText(industryRaw, [
              "Industry",
              "industry",
              "SubIndustry",
              "subIndustry",
            ]) ?? existing.industry,
          companyStatus: base.companyStatus ?? existing.companyStatus,
          businessInfoRaw: businessInfoRaw as any,
          externalIds: mergedExternalIds as any,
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
          businessScope: firstText(baseRaw, ["BusinessScope", "businessScope"]),
          registeredCapital: firstText(baseRaw, [
            "Capital",
            "registeredCapital",
          ]),
          establishmentDate: parseDate(base.establishDate),
          legalRepresentative: base.legalPerson,
          region: base.province,
          industry: firstText(industryRaw, [
            "Industry",
            "industry",
            "SubIndustry",
            "subIndustry",
          ]),
          companyStatus: base.companyStatus,
          businessInfoRaw: businessInfoRaw as any,
          externalIds: mergedExternalIds as any,
          createdBy: args.createdBy,
        },
      });

  let relationCreatedCount = 0;

  if (company.region) {
    const locatedRes = await appendTemporalRelationVersion({
      tenantId: args.tenantId,
      relationType: "located_in",
      sourceType: "company",
      sourceId: company.id,
      targetType: "geography",
      targetId: company.region,
      source: "aliyun_company_full",
      sourceRef: `keyword=${encodeURIComponent(queryName || companyName)}`,
      createdBy: args.createdBy,
      properties: { region: company.region },
    });
    if (locatedRes.created) relationCreatedCount += 1;
  }

  const partnersRaw = asArray(rawData.Partners).slice(0, 25);
  for (const row of partnersRaw) {
    const partnerObj = asRecord(row);
    const partnerName = firstText(partnerObj, [
      "StockName",
      "stockName",
      "name",
    ]);
    if (!partnerName) continue;
    const partnerCompany = await upsertCompanyStubByName({
      tenantId: args.tenantId,
      name: partnerName,
      createdBy: args.createdBy,
    });
    if (!partnerCompany || partnerCompany.id === company.id) continue;

    const relRes = await appendTemporalRelationVersion({
      tenantId: args.tenantId,
      relationType: "invests_in",
      sourceType: "company",
      sourceId: partnerCompany.id,
      targetType: "company",
      targetId: company.id,
      source: "aliyun_company_full",
      sourceRef: `keyword=${encodeURIComponent(queryName || companyName)}`,
      createdBy: args.createdBy,
      properties: {
        stockPercent: firstText(partnerObj, ["StockPercent", "stockPercent"]),
        stockCapital: firstText(partnerObj, ["StockCapital", "stockCapital"]),
        investType: firstText(partnerObj, ["InvestType", "investType"]),
      },
    });
    if (relRes.created) relationCreatedCount += 1;
  }

  const summaryLines = [
    `企业全称：${companyName}`,
    `统一社会信用代码：${base.creditNo ?? "N/A"}`,
    `公司代码：${base.companyCode ?? "N/A"}`,
    `法定代表人：${base.legalPerson ?? "N/A"}`,
    `成立时间：${base.establishDate ?? "N/A"}`,
    `区域：${base.province ?? "N/A"}`,
    `查询关键词：${queryName || companyName}`,
  ].join("\n");

  const knowledgeItem = await prisma.knowledgeItem.create({
    data: {
      tenantId: args.tenantId,
      title: `工商画像: ${companyName}`,
      content: summaryLines,
      summary: `${companyName} 工商信息已同步，关系新增 ${relationCreatedCount} 条。`,
      status: "confirmed",
      sourceType: "aliyun_biz_api",
      sourceRef: `company_full/query?keyword=${encodeURIComponent(queryName || companyName)}`,
      tags: {
        domain: "company_profile",
        relationCreatedCount,
      } as any,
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
  };
};
