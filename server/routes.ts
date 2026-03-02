import express, { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "./db/prisma";
import {
  AnalyticsEventTrackSchema,
  AnalyzeCompanyRequestSchema,
  DocumentCreateSchema,
  DocumentSnippetAutoExtractSchema,
  DocumentSourceTypeSchema,
  EnterpriseInputSchema,
  ValuationOverridesSchema,
  ReferenceParamCreateSchema,
  ReferenceParamKeySchema,
  DocumentSnippetCreateSchema,
  DocumentSnippetReviewSchema,
  KnowledgeChatRequestSchema,
  KnowledgeItemCreateSchema,
  KnowledgeStatusSchema,
} from "../shared/schema";
import { MAX_PDF_UPLOAD_BYTES, UPLOAD_DIR } from "./config";
import { authenticate, getAuthContext, requireRole } from "./auth";
import { enqueueValuation } from "./jobs/valuationQueue";
import { enqueueAnalysis } from "./jobs/analysisQueue";
import { INDICATION_CATALOG } from "./services/indications";
import { buildAnalysisPlan } from "./services/analysisPlan";
import { extractEvidenceSnippetsFromPdf } from "./services/documentSnippetExtractor";
import { runKnowledgeAssistant, retrieveKnowledgeCitations } from "./services/knowledgeAssistant";
import { log } from "./observability/logger";
import articlesRoutes from "./routes/articles";
import companiesRoutes from "./routes/companies";
import agentsRoutes from "./routes/agents";
import drugsRoutes from "./routes/drugs";
import clinicalTrialsRoutes from "./routes/clinical-trials";
import transactionsRoutes from "./routes/transactions";
import knowledgeGraphRoutes from "./routes/knowledge-graph";
import entityResolutionRoutes from "./routes/entity-resolution";
import nl2cypherRoutes from "./routes/nl2cypher";
import wechatSourceRoutes from "./routes/wechat-source";
import wechatSchedulerRoutes from "./routes/wechat-scheduler";
import wechatCrawlerRoutes from "./routes/wechat-crawler";
import knowledgeGovernanceRoutes from "./routes/knowledge-governance";
import temporalGraphRoutes from "./routes/temporal-graph";
import userFeedbackRoutes from "./routes/user-feedback";
import graphCacheRoutes from "./routes/graph-cache";
import abTestingRoutes from "./routes/ab-testing";
import governanceRoutes from "./routes/governance";
import contentStudioRoutes from "./routes/content-studio";
import valuationRoutes from "./routes/valuation-routes";
import analyticsRoutes from "./routes/analytics-routes";
import scoringRoutes from "./routes/scoring";
import hotspotRoutes from "./routes/hotspot";
import industryStatusRoutes from "./routes/industry-status";
import industryMapRoutes from "./routes/industry-map";
import operationMonitoringRoutes from "./routes/operation-monitoring";
import investmentAttractionRoutes from "./routes/investment-attraction";
import notificationRoutes from "./routes/notification";
import platformAccessRoutes from "./routes/platform-access";
import platformSuperAdminRoutes from "./routes/platform-super-admin";
import platformClinicalTrialsRoutes from "./routes/platform-clinicaltrials";
import platformTier1SourcesRoutes from "./routes/platform-tier1-sources";
import tier1DomainDataRoutes from "./routes/tier1-domain-data";
import { runDomainGovernanceAgent } from "./services/governance";
import { AccuracyMode } from "./services/governance/types";
import { buildRecommendedParams } from "./services/recommended-params";
import { runSubsystemSyncForAllTenants } from "./services/subsystem-sync";
import { operationAuditMiddleware } from "./middleware/operation-audit";
import {
  inferLogicTypeFromSource,
  inferRelationTypeFromPayload,
  mapDocumentSnippet,
  mapKnowledgeItem,
  mapKnowledgeSession,
  mapReferenceParam,
  mapValuationTaskSummary,
} from "./routes/routeMappers";

const router = express.Router();

const sendSuccess = <T>(res: Response, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
) =>
  res
    .status(status)
    .json({ success: false, error: { message, code, details } });

const toIso = (d?: Date | null) => (d ? d.toISOString() : undefined);

const writeReferenceParamReviewLog = async (args: {
  tenantId: string;
  referenceParamId: string;
  action: "submitted" | "approved" | "rejected" | "lock_changed";
  actor: string;
  comment?: string;
  meta?: Record<string, unknown>;
}) => {
  await prisma.referenceParamReviewLog.create({
    data: {
      tenantId: args.tenantId,
      referenceParamId: args.referenceParamId,
      action: args.action,
      actor: args.actor,
      comment: args.comment ?? null,
      meta: (args.meta ?? undefined) as any,
    },
  });
};

const escapeCsv = (value: unknown) => {
  if (value == null) return "";
  const raw = String(value);
  if (raw.includes(",") || raw.includes("\n") || raw.includes('"')) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
};

const buildValuationCsv = (task: any) => {
  const lines: string[] = [];
  lines.push("section,key,value");
  lines.push(`summary,task_id,${escapeCsv(task.task_id)}`);
  lines.push(`summary,status,${escapeCsv(task.status)}`);
  lines.push(`summary,final_valuation,${escapeCsv(task.final_valuation)}`);
  lines.push(`summary,platform_value,${escapeCsv(task.platform_value)}`);
  lines.push(`summary,net_cash,${escapeCsv(task.net_cash)}`);

  for (const moduleItem of task.value_modules ?? []) {
    lines.push(
      `value_module,${escapeCsv(moduleItem.name)},${escapeCsv(moduleItem.value)}`,
    );
  }

  lines.push(
    "pipeline,pipeline_name,indication_name,rnpv,peak_sales,launch_year,loa",
  );
  for (const row of task.pipeline_results ?? []) {
    lines.push(
      [
        "pipeline",
        escapeCsv(row.pipeline_name),
        escapeCsv(row.indication_name),
        escapeCsv(row.rnpv),
        escapeCsv(row.peak_sales),
        escapeCsv(row.launch_year),
        escapeCsv(row.loa),
      ].join(","),
    );
  }

  return lines.join("\n");
};

const hashApiKey = (rawKey: string) =>
  createHash("sha256").update(rawKey).digest("hex");

const trimToOptional = (value: string | undefined) => {
  const v = value?.trim();
  return v ? v : undefined;
};

const toMetadataObject = (value: unknown): Prisma.JsonObject | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  return value as Prisma.JsonObject;
};

