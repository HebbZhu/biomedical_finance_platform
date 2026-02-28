import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";
import { log } from "../observability/logger";
import { recordRequest } from "../observability/metrics";

const SENSITIVE_FIELDS = [
  "password",
  "token",
  "secret",
  "apiKey",
  "authorization",
];

function sanitize(data: any): any {
  if (data === null || data === undefined) {
    return data;
  }

  if (typeof data !== "object") {
    return data;
  }

  if (Array.isArray(data)) {
    return data.map(sanitize);
  }

  const result: any = {};
  for (const [key, value] of Object.entries(data)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_FIELDS.some((field) => lowerKey.includes(field))) {
      result[key] = "[REDACTED]";
    } else {
      result[key] = sanitize(value);
    }
  }
  return result;
}

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const requestId = randomUUID();
  (req as { id?: string }).id = requestId;

  const start = Date.now();
  const startTime = new Date().toISOString();

  const requestInfo = {
    requestId,
    method: req.method,
    url: req.originalUrl,
    path: req.path,
    query: sanitize(req.query),
    headers: {
      "user-agent": req.get("user-agent"),
      "content-type": req.get("content-type"),
      "content-length": req.get("content-length"),
      referer: req.get("referer"),
    },
    ip: req.ip,
    startTime,
  };

  log("info", "request_started", requestInfo);

  if (req.body && Object.keys(req.body).length > 0) {
    log("info", "request_body", {
      requestId,
      body: sanitize(req.body),
    });
  }

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const statusCode = res.statusCode;

    recordRequest({
      method: req.method,
      route: req.path,
      status: statusCode,
      durationMs,
    });

    const responseInfo = {
      requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode,
      durationMs,
      contentLength: res.get("content-length"),
    };

    if (statusCode >= 500) {
      log("error", "request_failed", responseInfo);
    } else if (statusCode >= 400) {
      log("warn", "request_client_error", responseInfo);
    } else {
      log("info", "request_completed", responseInfo);
    }
  });

  next();
}
