import { Router, Request, Response } from "express";
import { z } from "zod";
import {
  AnalyticsEventTrackSchema,
} from "../../shared/schema";
import prisma from "../db/prisma";
import { getAuthContext, requireCapability } from "../auth";
import { recordAnalyticsEvent, mapAnalyticsEvent } from "./analytics-helpers";

const router = Router();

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

const AnalyticsEventListQuerySchema = z.object({
  eventType: AnalyticsEventTrackSchema.shape.eventType.optional(),
  actorName: z.string().max(128).optional(),
  days: z.coerce.number().int().min(1).max(90).default(7),
  limit: z.coerce.number().int().min(1).max(500).default(200),
});

const AnalyticsSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

const OperationEventsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  surface: z.enum(["all", "user", "platform"]).default("all"),
  requestMethod: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
  actorName: z.string().max(128).optional(),
  pathContains: z.string().max(256).optional(),
});

const OperationSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

const toObjectMetadata = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }
  return value as Record<string, unknown>;
};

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

router.post(
  "/platform/analytics/events",
  requireCapability("platform.access"),
  async (req, res) => {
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
  },
);

router.get(
  ["/analytics/events", "/platform/analytics/events"],
  requireCapability("analytics.view"),
  async (req, res) => {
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
  },
);

router.get(
  ["/analytics/summary", "/platform/analytics/summary"],
  requireCapability("analytics.view"),
  async (req, res) => {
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
  },
);

router.get(
  "/platform/analytics/operations",
  requireCapability("analytics.view"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = OperationEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid operation log query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const q = parsed.data;
    const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);
    const operationEventTypes =
      q.surface === "all"
        ? ["user_operation", "platform_operation"]
        : [q.surface === "user" ? "user_operation" : "platform_operation"];
    const operationTypeFilter =
      operationEventTypes.length === 1
        ? operationEventTypes[0]
        : { in: operationEventTypes };

    const where = {
      tenantId: auth.tenantId,
      createdAt: { gte: since },
      eventType: operationTypeFilter,
      requestMethod: q.requestMethod ?? undefined,
      actorName: q.actorName
        ? { contains: q.actorName, mode: "insensitive" as const }
        : undefined,
      requestPath: q.pathContains
        ? { contains: q.pathContains, mode: "insensitive" as const }
        : undefined,
    };

    const [total, rows] = await Promise.all([
      prisma.analyticsEvent.count({ where }),
      prisma.analyticsEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: q.limit,
      }),
    ]);

    return sendSuccess(res, {
      days: q.days,
      limit: q.limit,
      total,
      count: rows.length,
      events: rows.map(mapAnalyticsEvent),
    });
  },
);

router.get(
  "/platform/analytics/operation-summary",
  requireCapability("analytics.view"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const parsed = OperationSummaryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid operation summary query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const q = parsed.data;
    const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);

    const rows = await prisma.analyticsEvent.findMany({
      where: {
        tenantId: auth.tenantId,
        createdAt: { gte: since },
        eventType: { in: ["user_operation", "platform_operation"] },
      },
      orderBy: { createdAt: "desc" },
      take: 10000,
    });

    const actorSet = new Set<string>();
    const methodMap = new Map<string, number>();
    const surfaceMap = new Map<string, number>();
    const pathMap = new Map<string, number>();
    const actorMap = new Map<string, number>();

    for (const row of rows) {
      if (row.actorName) {
        actorSet.add(row.actorName);
        actorMap.set(row.actorName, (actorMap.get(row.actorName) ?? 0) + 1);
      }

      const method = row.requestMethod?.toUpperCase() ?? "UNKNOWN";
      methodMap.set(method, (methodMap.get(method) ?? 0) + 1);

      const metadata = toObjectMetadata(row.metadata);
      const surfaceRaw = metadata.appSurface;
      const surface =
        typeof surfaceRaw === "string"
          ? surfaceRaw
          : row.eventType === "platform_operation"
            ? "platform"
            : "user";
      surfaceMap.set(surface, (surfaceMap.get(surface) ?? 0) + 1);

      const path = row.requestPath ?? "unknown";
      pathMap.set(path, (pathMap.get(path) ?? 0) + 1);
    }

    const topPaths = Array.from(pathMap.entries())
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    const topActors = Array.from(actorMap.entries())
      .map(([actor, count]) => ({ actor, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);

    return sendSuccess(res, {
      days: q.days,
      total: rows.length,
      uniqueActors: actorSet.size,
      methodBreakdown: Array.from(methodMap.entries())
        .map(([method, count]) => ({ method, count }))
        .sort((a, b) => b.count - a.count),
      surfaceBreakdown: Array.from(surfaceMap.entries())
        .map(([surface, count]) => ({ surface, count }))
        .sort((a, b) => b.count - a.count),
      topPaths,
      topActors,
      generatedAt: new Date().toISOString(),
    });
  },
);

export default router;