const getClientIp = (req: Request) => {
  const forwarded = req.header("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = trimToOptional(req.header("x-real-ip") ?? undefined);
  if (realIp) return realIp;
  return trimToOptional(req.socket.remoteAddress ?? undefined);
};

const mapAnalyticsEvent = (event: {
  id: string;
  eventType: string;
  actorName: string | null;
  actorApiKeyId: string | null;
  sessionId: string | null;
  clientId: string | null;
  requestPath: string | null;
  requestMethod: string | null;
  pagePath: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  referrer: string | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}) => ({
  id: event.id,
  eventType: event.eventType,
  actorName: event.actorName ?? undefined,
  actorApiKeyId: event.actorApiKeyId ?? undefined,
  sessionId: event.sessionId ?? undefined,
  clientId: event.clientId ?? undefined,
  requestPath: event.requestPath ?? undefined,
  requestMethod: event.requestMethod ?? undefined,
  pagePath: event.pagePath ?? undefined,
  ipAddress: event.ipAddress ?? undefined,
  userAgent: event.userAgent ?? undefined,
  referrer: event.referrer ?? undefined,
  metadata:
    (event.metadata as Record<string, unknown> | undefined) ?? undefined,
  createdAt: event.createdAt.toISOString(),
});

const recordAnalyticsEvent = async (args: {
  req: Request;
  tenantId: string;
  apiKeyId?: string | null;
  fallbackActorName?: string;
  eventType: string;
  pagePath?: string;
  metadata?: Record<string, unknown>;
}) => {
  try {
    await prisma.analyticsEvent.create({
      data: {
        tenantId: args.tenantId,
        eventType: args.eventType,
        actorName:
          trimToOptional(
            args.req.header("x-user-name") ?? args.fallbackActorName,
          ) ?? null,
        actorApiKeyId: args.apiKeyId ?? null,
        sessionId:
          trimToOptional(args.req.header("x-session-id") ?? undefined) ?? null,
        clientId:
          trimToOptional(args.req.header("x-client-id") ?? undefined) ?? null,
        requestPath: trimToOptional(args.req.originalUrl.split("?")[0]) ?? null,
        requestMethod: trimToOptional(args.req.method) ?? null,
        pagePath: trimToOptional(args.pagePath) ?? null,
        ipAddress: getClientIp(args.req) ?? null,
        userAgent:
          trimToOptional(args.req.header("user-agent") ?? undefined) ?? null,
        referrer:
          trimToOptional(args.req.header("referer") ?? undefined) ?? null,
        metadata: (toMetadataObject(args.metadata) ?? Prisma.JsonNull) as any,
      },
    });
  } catch (error) {
    log("warn", "analytics_event_write_failed", {
      eventType: args.eventType,
      reason: error instanceof Error ? error.message : String(error),
    });
  }
};

const AnalyticsEventListQuerySchema = z.object({
  eventType: AnalyticsEventTrackSchema.shape.eventType.optional(),
  actorName: z.string().max(128).optional(),
  days: z.coerce.number().int().min(1).max(90).default(7),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

const AnalyticsSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

router.get("/health", (_req, res) => sendSuccess(res, { status: "ok" }));
router.use(authenticate);
router.use(operationAuditMiddleware);

router.get("/auth/me", (req, res) => {
  const auth = getAuthContext(req);
  return sendSuccess(res, {
    tenant_id: auth.tenantId,
    api_key_id: auth.apiKeyId,
    role: auth.role,
    capabilities: auth.capabilities,
    key_name: auth.keyName,
  });
});

router.post("/analytics/events", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AnalyticsEventTrackSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid analytics event payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;
  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: payload.userName ?? auth.keyName,
    eventType: payload.eventType,
    pagePath: payload.pagePath,
    metadata: payload.metadata,
  });

  return sendSuccess(res, { tracked: true });
});

router.get("/analytics/events", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AnalyticsEventListQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid analytics query",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }
  const q = parsed.data;
  const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);

  const events = await prisma.analyticsEvent.findMany({
    where: {
      tenantId: auth.tenantId,
      eventType: q.eventType ?? undefined,
      actorName: q.actorName
        ? { contains: q.actorName, mode: "insensitive" }
        : undefined,
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
    take: q.limit,
  });

  return sendSuccess(res, {
    days: q.days,
    count: events.length,
    events: events.map(mapAnalyticsEvent),
  });
});

router.get("/analytics/summary", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AnalyticsSummaryQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid analytics summary query",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }
  const q = parsed.data;
  const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);

  const events = await prisma.analyticsEvent.findMany({
    where: {
      tenantId: auth.tenantId,
      createdAt: { gte: since },
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const byEventTypeMap = new Map<string, number>();
  const byUserMap = new Map<string, number>();
  const sessionSet = new Set<string>();

  for (const event of events) {
    byEventTypeMap.set(
      event.eventType,
      (byEventTypeMap.get(event.eventType) ?? 0) + 1,
    );
    if (event.actorName) {
      byUserMap.set(event.actorName, (byUserMap.get(event.actorName) ?? 0) + 1);
    }
    if (event.sessionId) {
      sessionSet.add(event.sessionId);
    }
  }

  const byEventType = Array.from(byEventTypeMap.entries())
    .map(([eventType, count]) => ({ eventType, count }))
    .sort((a, b) => b.count - a.count);
  const topUsers = Array.from(byUserMap.entries())
    .map(([userName, count]) => ({ userName, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const pageViews = byEventTypeMap.get("page_view") ?? 0;
  const testActions = events.length - pageViews;

  return sendSuccess(res, {
    days: q.days,
    totalEvents: events.length,
    pageViews,
    testActions,
    uniqueUsers: byUserMap.size,
    uniqueSessions: sessionSet.size,
    byEventType,
    topUsers,
  });
});

// -----------------------------------------------------------------------------
// Valuation: queued tasks
// -----------------------------------------------------------------------------

router.get("/valuation/tasks", async (req, res) => {
  const auth = getAuthContext(req);
  const tasks = await prisma.valuationTask.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(res, tasks.map(mapValuationTaskSummary));
});

router.post("/valuation/submit", async (req, res) => {
  const auth = getAuthContext(req);
  const mode: AccuracyMode =
    req.query.mode === "disclosure" ? "disclosure" : "research";
  const parsed = EnterpriseInputSchema.safeParse(req.body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    return sendError(
      res,
      400,
      "Invalid valuation payload",
      "VALIDATION_ERROR",
      {
        flatten: parsed.error.flatten(),
        issues,
      },
    );
  }

  const governance = runDomainGovernanceAgent({
    domain: "valuation",
    mode,
    payload: req.body as Record<string, unknown>,
    provenance: {
      sourceType: "valuation_submit",
      sourceRef: `tenant:${auth.tenantId}`,
      capturedAt: new Date().toISOString(),
      extractorVersion: "valuation_submit_v1",
    },
  });
  if (mode === "disclosure" && governance.decision !== "auto_pass") {
    return sendError(
      res,
      412,
      "Quality gate failed for disclosure mode",
      "QUALITY_GATE_BLOCKED",
      {
        governance,
      },
    );
  }

  const taskId = uuidv4();
  const region = (req.body?.region as string | undefined) ?? "GLOBAL";

  const rawOverrides = (req.body as any)?.overrides;
  if (rawOverrides != null) {
    const ov = ValuationOverridesSchema.safeParse(rawOverrides);
    if (!ov.success) {
      return sendError(
        res,
        400,
        "Invalid overrides payload",
        "VALIDATION_ERROR",
        ov.error.flatten(),
      );
    }
    (parsed.data as any).valuation_overrides = ov.data;
  }

  const payload = { ...parsed.data, region };

  await prisma.valuationTask.create({
    data: {
      id: taskId,
      tenantId: auth.tenantId,
      status: "queued",
      progress: 0,
      inputs: payload as any,
    },
  });

  enqueueValuation(taskId);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "valuation_submit",
    metadata: {
      taskId,
      companyName: payload.company_name,
      region,
    },
  });

  return sendSuccess(
    res,
    {
      task_id: taskId,
      status: "queued",
      progress: 0,
      created_at: new Date().toISOString(),
      governance,
    },
    202,
  );
});

router.post("/valuation/recalculate", async (req, res) => {
  const auth = getAuthContext(req);

  let enterpriseInput: unknown = req.body?.enterprise;
  let inheritedRegion: string | undefined;
  const taskIdFromBody =
    typeof req.body?.task_id === "string" && req.body.task_id.trim().length > 0
      ? req.body.task_id.trim()
      : null;

  if (!enterpriseInput && taskIdFromBody) {
    const previous = await prisma.valuationTask.findFirst({
      where: { id: taskIdFromBody, tenantId: auth.tenantId },
    });
    if (!previous) {
      return sendError(res, 404, "Task not found", "NOT_FOUND");
    }
    enterpriseInput = previous.inputs;
    inheritedRegion = (previous.inputs as any)?.region;
  }

  if (!enterpriseInput) {
    return sendError(
      res,
      400,
      "Missing enterprise payload or task_id",
      "VALIDATION_ERROR",
    );
  }

  const parsed = EnterpriseInputSchema.safeParse(enterpriseInput);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    return sendError(
      res,
      400,
      "Invalid valuation payload",
      "VALIDATION_ERROR",
      {
        flatten: parsed.error.flatten(),
        issues,
      },
    );
  }

  const taskId = uuidv4();
  const region =
    (req.body?.region as string | undefined) ?? inheritedRegion ?? "GLOBAL";

  const rawOverrides = (req.body as any)?.overrides;
  if (rawOverrides != null) {
    const ov = ValuationOverridesSchema.safeParse(rawOverrides);
    if (!ov.success) {
      return sendError(
        res,
        400,
        "Invalid overrides payload",
        "VALIDATION_ERROR",
        ov.error.flatten(),
      );
    }
    (parsed.data as any).valuation_overrides = ov.data;
  }

  const payload = { ...parsed.data, region };

  await prisma.valuationTask.create({
    data: {
      id: taskId,
      tenantId: auth.tenantId,
      status: "queued",
      progress: 0,
      inputs: payload as any,
    },
  });

  enqueueValuation(taskId);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "valuation_recalculate",
    metadata: {
      taskId,
      sourceTaskId: taskIdFromBody,
      companyName: payload.company_name,
      region,
    },
  });

  return sendSuccess(
    res,
    {
      task_id: taskId,
      status: "queued",
      progress: 0,
      created_at: new Date().toISOString(),
    },
    202,
  );
});

