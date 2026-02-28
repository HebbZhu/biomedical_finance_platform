import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient, Prisma } from "@prisma/client";
import { validateRelationByOntologyV1 } from "../server/services/knowledge-governance";

type DesiredRelation = {
  relationType: "owns_pipeline" | "treats" | "targets";
  sourceType: "company" | "drug";
  sourceId: string;
  targetType: "drug" | "indication" | "target";
  targetId: string;
  properties: Record<string, unknown>;
  sourceRef: string;
};

type RelationRowLite = {
  id: string;
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
  version: number;
  isCurrent: boolean;
  source: string | null;
  sourceRef: string | null;
  properties: Prisma.JsonValue | null;
};

type SyncReport = {
  mode: "dry-run" | "apply";
  tenantName: string;
  tenantId: string;
  sourceTag: string;
  scannedDrugs: number;
  desiredRelations: number;
  byType: Record<string, number>;
  summary: {
    unchanged: number;
    toCreate: number;
    toUpdate: number;
    toDeactivateStale: number;
    skippedForeignCurrent: number;
    invalidByOntology: number;
  };
  warnings: string[];
};

const PIPELINE_SOURCE_TAG = "pipeline_gold_master";
const RELATION_TYPES = ["owns_pipeline", "treats", "targets"] as const;

const normalize = (value: string | undefined | null) => (value ?? "").trim();

const stableStringify = (value: unknown): string => {
  const sortRecursively = (input: unknown): unknown => {
    if (Array.isArray(input)) return input.map(sortRecursively);
    if (input && typeof input === "object") {
      const entries = Object.entries(input as Record<string, unknown>).sort(
        ([a], [b]) => a.localeCompare(b),
      );
      return Object.fromEntries(
        entries.map(([k, v]) => [k, sortRecursively(v)]),
      );
    }
    return input;
  };
  return JSON.stringify(sortRecursively(value));
};

const relationSignature = (row: {
  relationType: string;
  sourceType: string;
  sourceId: string;
  targetType: string;
  targetId: string;
}) =>
  [
    row.relationType,
    row.sourceType,
    row.sourceId,
    row.targetType,
    row.targetId,
  ].join("|");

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

function cleanTerms(values: string[]): string[] {
  const set = new Set<string>();
  for (const raw of values) {
    const v = normalize(raw);
    if (!v) continue;
    if (v.length > 200) continue;
    set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "zh-Hans-CN"));
}

function jsonObj(value: Prisma.JsonValue | null): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

