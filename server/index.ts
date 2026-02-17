import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { randomUUID } from "crypto";
import routes from "./routes";
import { log } from "./observability/logger";
import { getMetricsSnapshot, recordRequest } from "./observability/metrics";
import { authenticate, requireRole } from "./auth";
import { bootstrapQueuedValuations } from "./jobs/valuationQueue";
import { bootstrapQueuedAnalysis } from "./jobs/analysisQueue";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = createServer(app);

  // The valuation wizard can carry AI analysis notes; keep JSON limit reasonable but above the default (100kb).
  // Override via JSON_BODY_LIMIT if needed (e.g. "1mb", "2mb").
  app.use(express.json({ limit: process.env.JSON_BODY_LIMIT ?? "2mb" }));

  app.use((req, res, next) => {
    const requestId = randomUUID();
    (req as { id?: string }).id = requestId;

    const start = Date.now();
    res.on("finish", () => {
      const durationMs = Date.now() - start;
      const route = req.originalUrl.split("?")[0];
      const status = res.statusCode;

      recordRequest({
        method: req.method,
        route,
        status,
        durationMs
      });

      log("info", "http_request", {
        requestId,
        method: req.method,
        route,
        statusCode: status,
        durationMs
      });
    });

    next();
  });

  app.get("/metrics", authenticate, requireRole("admin"), (_req, res) => {
    res.json({ success: true, data: getMetricsSnapshot() });
  });

  app.use("/api/v1", routes);

  app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const requestId = (req as { id?: string }).id;

    const typed = err as any;
    if (typed?.type === "entity.too.large") {
      return res.status(413).json({
        success: false,
        error: {
          message: "Request body too large",
          code: "PAYLOAD_TOO_LARGE",
          details: { limit: process.env.JSON_BODY_LIMIT ?? "2mb" }
        }
      });
    }
    if (typed?.type === "entity.parse.failed") {
      return res.status(400).json({
        success: false,
        error: { message: "Malformed JSON request body", code: "MALFORMED_JSON" }
      });
    }

    log("error", "unhandled_error", {
      requestId,
      route: req.originalUrl,
      method: req.method,
      error: err instanceof Error ? err.message : err
    });

    res.status(500).json({
      success: false,
      error: {
        message: "Internal server error",
        code: "INTERNAL_ERROR"
      }
    });
  });

  const staticPath =
    process.env.NODE_ENV === "production"
      ? path.resolve(__dirname, "public")
      : path.resolve(__dirname, "..", "dist", "public");

  app.use(express.static(staticPath));

  app.get("*", (_req, res) => {
    res.sendFile(path.join(staticPath, "index.html"));
  });

  // Default to 8000 in development to avoid clashing with Vite (3000).
  const envPort = process.env.PORT ? Number(process.env.PORT) : NaN;
  const port =
    Number.isFinite(envPort) ? envPort : process.env.NODE_ENV === "production" ? 3000 : 8000;

  await bootstrapQueuedValuations();
  await bootstrapQueuedAnalysis();

  server.listen(port, () => {
    log("info", "server_started", { port });
  });
}

startServer().catch((err) => {
  log("error", "server_bootstrap_failed", {
    error: err instanceof Error ? err.message : err
  });
});
