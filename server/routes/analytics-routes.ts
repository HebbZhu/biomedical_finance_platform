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

const OperationLogsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
  surface: z.enum(["all", "user", "platform"]).default("all"),
  actorName: z.string().max(128).optional(),
  requestMethod: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
  pathContains: z.string().max(240).optional(),
});

const OperationSummaryQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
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
    const parsed = OperationLogsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        "Invalid operation logs query",
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const q = parsed.data;
    const since = new Date(Date.now() - q.days * 24 * 60 * 60 * 1000);
    const eventTypeFilter =
      q.surface === "all"
        ? ["user_operation", "platform_operation"]
        : [q.surface === "platform" ? "platform_operation" : "user_operation"];

    const where = {
      tenantId: auth.tenantId,
      eventType: { in: eventTypeFilter },
      actorName: q.actorName
        ? { contains: q.actorName, mode: "insensitive" as const }
        : undefined,
      requestMethod: q.requestMethod ?? undefined,
      requestPath: q.pathContains
        ? { contains: q.pathContains, mode: "insensitive" as const }
        : undefined,
      createdAt: { gte: since },
    };

    const [total, events] = await Promise.all([
      prisma.analyticsEvent.count({ where }),
      prisma.analyticsEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: q.offset,
        take: q.limit,
      }),
    ]);

    return sendSuccess(res, {
      days: q.days,
      total,
      count: events.length,
      offset: q.offset,
      limit: q.limit,
      events: events.map(mapAnalyticsEvent),
    });
  },
);

router.get(
  "/platform/analytics/operations/summary",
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
    const events = await prisma.analyticsEvent.findMany({
      where: {
        tenantId: auth.tenantId,
        eventType: { in: ["user_operation", "platform_operation"] },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });

    const bySurface = new Map<string, number>();
    const byMethod = new Map<string, number>();
    const byStatusClass = new Map<string, number>();
    const byPath = new Map<string, number>();
    const byActor = new Map<string, number>();

    for (const event of events) {
      const surface =
        event.eventType === "platform_operation" ? "platform" : "user";
      bySurface.set(surface, (bySurface.get(surface) ?? 0) + 1);

      const method = (event.requestMethod ?? "UNKNOWN").toUpperCase();
      byMethod.set(method, (byMethod.get(method) ?? 0) + 1);

      const path = event.requestPath ?? "unknown";
      byPath.set(path, (byPath.get(path) ?? 0) + 1);

      const actor = event.actorName ?? "unknown";
      byActor.set(actor, (byActor.get(actor) ?? 0) + 1);

      const metadata = (event.metadata ?? {}) as Record<string, unknown>;
      const statusClass =
        typeof metadata.statusClass === "string"
          ? metadata.statusClass
          : "unknown";
      byStatusClass.set(statusClass, (byStatusClass.get(statusClass) ?? 0) + 1);
    }

    const asSortedArray = (m: Map<string, number>, keyName: string) =>
      Array.from(m.entries())
        .map(([key, count]) => ({ [keyName]: key, count }))
        .sort((a, b) => b.count - a.count);

    return sendSuccess(res, {
      days: q.days,
      total: events.length,
      uniqueActors: byActor.size,
      surfaceBreakdown: asSortedArray(bySurface, "surface"),
      methodBreakdown: asSortedArray(byMethod, "method"),
      statusBreakdown: asSortedArray(byStatusClass, "statusClass"),
      topPaths: asSortedArray(byPath, "path").slice(0, 20),
      topActors: asSortedArray(byActor, "actor").slice(0, 20),
    });
  },
);

export default router;
