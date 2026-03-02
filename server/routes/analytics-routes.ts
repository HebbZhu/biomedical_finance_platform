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

export default router;
