import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import routes from "./routes";
import publicAuthRoutes from "./routes/public-auth-routes";
import { log } from "./observability/logger";
import { getMetricsSnapshot } from "./observability/metrics";
import { authenticate, requireRole } from "./auth";
import { bootstrapQueuedValuations } from "./jobs/valuationQueue";
import { bootstrapQueuedAnalysis } from "./jobs/analysisQueue";
import { bootstrapWeChatDailyScheduler } from "./services/wechat-scheduler";
import { bootstrapSubsystemSyncScheduler } from "./services/subsystem-sync";
import { requestLogger } from "./middleware/request-logger";
import { errorHandler } from "./middleware/error-handler";
import { initRabbitMQ } from "./mq";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const listenWithFallback = async (
  server: ReturnType<typeof createServer>,
  preferredPort: number,
) => {
  const maxAttempts = 20;
  let port = preferredPort;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const opened = await new Promise<boolean>((resolve, reject) => {
      const onError = (err: NodeJS.ErrnoException) => {
        server.off("listening", onListening);
        if (err.code === "EADDRINUSE") {
          resolve(false);
          return;
        }
        reject(err);
      };
      const onListening = () => {
        server.off("error", onError);
        resolve(true);
      };
      server.once("error", onError);
      server.once("listening", onListening);
      server.listen(port);
    });

    if (opened) {
      return port;
    }
    port += 1;
  }

  throw new Error(
    `Failed to bind server port after ${maxAttempts} attempts (starting from ${preferredPort})`,
  );
};

async function startServer() {
  const app = express();
  const server = createServer(app);

  // The valuation wizard can carry AI analysis notes; keep JSON limit reasonable but above the default (100kb).
  // Override via JSON_BODY_LIMIT if needed (e.g. "1mb", "2mb").
  app.use(express.json({ limit: process.env.JSON_BODY_LIMIT ?? "2mb" }));

  app.use(requestLogger);

  app.get("/metrics", authenticate, requireRole("admin"), (_req, res) => {
    res.json({ success: true, data: getMetricsSnapshot() });
  });

  // Public auth endpoints are intentionally outside API-key middleware.
  app.use("/api/v1/auth", publicAuthRoutes);
  app.use("/api/v1", routes);

  app.use(errorHandler);

  if (process.env.NODE_ENV === "production") {
    const staticPath = path.resolve(__dirname, "public");
    app.use(express.static(staticPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(staticPath, "index.html"));
    });
  }

  // Default to 8000 in development to avoid clashing with Vite (3000).
  const envPort = process.env.PORT ? Number(process.env.PORT) : NaN;
  const port = Number.isFinite(envPort)
    ? envPort
    : process.env.NODE_ENV === "production"
      ? 3000
      : 8000;

  await initRabbitMQ();
  await bootstrapQueuedValuations();
  await bootstrapQueuedAnalysis();
  await bootstrapWeChatDailyScheduler();
  try {
    await bootstrapSubsystemSyncScheduler();
  } catch (error) {
    log("error", "subsystem_sync_scheduler_bootstrap_failed", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }

  const boundPort = await listenWithFallback(server, port);
  if (boundPort !== port) {
    log("warn", "server_port_fallback", {
      requestedPort: port,
      boundPort,
    });
  }
  log("info", "server_started", { port: boundPort });
}

startServer().catch((err) => {
  log("error", "server_bootstrap_failed", {
    error: err instanceof Error ? err.message : err,
  });
});
