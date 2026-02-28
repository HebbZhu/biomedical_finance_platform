import { Router, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import {
  EnterpriseInputSchema,
  ValuationOverridesSchema,
} from "../../shared/schema";
import prisma from "../db/prisma";
import { getAuthContext, requireRole } from "../auth";
import { enqueueValuation } from "../jobs/valuationQueue";
import { recordAnalyticsEvent } from "./analytics-helpers";
import { mapValuationTaskSummary } from "./routeMappers";
import { runDomainGovernanceAgent } from "../services/governance";
import type { AccuracyMode } from "../services/governance/types";

const router = Router();

const sendSuccess = <T>(res: Response, data: T, status = 200) =>
  res.status(status).json({ success: true, data });

const sendError = (
  res: Response,
  status: number,
  message: string,
  code = "ERR_GENERIC",
  details?: unknown,
) =>
  res
    .status(status)
    .json({ success: false, error: { message, code, details } });

router.get("/valuation/tasks", async (req, res) => {
  const auth = getAuthContext(req);
  const tasks = await prisma.valuationTask.findMany({
    where: { tenantId: auth.tenantId },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(res, tasks.map(mapValuationTaskSummary));
});

router.post("/valuation/submit", async (req, res) => {
  const auth = getAuthContext(req);
  const mode: AccuracyMode =
    req.query.mode === "disclosure" ? "disclosure" : "research";
  const parsed = EnterpriseInputSchema.safeParse(req.body);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    return sendError(
      res,
      400,
      "Invalid valuation payload",
      "VALIDATION_ERROR",
      {
        flatten: parsed.error.flatten(),
        issues,
      },
    );
  }

  const governance = runDomainGovernanceAgent({
    domain: "valuation",
    mode,
    payload: req.body as Record<string, unknown>,
    provenance: {
      sourceType: "valuation_submit",
      sourceRef: `tenant:${auth.tenantId}`,
      capturedAt: new Date().toISOString(),
      extractorVersion: "valuation_submit_v1",
    },
  });
  if (mode === "disclosure" && governance.decision !== "auto_pass") {
    return sendError(
      res,
      412,
      "Quality gate failed for disclosure mode",
      "QUALITY_GATE_BLOCKED",
      { governance },
    );
  }

  const taskId = uuidv4();
  const region = (req.body?.region as string | undefined) ?? "GLOBAL";

  const rawOverrides = (req.body as any)?.overrides;
  if (rawOverrides != null) {
    const ov = ValuationOverridesSchema.safeParse(rawOverrides);
    if (!ov.success) {
      return sendError(
        res,
        400,
        "Invalid overrides payload",
        "VALIDATION_ERROR",
        ov.error.flatten(),
      );
    }
    (parsed.data as any).valuation_overrides = ov.data;
  }

  const payload = { ...parsed.data, region };

  await prisma.valuationTask.create({
    data: {
      id: taskId,
      tenantId: auth.tenantId,
      status: "queued",
      progress: 0,
      inputs: payload as any,
    },
  });

  enqueueValuation(taskId);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "valuation_submit",
    metadata: {
      taskId,
      companyName: payload.company_name,
      pipelineCount: payload.pipelines?.length ?? 0,
    },
  });

  return sendSuccess(res, { task_id: taskId, status: "queued" }, 201);
});

router.post("/valuation/recalculate", async (req, res) => {
  const auth = getAuthContext(req);
  const { taskId, recalculate_input } = req.body as {
    taskId: string;
    recalculate_input?: Record<string, unknown>;
  };

  if (!taskId) {
    return sendError(res, 400, "taskId is required", "MISSING_FIELD");
  }

  const task = await prisma.valuationTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  const currentInputs = (task.inputs as Record<string, unknown>) ?? {};
  const mergedInputs = recalculate_input
    ? { ...currentInputs, ...recalculate_input }
    : currentInputs;

  await prisma.valuationTask.update({
    where: { id: taskId },
    data: {
      status: "queued",
      progress: 0,
      errorMessage: null,
      inputs: mergedInputs as any,
    },
  });

  enqueueValuation(taskId);

  await recordAnalyticsEvent({
    req,
    tenantId: auth.tenantId,
    apiKeyId: auth.apiKeyId,
    fallbackActorName: auth.keyName ?? undefined,
    eventType: "valuation_recalculate",
    metadata: { taskId },
  });

  return sendSuccess(res, { task_id: taskId, status: "queued" });
});

router.get("/valuation/results/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const { taskId } = req.params;

  const task = await prisma.valuationTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  const response = {
    task_id: task.id,
    status: task.status,
    progress: task.progress,
    inputs: task.inputs,
    result: task.result,
    error_message: task.errorMessage,
    created_at: task.createdAt.toISOString(),
    completed_at: task.completedAt?.toISOString() ?? null,
  };

  return sendSuccess(res, response);
});

router.get("/valuation/export/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const { taskId } = req.params;

  const task = await prisma.valuationTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  const csvLines: string[] = [];
  const escapeCsv = (value: unknown) => {
    if (value == null) return "";
    const raw = String(value);
    if (raw.includes(",") || raw.includes("\n") || raw.includes('"')) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  };

  csvLines.push("section,key,value");
  csvLines.push(`summary,task_id,${escapeCsv(task.id)}`);
  csvLines.push(`summary,status,${escapeCsv(task.status)}`);
  const result = task.result as any;
  csvLines.push(
    `summary,final_valuation,${escapeCsv(result?.final_valuation)}`,
  );
  csvLines.push(
    `summary,platform_value,${escapeCsv(result?.platform_value)}`,
  );
  csvLines.push(`summary,net_cash,${escapeCsv(result?.net_cash)}`);

  if (result?.value_modules) {
    for (const moduleItem of result.value_modules) {
      csvLines.push(
        `value_module,${escapeCsv(moduleItem.name)},${escapeCsv(moduleItem.value)}`,
      );
    }
  }

  if (result?.pipeline_results) {
    csvLines.push(
      "pipeline,pipeline_name,indication_name,rnpv,peak_sales,launch_year,loa",
    );
    for (const row of result.pipeline_results) {
      csvLines.push(
        [
          "pipeline",
          escapeCsv(row.pipeline_name),
          escapeCsv(row.indication_name),
          escapeCsv(row.rnpv),
          escapeCsv(row.peak_sales),
          escapeCsv(row.launch_year),
          escapeCsv(row.loa),
        ].join(","),
      );
    }
  }

  const csv = csvLines.join("\n");

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="valuation-${taskId}.csv"`,
  );
  res.send(csv);
});

router.delete("/valuation/tasks/:taskId", async (req, res) => {
  const auth = getAuthContext(req);
  const { taskId } = req.params;

  const task = await prisma.valuationTask.findFirst({
    where: { id: taskId, tenantId: auth.tenantId },
  });

  if (!task) {
    return sendError(res, 404, "Task not found", "NOT_FOUND");
  }

  if (task.status === "running") {
    return sendError(
      res,
      409,
      "Cannot delete a running task",
      "TASK_IN_PROGRESS",
    );
  }

  await prisma.valuationTask.delete({
    where: { id: taskId },
  });

  return sendSuccess(res, { deleted: true });
});

export default router;