router.get("/valuation/results/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.valuationTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  if (task.status === "completed" && task.result) {
    return sendSuccess(res, task.result);
  }

  return sendSuccess(res, {
    task_id: task.id,
    status: task.status,
    progress: task.progress,
    created_at: task.createdAt.toISOString(),
    started_at: toIso(task.startedAt),
    completed_at: toIso(task.completedAt),
    error_message: task.errorMessage,
    final_valuation: null,
  });
});

router.get("/valuation/export/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.valuationTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }
  if (task.status !== "completed" || !task.result) {
    return sendError(res, 409, "Task is not completed", "TASK_NOT_COMPLETED");
  }

  const result = task.result as any;
  const csv = buildValuationCsv({
    ...result,
    task_id: task.id,
    status: task.status,
  });

  const companyName =
    (result?.inputs?.company_name as string | undefined) ?? "valuation";
  const safeName = companyName.replace(/[^a-zA-Z0-9_-]/g, "_");

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=\"Valuation_Report_${safeName}_${task.id.slice(0, 8)}.csv\"`,
  );
  return res.status(200).send(csv);
});

router.delete("/valuation/tasks/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const existing = await prisma.valuationTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!existing) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  await prisma.valuationTask.delete({ where: { id: req.params.taskId } });
  return sendSuccess(res, { success: true });
});

// -----------------------------------------------------------------------------
// Parameters: minimal endpoints for the UI (baseline stubs)
// -----------------------------------------------------------------------------

router.get("/parameters/indications", (_req, res) => {
  return sendSuccess(res, INDICATION_CATALOG);
});

router.post("/parameters/recommend", (req, res) => {
  const { indication_id, phase, custom_indication_name } = req.body || {};
  const normalizedPhase = String(phase ?? "").trim();
  if (!normalizedPhase) {
    return sendError(res, 400, "Missing phase", "VALIDATION_ERROR");
  }

  const indication = INDICATION_CATALOG.find(
    (item) => item.id === indication_id,
  );
  const indicationName =
    custom_indication_name || indication?.name || "Unknown Indication";
  const recommended = buildRecommendedParams(normalizedPhase);

  return sendSuccess(res, {
    indication_id: indication_id || "custom",
    indication_name: indicationName,
    ...recommended,
  });
});

// -----------------------------------------------------------------------------
// Company analysis: async multi-source + multi-model pipeline
// -----------------------------------------------------------------------------

router.post("/parameters/analyze-company", async (req, res) => {
  const auth = getAuthContext(req);
  const mode: AccuracyMode =
    req.query.mode === "disclosure" ? "disclosure" : "research";
  const parsed = AnalyzeCompanyRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid analysis request",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const governance = runDomainGovernanceAgent({
    domain: "valuation",
    mode,
    payload: parsed.data as unknown as Record<string, unknown>,
    provenance: {
      sourceType: "analysis_submit",
      sourceRef: `tenant:${auth.tenantId}`,
      capturedAt: new Date().toISOString(),
      extractorVersion: "analysis_submit_v1",
    },
  });
  if (mode === "disclosure" && governance.decision !== "auto_pass") {
    return sendError(
      res,
      412,
      "Quality gate failed for disclosure mode",
      "QUALITY_GATE_BLOCKED",
      {
        governance,
      },
    );
  }

  const taskId = uuidv4();
  const { company_name } = parsed.data;
  const region = String(parsed.data?.region ?? "US")
    .trim()
    .toUpperCase();
  const normalizedRegion =
    region === "GLOBAL" || region === "CN"
      ? (region as "GLOBAL" | "CN")
      : ("US" as const);

  const plan = buildAnalysisPlan({
    companyName: company_name,
    region: normalizedRegion,
  });

  await prisma.analysisTask.create({
    data: {
      id: taskId,
      tenantId: auth.tenantId,
      status: "awaiting_confirmation",
      progress: 0,
      currentStep: "awaiting_confirmation",
      result: {
        company_name,
        region: normalizedRegion,
        plan,
      } as any,
    },
  });

  const task = await prisma.analysisTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "analysis_start",
    metadata: {
      taskId,
      companyName: company_name,
      region: normalizedRegion,
    },
  });

  return sendSuccess(
    res,
    {
      task_id: taskId,
      status: task?.status ?? "awaiting_confirmation",
      progress: task?.progress ?? 0,
      current_step: task?.currentStep ?? "awaiting_confirmation",
      plan,
      governance,
    },
    202,
  );
});

router.post("/parameters/analyze-company/confirm/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.analysisTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  if (task.status !== "awaiting_confirmation") {
    return sendError(
      res,
      409,
      "Task is not awaiting confirmation",
      "INVALID_STATE",
      {
        status: task.status,
      },
    );
  }

  const updated = await prisma.analysisTask.update({
    where: { id: task.id },
    data: {
      status: "queued",
      currentStep: "queued",
      progress: 0,
    },
  });

  enqueueAnalysis(updated.id);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "analysis_confirm",
    metadata: {
      taskId: updated.id,
    },
  });

  return sendSuccess(res, {
    task_id: updated.id,
    status: updated.status,
    progress: updated.progress,
    current_step: updated.currentStep,
  });
});

// -----------------------------------------------------------------------------
// Gap fill: user-selected enrichment -> pending ReferenceParams -> admin review
// -----------------------------------------------------------------------------

const GapFillCreateSchema = z.object({
  analysis_task_id: z.string().uuid(),
  selected: z
    .array(
      z.object({
        paramKey: ReferenceParamKeySchema,
        scopeLevel: z.enum(["baseline", "domain"]),
        indicationKey: z.string().optional(),
      }),
    )
    .min(1)
    .max(50),
});

