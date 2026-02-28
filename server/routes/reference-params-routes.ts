import { Router, Response } from "express";
import { Prisma } from "@prisma/client";
import {
  ReferenceParamCreateSchema,
  ReferenceParamKeySchema,
} from "../../shared/schema";
import prisma from "../db/prisma";
import { getAuthContext, requireRole } from "../auth";
import { mapReferenceParam } from "./routeMappers";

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

const toIso = (d?: Date | null) => (d ? d.toISOString() : undefined);

const writeReferenceParamReviewLog = async (args: {
  tenantId: string;
  referenceParamId: string;
  action: "submitted" | "approved" | "rejected" | "lock_changed";
  actor: string;
  comment?: string;
  meta?: Record<string, unknown>;
}) => {
  await prisma.referenceParamReviewLog.create({
    data: {
      tenantId: args.tenantId,
      referenceParamId: args.referenceParamId,
      action: args.action,
      actor: args.actor,
      comment: args.comment ?? null,
      meta: (args.meta ?? undefined) as any,
    },
  });
};

router.get("/reference-params", async (req, res) => {
  const auth = getAuthContext(req);
  const {
    region,
    therapeuticArea,
    indicationKey,
    modality,
    paramKey,
    status,
    locked,
  } = req.query;

  const params = await prisma.referenceParam.findMany({
    where: {
      tenantId: auth.tenantId,
      region: region ? String(region) : undefined,
      therapeuticArea: therapeuticArea ? String(therapeuticArea) : undefined,
      indicationKey: indicationKey ? String(indicationKey) : undefined,
      modality: modality ? String(modality) : undefined,
      paramKey: paramKey ? String(paramKey) : undefined,
      status: status ? String(status) : undefined,
      locked: locked !== undefined ? locked === "true" : undefined,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return sendSuccess(res, params.map(mapReferenceParam));
});

router.get("/reference-params/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const param = await prisma.referenceParam.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!param) {
    return sendError(res, 404, "Reference param not found", "NOT_FOUND");
  }

  return sendSuccess(res, mapReferenceParam(param));
});

router.get("/reference-params/:id/review-logs", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const param = await prisma.referenceParam.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!param) {
    return sendError(res, 404, "Reference param not found", "NOT_FOUND");
  }

  const logs = await prisma.referenceParamReviewLog.findMany({
    where: { referenceParamId: id },
    orderBy: { createdAt: "desc" },
  });

  return sendSuccess(
    res,
    logs.map((log) => ({
      id: log.id,
      action: log.action,
      actor: log.actor,
      comment: log.comment,
      meta: log.meta,
      createdAt: toIso(log.createdAt),
    })),
  );
});

router.post("/reference-params", async (req, res) => {
  const auth = getAuthContext(req);
  const parsed = ReferenceParamCreateSchema.safeParse(req.body);

  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    return sendError(
      res,
      400,
      "Invalid reference param payload",
      "VALIDATION_ERROR",
      { flatten: parsed.error.flatten(), issues },
    );
  }

  const payload = parsed.data;

  const existing = await prisma.referenceParam.findFirst({
    where: {
      tenantId: auth.tenantId,
      scopeLevel: payload.scopeLevel,
      region: payload.region,
      paramKey: payload.paramKey,
      therapeuticArea: payload.therapeuticArea ?? undefined,
      indicationKey: payload.indicationKey ?? undefined,
      modality: payload.modality ?? undefined,
      assetKey: payload.assetKey ?? undefined,
      pipelineName: payload.pipelineName ?? undefined,
    },
  });

  if (existing) {
    return sendError(
      res,
      409,
      "Reference param with same key already exists",
      "DUPLICATE_ENTRY",
    );
  }

  const created = await prisma.referenceParam.create({
    data: {
      tenantId: auth.tenantId,
      scopeLevel: payload.scopeLevel,
      region: payload.region,
      paramKey: payload.paramKey,
      therapeuticArea: payload.therapeuticArea ?? null,
      indicationKey: payload.indicationKey ?? null,
      indicationName: payload.indicationName ?? null,
      modality: payload.modality ?? null,
      projectId: payload.projectId ?? null,
      assetKey: payload.assetKey ?? null,
      relationType: payload.relationType,
      pipelineName: payload.pipelineName ?? null,
      valueNumber: payload.valueNumber ?? null,
      unit: payload.unit,
      version: payload.version,
      effectiveDate: new Date(payload.effectiveDate),
      sourceType: payload.sourceType,
      sourceRef: payload.sourceRef ?? null,
      logicType: payload.logicType ?? null,
      logicSummary: payload.logicSummary ?? null,
      formulaExpression: payload.formulaExpression ?? null,
      formulaInputs: (payload.formulaInputs as Prisma.InputJsonValue) ?? undefined,
      confidence: payload.confidence ?? 0.5,
      notes: payload.notes ?? null,
      evidenceDocumentId: payload.evidenceDocumentId ?? null,
      status: "pending",
      locked: false,
      createdBy: auth.keyName ?? null,
    },
  });

  await writeReferenceParamReviewLog({
    tenantId: auth.tenantId,
    referenceParamId: created.id,
    action: "submitted",
    actor: auth.keyName ?? "system",
  });

  return sendSuccess(res, mapReferenceParam(created), 201);
});