async function run() {
  const prisma = new PrismaClient();
  const args = parseArgs(process.argv.slice(2));
  const apply = args.apply === true;
  const tenantName =
    (typeof args["tenant-name"] === "string" && args["tenant-name"]) ||
    process.env.DEFAULT_TENANT_NAME ||
    "Default Tenant";
  const createdBy =
    (typeof args["created-by"] === "string" && args["created-by"]) ||
    "pipeline_gold_relation_sync";
  const sourceRef =
    (typeof args["source-ref"] === "string" && args["source-ref"]) ||
    "server/data/pipeline-gold/pipeline_gold_master.csv";

  const tenant = await prisma.tenant.findUnique({
    where: { name: tenantName },
  });
  if (!tenant) {
    throw new Error(`Tenant not found: ${tenantName}`);
  }

  const drugs = await prisma.drug.findMany({
    where: { tenantId: tenant.id },
    select: {
      id: true,
      standardName: true,
      companyId: true,
      targets: true,
      indications: true,
      externalIds: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const desiredMap = new Map<string, DesiredRelation>();
  const byType: Record<string, number> = {
    owns_pipeline: 0,
    treats: 0,
    targets: 0,
  };
  let invalidByOntology = 0;

  const addDesired = (candidate: DesiredRelation) => {
    const validation = validateRelationByOntologyV1({
      relationType: candidate.relationType,
      sourceType: candidate.sourceType,
      targetType: candidate.targetType,
    });
    if (!validation.pass) {
      invalidByOntology += 1;
      return;
    }
    const key = relationSignature(candidate);
    if (!desiredMap.has(key)) {
      desiredMap.set(key, candidate);
      byType[candidate.relationType] += 1;
    }
  };

  for (const drug of drugs) {
    const ext = jsonObj(drug.externalIds);
    const npuid = normalize(String(ext.npuid ?? ""));
    const baseProps = {
      origin: PIPELINE_SOURCE_TAG,
      npuid: npuid || undefined,
      drugName: drug.standardName,
    };

    addDesired({
      relationType: "owns_pipeline",
      sourceType: "company",
      sourceId: drug.companyId,
      targetType: "drug",
      targetId: drug.id,
      properties: {
        ...baseProps,
        relationDomain: "pipeline",
      },
      sourceRef,
    });

    for (const indication of cleanTerms(drug.indications)) {
      addDesired({
        relationType: "treats",
        sourceType: "drug",
        sourceId: drug.id,
        targetType: "indication",
        targetId: indication,
        properties: {
          ...baseProps,
          indicationName: indication,
        },
        sourceRef,
      });
    }

    for (const target of cleanTerms(drug.targets)) {
      addDesired({
        relationType: "targets",
        sourceType: "drug",
        sourceId: drug.id,
        targetType: "target",
        targetId: target,
        properties: {
          ...baseProps,
          targetName: target,
        },
        sourceRef,
      });
    }
  }

  const existing = await prisma.temporalRelation.findMany({
    where: {
      tenantId: tenant.id,
      relationType: { in: [...RELATION_TYPES] },
    },
    select: {
      id: true,
      relationType: true,
      sourceType: true,
      sourceId: true,
      targetType: true,
      targetId: true,
      version: true,
      isCurrent: true,
      source: true,
      sourceRef: true,
      properties: true,
    },
  });

  const latestVersion = new Map<string, number>();
  const currentBySignature = new Map<string, RelationRowLite>();
  for (const row of existing) {
    const signature = relationSignature(row);
    const prev = latestVersion.get(signature) ?? 0;
    if (row.version > prev) latestVersion.set(signature, row.version);
    if (row.isCurrent) currentBySignature.set(signature, row);
  }

  const toCreate: Array<{
    relationType: string;
    sourceType: string;
    sourceId: string;
    targetType: string;
    targetId: string;
    validFrom: Date;
    isCurrent: boolean;
    properties: Prisma.InputJsonValue;
    version: number;
    source: string;
    sourceRef: string;
    createdBy: string;
    tenantId: string;
  }> = [];
  const toDeactivateUpdateIds: string[] = [];
  const toDeactivateStaleIds: string[] = [];

  let unchanged = 0;
  let skippedForeignCurrent = 0;

  const now = new Date();

  for (const desired of desiredMap.values()) {
    const signature = relationSignature(desired);
    const current = currentBySignature.get(signature);
    if (!current) {
      toCreate.push({
        ...desired,
        validFrom: now,
        isCurrent: true,
        properties: desired.properties as Prisma.InputJsonValue,
        version: (latestVersion.get(signature) ?? 0) + 1,
        source: PIPELINE_SOURCE_TAG,
        createdBy,
        tenantId: tenant.id,
      });
      continue;
    }

    if (current.source && current.source !== PIPELINE_SOURCE_TAG) {
      skippedForeignCurrent += 1;
      continue;
    }

    const same =
      normalize(current.sourceRef) === normalize(desired.sourceRef) &&
      normalize(current.source) === PIPELINE_SOURCE_TAG &&
      stableStringify(current.properties ?? {}) ===
        stableStringify(desired.properties);

    if (same) {
      unchanged += 1;
      continue;
    }

    toDeactivateUpdateIds.push(current.id);
    toCreate.push({
      ...desired,
      validFrom: now,
      isCurrent: true,
      properties: desired.properties as Prisma.InputJsonValue,
      version: current.version + 1,
      source: PIPELINE_SOURCE_TAG,
      createdBy,
      tenantId: tenant.id,
    });
  }

  for (const [signature, row] of currentBySignature.entries()) {
    if (row.source !== PIPELINE_SOURCE_TAG) continue;
    if (!desiredMap.has(signature)) {
      toDeactivateStaleIds.push(row.id);
    }
  }

  if (apply) {
    const chunkSize = 500;
    for (let i = 0; i < toDeactivateUpdateIds.length; i += chunkSize) {
      const chunk = toDeactivateUpdateIds.slice(i, i + chunkSize);
      await prisma.temporalRelation.updateMany({
        where: { id: { in: chunk }, tenantId: tenant.id, isCurrent: true },
        data: { isCurrent: false, validTo: now },
      });
    }
    for (let i = 0; i < toDeactivateStaleIds.length; i += chunkSize) {
      const chunk = toDeactivateStaleIds.slice(i, i + chunkSize);
      await prisma.temporalRelation.updateMany({
        where: { id: { in: chunk }, tenantId: tenant.id, isCurrent: true },
        data: { isCurrent: false, validTo: now },
      });
    }
    for (let i = 0; i < toCreate.length; i += chunkSize) {
      const chunk = toCreate.slice(i, i + chunkSize);
      await prisma.temporalRelation.createMany({
        data: chunk,
      });
    }
  }

  const warnings: string[] = [];
  if (skippedForeignCurrent > 0) {
    warnings.push(
      `skipped foreign current relations: ${skippedForeignCurrent}`,
    );
  }
  if (invalidByOntology > 0) {
    warnings.push(`invalid by ontology whitelist: ${invalidByOntology}`);
  }

  const report: SyncReport = {
    mode: apply ? "apply" : "dry-run",
    tenantName,
    tenantId: tenant.id,
    sourceTag: PIPELINE_SOURCE_TAG,
    scannedDrugs: drugs.length,
    desiredRelations: desiredMap.size,
    byType,
    summary: {
      unchanged,
      toCreate: toCreate.length,
      toUpdate: toDeactivateUpdateIds.length,
      toDeactivateStale: toDeactivateStaleIds.length,
      skippedForeignCurrent,
      invalidByOntology,
    },
    warnings,
  };

  const reportDir = path.resolve(process.cwd(), "server/data/pipeline-gold");
  fs.mkdirSync(reportDir, { recursive: true });
  const reportFile = path.join(
    reportDir,
    `pipeline_temporal_relations_sync_${apply ? "apply" : "dryrun"}_${new Date()
      .toISOString()
      .replace(/[:.]/g, "-")}.json`,
  );
  fs.writeFileSync(reportFile, JSON.stringify(report, null, 2), "utf8");

  console.log(JSON.stringify({ ...report, reportFile }, null, 2));
  await prisma.$disconnect();
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