router.post("/parameters/gap-fill", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = GapFillCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid gap fill request",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const sourceTask = await prisma.analysisTask.findFirst({
    where: { id: parsed.data.analysis_task_id, tenantId: auth.tenantId },
  });
  if (!sourceTask)
    return sendError(res, 404, "Source analysis task not found", "NOT_FOUND");

  const sourceResult = (sourceTask.result as any) ?? {};
  const companyName = String(sourceResult?.company_name ?? "").trim();
  const region = String(sourceResult?.region ?? "US")
    .trim()
    .toUpperCase();
  const normalizedRegion =
    region === "GLOBAL" || region === "CN"
      ? (region as "GLOBAL" | "CN")
      : ("US" as const);

  const gapPlan = sourceResult?.metadata?.gap_plan;
  const gapItems = Array.isArray(gapPlan?.gaps) ? (gapPlan.gaps as any[]) : [];

  const selectedKey = (item: any) =>
    `${item.paramKey}|${item.scopeLevel}|${item.indicationKey ?? ""}|${item.region ?? ""}`;

  const selectedSet = new Set(
    parsed.data.selected.map(
      (s) =>
        `${s.paramKey}|${s.scopeLevel}|${s.indicationKey ?? ""}|${normalizedRegion}`,
    ),
  );

  const selectedGaps = gapItems
    .filter((g) =>
      selectedSet.has(selectedKey({ ...g, region: normalizedRegion })),
    )
    .map((g) => ({ ...g, region: normalizedRegion }));

  if (selectedGaps.length === 0) {
    return sendError(
      res,
      400,
      "No selected gaps matched the analysis gap plan",
      "VALIDATION_ERROR",
    );
  }

  const taskId = uuidv4();
  const plan = buildAnalysisPlan({ companyName, region: normalizedRegion });

  await prisma.analysisTask.create({
    data: {
      id: taskId,
      tenantId: auth.tenantId,
      status: "awaiting_confirmation",
      progress: 0,
      currentStep: "awaiting_confirmation",
      result: {
        task_type: "gap_fill",
        source_analysis_task_id: sourceTask.id,
        company_name: companyName,
        region: normalizedRegion,
        gaps: selectedGaps,
        plan,
      } as any,
    },
  });

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "gap_fill_start",
    metadata: {
      taskId,
      sourceAnalysisTaskId: sourceTask.id,
      selectedCount: selectedGaps.length,
      companyName,
      region: normalizedRegion,
    },
  });

  return sendSuccess(
    res,
    {
      task_id: taskId,
      status: "awaiting_confirmation",
      progress: 0,
      current_step: "awaiting_confirmation",
      plan,
    },
    202,
  );
});

router.post("/parameters/gap-fill/confirm/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.analysisTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  const payload = (task.result as any) ?? {};
  if (payload?.task_type !== "gap_fill") {
    return sendError(res, 409, "Task is not a gap fill task", "INVALID_STATE");
  }

  if (task.status !== "awaiting_confirmation") {
    return sendError(
      res,
      409,
      "Task is not awaiting confirmation",
      "INVALID_STATE",
      {
        status: task.status,
      },
    );
  }

  const updated = await prisma.analysisTask.update({
    where: { id: task.id },
    data: {
      status: "queued",
      currentStep: "queued",
      progress: 0,
    },
  });

  enqueueAnalysis(updated.id);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "gap_fill_confirm",
    metadata: {
      taskId: updated.id,
    },
  });

  return sendSuccess(res, {
    task_id: updated.id,
    status: updated.status,
    progress: updated.progress,
    current_step: updated.currentStep,
  });
});

router.get("/parameters/gap-fill/status/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.analysisTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  const payload = (task.result as any) ?? {};
  if (payload?.task_type !== "gap_fill") {
    return sendError(res, 409, "Task is not a gap fill task", "INVALID_STATE");
  }

  return sendSuccess(res, {
    task_id: task.id,
    status: task.status,
    progress: task.progress,
    current_step: task.currentStep,
    started_at: toIso(task.startedAt),
    completed_at: toIso(task.completedAt),
    error_message: task.errorMessage,
    error: task.errorMessage ?? undefined,
    result: task.result ?? undefined,
  });
});

router.get("/parameters/gap-fill/materials/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const taskId = req.params.taskId;

  const task = await prisma.analysisTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  const payload = (task.result as any) ?? {};
  if (payload?.task_type !== "gap_fill") {
    return sendError(res, 409, "Task is not a gap fill task", "INVALID_STATE");
  }

  const marker = `Captured by gap fill task ${taskId}`;
  const docs = await prisma.document.findMany({
    where: {
      tenantId: auth.tenantId,
      notes: { contains: marker },
    },
    orderBy: { createdAt: "desc" },
    include: {
      snippets: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  const providerFromNotes = (notes?: string | null) => {
    if (!notes) return undefined;
    const match = notes.match(/provider:([^\s]+)/);
    return match?.[1];
  };

  return sendSuccess(res, {
    task_id: taskId,
    status: task.status,
    document_count: docs.length,
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      sourceType: d.sourceType,
      sourceRef: d.sourceRef ?? undefined,
      publishedYear: d.publishedYear ?? undefined,
      notes: d.notes ?? undefined,
      provider: providerFromNotes(d.notes),
      createdAt: d.createdAt.toISOString(),
      snippets: d.snippets.map((s) => ({
        id: s.id,
        content: s.content,
        pageStart: s.pageStart ?? undefined,
        pageEnd: s.pageEnd ?? undefined,
        extractionMethod: s.extractionMethod as "ai" | "manual",
        createdBy: s.createdBy ?? undefined,
        createdAt: s.createdAt.toISOString(),
      })),
    })),
  });
});

router.get(
  "/parameters/analyze-company/materials/:taskId",
  async (req, res) => {
    const auth = getAuthContext(req);
    const taskId = req.params.taskId;

    const task = await prisma.analysisTask.findFirst({
      where: { id: taskId, tenantId: auth.tenantId },
    });
    if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

    const marker = `Captured by analysis task ${taskId}`;
    const docs = await prisma.document.findMany({
      where: {
        tenantId: auth.tenantId,
        notes: { contains: marker },
      },
      orderBy: { createdAt: "desc" },
      include: {
        snippets: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
      },
    });

    const providerFromNotes = (notes?: string | null) => {
      if (!notes) return undefined;
      const match = notes.match(/provider:([^\s]+)/);
      return match?.[1];
    };

    return sendSuccess(res, {
      task_id: taskId,
      status: task.status,
      document_count: docs.length,
      documents: docs.map((d) => ({
        id: d.id,
        title: d.title,
        sourceType: d.sourceType,
        sourceRef: d.sourceRef ?? undefined,
        publishedYear: d.publishedYear ?? undefined,
        notes: d.notes ?? undefined,
        provider: providerFromNotes(d.notes),
        createdAt: d.createdAt.toISOString(),
        snippets: d.snippets.map((s) => ({
          id: s.id,
          content: s.content,
          pageStart: s.pageStart ?? undefined,
          pageEnd: s.pageEnd ?? undefined,
          extractionMethod: s.extractionMethod as "ai" | "manual",
          createdBy: s.createdBy ?? undefined,
          createdAt: s.createdAt.toISOString(),
        })),
      })),
    });
  },
);

router.get("/parameters/analyze-company/status/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.analysisTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  return sendSuccess(res, {
    task_id: task.id,
    status: task.status,
    progress: task.progress,
    current_step: task.currentStep,
    started_at: toIso(task.startedAt),
    completed_at: toIso(task.completedAt),
    error_message: task.errorMessage,
    error: task.errorMessage ?? undefined,
    result: task.result ?? undefined,
  });
});

router.get("/parameters/analyze-company/lineage/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const task = await prisma.analysisTask.findFirst({
    where: { id: req.params.taskId, tenantId: auth.tenantId },
  });
  if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

  const payload = (task.result as any) ?? {};
  const lineage = payload?.metadata?.data_lineage;
  if (!lineage) {
    return sendSuccess(res, {
      task_id: task.id,
      status: task.status,
      data_lineage: null,
    });
  }

  return sendSuccess(res, {
    task_id: task.id,
    status: task.status,
    data_lineage: lineage,
  });
});