router.put("/reference-params/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const existing = await prisma.referenceParam.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!existing) {
    return sendError(res, 404, "Reference param not found", "NOT_FOUND");
  }

  if (existing.locked) {
    return sendError(res, 409, "Reference param is locked", "LOCKED");
  }

  const parsed = ReferenceParamCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    return sendError(
      res,
      400,
      "Invalid reference param payload",
      "VALIDATION_ERROR",
      parsed.error.flatten(),
    );
  }

  const payload = parsed.data;

  const updated = await prisma.referenceParam.update({
    where: { id },
    data: {
      valueNumber: payload.valueNumber ?? null,
      unit: payload.unit,
      version: payload.version,
      effectiveDate: new Date(payload.effectiveDate),
      sourceType: payload.sourceType,
      sourceRef: payload.sourceRef ?? null,
      logicType: payload.logicType ?? null,
      logicSummary: payload.logicSummary ?? null,
      formulaExpression: payload.formulaExpression ?? null,
      formulaInputs: (payload.formulaInputs as Prisma.InputJsonValue) ?? undefined,
      confidence: payload.confidence ?? 0.5,
      notes: payload.notes ?? null,
      evidenceDocumentId: payload.evidenceDocumentId ?? null,
      status: "pending",
    },
  });

  return sendSuccess(res, mapReferenceParam(updated));
});

router.post(
  "/reference-params/:id/approve",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const { id } = req.params;
    const { comment } = req.body as { comment?: string };

    const existing = await prisma.referenceParam.findFirst({
      where: { id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }

    if (existing.status === "approved") {
      return sendError(res, 409, "Already approved", "INVALID_STATE");
    }

    const updated = await prisma.referenceParam.update({
      where: { id },
      data: {
        status: "approved",
        approvedBy: auth.keyName ?? null,
        approvedAt: new Date(),
      },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: id,
      action: "approved",
      actor: auth.keyName ?? "admin",
      comment,
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

router.post(
  "/reference-params/:id/reject",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const { id } = req.params;
    const { reason } = req.body as { reason?: string };

    if (!reason) {
      return sendError(res, 400, "Rejection reason is required", "MISSING_FIELD");
    }

    const existing = await prisma.referenceParam.findFirst({
      where: { id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }

    const updated = await prisma.referenceParam.update({
      where: { id },
      data: {
        status: "rejected",
        rejectedReason: reason,
        approvedBy: null,
        approvedAt: null,
      },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: id,
      action: "rejected",
      actor: auth.keyName ?? "admin",
      comment: reason,
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

router.post(
  "/reference-params/:id/lock",
  requireRole("admin"),
  async (req, res) => {
    const auth = getAuthContext(req);
    const { id } = req.params;
    const { locked, comment } = req.body as { locked: boolean; comment?: string };

    const existing = await prisma.referenceParam.findFirst({
      where: { id, tenantId: auth.tenantId },
    });

    if (!existing) {
      return sendError(res, 404, "Reference param not found", "NOT_FOUND");
    }

    const updated = await prisma.referenceParam.update({
      where: { id },
      data: { locked },
    });

    await writeReferenceParamReviewLog({
      tenantId: auth.tenantId,
      referenceParamId: id,
      action: "lock_changed",
      actor: auth.keyName ?? "admin",
      comment: comment ?? `Lock changed to ${locked}`,
    });

    return sendSuccess(res, mapReferenceParam(updated));
  },
);

router.delete("/reference-params/:id", async (req, res) => {
  const auth = getAuthContext(req);
  const { id } = req.params;

  const existing = await prisma.referenceParam.findFirst({
    where: { id, tenantId: auth.tenantId },
  });

  if (!existing) {
    return sendError(res, 404, "Reference param not found", "NOT_FOUND");
  }

  if (existing.locked) {
    return sendError(res, 409, "Cannot delete locked param", "LOCKED");
  }

  await prisma.referenceParam.delete({
    where: { id },
  });

  return sendSuccess(res, { deleted: true });
});

export default router;
