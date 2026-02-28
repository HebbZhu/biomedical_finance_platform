import { Request } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { getAuthContext } from "../auth";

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

export const recordAnalyticsEvent = async (args: {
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

export const mapAnalyticsEvent = (event: {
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