router.get(
  "/parameters/analyze-company/snapshots/:taskId",
  async (req, res) => {
    const auth = getAuthContext(req);
    const task = await prisma.analysisTask.findFirst({
      where: { id: req.params.taskId, tenantId: auth.tenantId },
    });
    if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

    const payload = (task.result as any) ?? {};
    const snapshots = payload?.metadata?.data_lineage?.snapshots;
    return sendSuccess(res, {
      task_id: task.id,
      status: task.status,
      count: Number(snapshots?.count ?? 0),
      manifest: Array.isArray(snapshots?.manifest) ? snapshots.manifest : [],
    });
  },
);

router.get(
  "/parameters/analyze-company/snapshots/:taskId/:snapshotId/download",
  async (req, res) => {
    const auth = getAuthContext(req);
    const task = await prisma.analysisTask.findFirst({
      where: { id: req.params.taskId, tenantId: auth.tenantId },
    });
    if (!task) return sendError(res, 404, "Task not found", "NOT_FOUND");

    const payload = (task.result as any) ?? {};
    const snapshotItems = payload?.metadata?.data_lineage?.snapshots?.items;
    const snapshots = Array.isArray(snapshotItems) ? snapshotItems : [];
    const selected = snapshots.find(
      (item: any) => item?.snapshot_id === req.params.snapshotId,
    );
    if (!selected)
      return sendError(res, 404, "Snapshot not found", "NOT_FOUND");

    const fileName = `analysis_snapshot_${req.params.taskId}_${req.params.snapshotId}.json`;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=\"${fileName}\"`,
    );
    return res.status(200).send(
      JSON.stringify(
        {
          task_id: req.params.taskId,
          snapshot_id: req.params.snapshotId,
          snapshot: selected,
        },
        null,
        2,
      ),
    );
  },
);

// -----------------------------------------------------------------------------
// Reference Parameters: baseline/domain/project library
// -----------------------------------------------------------------------------

router.get("/reference-params", async (req, res) => {
  const auth = getAuthContext(req);
  const scopeLevel = req.query.scopeLevel as string | undefined;
  const region = req.query.region as string | undefined;
  const paramKey = req.query.paramKey as string | undefined;
  const indicationKey = req.query.indicationKey as string | undefined;
  const status = req.query.status as string | undefined;
  const projectId = req.query.projectId as string | undefined;
  const relationType = req.query.relationType as string | undefined;
  const logicType = req.query.logicType as string | undefined;

  const params = await prisma.referenceParam.findMany({
    where: {
      tenantId: auth.tenantId,
      scopeLevel: scopeLevel ?? undefined,
      region: region ?? undefined,
      paramKey: paramKey ?? undefined,
      indicationKey: indicationKey ?? undefined,
      status: status ?? undefined,
      projectId: projectId ?? undefined,
      relationType: relationType ?? undefined,
      logicType: logicType ?? undefined,
    },
    orderBy: { effectiveDate: "desc" },
    take: 200,
  });

  return sendSuccess(res, params.map(mapReferenceParam));
});

