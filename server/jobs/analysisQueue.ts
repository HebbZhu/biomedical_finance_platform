import prisma from "../db/prisma";
import { log } from "../observability/logger";
import { runCompanyAnalysis } from "../services/analysisOrchestrator";
import { runGapFill } from "../services/gapFillOrchestrator";

type Job = { taskId: string };

const queue: Job[] = [];
let processing = false;

export const enqueueAnalysis = (taskId: string) => {
  if (!queue.some((job) => job.taskId === taskId)) {
    queue.push({ taskId });
  }
  void processQueue();
};

const updateProgress = async (
  taskId: string,
  progress: number,
  currentStep: string,
) => {
  await prisma.analysisTask.update({
    where: { id: taskId },
    data: {
      progress,
      currentStep,
    },
  });
};

const processQueue = async () => {
  if (processing) return;
  processing = true;

  try {
    while (queue.length > 0) {
      const job = queue.shift();
      if (!job) continue;

      const task = await prisma.analysisTask.findUnique({
        where: { id: job.taskId },
      });
      if (!task || task.status !== "queued") continue;

      await prisma.analysisTask.update({
        where: { id: task.id },
        data: {
          status: "processing",
          progress: 10,
          currentStep: "starting",
          startedAt: new Date(),
          errorMessage: null,
        },
      });

      try {
        const payload = (task.result as any) ?? {};
        const taskType = String(
          payload?.task_type ?? "company_analysis",
        ).trim();
        const companyName = String(payload?.company_name ?? "").trim();
        if (!companyName) {
          throw new Error("Missing company_name in analysis task payload");
        }

        const regionRaw = String(payload?.region ?? "US")
          .trim()
          .toUpperCase();
        const region = (
          regionRaw === "GLOBAL" || regionRaw === "CN" ? regionRaw : "US"
        ) as "GLOBAL" | "US" | "CN";

        const runner = async () => {
          if (taskType === "gap_fill") {
            const gaps = Array.isArray(payload?.gaps) ? payload.gaps : [];
            return runGapFill({
              taskId: task.id,
              tenantId: task.tenantId,
              companyName,
              region,
              gaps,
              onProgress: (progress, step) =>
                updateProgress(task.id, progress, step),
            });
          }

          return runCompanyAnalysis({
            taskId: task.id,
            tenantId: task.tenantId,
            companyName,
            region,
            onProgress: (progress, step) =>
              updateProgress(task.id, progress, step),
          });
        };

        const result = await runner();
        const storedResult =
          taskType === "gap_fill"
            ? ({ ...payload, ...result } as any)
            : (result as any);

        await prisma.analysisTask.update({
          where: { id: task.id },
          data: {
            status: "completed",
            progress: 100,
            currentStep: "done",
            completedAt: new Date(),
            result: storedResult,
          },
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        log("error", "analysis_job_failed", {
          taskId: task.id,
          error: message,
        });
        await prisma.analysisTask.update({
          where: { id: task.id },
          data: {
            status: "failed",
            progress: 100,
            currentStep: "failed",
            completedAt: new Date(),
            errorMessage: message,
          },
        });
      }
    }
  } finally {
    processing = false;
  }
};

export const bootstrapQueuedAnalysis = async () => {
  await prisma.analysisTask.updateMany({
    where: { status: "processing" },
    data: {
      status: "queued",
      progress: 0,
      currentStep: "queued",
      startedAt: null,
    },
  });

  const queued = await prisma.analysisTask.findMany({
    where: { status: "queued" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  for (const task of queued) {
    enqueueAnalysis(task.id);
  }
};
