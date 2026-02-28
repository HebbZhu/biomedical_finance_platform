import net from "net";

export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown> & {
  requestId?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  durationMs?: number;
};

let logstashClient: net.Socket | null = null;
const LOGSTASH_HOST = process.env.LOGSTASH_HOST || "localhost";
const LOGSTASH_PORT = parseInt(process.env.LOGSTASH_PORT || "5044");
const ENABLE_LOGSTASH = process.env.ENABLE_LOGSTASH === "true";

function connectLogstash() {
  if (!ENABLE_LOGSTASH) return;

  logstashClient = new net.Socket();

  logstashClient.connect(LOGSTASH_PORT, LOGSTASH_HOST, () => {
    console.log("[Logger] Connected to Logstash");
  });

  logstashClient.on("error", (err) => {
    console.error("[Logger] Logstash connection error:", err.message);
    setTimeout(connectLogstash, 5000);
  });

  logstashClient.on("close", () => {
    console.warn("[Logger] Logstash connection closed");
    setTimeout(connectLogstash, 5000);
  });
}

if (ENABLE_LOGSTASH) {
  connectLogstash();
}

const logFunction = (
  level: LogLevel,
  message: string,
  context: LogContext = {},
) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    type: "application",
    service: "bioplatform-backend",
    ...context,
  };

  const logLine = JSON.stringify(entry);

  console.log(logLine);

  if (ENABLE_LOGSTASH && logstashClient && logstashClient.writable) {
    try {
      logstashClient.write(logLine + "\n");
    } catch (err) {
      console.error(
        "[Logger] Failed to send to Logstash:",
        (err as Error).message,
      );
    }
  }
};

export const log = Object.assign(logFunction, {
  info: (message: string, context?: LogContext) =>
    logFunction("info", message, context),
  warn: (message: string, context?: LogContext) =>
    logFunction("warn", message, context),
  error: (message: string, context?: LogContext) =>
    logFunction("error", message, context),
  debug: (message: string, context?: LogContext) =>
    console.log(`[DEBUG] ${message}`, context),
});
