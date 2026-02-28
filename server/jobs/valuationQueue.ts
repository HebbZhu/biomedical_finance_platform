import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { recordValuationJob } from "../observability/metrics";
import {
  runValuation,
  ValuationValidationError,
} from "../services/valuationService";

type Job = { taskId: string };

const queue: Job[] = [];
let isProcessing = false;

export const enqueueValuation = (taskId: string) => {
  const exists = queue.some((j) => j.taskId === taskId);
  if (!exists) {
    queue.push({ taskId });
  }
  void processQueue();
};

const processQueue = async () => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    while (queue.length > 0) {
      const job = queue.shift();
      if (!job) continue;

      try {
        const task = await prisma.valuationTask.findUnique({
          where: { id: job.taskId },
        });

        if (!task || task.status !== "queued") {
          continue;
        }

        const startedAt = new Date();
        await prisma.valuationTask.update({
          where: { id: job.taskId },
          data: { status: "processing", progress: 10, startedAt },
        });

        try {
          const result = await runValuation({
            tenantId: task.tenantId,
            region: (task.inputs as any)?.region ?? "GLOBAL",
            data: task.inputs as any,
          });

          const completedAt = new Date();
          await prisma.valuationTask.update({
            where: { id: job.taskId },
            data: {
              status: "completed",
              progress: 100,
              result: { ...result, task_id: job.taskId },
              completedAt,
            },
          });

          recordValuationJob({
            status: "completed",
            durationMs: completedAt.getTime() - startedAt.getTime(),
          });
        } catch (err) {
          const completedAt = new Date();
          const errorMessage =
            err instanceof ValuationValidationError
              ? `${err.message}: ${JSON.stringify(err.details)}`
              : err instanceof Error
                ? err.message
                : "Unknown error";

          log("error", "valuation_job_failed", {
            taskId: job.taskId,
            error: errorMessage,
          });

          await prisma.valuationTask.update({
            where: { id: job.taskId },
            data: {
              status: "failed",
              progress: 100,
              errorMessage,
              completedAt,
            },
          });

          recordValuationJob({
            status: "failed",
            durationMs: completedAt.getTime() - startedAt.getTime(),
          });
        }
      } catch (jobErr) {
        log("error", "valuation_queue_job_unhandled", {
          taskId: job.taskId,
          error: jobErr instanceof Error ? jobErr.message : String(jobErr),
        });
      }
    }
  } finally {
    isProcessing = false;
  }
};

export const bootstrapQueuedValuations = async () => {
  // Recover processing tasks from unexpected shutdowns.
  await prisma.valuationTask.updateMany({
    where: { status: "processing" },
    data: { status: "queued", progress: 0, startedAt: null },
  });

  const queued = await prisma.valuationTask.findMany({
    where: { status: "queued" },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  for (const task of queued) {
    enqueueValuation(task.id);
  }
};
