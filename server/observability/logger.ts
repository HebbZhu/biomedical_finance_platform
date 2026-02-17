export type LogLevel = "info" | "warn" | "error";

export type LogContext = Record<string, unknown> & {
  requestId?: string;
  route?: string;
  method?: string;
  statusCode?: number;
  durationMs?: number;
};

export const log = (level: LogLevel, message: string, context: LogContext = {}) => {
  const entry = {
    ts: new Date().toISOString(),
    level,
    message,
    ...context
  };

  // Structured JSON logs for production pipelines
  console.log(JSON.stringify(entry));
};