router.get("/reference-params/:id/review-logs", async (req, res) => {
  const auth = getAuthContext(req);
  const referenceParam = await prisma.referenceParam.findFirst({
    where: { id: req.params.id, tenantId: auth.tenantId },
    select: { id: true },
  });

  if (!referenceParam) {
    return sendError(res, 404, "Reference param not found", "NOT_FOUND");
  }

  const logs = await prisma.referenceParamReviewLog.findMany({
    where: { tenantId: auth.tenantId, referenceParamId: req.params.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return sendSuccess(
    res,
    logs.map((log) => ({
      id: log.id,
      referenceParamId: log.referenceParamId,
      action: log.action,
      actor: log.actor,
      comment: log.comment ?? undefined,
      meta: log.meta ?? undefined,
      createdAt: log.createdAt.toISOString(),
    })),
  );
});

router.post("/reference-params", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ReferenceParamCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid reference param payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;
  const relationType = inferRelationTypeFromPayload(payload);
  const logicType = inferLogicTypeFromSource(
    payload.sourceType,
    payload.logicType,
  );
  const effectiveDate = new Date(payload.effectiveDate);
  if (Number.isNaN(effectiveDate.getTime())) {
    return sendError(res, 400, "Invalid effectiveDate", "VALIDATION_ERROR");
  }

  if (payload.evidenceDocumentId) {
    const evidenceDoc = await prisma.document.findFirst({
      where: { id: payload.evidenceDocumentId, tenantId: auth.tenantId },
    });
    if (!evidenceDoc) {
      return sendError(
        res,
        400,
        "Invalid evidence document",
        "VALIDATION_ERROR",
      );
    }
  }

  // Version lock rule: once a version is approved+locked for the same scope coordinate, do not allow overwrite.
  const lockedVersion = await prisma.referenceParam.findFirst({
    where: {
      tenantId: auth.tenantId,
      scopeLevel: payload.scopeLevel,
      region: payload.region,
      paramKey: payload.paramKey,
      therapeuticArea: payload.therapeuticArea ?? null,
      indicationKey: payload.indicationKey ?? null,
      indicationName: payload.indicationName ?? null,
      modality: payload.modality ?? null,
      projectId: payload.projectId ?? null,
      assetKey: payload.assetKey ?? null,
      relationType,
      pipelineName: payload.pipelineName ?? null,
      version: payload.version,
      status: "approved",
      locked: true,
    },
    select: { id: true },
  });
  if (lockedVersion) {
    return sendError(
      res,
      409,
      "Version is locked for this parameter scope. Create a new version instead.",
      "VERSION_LOCKED",
    );
  }

  const created = await prisma.referenceParam.create({
    data: {
      tenantId: auth.tenantId,
      scopeLevel: payload.scopeLevel,
      region: payload.region,
      paramKey: payload.paramKey,
      therapeuticArea: payload.therapeuticArea ?? null,
      indicationKey: payload.indicationKey ?? null,
      indicationName: payload.indicationName ?? null,
      modality: payload.modality ?? null,
      projectId: payload.projectId ?? null,
      assetKey: payload.assetKey ?? null,
      relationType,
      pipelineName: payload.pipelineName ?? null,
      valueNumber: payload.valueNumber,
      unit: payload.unit,
      version: payload.version,
      effectiveDate,
      sourceType: payload.sourceType,
      sourceRef: payload.sourceRef ?? null,
      logicType,
      logicSummary: payload.logicSummary ?? null,
      formulaExpression: payload.formulaExpression ?? null,
      formulaInputs: payload.formulaInputs
        ? (payload.formulaInputs as Prisma.InputJsonValue)
        : undefined,
      confidence: payload.confidence,
      notes: payload.notes ?? null,
      evidenceDocumentId: payload.evidenceDocumentId ?? null,
      status: "pending",
      createdBy: payload.createdBy ?? auth.keyName ?? null,
    },
  });

  await writeReferenceParamReviewLog({
    tenantId: auth.tenantId,
    referenceParamId: created.id,
    action: "submitted",
    actor: created.createdBy ?? auth.keyName ?? "unknown",
    comment: "Parameter submitted for review",
  });

  return sendSuccess(res, mapReferenceParam(created));
});

router.post(
  "/reference-params/:id/approve",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const approvedBy = String(
      req.body?.approvedBy ?? auth.keyName ?? "",
    ).trim();
    const lock = Boolean(req.body?.lock ?? true);
    const reviewComment = String(req.body?.reviewComment ?? "").trim();
    if (!approvedBy) {
      return sendError(res, 400, "Missing approvedBy", "VALIDATION_ERROR");
    }

    const existing = await prisma.referenceParam.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }
    if (existing.locked && existing.status === "approved") {
      return sendError(
        res,
        409,
        "Reference param is already approved and locked",
        "VERSION_LOCKED",
      );
    }

    const updated = await prisma.referenceParam.update({
      where: { id: req.params.id },
      data: {
        status: "approved",
        approvedBy,
        approvedAt: new Date(),
        rejectedReason: null,
        locked: lock,
      },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: updated.id,
      action: "approved",
      actor: approvedBy,
      comment: reviewComment || undefined,
      meta: {
        status: updated.status,
        locked: updated.locked,
      },
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

router.post(
  "/reference-params/:id/reject",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const rejectedReason = String(req.body?.rejectedReason ?? "").trim();
    const reviewedBy = String(
      req.body?.reviewedBy ?? auth.keyName ?? "",
    ).trim();
    if (!rejectedReason || !reviewedBy) {
      return sendError(
        res,
        400,
        "Missing rejectedReason or reviewedBy",
        "VALIDATION_ERROR",
      );
    }

    const existing = await prisma.referenceParam.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }
    if (existing.locked) {
      return sendError(
        res,
        409,
        "Reference param is locked and cannot be rejected",
        "VERSION_LOCKED",
      );
    }

    const updated = await prisma.referenceParam.update({
      where: { id: req.params.id },
      data: {
        status: "rejected",
        rejectedReason,
        approvedBy: reviewedBy,
        approvedAt: new Date(),
        locked: true,
      },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: updated.id,
      action: "rejected",
      actor: reviewedBy,
      comment: rejectedReason,
      meta: {
        status: updated.status,
        locked: updated.locked,
      },
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

router.post(
  "/reference-params/:id/lock",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const locked = Boolean(req.body?.locked);
    const lockedBy = String(req.body?.lockedBy ?? auth.keyName ?? "").trim();
    const lockComment = String(req.body?.comment ?? "").trim();
    const unlockReason = String(req.body?.unlockReason ?? "").trim();
    if (!lockedBy) {
      return sendError(res, 400, "Missing lockedBy", "VALIDATION_ERROR");
    }

    const existing = await prisma.referenceParam.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }
    if (existing.status !== "approved") {
      return sendError(
        res,
        409,
        "Only approved parameters can be locked",
        "INVALID_STATE",
      );
    }
    if (!locked && !unlockReason) {
      return sendError(res, 400, "Missing unlockReason", "VALIDATION_ERROR");
    }
    if (existing.locked === locked) {
      return sendSuccess(res, mapReferenceParam(existing));
    }

    const updated = await prisma.referenceParam.update({
      where: { id: req.params.id },
      data: { locked },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: updated.id,
      action: "lock_changed",
      actor: lockedBy,
      comment: locked ? lockComment || "Locked by reviewer" : unlockReason,
      meta: {
        from: existing.locked,
        to: updated.locked,
      },
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

// -----------------------------------------------------------------------------
// Documents: upload PDF literature for the evidence/knowledge base
// -----------------------------------------------------------------------------

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== "application/pdf") {
      cb(new Error("Only PDF files are allowed"));
      return;
    }
    cb(null, true);
  },
});

const isProbablyPdf = (buf: Buffer) => {
  // PDF files start with "%PDF-"
  const header = buf.subarray(0, 5).toString("utf8");
  return header === "%PDF-";
};

router.post("/documents/upload", upload.single("file"), async (req, res) => {
  const auth = getAuthContext(req);
  const file = req.file;
  if (!file) return sendError(res, 400, "Missing PDF file", "VALIDATION_ERROR");
  if (!isProbablyPdf(file.buffer)) {
    return sendError(res, 400, "Invalid PDF file", "VALIDATION_ERROR");
  }

  const metaParsed = DocumentCreateSchema.safeParse({
    title: req.body?.title ?? path.parse(file.originalname).name,
    sourceType: req.body?.sourceType ?? "paper",
    sourceRef: req.body?.sourceRef,
    publishedYear: req.body?.publishedYear
      ? Number(req.body.publishedYear)
      : undefined,
    notes: req.body?.notes,
  });

  if (!metaParsed.success) {
    return sendError(
      res,
      400,
      "Invalid document metadata",
      "VALIDATION_ERROR",
      metaParsed.error.flatten(),
    );
  }

  const sourceTypeParsed = DocumentSourceTypeSchema.safeParse(
    metaParsed.data.sourceType,
  );
  if (!sourceTypeParsed.success) {
    return sendError(res, 400, "Invalid sourceType", "VALIDATION_ERROR");
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });

  const sha256 = createHash("sha256").update(file.buffer).digest("hex");
  const id = uuidv4();
  const fileName = `${id}.pdf`;
  const storagePath = path.join(UPLOAD_DIR, fileName);
  fs.writeFileSync(storagePath, file.buffer);

  const doc = await prisma.document.create({
    data: {
      id,
      tenantId: auth.tenantId,
      title: metaParsed.data.title,
      originalName: file.originalname,
      fileName,
      contentType: file.mimetype,
      sizeBytes: file.size,
      sha256,
      storagePath,
      sourceType: metaParsed.data.sourceType,
      sourceRef: metaParsed.data.sourceRef ?? null,
      publishedYear: metaParsed.data.publishedYear ?? null,
      notes: metaParsed.data.notes ?? null,
    },
  });

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "document_upload",
    metadata: {
      documentId: doc.id,
      sourceType: doc.sourceType,
      title: doc.title,
    },
  });

  return sendSuccess(res, {
    id: doc.id,
    title: doc.title,
    sourceType: doc.sourceType,
    publishedYear: doc.publishedYear,
    createdAt: doc.createdAt.toISOString(),
  });
});

router.get("/documents", async (req, res) => {
  const auth = getAuthContext(req);
  const docs = await prisma.document.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return sendSuccess(
    res,
    docs.map((d) => ({
      id: d.id,
      title: d.title,
      sourceType: d.sourceType,
      sourceRef: d.sourceRef ?? undefined,
      publishedYear: d.publishedYear ?? undefined,
      sizeBytes: d.sizeBytes,
      createdAt: d.createdAt.toISOString(),
    })),
  );
});

router.get("/documents/:id/snippets", async (req, res) => {
  const auth = getAuthContext(req);
  const snippets = await prisma.documentSnippet.findMany({
    where: { tenantId: auth.tenantId, documentId: req.params.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return sendSuccess(res, snippets.map(mapDocumentSnippet));
});

router.post("/documents/:id/snippets", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = DocumentSnippetCreateSchema.safeParse({
    ...req.body,
    documentId: req.params.id,
  });
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid snippet payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const doc = await prisma.document.findFirst({
    where: { id: req.params.id, tenantId: auth.tenantId },
  });
  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }

  const payload = parsed.data;
  const created = await prisma.documentSnippet.create({
    data: {
      tenantId: auth.tenantId,
      documentId: payload.documentId,
      content: payload.content,
      pageStart: payload.pageStart ?? null,
      pageEnd: payload.pageEnd ?? null,
      extractionMethod: payload.extractionMethod,
      extractionModel:
        payload.extractionMethod === "manual" ? "manual-input" : null,
      extractionConfidence: payload.extractionMethod === "manual" ? 1 : null,
      createdBy: payload.createdBy ?? auth.keyName ?? null,
    },
  });

  return sendSuccess(res, mapDocumentSnippet(created));
});

router.post("/documents/:id/snippets/auto-extract", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = DocumentSnippetAutoExtractSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid auto extract payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const doc = await prisma.document.findFirst({
    where: { id: req.params.id, tenantId: auth.tenantId },
  });
  if (!doc) {
    return sendError(res, 404, "Document not found", "NOT_FOUND");
  }
  if (!fs.existsSync(doc.storagePath)) {
    return sendError(res, 404, "Document file missing on server", "NOT_FOUND");
  }

  const { maxSnippets, force } = parsed.data;
  if (!force) {
    const existing = await prisma.documentSnippet.findMany({
      where: {
        tenantId: auth.tenantId,
        documentId: doc.id,
        extractionMethod: "ai",
      },
      orderBy: { createdAt: "desc" },
      take: maxSnippets,
    });
    if (existing.length > 0) {
      return sendSuccess(res, existing.map(mapDocumentSnippet));
    }
  }

  const drafts = await extractEvidenceSnippetsFromPdf({
    storagePath: doc.storagePath,
    documentTitle: doc.title,
    maxSnippets,
  });
  if (drafts.length === 0) {
    return sendSuccess(res, []);
  }

  const created = await prisma.$transaction(
    drafts.map((draft) =>
      prisma.documentSnippet.create({
        data: {
          tenantId: auth.tenantId,
          documentId: doc.id,
          content: draft.content,
          extractionMethod: draft.extractionMethod,
          extractionModel: draft.extractionModel ?? null,
          extractionConfidence: draft.extractionConfidence ?? null,
          createdBy: auth.keyName ?? "system-ai",
        },
      }),
    ),
  );

  return sendSuccess(res, created.map(mapDocumentSnippet));
});

router.post(
  "/documents/:id/snippets/:snippetId/review",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = DocumentSnippetReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid snippet review payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const snippet = await prisma.documentSnippet.findFirst({
      where: {
        id: req.params.snippetId,
        documentId: req.params.id,
        tenantId: auth.tenantId,
      },
    });
    if (!snippet) {
      return sendError(res, 404, "Snippet not found", "NOT_FOUND");
    }

    const updated = await prisma.documentSnippet.update({
      where: { id: snippet.id },
      data: {
        reviewStatus: parsed.data.status,
        reviewedBy: parsed.data.reviewedBy,
        reviewedAt: new Date(),
        reviewComment: parsed.data.comment ?? null,
      },
    });

    return sendSuccess(res, mapDocumentSnippet(updated));
  },
);

