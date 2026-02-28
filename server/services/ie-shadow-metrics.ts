import prisma from "../db/prisma";
import { log } from "../observability/logger";
import type { IeShadowSummary } from "../clients/ie-extractor-client";

type IeShadowRunRecord = {
  taskId: string;
  companyName: string;
  summary: IeShadowSummary;
  createdAt: string;
};

const toObject = (value: unknown): Record<string, unknown> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  return value as Record<string, unknown>;
};

const readNumber = (
  obj: Record<string, unknown> | undefined,
  key: string,
): number | undefined => {
  if (!obj) return undefined;
  const raw = obj[key];
  return typeof raw === "number" && Number.isFinite(raw) ? raw : undefined;
};

const readBoolean = (
  obj: Record<string, unknown> | undefined,
  key: string,
): boolean | undefined => {
  if (!obj) return undefined;
  const raw = obj[key];
  return typeof raw === "boolean" ? raw : undefined;
};

const readString = (
  obj: Record<string, unknown> | undefined,
  key: string,
): string | undefined => {
  if (!obj) return undefined;
  const raw = obj[key];
  if (typeof raw !== "string") return undefined;
  const v = raw.trim();
  return v.length > 0 ? v : undefined;
};

const average = (values: number[]) => {
  if (values.length === 0) return undefined;
  return values.reduce((sum, item) => sum + item, 0) / values.length;
};

export const persistIeShadowRun = async (args: {
  tenantId: string;
  taskId: string;
  companyName: string;
  summary: IeShadowSummary;
}) => {
  try {
    await prisma.analyticsEvent.create({
      data: {
        tenantId: args.tenantId,
        eventType: "ie_shadow_run",
        actorName: "system_ie_shadow",
        metadata: {
          taskId: args.taskId,
          companyName: args.companyName,
          ...args.summary,
        } as any,
      },
    });
  } catch (error) {
    log("warn", "persist_ie_shadow_run_failed", {
      task_id: args.taskId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};

export const queryIeShadowSummary = async (args: {
  tenantId: string;
  days: number;
  companyName?: string;
  limit: number;
}) => {
  const since = new Date(Date.now() - args.days * 24 * 60 * 60 * 1000);
  const events = await prisma.analyticsEvent.findMany({
    where: {
      tenantId: args.tenantId,
      eventType: "ie_shadow_run",
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(args.limit, 1), 5000),
    select: {
      id: true,
      createdAt: true,
      metadata: true,
    },
  });

  const records: IeShadowRunRecord[] = [];
  for (const event of events) {
    const md = toObject(event.metadata);
    const taskId = readString(md, "taskId") ?? event.id;
    const companyName = readString(md, "companyName") ?? "unknown";
    if (args.companyName && companyName !== args.companyName) continue;

    const summary: IeShadowSummary = {
      enabled: readBoolean(md, "enabled") ?? false,
      executed: readBoolean(md, "executed") ?? false,
      success: readBoolean(md, "success") ?? false,
      skippedReason: readString(md, "skippedReason"),
      endpoint: readString(md, "endpoint"),
      mode: readString(md, "mode") === "disclosure" ? "disclosure" : "research",
      requestItemCount: readNumber(md, "requestItemCount") ?? 0,
      responseItemCount: readNumber(md, "responseItemCount") ?? 0,
      entityCount: readNumber(md, "entityCount") ?? 0,
      relationCount: readNumber(md, "relationCount") ?? 0,
      eventCount: readNumber(md, "eventCount") ?? 0,
      avgEntityConfidence: readNumber(md, "avgEntityConfidence"),
      avgRelationConfidence: readNumber(md, "avgRelationConfidence"),
      avgEventConfidence: readNumber(md, "avgEventConfidence"),
      latencyMs: readNumber(md, "latencyMs"),
      modelVersion: readString(md, "modelVersion"),
      error: readString(md, "error"),
    };

    records.push({
      taskId,
      companyName,
      summary,
      createdAt: event.createdAt.toISOString(),
    });
  }

  const total = records.length;
  const executed = records.filter((item) => item.summary.executed);
  const succeeded = executed.filter((item) => item.summary.success);
  const failed = executed.filter((item) => !item.summary.success);
  const skipped = records.filter((item) => !item.summary.executed);
  const successRate =
    executed.length > 0 ? succeeded.length / executed.length : 0;

  const latencySeries = executed
    .map((item) => item.summary.latencyMs)
    .filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const entitySeries = succeeded.map((item) => item.summary.entityCount);
  const relationSeries = succeeded.map((item) => item.summary.relationCount);
  const eventSeries = succeeded.map((item) => item.summary.eventCount);

  const modelVersionMap = new Map<string, number>();
  for (const record of succeeded) {
    const version = record.summary.modelVersion ?? "unknown";
    modelVersionMap.set(version, (modelVersionMap.get(version) ?? 0) + 1);
  }

  return {
    days: args.days,
    filter: {
      companyName: args.companyName,
      limit: args.limit,
    },
    totals: {
      runs: total,
      executed: executed.length,
      succeeded: succeeded.length,
      failed: failed.length,
      skipped: skipped.length,
      successRate: Number(successRate.toFixed(4)),
    },
    quality: {
      avgLatencyMs: average(latencySeries),
      avgEntityCount: average(entitySeries),
      avgRelationCount: average(relationSeries),
      avgEventCount: average(eventSeries),
    },
    modelVersions: Array.from(modelVersionMap.entries())
      .map(([modelVersion, count]) => ({ modelVersion, count }))
      .sort((a, b) => b.count - a.count),
    recent: records.slice(0, 100),
  };
};
