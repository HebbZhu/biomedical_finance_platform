import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";

const prisma = new PrismaClient();

// Baseline minimal package for Core 8 categories.
// Notes:
// - Costs are stored as USD_m (million USD) in UI; the engine converts to USD when calculating cash flows.
// - Regions: GLOBAL + (US/CN) can override at domain/project layers.
async function main() {
  const now = new Date("2026-02-03T00:00:00.000Z");
  const version = "v2026.02";
  const tenantName = process.env.DEFAULT_TENANT_NAME ?? "Default Tenant";

  const tenant =
    (await prisma.tenant.findUnique({ where: { name: tenantName } })) ??
    (await prisma.tenant.create({
      data: { name: tenantName }
    }));

  const adminApiKey = process.env.ADMIN_API_KEY;
  if (adminApiKey) {
    const keyHash = createHash("sha256").update(adminApiKey).digest("hex");
    const existingKey = await prisma.apiKey.findUnique({ where: { keyHash } });
    if (!existingKey) {
      await prisma.apiKey.create({
        data: {
          tenantId: tenant.id,
          name: "bootstrap-admin",
          keyHash,
          role: "admin"
        }
      });
    }
  }

  const baseline = [
    { paramKey: "pos_p1", valueNumber: 0.6, unit: "prob" },
    { paramKey: "pos_p2", valueNumber: 0.4, unit: "prob" },
    { paramKey: "pos_p3", valueNumber: 0.6, unit: "prob" },
    { paramKey: "pos_nda", valueNumber: 0.9, unit: "prob" },

    { paramKey: "duration_p1", valueNumber: 18, unit: "month" },
    { paramKey: "duration_p2", valueNumber: 24, unit: "month" },
    { paramKey: "duration_p3", valueNumber: 30, unit: "month" },
    { paramKey: "duration_nda", valueNumber: 12, unit: "month" },

    { paramKey: "cost_p1", valueNumber: 5, unit: "USD_m" },
    { paramKey: "cost_p2", valueNumber: 15, unit: "USD_m" },
    { paramKey: "cost_p3", valueNumber: 45, unit: "USD_m" },
    { paramKey: "cost_nda", valueNumber: 6, unit: "USD_m" },

    { paramKey: "discount_rate", valueNumber: 0.12, unit: "rate" },
    { paramKey: "tax_rate", valueNumber: 0.21, unit: "rate" },
    { paramKey: "opex_rate", valueNumber: 0.2, unit: "rate" }
  ] as const;

  // Domain sample: enough to run a demo under strict mode.
  const nsclcUs = [
    { paramKey: "target_patients", valueNumber: 50000, unit: "count" },
    { paramKey: "price_per_patient", valueNumber: 150000, unit: "USD_per_year" },
    { paramKey: "peak_market_share", valueNumber: 15, unit: "percent" }
  ] as const;

  const nsclcCn = [
    { paramKey: "target_patients", valueNumber: 80000, unit: "count" },
    { paramKey: "price_per_patient", valueNumber: 50000, unit: "USD_per_year" },
    { paramKey: "peak_market_share", valueNumber: 12, unit: "percent" }
  ] as const;

  await prisma.referenceParam.createMany({
    data: baseline.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "baseline",
      region: "GLOBAL",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Baseline pack v2026.02",
      confidence: 0.55,
      notes: "Initial baseline package (internal). Replace by uploading PDF evidence and creating domain/project overrides.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true
    })),
    skipDuplicates: true
  });

  await prisma.referenceParam.createMany({
    data: nsclcUs.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "domain",
      region: "US",
      therapeuticArea: "oncology",
      indicationKey: "oncology-nsclc",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Domain sample v2026.02",
      confidence: 0.35,
      notes: "Domain demo sample. Replace with evidence-backed values for production.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true
    })),
    skipDuplicates: true
  });

  await prisma.referenceParam.createMany({
    data: nsclcCn.map((p) => ({
      tenantId: tenant.id,
      scopeLevel: "domain",
      region: "CN",
      therapeuticArea: "oncology",
      indicationKey: "oncology-nsclc",
      paramKey: p.paramKey,
      valueNumber: p.valueNumber,
      unit: p.unit,
      version,
      effectiveDate: now,
      sourceType: "manual",
      sourceRef: "Domain sample v2026.02",
      confidence: 0.35,
      notes: "Domain demo sample. Replace with evidence-backed values for production.",
      status: "approved",
      approvedBy: "system",
      approvedAt: now,
      locked: true
    })),
    skipDuplicates: true
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