router.get("/documents/:id/download", async (req, res) => {
  const auth = getAuthContext(req);
  const doc = await prisma.document.findFirst({
    where: { id: req.params.id, tenantId: auth.tenantId },
  });
  if (!doc) return sendError(res, 404, "Document not found", "NOT_FOUND");

  if (!fs.existsSync(doc.storagePath)) {
    return sendError(res, 404, "Document file missing on server", "NOT_FOUND");
  }

  res.setHeader("Content-Type", doc.contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=\"${encodeURIComponent(doc.originalName)}\"`,
  );

  const stream = fs.createReadStream(doc.storagePath);
  stream.on("error", (err) => {
    return sendError(
      res,
      500,
      "Failed to read document file",
      "IO_ERROR",
      String(err),
    );
  });
  stream.pipe(res);
});

// -----------------------------------------------------------------------------
// Knowledge Hub: candidate -> confirmed -> published + conversational collection
// -----------------------------------------------------------------------------

const KnowledgeStatusUpdateSchema = z.object({
  actor: z.string().min(1),
});

router.get("/knowledge/items", async (req, res) => {
  const auth = getAuthContext(req);
  const status = req.query.status as string | undefined;
  const projectId = req.query.projectId as string | undefined;
  const q = String(req.query.q ?? "").trim();

  const allowedStatus = status ? KnowledgeStatusSchema.safeParse(status) : null;
  if (status && !allowedStatus?.success) {
    return sendError(res, 400, "Invalid status filter", "VALIDATION_ERROR");
  }

  const items = await prisma.knowledgeItem.findMany({
    where: {
      tenantId: auth.tenantId,
      status: status ?? undefined,
      projectId: projectId ?? undefined,
      OR: q
        ? [
            { title: { contains: q, mode: "insensitive" } },
            { content: { contains: q, mode: "insensitive" } },
            { summary: { contains: q, mode: "insensitive" } },
            { contributorName: { contains: q, mode: "insensitive" } },
          ]
        : undefined,
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });

  return sendSuccess(res, items.map(mapKnowledgeItem));
});

router.get("/knowledge/search", async (req, res) => {
  const auth = getAuthContext(req);
  const query = String(req.query.q ?? "").trim();
  const topK = parseInt(req.query.topK as string) || 8;
  const lambda = parseFloat(req.query.lambda as string) || 0.5;
  const useMMR = req.query.useMMR !== "false";

  if (!query) {
    return sendError(res, 400, "搜索关键词不能为空", "VALIDATION_ERROR");
  }

  const citations = await retrieveKnowledgeCitations({
    tenantId: auth.tenantId,
    message: query,
    options: { topK, lambda, useMMR },
  });

  return sendSuccess(res, { citations });
});

router.post("/knowledge/items", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = KnowledgeItemCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid knowledge item payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;
  if (payload.documentId) {
    const doc = await prisma.document.findFirst({
      where: { id: payload.documentId, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!doc)
      return sendError(res, 400, "Invalid documentId", "VALIDATION_ERROR");
  }
  if (payload.documentSnippetId) {
    const snippet = await prisma.documentSnippet.findFirst({
      where: { id: payload.documentSnippetId, tenantId: auth.tenantId },
      select: { id: true },
    });
    if (!snippet)
      return sendError(
        res,
        400,
        "Invalid documentSnippetId",
        "VALIDATION_ERROR",
      );
  }

  const created = await prisma.knowledgeItem.create({
    data: {
      tenantId: auth.tenantId,
      title: payload.title,
      content: payload.content,
      summary: payload.summary ?? null,
      status: "candidate",
      projectId: payload.projectId ?? null,
      sourceType: payload.sourceType,
      sourceRef: payload.sourceRef ?? null,
      tags: payload.tags ?? undefined,
      documentId: payload.documentId ?? null,
      documentSnippetId: payload.documentSnippetId ?? null,
      contributorName: payload.contributorName,
      createdBy: payload.createdBy ?? auth.keyName ?? null,
    },
  });

  return sendSuccess(res, mapKnowledgeItem(created), 201);
});

router.post(
  "/knowledge/items/:id/confirm",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = KnowledgeStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid confirm payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const existing = await prisma.knowledgeItem.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing)
      return sendError(res, 404, "Knowledge item not found", "NOT_FOUND");
    if (existing.status === "published") {
      return sendError(
        res,
        409,
        "Published item cannot be re-confirmed",
        "INVALID_STATE",
      );
    }

    const updated = await prisma.knowledgeItem.update({
      where: { id: req.params.id },
      data: {
        status: "confirmed",
        confirmedBy: parsed.data.actor,
        confirmedAt: new Date(),
      },
    });

    return sendSuccess(res, mapKnowledgeItem(updated));
  },
);

router.post(
  "/knowledge/items/:id/publish",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = KnowledgeStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid publish payload",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const existing = await prisma.knowledgeItem.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });
    if (!existing)
      return sendError(res, 404, "Knowledge item not found", "NOT_FOUND");
    if (existing.status !== "confirmed") {
      return sendError(
        res,
        409,
        "Only confirmed item can be published",
        "INVALID_STATE",
      );
    }

    const updated = await prisma.knowledgeItem.update({
      where: { id: req.params.id },
      data: {
        status: "published",
        publishedBy: parsed.data.actor,
        publishedAt: new Date(),
      },
    });

    return sendSuccess(res, mapKnowledgeItem(updated));
  },
);

router.get("/knowledge/chat/sessions", async (req, res) => {
  const auth = getAuthContext(req);
  const sessions = await prisma.knowledgeChatSession.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { updatedAt: "desc" },
    take: 30,
  });

  return sendSuccess(res, sessions.map(mapKnowledgeSession));
});

router.get("/knowledge/chat/sessions/:id/messages", async (req, res) => {
  const auth = getAuthContext(req);
  const session = await prisma.knowledgeChatSession.findFirst({
    where: { id: req.params.id, tenantId: auth.tenantId },
    select: { id: true },
  });
  if (!session) {
    return sendError(res, 404, "Chat session not found", "NOT_FOUND");
  }

  const messages = await prisma.knowledgeChatMessage.findMany({
    where: { tenantId: auth.tenantId, sessionId: req.params.id },
    orderBy: { createdAt: "asc" },
    take: 300,
  });

  return sendSuccess(
    res,
    messages.map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      citations: Array.isArray(m.citations) ? m.citations : [],
      createdAt: m.createdAt.toISOString(),
    })),
  );
});

