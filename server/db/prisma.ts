import { PrismaClient } from "@prisma/client";
import { log } from "../observability/logger";

const prisma = new PrismaClient({
  log: [
    { emit: "event", level: "query" },
    { emit: "event", level: "error" },
    { emit: "event", level: "warn" },
    { emit: "event", level: "info" },
  ],
});

prisma.$on("query", (e) => {
  if (process.env.NODE_ENV === "development") {
    log("info", "prisma_query", {
      query: e.query,
      duration: e.duration,
      params: process.env.LOG_QUERY_PARAMS === "true" ? e.params : "[REDACTED]",
    });
  }
});

prisma.$on("error", (e) => {
  log("error", "prisma_error", { message: e.message, target: e.target });
});

prisma.$on("warn", (e) => {
  log("warn", "prisma_warn", { message: e.message, target: e.target });
});

prisma.$on("info", (e) => {
  log("info", "prisma_info", { message: e.message, target: e.target });
});

export default prisma;
