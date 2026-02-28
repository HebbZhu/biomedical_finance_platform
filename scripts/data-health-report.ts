import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";
import { INDICATION_CATALOG } from "../server/services/indications";

dotenv.config();

const prisma = new PrismaClient();

const GLOBAL_REQUIRED_KEYS = [
  "discount_rate",
  "tax_rate",
  "opex_rate",
] as const;
const COMMERCIAL_KEYS = [
  "target_patients",
  "price_per_patient",
  "peak_market_share",
] as const;

type CoverageGap = {
  tenantId: string;
  tenantName: string;
  region: string;
  indicationKey: string;
  indicationName: string;
  missingKeys: string[];
};

const hasApprovedParam = async (args: {
  tenantId: string;
  paramKey: string;
  region: string;
  indicationKey?: string;
  allowBaselineFallback?: boolean;
}) => {
  const regions = [args.region, "GLOBAL"].filter(
    (region, idx, arr) => arr.indexOf(region) === idx,
  );

  for (const region of regions) {
    const foundDomain = await prisma.referenceParam.findFirst({
      where: {
        tenantId: args.tenantId,
        paramKey: args.paramKey,
        scopeLevel: "domain",
        region,
        indicationKey: args.indicationKey ?? undefined,
        status: "approved",
        effectiveDate: { lte: new Date() },
      },
      select: { id: true },
    });
    if (foundDomain) return true;
  }

  if (!args.allowBaselineFallback) return false;

  for (const region of regions) {
    const foundBaseline = await prisma.referenceParam.findFirst({
      where: {
        tenantId: args.tenantId,
        paramKey: args.paramKey,
        scopeLevel: "baseline",
        region,
        status: "approved",
        effectiveDate: { lte: new Date() },
      },
      select: { id: true },
    });
    if (foundBaseline) return true;
  }

  return false;
};

const main = async () => {
  const tenants = await prisma.tenant.findMany({
    orderBy: { createdAt: "asc" },
  });

  const report: any = {
    generatedAt: new Date().toISOString(),
    databaseUrlHost: (() => {
      const url = process.env.DATABASE_URL ?? "";
      const hostPart = url.split("@")[1]?.split("/")[0] ?? "unknown";
      return hostPart;
    })(),
    totals: {
      tenants: tenants.length,
      referenceParams: await prisma.referenceParam.count(),
      documents: await prisma.document.count(),
      snippets: await prisma.documentSnippet.count(),
      valuationTasks: await prisma.valuationTask.count(),
      analysisTasks: await prisma.analysisTask.count(),
    },
    tenantSummaries: [] as any[],
    criticalGaps: [] as CoverageGap[],
  };

  for (const tenant of tenants) {
    const [
      referenceCount,
      documentCount,
      snippetCount,
      valuationCount,
      analysisCount,
    ] = await Promise.all([
      prisma.referenceParam.count({ where: { tenantId: tenant.id } }),
      prisma.document.count({ where: { tenantId: tenant.id } }),
      prisma.documentSnippet.count({ where: { tenantId: tenant.id } }),
      prisma.valuationTask.count({ where: { tenantId: tenant.id } }),
      prisma.analysisTask.count({ where: { tenantId: tenant.id } }),
    ]);

    const byStatus = await prisma.referenceParam.groupBy({
      by: ["status"],
      where: { tenantId: tenant.id },
      _count: { _all: true },
    });

    const lockedCount = await prisma.referenceParam.count({
      where: { tenantId: tenant.id, locked: true },
    });

    const evidenceLinkedCount = await prisma.referenceParam.count({
      where: {
        tenantId: tenant.id,
        evidenceDocumentId: { not: null },
      },
    });

    const regionDistribution = await prisma.referenceParam.groupBy({
      by: ["region"],
      where: { tenantId: tenant.id },
      _count: { _all: true },
    });

    const globalMissingKeys: string[] = [];
    for (const key of GLOBAL_REQUIRED_KEYS) {
      const exists = await hasApprovedParam({
        tenantId: tenant.id,
        paramKey: key,
        region: "GLOBAL",
        allowBaselineFallback: true,
      });
      if (!exists) globalMissingKeys.push(key);
    }

    for (const region of ["US", "CN"] as const) {
      for (const indication of INDICATION_CATALOG) {
        const missingKeys: string[] = [];
        for (const key of COMMERCIAL_KEYS) {
          const exists = await hasApprovedParam({
            tenantId: tenant.id,
            paramKey: key,
            region,
            indicationKey: indication.id,
            allowBaselineFallback: false,
          });
          if (!exists) missingKeys.push(key);
        }

        if (missingKeys.length > 0) {
          report.criticalGaps.push({
            tenantId: tenant.id,
            tenantName: tenant.name,
            region,
            indicationKey: indication.id,
            indicationName: indication.name,
            missingKeys,
          });
        }
      }
    }

    report.tenantSummaries.push({
      tenantId: tenant.id,
      tenantName: tenant.name,
      status: tenant.status,
      dataVolume: {
        referenceParams: referenceCount,
        documents: documentCount,
        snippets: snippetCount,
        valuationTasks: valuationCount,
        analysisTasks: analysisCount,
      },
      quality: {
        byStatus: byStatus.reduce<Record<string, number>>((acc, item) => {
          acc[item.status] = item._count._all;
          return acc;
        }, {}),
        lockedRate:
          referenceCount === 0
            ? 0
            : Number(((lockedCount / referenceCount) * 100).toFixed(2)),
        evidenceLinkedRate:
          referenceCount === 0
            ? 0
            : Number(((evidenceLinkedCount / referenceCount) * 100).toFixed(2)),
      },
      regionDistribution: regionDistribution.reduce<Record<string, number>>(
        (acc, item) => {
          acc[item.region] = item._count._all;
          return acc;
        },
        {},
      ),
      strictValuationReadiness: {
        globalMissingKeys,
      },
    });
  }

  report.criticalGaps = report.criticalGaps.sort(
    (a: CoverageGap, b: CoverageGap) => {
      const tenantCmp = a.tenantName.localeCompare(b.tenantName);
      if (tenantCmp !== 0) return tenantCmp;
      const regionCmp = a.region.localeCompare(b.region);
      if (regionCmp !== 0) return regionCmp;
      return a.indicationName.localeCompare(b.indicationName);
    },
  );

  const scoreCard = report.tenantSummaries.map((tenant: any) => ({
    tenantId: tenant.tenantId,
    tenantName: tenant.tenantName,
    status: tenant.status,
    approvedParams: tenant.quality.byStatus.approved ?? 0,
    pendingParams: tenant.quality.byStatus.pending ?? 0,
    evidenceLinkedRate: tenant.quality.evidenceLinkedRate,
    globalMissingKeys: tenant.strictValuationReadiness.globalMissingKeys.length,
  }));

  console.log(
    JSON.stringify(
      {
        meta: report.generatedAt,
        totals: report.totals,
        scoreCard,
        criticalGapCount: report.criticalGaps.length,
        criticalGaps: report.criticalGaps.slice(0, 20),
      },
      null,
      2,
    ),
  );
};

const run = async () => {
  try {
    await main();
  } finally {
    await prisma.$disconnect();
  }
};

void run();