router.post("/knowledge/chat", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = KnowledgeChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid chat payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;
  let session = payload.sessionId
    ? await prisma.knowledgeChatSession.findFirst({
        where: { id: payload.sessionId, tenantId: auth.tenantId },
      })
    : null;

  if (!session) {
    session = await prisma.knowledgeChatSession.create({
      data: {
        tenantId: auth.tenantId,
        title: payload.message.slice(0, 80),
        createdBy: payload.userName,
      },
    });
  }

  const existingMessages = await prisma.knowledgeChatMessage.findMany({
    where: { tenantId: auth.tenantId, sessionId: session.id },
    orderBy: { createdAt: "asc" },
    take: 20,
  });

  const history = existingMessages.map(m => ({
    role: m.role,
    content: m.content,
  }));

  await prisma.knowledgeChatMessage.create({
    data: {
      tenantId: auth.tenantId,
      sessionId: session.id,
      role: "user",
      content: payload.message,
    },
  });

  const assistant = await runKnowledgeAssistant({
    tenantId: auth.tenantId,
    message: payload.message,
    projectId: payload.projectId,
    history,
  });

  const createdAssistantMessage = await prisma.knowledgeChatMessage.create({
    data: {
      tenantId: auth.tenantId,
      sessionId: session.id,
      role: "assistant",
      content: assistant.answer,
      citations: assistant.citations as unknown as any,
    },
  });

  await prisma.knowledgeChatSession.update({
    where: { id: session.id },
    data: { updatedAt: new Date() },
  });

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: payload.userName || auth.keyName || undefined,
    eventType: "knowledge_chat",
    metadata: {
      sessionId: session.id,
      projectId: payload.projectId ?? null,
      messageLength: payload.message.length,
    },
  });

  return sendSuccess(res, {
    session: mapKnowledgeSession(session),
    message: {
      id: createdAssistantMessage.id,
      role: "assistant",
      content: createdAssistantMessage.content,
      citations: assistant.citations,
      createdAt: createdAssistantMessage.createdAt.toISOString(),
    },
  });
});

router.delete("/knowledge/chat/sessions/:sessionId", async (req, res) => {
  const auth = getAuthContext(req);
  const { sessionId } = req.params;

  const session = await prisma.knowledgeChatSession.findFirst({
    where: { id: sessionId, tenantId: auth.tenantId },
    select: { id: true },
  });

  if (!session) {
    return sendError(res, 404, "Chat session not found", "NOT_FOUND");
  }

  await prisma.knowledgeChatSession.delete({
    where: { id: sessionId },
  });

  return sendSuccess(res, { success: true, sessionId });
});

router.delete("/knowledge/chat/messages/:messageId", async (req, res) => {
  const auth = getAuthContext(req);
  const { messageId } = req.params;

  const message = await prisma.knowledgeChatMessage.findFirst({
    where: { id: messageId, tenantId: auth.tenantId },
  });

  if (!message) {
    return sendError(res, 404, "消息不存在", "NOT_FOUND");
  }

  await prisma.knowledgeChatMessage.delete({
    where: { id: messageId },
  });

  return sendSuccess(res, { success: true });
});

// -----------------------------------------------------------------------------
// Admin API keys
// -----------------------------------------------------------------------------

const AdminApiKeyCreateSchema = z.object({
  name: z.string().min(1),
  role: z.enum(["admin", "analyst"]).default("analyst"),
  key: z.string().min(12).optional(),
});

router.get("/admin/api-keys", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const keys = await prisma.apiKey.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(
    res,
    keys.map((k) => ({
      id: k.id,
      name: k.name,
      role: k.role,
      last_used_at: toIso(k.lastUsedAt),
      revoked_at: toIso(k.revokedAt),
      created_at: k.createdAt.toISOString(),
    })),
  );
});

router.post("/admin/api-keys", requireRole("admin"), async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = AdminApiKeyCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid API key payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const rawKey = parsed.data.key ?? `bk_${randomBytes(24).toString("hex")}`;
  const keyHash = hashApiKey(rawKey);
  const existing = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (existing) {
    return sendError(res, 409, "API key already exists", "KEY_EXISTS");
  }

  const created = await prisma.apiKey.create({
    data: {
      tenantId: auth.tenantId,
      name: parsed.data.name,
      role: parsed.data.role,
      keyHash,
    },
  });

  return sendSuccess(
    res,
    {
      id: created.id,
      name: created.name,
      role: created.role,
      api_key: rawKey,
      created_at: created.createdAt.toISOString(),
    },
    201,
  );
});

router.post(
  "/admin/api-keys/:id/revoke",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "API key not found", "NOT_FOUND");
    }

    const updated = await prisma.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });

    return sendSuccess(res, {
      id: updated.id,
      revoked_at: toIso(updated.revokedAt),
    });
  },
);

router.post("/admin/subsystem-sync/run", requireRole("admin"), async (_req, res) => {
  const summaries = await runSubsystemSyncForAllTenants("manual");
  return sendSuccess(res, {
    updated: true,
    tenants: summaries.length,
    summaries,
    generatedAt: new Date().toISOString(),
  });
});

router.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return sendError(
          res,
          413,
          "PDF file is too large",
          "UPLOAD_TOO_LARGE",
          {
            maxBytes: MAX_PDF_UPLOAD_BYTES,
          },
        );
      }
      return sendError(res, 400, "Upload failed", "UPLOAD_ERROR", {
        code: err.code,
      });
    }

    if (err instanceof Error && err.message === "Only PDF files are allowed") {
      return sendError(
        res,
        400,
        "Only PDF files are allowed",
        "VALIDATION_ERROR",
      );
    }

    return sendError(res, 500, "Internal server error", "INTERNAL_ERROR");
  },
);

router.use("/content", articlesRoutes);
router.use("/research", companiesRoutes);
router.use("/agents", agentsRoutes);
router.use(drugsRoutes);
router.use(clinicalTrialsRoutes);
router.use(transactionsRoutes);
router.use(knowledgeGraphRoutes);
router.use(entityResolutionRoutes);
router.use(nl2cypherRoutes);
router.use(wechatSourceRoutes);
router.use(wechatSchedulerRoutes);
router.use(wechatCrawlerRoutes);
router.use(knowledgeGovernanceRoutes);
router.use("/temporal", temporalGraphRoutes);
router.use("/feedback", userFeedbackRoutes);
router.use(graphCacheRoutes);
router.use("/ab-testing", abTestingRoutes);
router.use(governanceRoutes);
router.use(contentStudioRoutes);
router.use(valuationRoutes);
router.use(analyticsRoutes);
router.use("/scoring", scoringRoutes);
router.use("/hotspot", hotspotRoutes);
router.use("/industry-status", industryStatusRoutes);
router.use(industryMapRoutes);
router.use("/monitoring", operationMonitoringRoutes);
router.use("/investment-attraction", investmentAttractionRoutes);
router.get("/policy/status", (_req, res) =>
  sendSuccess(res, {
    status: "developing",
    message: "政策服务功能正在开发中，敬请期待！",
  }),
);
router.get("/enterprise-service/status", (_req, res) =>
  sendSuccess(res, {
    status: "developing",
    message: "企业服务功能正在开发中，敬请期待！",
  }),
);
router.use("/notifications", notificationRoutes);
router.use(platformAccessRoutes);
router.use(platformSuperAdminRoutes);
router.use(platformClinicalTrialsRoutes);
router.use(platformTier1SourcesRoutes);
router.use(tier1DomainDataRoutes);

export default router;
