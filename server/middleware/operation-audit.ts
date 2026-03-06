import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../db/prisma";
import { getAuthContext } from "../auth";
import { log } from "../observability/logger";

const OPERATION_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SKIP_PATH_PREFIXES = [
  "/api/v1/analytics/events",
  "/api/v1/platform/analytics/events",
  "/api/v1/platform/analytics/operations",
  "/api/v1/platform/analytics/operation-summary",
  "/api/v1/platform/analytics/summary",
  "/api/v1/platform/super-admin/audit-logs",
];

const SENSITIVE_FIELDS = [
  "password",
  "token",
  "secret",
  "authorization",
  "api_key",
  "apikey",
  "refresh",
];

const MAX_DEPTH = 3;
const MAX_STRING_LENGTH = 240;
const MAX_ARRAY_LENGTH = 20;
const MAX_OBJECT_KEYS = 30;

const trimToOptional = (value: string | undefined) => {
  const v = value?.trim();
  return v ? v : undefined;
};

const isSkippable = (path: string) =>
  SKIP_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));

const clipString = (value: string) =>
  value.length <= MAX_STRING_LENGTH
    ? value
    : `${value.slice(0, MAX_STRING_LENGTH)}...[TRUNCATED]`;

const sanitizeValue = (value: unknown, depth = 0): unknown => {
  if (value == null) return value;
  if (depth > MAX_DEPTH) return "[TRUNCATED]";

  if (typeof value === "string") {
    return clipString(value);
  }

  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeValue(item, depth + 1));
  }

  if (typeof value !== "object") {
    return String(value);
  }

  const entries = Object.entries(value as Record<string, unknown>).slice(
    0,
    MAX_OBJECT_KEYS,
  );
  const output: Record<string, unknown> = {};

  for (const [key, item] of entries) {
    const lower = key.toLowerCase();
    if (SENSITIVE_FIELDS.some((field) => lower.includes(field))) {
      output[key] = "[REDACTED]";
      continue;
    }
    output[key] = sanitizeValue(item, depth + 1);
  }

  return output;
};

const toJsonObject = (value: unknown): Prisma.JsonObject | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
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

export const operationAuditMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const method = req.method.toUpperCase();
  if (!OPERATION_METHODS.has(method)) return next();

  const path = req.originalUrl.split("?")[0] ?? req.originalUrl;
  if (isSkippable(path)) return next();

  const startAt = Date.now();

  res.on("finish", () => {
    void (async () => {
      let auth;
      try {
        auth = getAuthContext(req);
      } catch {
        return;
      }

      const appSurface = path.startsWith("/api/v1/platform/")
        ? "platform"
        : "user";
      const statusCode = res.statusCode;
      const durationMs = Date.now() - startAt;

      const metadata: Record<string, unknown> = {
        appSurface,
        statusCode,
        durationMs,
        path,
        params: sanitizeValue(req.params),
        query: sanitizeValue(req.query),
        actionKind: WRITE_METHODS.has(method) ? "write" : "read",
        statusClass:
          statusCode >= 500
            ? "server_error"
            : statusCode >= 400
              ? "client_error"
              : "success",
        userId: auth.userId ?? null,
        userEmail: auth.userEmail ?? null,
      };

      if (WRITE_METHODS.has(method)) {
        metadata.payload = sanitizeValue(req.body);
      }

      try {
        await prisma.analyticsEvent.create({
          data: {
            tenantId: auth.tenantId,
            eventType:
              appSurface === "platform"
                ? "platform_operation"
                : "user_operation",
            actorName: auth.userEmail ?? auth.keyName ?? null,
            actorApiKeyId: auth.apiKeyId ?? null,
            sessionId:
              trimToOptional(req.header("x-session-id") ?? undefined) ??
              auth.userId ??
              null,
            clientId:
              trimToOptional(req.header("x-client-id") ?? undefined) ?? null,
            requestPath: trimToOptional(path) ?? null,
            requestMethod: trimToOptional(method) ?? null,
            pagePath:
              trimToOptional(req.header("x-page-path") ?? undefined) ?? null,
            ipAddress: getClientIp(req) ?? null,
            userAgent:
              trimToOptional(req.header("user-agent") ?? undefined) ?? null,
            referrer:
              trimToOptional(req.header("referer") ?? undefined) ?? null,
            metadata: (toJsonObject(metadata) ?? Prisma.JsonNull) as any,
          },
        });
      } catch (error) {
        log("warn", "operation_audit_write_failed", {
          path,
          method,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
    })();
  });

  next();
};
